import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { createHash, timingSafeEqual } from 'node:crypto';
import { CommunityStatus } from '@prisma/client';

import { PrismaService } from '../../prisma/prisma.service';

import { CommunitiesService } from '../communities/communities.service';
import { brandingSelect, publicAsset } from '../communities/dto/branding.dto';
import { AuthService } from '../auth/auth.service';

import { PublicCommunitiesQueryDto } from './dto/public-communities-query.dto';
import { HoaSignupDto } from './dto/hoa-signup.dto';
import { ProvisionCommunityDto } from '../communities/dto/provision-community.dto';

@Injectable()
export class PublicService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly communitiesService: CommunitiesService,
    private readonly authService: AuthService,
  ) {}

  async branding() {
    const data = await this.prisma.community.findFirst({
      where: { deletedAt: null, status: CommunityStatus.ACTIVE },
      select: brandingSelect,
    });
    return {
      success: true,
      data: data
        ? {
            ...data,
            logoUrl: publicAsset(data.logoUrl),
            faviconUrl: publicAsset(data.faviconUrl),
          }
        : null,
    };
  }

  async findCommunities(query: PublicCommunitiesQueryDto) {
    const { search, limit } = query;

    const where: any = {
      status: CommunityStatus.ACTIVE,
      deletedAt: null,
    };

    if (search) {
      where.OR = [
        {
          code: {
            contains: search,
            mode: 'insensitive',
          },
        },
        {
          slug: {
            contains: search,
            mode: 'insensitive',
          },
        },
        {
          displayName: {
            contains: search,
            mode: 'insensitive',
          },
        },
      ];
    }

    const communities = await this.prisma.community.findMany({
      where,

      take: limit,

      orderBy: {
        displayName: 'asc',
      },

      select: {
        id: true,
        code: true,
        slug: true,
        displayName: true,
      },
    });

    return {
      success: true,
      message: 'Communities retrieved successfully.',
      data: communities,
    };
  }

  // ==========================================
  // Single community by slug (tenant storefront)
  // ==========================================

  async findCommunityBySlug(slug: string) {
    const community = await this.prisma.community.findFirst({
      where: {
        slug,
        status: CommunityStatus.ACTIVE,
        deletedAt: null,
      },
    });

    if (!community) {
      throw new NotFoundException('Community not found.');
    }

    const { id, code, displayName, description, address, logoUrl } = community;

    return {
      success: true,
      message: 'Community retrieved successfully.',
      data: {
        id,
        code,
        slug: community.slug,
        displayName,
        description,
        address,
        branding: {
          primaryColor: community.primaryColor,
          accentColor: community.accentColor,
          sidebarColor: community.sidebarColor,
          logoUrl: publicAsset(logoUrl),
        },
        registrationOpen: await this.isRegistrationOpen(id),
      },
    };
  }

  private async isRegistrationOpen(communityId: string) {
    const setting = await this.prisma.setting.findUnique({
      where: {
        communityId_key: {
          communityId,
          key: 'registrationMode',
        },
      },
    });

    return (setting?.value as string | undefined) !== 'CLOSED';
  }

  // ==========================================
  // HOA Signup (provision community + owner session)
  // ==========================================

  private setupSecret() {
    const key = process.env.HOA_SETUP_KEY;
    return key && key.length >= 32 && key.length <= 256 ? key : null;
  }

  async setupStatus() {
    // Count archived/inactive HOAs too: an existing installation is never
    // available for takeover, even if it has no publicly visible branding.
    const installed = (await this.prisma.community.count()) !== 0;
    const state = installed
      ? 'installed'
      : this.setupSecret()
        ? 'ready'
        : 'disabled';
    return { success: true, data: { state } };
  }

  private async assertSetupKey(input: string) {
    const key = this.setupSecret();
    const digest = (value: string) =>
      createHash('sha256').update(value).digest();
    if (
      !key ||
      !input ||
      !timingSafeEqual(digest(key), digest(input)) ||
      (await this.prisma.community.count()) !== 0
    ) {
      throw new ForbiddenException(
        'HOA setup is unavailable or the setup key is invalid.',
      );
    }
  }

  async verifyKey(input: string) {
    await this.assertSetupKey(input);
    const modules = await this.prisma.feature.findMany({
      where: { type: 'OPTIONAL', isActive: true },
      select: { code: true, name: true, description: true, dependencies: true },
      orderBy: { name: 'asc' },
    });
    return { success: true, data: { modules } };
  }

  async signup(dto: HoaSignupDto, ipAddress?: string, userAgent?: string) {
    const { setupKey, ...input } = dto;
    await this.assertSetupKey(setupKey);
    const loginEmail = dto.email.trim().toLowerCase();
    const ownerPassword = dto.owner.password;

    if (!ownerPassword) {
      throw new BadRequestException(
        'A password is required to create the owner account.',
      );
    }

    const provisionInput: ProvisionCommunityDto = {
      ...input,
      owner: {
        ...dto.owner,
        email: loginEmail,
        password: ownerPassword,
      },
    };

    const hasOwnerUnitInfo = Boolean(
      dto.owner.block?.trim() ||
      dto.owner.lot?.trim() ||
      dto.owner.unit?.trim() ||
      dto.owner.address?.trim(),
    );

    const provisioned = await this.communitiesService.provision(
      provisionInput,
      hasOwnerUnitInfo,
    );

    const owner = provisioned.data.owner;

    const session = await this.authService.login(
      loginEmail,
      ownerPassword,
      ipAddress,
      userAgent,
    );

    return {
      success: true,
      message: 'Community created successfully. Welcome aboard!',
      data: {
        community: provisioned.data.community,
        owner: {
          id: owner.id,
          firstName: owner.firstName,
          lastName: owner.lastName,
          email: owner.email,
        },
        session: session.data,
      },
    };
  }
}
