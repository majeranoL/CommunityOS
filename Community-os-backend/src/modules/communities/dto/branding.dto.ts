import { Transform } from 'class-transformer';
import { IsOptional, IsString, Matches, MaxLength } from 'class-validator';
import { Prisma } from '@prisma/client';

// Clients may send an empty string to restore a default. Only safe public image
// locations are accepted; an existing protected upload is never made public.
export const COLOR = /^(?:#[0-9a-f]{6})?$/i;
export const IMAGE =
  /^(?:https:\/\/[^\s\\@/?#]+(?::[0-9]+)?(?:[/?#][^\s\\]*)?|\/(?!\/)[A-Za-z0-9_./~-]+)?$/i;
// eslint-disable-next-line no-control-regex -- reject non-printing characters in public text and mail headers
const oneLine = /^[^\x00-\x1f\x7f]*$/;
const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

export class BrandingDto {
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(100)
  @Matches(oneLine)
  siteName?: string;
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(240)
  @Matches(oneLine)
  siteDescription?: string;
  @IsOptional()
  @IsString()
  @Matches(COLOR)
  primaryColor?: string;
  @IsOptional()
  @IsString()
  @Matches(COLOR)
  accentColor?: string;
  @IsOptional()
  @IsString()
  @Matches(COLOR)
  sidebarColor?: string;
  @IsOptional()
  @IsString()
  @MaxLength(2048)
  @Matches(IMAGE)
  logoUrl?: string;
  @IsOptional()
  @IsString()
  @MaxLength(2048)
  @Matches(IMAGE)
  faviconUrl?: string;
}

// Single allowlist for the anonymous identity endpoint and signed-in settings.
export const brandingSelect = {
  displayName: true,
  siteName: true,
  siteDescription: true,
  primaryColor: true,
  accentColor: true,
  sidebarColor: true,
  faviconUrl: true,
  logoUrl: true,
} satisfies Prisma.CommunitySelect;

export function brandingFields(dto: BrandingDto = {}) {
  return {
    siteName:
      dto.siteName === undefined ? undefined : dto.siteName?.trim() || null,
    siteDescription:
      dto.siteDescription === undefined
        ? undefined
        : dto.siteDescription?.trim() || null,
    primaryColor:
      dto.primaryColor === undefined ? undefined : dto.primaryColor || null,
    accentColor:
      dto.accentColor === undefined ? undefined : dto.accentColor || null,
    sidebarColor:
      dto.sidebarColor === undefined ? undefined : dto.sidebarColor || null,
    logoUrl: dto.logoUrl === undefined ? undefined : dto.logoUrl || null,
    faviconUrl:
      dto.faviconUrl === undefined ? undefined : dto.faviconUrl || null,
  };
}

// A historic install may have used a protected upload or a non-public URL.
// Do not publish those references through anonymous identity responses.
export function publicAsset(value: string | null): string | null {
  if (!value || !IMAGE.test(value)) return null;
  try {
    const url = new URL(value, 'https://installation.invalid');
    if (url.username || url.password || /^\/api(?:\/|$)/i.test(url.pathname))
      return null;
    return value;
  } catch {
    return null;
  }
}
