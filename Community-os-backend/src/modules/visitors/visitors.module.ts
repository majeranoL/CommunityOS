import { FeaturesModule } from '../features/features.module';
import { Module } from '@nestjs/common';

import { VisitorsController } from './visitors.controller';
import { VisitorsService } from './visitors.service';

import { PrismaModule } from '../../prisma/prisma.module';

@Module({
  imports: [PrismaModule, FeaturesModule],
  controllers: [VisitorsController],
  providers: [VisitorsService],
  exports: [VisitorsService],
})
export class VisitorsModule {}
