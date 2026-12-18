import { NotFoundException, BadRequestException } from '@nestjs/common';
import { FeaturesService } from './features.service';
import { PrismaService } from '../../prisma/prisma.service';

describe('HOA modules', () => {
  const prisma = {
    feature: { findMany: jest.fn(), findFirst: jest.fn() },
    communityFeature: { createMany: jest.fn(), findFirst: jest.fn() },
  };
  const service = new FeaturesService(prisma as unknown as PrismaService);

  it('assigns active standard features without a plan', async () => {
    prisma.feature.findMany.mockResolvedValueOnce([{ id: 'core' }]);
    await service.assignStandardFeaturesToCommunity('hoa');
    expect(prisma.feature.findMany).toHaveBeenCalledWith({
      where: { type: 'STANDARD', isActive: true },
      select: { id: true },
    });
    expect(prisma.communityFeature.createMany).toHaveBeenCalledWith({
      data: [
        expect.objectContaining({
          communityId: 'hoa',
          featureId: 'core',
          enabled: true,
        }),
      ],
      skipDuplicates: true,
    });
  });

  it('rejects standard and inactive modules', async () => {
    prisma.feature.findFirst.mockResolvedValueOnce(null);
    await expect(
      service.toggleOptional('hoa', 'owner', 'core', false),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.feature.findFirst).toHaveBeenCalledWith({
      where: { id: 'core', type: 'OPTIONAL', isActive: true },
      select: { code: true },
    });
  });

  it('protects required dependencies', async () => {
    prisma.feature.findFirst.mockResolvedValueOnce({ code: 'credit' });
    prisma.communityFeature.findFirst.mockResolvedValueOnce({
      feature: { name: 'Other' },
    });
    await expect(
      service.toggleOptional('hoa', 'owner', 'credit', false),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});
