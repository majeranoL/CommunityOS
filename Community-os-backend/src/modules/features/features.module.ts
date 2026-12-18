import { Module } from '@nestjs/common';

import { CommunityFeaturesController } from './community-features.controller';
import { FeaturesService } from './features.service';
import { FeatureProvisioningService } from './feature-provisioning.service';

import { FeatureGuard } from '../../common/guards/feature.guard';

import { PrismaModule } from '../../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [CommunityFeaturesController],
  providers: [FeaturesService, FeatureGuard, FeatureProvisioningService],
  exports: [FeaturesService, FeatureGuard],
})
export class FeaturesModule {}
