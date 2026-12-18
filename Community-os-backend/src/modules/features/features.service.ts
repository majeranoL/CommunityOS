import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { FeatureAuditAction, Prisma } from '@prisma/client';

import { PrismaService } from '../../prisma/prisma.service';

import { BUILTIN_FEATURE_CONFIGS } from '../../../prisma/feature-catalog';
import { AssignFeatureDto } from './dto/assign-feature.dto';
import { UpdateCommunityFeatureDto } from './dto/update-community-feature.dto';

interface SchemaProperty {
  type?: string;
  enum?: unknown[];
  properties?: Record<string, SchemaProperty>;
}

interface ConfigSchema {
  required?: string[];
  properties?: Record<string, SchemaProperty>;
}

function validateConfig(
  schema: ConfigSchema | null | undefined,
  config: Record<string, unknown>,
): string[] {
  if (!schema || typeof schema !== 'object') return [];

  const errors: string[] = [];
  const props = schema.properties ?? {};

  if (schema.required) {
    for (const key of schema.required) {
      if (config[key] === undefined || config[key] === null) {
        errors.push(`"${key}" is required.`);
      }
    }
  }

  for (const [key, prop] of Object.entries(props)) {
    const value = config[key];
    if (value === undefined || value === null) continue;

    if (prop.type) {
      const actual = Array.isArray(value) ? 'array' : typeof value;
      if (actual !== prop.type) {
        errors.push(`"${key}" must be of type ${prop.type}, got ${actual}.`);
      }
    }

    if (prop.enum && !prop.enum.includes(value)) {
      errors.push(`"${key}" must be one of: ${prop.enum.join(', ')}.`);
    }
  }

  return errors;
}

@Injectable()
export class FeaturesService {
  constructor(private readonly prisma: PrismaService) {}

  // ==========================================
  // Feature Availability (runtime checks)
  // ==========================================

  async isEnabled(communityId: string, code: string) {
    const assignment = await this.prisma.communityFeature.findFirst({
      where: {
        communityId,
        enabled: true,
        feature: {
          code,
          isActive: true,
        },
      },
      select: { id: true },
    });

    return assignment !== null;
  }

  async assertEnabled(communityId: string, code: string) {
    const enabled = await this.isEnabled(communityId, code);

    if (!enabled) {
      throw new ForbiddenException(
        `This community does not have the "${code}" feature enabled.`,
      );
    }
  }

  async getConfig(communityId: string, code: string) {
    const assignment = await this.prisma.communityFeature.findFirst({
      where: {
        communityId,
        enabled: true,
        feature: {
          code,
          isActive: true,
        },
      },
      select: { config: true },
    });

    return (assignment?.config as Record<string, unknown> | null) ?? {};
  }

  async optionalModules(communityId: string) {
    const modules = await this.prisma.feature.findMany({
      where: { type: 'OPTIONAL', isActive: true },
      orderBy: { name: 'asc' },
      select: {
        id: true,
        name: true,
        description: true,
        communityFeatures: {
          where: { communityId },
          select: { enabled: true },
        },
      },
    });
    return {
      success: true,
      data: modules.map(({ communityFeatures, ...feature }) => ({
        ...feature,
        enabled: communityFeatures[0]?.enabled ?? false,
      })),
    };
  }

  async toggleOptional(
    communityId: string,
    actorId: string,
    featureId: string,
    enabled: boolean,
  ) {
    const feature = await this.prisma.feature.findFirst({
      where: { id: featureId, type: 'OPTIONAL', isActive: true },
      select: { code: true },
    });
    if (!feature) throw new NotFoundException('Optional module not found.');
    if (!enabled) {
      const dependent = await this.prisma.communityFeature.findFirst({
        where: {
          communityId,
          enabled: true,
          feature: { isActive: true, dependencies: { has: feature.code } },
        },
        select: { feature: { select: { name: true } } },
      });
      if (dependent)
        throw new BadRequestException(
          `Disable ${dependent.feature.name} first.`,
        );
      return this.updateAssignment(featureId, communityId, actorId, {
        enabled: false,
      });
    }
    return this.assign(featureId, actorId, { communityId });
  }

