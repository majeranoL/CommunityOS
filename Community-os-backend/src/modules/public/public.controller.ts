import {
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  Param,
  Post,
  Query,
  Request,
  Res,
} from '@nestjs/common';
import type { Response } from 'express';

import { PublicService } from './public.service';

import { GoodStandingService } from '../good-standing/good-standing.service';

import { setRefreshTokenCookie } from '../auth/auth-cookies';

import { PublicCommunitiesQueryDto } from './dto/public-communities-query.dto';
import { Throttle } from '@nestjs/throttler';
import { HoaSignupDto, SetupKeyDto } from './dto/hoa-signup.dto';

@Controller('public')
export class PublicController {
  constructor(
    private readonly publicService: PublicService,
    private readonly goodStandingService: GoodStandingService,
  ) {}

  @Get('good-standing/:token')
  verifyGoodStanding(@Param('token') token: string) {
    return this.goodStandingService.verifyPublic(token);
  }

  @Get('branding')
  branding() {
    return this.publicService.branding();
  }

  @Get('communities')
  findCommunities(@Query() query: PublicCommunitiesQueryDto) {
    return this.publicService.findCommunities(query);
  }

  @Get('communities/:slug')
  findCommunityBySlug(@Param('slug') slug: string) {
    return this.publicService.findCommunityBySlug(slug);
  }

  @Get('hoa/setup')
  @Header('Cache-Control', 'no-store')
  setupStatus() {
    return this.publicService.setupStatus();
  }

  @Post('hoa/verify-key')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  verifyKey(@Body() dto: SetupKeyDto) {
    return this.publicService.verifyKey(dto.setupKey);
  }

  @Post('hoa/signup')
  @Header('Cache-Control', 'no-store')
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  signup(
    @Request() req: any,
    @Res({ passthrough: true }) res: Response,
    @Body() dto: HoaSignupDto,
  ) {
    return this.publicService
      .signup(dto, req.ip, req.headers?.['user-agent'])
      .then((result) => {
        const session: any = result?.data?.session;

        if (session && session.refreshToken) {
          setRefreshTokenCookie(res, session.refreshToken);
          delete session.refreshToken;
        }

        return result;
      });
  }
}
