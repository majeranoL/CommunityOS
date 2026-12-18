import { BrandingDto, IMAGE } from '../../communities/dto/branding.dto';
import {
  PASSWORD_MIN_LENGTH,
  PASSWORD_RULE,
} from '../../../common/utils/password';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsDefined,
  IsEmail,
  Matches,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
  ValidateNested,
} from 'class-validator';

import { PhoneNumber } from '../../../common/utils/validation';

/**
 * Public HOA signup request. The community email is used as the login, and
 * the owner's email/password are injected from the community step, so they
 * are optional on the owner here.
 */
export class HoaSignupOwnerDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  firstName!: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  middleName?: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  lastName!: string;

  @IsOptional()
  @IsEmail()
  @MaxLength(255)
  email?: string;

  @IsOptional()
  @IsString()
  @PhoneNumber()
  @MaxLength(20)
  phoneNumber?: string;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  block?: string;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  lot?: string;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  unit?: string;

  @IsOptional()
  @IsString()
  address?: string;

  @IsString()
  @MinLength(PASSWORD_MIN_LENGTH)
  @Matches(PASSWORD_RULE)
  @MaxLength(72)
  password!: string;
}

export class SetupKeyDto {
  @IsString()
  @MinLength(32)
  @MaxLength(256)
  setupKey!: string;
}

export class HoaSignupDto extends SetupKeyDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  displayName!: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsEmail()
  @MaxLength(100)
  email!: string;

  @IsOptional()
  @IsString()
  @PhoneNumber()
  @MaxLength(20)
  contactNumber?: string;

  @IsString()
  @IsNotEmpty({ message: 'Community address is required.' })
  @MinLength(10, {
    message:
      'Please provide a complete community address (street, city, and province).',
  })
  @MaxLength(255)
  address!: string;

  @IsOptional()
  @IsString()
  @MaxLength(2048)
  @Matches(IMAGE)
  logoUrl?: string;

  @IsOptional()
  @ValidateNested()
  @Type(() => BrandingDto)
  branding?: BrandingDto;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(100)
  @ArrayUnique()
  @IsString({ each: true })
  @MaxLength(100, { each: true })
  optionalModuleCodes?: string[];

  @ValidateNested()
  @IsDefined()
  @Type(() => HoaSignupOwnerDto)
  owner!: HoaSignupOwnerDto;
}