  private async assign(
    featureId: string,
    actorId: string,
    dto: AssignFeatureDto,
  ) {
    const feature = await this.prisma.feature.findUnique({
      where: { id: featureId },
      select: {
        id: true,
        code: true,
        isActive: true,
        dependencies: true,
        configSchema: true,
      },
    });

    if (!feature) {
      throw new NotFoundException('Feature not found.');
    }

    if (!feature.isActive) {
      throw new ConflictException(
        'Cannot assign an inactive feature to a community.',
      );
    }

    if (dto.config && feature.configSchema) {
      const errors = validateConfig(
        feature.configSchema as ConfigSchema,
        dto.config as Record<string, unknown>,
      );

      if (errors.length) {
        throw new BadRequestException(
          `Configuration validation failed: ${errors.join(' ')}`,
        );
      }
    }

    if (feature.dependencies.length) {
      const enabledDeps = await this.prisma.communityFeature.findMany({
        where: {
          communityId: dto.communityId,
          enabled: true,
          feature: { code: { in: feature.dependencies }, isActive: true },
        },
        select: { feature: { select: { code: true } } },
      });

      const enabledCodes = new Set(enabledDeps.map((e) => e.feature.code));
      const missing = feature.dependencies.filter((d) => !enabledCodes.has(d));

      if (missing.length) {
        throw new ConflictException(
          `Cannot assign "${feature.code}". Missing required dependencies: ${missing.join(', ')}. Assign and enable those features first.`,
        );
      }
    }

    const community = await this.prisma.community.findUnique({
      where: { id: dto.communityId },
      select: { id: true },
    });

    if (!community) {
      throw new NotFoundException('Community not found.');
    }

    const existing = await this.prisma.communityFeature.findUnique({
      where: {
        communityId_featureId: {
          communityId: dto.communityId,
          featureId,
        },
      },
      select: { enabled: true },
    });

    const assignment = await this.prisma.communityFeature.upsert({
      where: {
        communityId_featureId: {
          communityId: dto.communityId,
          featureId,
        },
      },

      update: {
        enabled: true,
        config: dto.config as Prisma.InputJsonValue | undefined,
        enabledAt: new Date(),
        enabledBy: actorId,
        disabledAt: null,
        disabledBy: null,
      },

      create: {
        communityId: dto.communityId,
        featureId,
        enabled: true,
        config: BUILTIN_FEATURE_CONFIGS[feature.code],
        enabledAt: new Date(),
        enabledBy: actorId,
      },

      include: {
        feature: {
          select: {
            id: true,
            code: true,
            name: true,
            type: true,
          },
        },
        community: {
          select: {
            id: true,
            code: true,
            displayName: true,
          },
        },
      },
    });

    const action = existing?.enabled
      ? FeatureAuditAction.CONFIG_UPDATED
      : FeatureAuditAction.ASSIGNED;

    await this.createAuditLog(featureId, dto.communityId, action, actorId, {
      config: dto.config,
    });

    return {
      success: true,
      message: 'Feature assigned to community successfully.',
      data: assignment,
    };
  }

  private async updateAssignment(
    featureId: string,
    communityId: string,
    actorId: string,
    dto: UpdateCommunityFeatureDto,
  ) {
    const feature = await this.prisma.feature.findUnique({
      where: { id: featureId },
      select: { id: true, code: true, dependencies: true, configSchema: true },
    });

    if (!feature) {
      throw new NotFoundException('Feature not found.');
    }

    const assignment = await this.prisma.communityFeature.findUnique({
      where: {
        communityId_featureId: {
          communityId,
          featureId,
        },
      },
    });

    if (!assignment) {
      throw new NotFoundException(
        'This feature is not assigned to the community.',
      );
    }

    if (dto.config !== undefined && feature.configSchema) {
      const errors = validateConfig(
        feature.configSchema as ConfigSchema,
        dto.config as Record<string, unknown>,
      );

      if (errors.length) {
        throw new BadRequestException(
          `Configuration validation failed: ${errors.join(' ')}`,
        );
      }
    }

    if (dto.enabled === true && feature.dependencies.length) {
      const enabledDeps = await this.prisma.communityFeature.findMany({
        where: {
          communityId,
          enabled: true,
          feature: { code: { in: feature.dependencies }, isActive: true },
        },
        select: { feature: { select: { code: true } } },
      });

      const enabledCodes = new Set(enabledDeps.map((e) => e.feature.code));
      const missing = feature.dependencies.filter((d) => !enabledCodes.has(d));

      if (missing.length) {
        throw new ConflictException(
          `Cannot enable "${feature.code}". Missing required dependencies: ${missing.join(', ')}.`,
        );
      }
    }

    const data: Prisma.CommunityFeatureUpdateInput = {};
    let auditAction: FeatureAuditAction = FeatureAuditAction.CONFIG_UPDATED;

    if (dto.enabled !== undefined) {
      data.enabled = dto.enabled;

      if (dto.enabled) {
        data.enabledAt = new Date();
        data.enabledBy = actorId;
        data.disabledAt = null;
        data.disabledBy = null;
        auditAction = FeatureAuditAction.ENABLED;
      } else {
        data.disabledAt = new Date();
        data.disabledBy = actorId;
        auditAction = FeatureAuditAction.DISABLED;
      }
    }

    if (dto.config !== undefined) {
      data.config = dto.config as Prisma.InputJsonValue | undefined;
    }

    const updated = await this.prisma.communityFeature.update({
      where: {
        communityId_featureId: {
          communityId,
          featureId,
        },
      },
      data,
    });

    await this.createAuditLog(featureId, communityId, auditAction, actorId, {
      config: dto.config,
      enabled: dto.enabled,
    });

    return {
      success: true,
      message: 'Feature assignment updated successfully.',
      data: updated,
    };
  }

