import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Request,
  UseGuards,
} from '@nestjs/common';
import { IsBoolean } from 'class-validator';
import { Permissions } from '../../common/decorators/permissions.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { PermissionsGuard } from '../../common/guards/permissions.guard';
import { FeaturesService } from './features.service';

class ModuleStateDto {
  @IsBoolean()
  enabled!: boolean;
}

interface HoaRequest {
  user: { id: string; community: { id: string } };
}

@Controller('features')
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class CommunityFeaturesController {
  constructor(private readonly featuresService: FeaturesService) {}

  @Get()
  enabled(@Request() req: HoaRequest) {
    return this.featuresService.findEnabledByCommunity(req.user.community.id);
  }

  @Get('optional')
  @Permissions('settings.manage')
  optional(@Request() req: HoaRequest) {
    return this.featuresService.optionalModules(req.user.community.id);
  }

  @Patch('optional/:id')
  @Permissions('settings.manage')
  toggle(
    @Request() req: HoaRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ModuleStateDto,
  ) {
    return this.featuresService.toggleOptional(
      req.user.community.id,
      req.user.id,
      id,
      dto.enabled,
    );
  }
}