  // ==========================================
  // Standard Feature Auto-Enable
  // ==========================================

  // Called only inside the locked, first-install transaction, after core features
  // have been assigned. Invalid or stale choices roll back the entire setup.
  async enableDuringSetup(
    communityId: string,
    actorId: string,
    codes: string[],
    db: Prisma.TransactionClient,
  ) {
    const features = await db.feature.findMany({
      where: { code: { in: codes }, type: 'OPTIONAL', isActive: true },
      select: { id: true, code: true, dependencies: true },
    });
    if (features.length !== codes.length) {
      throw new BadRequestException('Select only available optional modules.');
    }
    const core = await db.communityFeature.findMany({
      where: { communityId, enabled: true, feature: { isActive: true } },
      select: { feature: { select: { code: true } } },
    });
    const enabled = new Set([...core.map((r) => r.feature.code), ...codes]);
    if (
      features.some((f) => f.dependencies.some((code) => !enabled.has(code)))
    ) {
      throw new BadRequestException(
        'Select all dependencies of your chosen modules.',
      );
    }
    await db.communityFeature.createMany({
      data: features.map((f) => ({
        communityId,
        featureId: f.id,
        enabled: true,
        enabledBy: actorId,
        enabledAt: new Date(),
        config: BUILTIN_FEATURE_CONFIGS[f.code],
      })),
    });
    await db.featureAuditLog.createMany({
      data: features.map((f) => ({
        communityId,
        featureId: f.id,
        actorId,
        action: FeatureAuditAction.ASSIGNED,
      })),
    });
  }

  async assignStandardFeaturesToCommunity(
    communityId: string,
    db: Prisma.TransactionClient = this.prisma,
  ) {
    const standardFeatures = await db.feature.findMany({
      where: { type: 'STANDARD', isActive: true },
      select: { id: true },
    });

    if (!standardFeatures.length) return;

    await db.communityFeature.createMany({
      data: standardFeatures.map((f) => ({
        communityId,
        featureId: f.id,
        enabled: true,
        enabledAt: new Date(),
      })),
      skipDuplicates: true,
    });
  }

  // ==========================================
  // Community-facing: enabled features (frontend nav / config)
  // ==========================================

  async findEnabledByCommunity(communityId: string) {
    const assignments = await this.prisma.communityFeature.findMany({
      where: {
        communityId,
        enabled: true,
        feature: {
          isActive: true,
        },
      },

      include: {
        feature: {
          select: {
            id: true,
            code: true,
            name: true,
            description: true,
            type: true,
          },
        },
      },

      orderBy: {
        createdAt: 'asc',
      },
    });

    return {
      success: true,
      message: 'Enabled features retrieved successfully.',
      data: assignments.map((assignment) => ({
        id: assignment.feature.id,
        code: assignment.feature.code,
        name: assignment.feature.name,
        description: assignment.feature.description,
        type: assignment.feature.type,
        config: (assignment.config as Record<string, unknown> | null) ?? {},
      })),
    };
  }

  // ==========================================
  // Helpers
  // ==========================================

  private async createAuditLog(
    featureId: string,
    communityId: string,
    action: FeatureAuditAction,
    actorId: string | null,
    details: Record<string, unknown> | null,
  ) {
    await this.prisma.featureAuditLog.create({
      data: {
        featureId,
        communityId,
        action,
        actorId,
        details: details as Prisma.InputJsonValue | undefined,
      },
    });
  }
}
