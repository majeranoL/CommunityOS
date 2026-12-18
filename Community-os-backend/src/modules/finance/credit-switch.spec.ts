import { BadRequestException } from '@nestjs/common';
import { HouseholdCreditApplicationSource } from '@prisma/client';
import { HouseholdCreditService } from './household-credit.service';

describe('Disabled household credit', () => {
  const tx = {
    communityFeature: { findFirst: jest.fn().mockResolvedValue(null) },
    householdCredit: { findMany: jest.fn() },
  };
  const service = new HouseholdCreditService(tx as never);
  const apply = (source: HouseholdCreditApplicationSource) =>
    service.applyToAssessment(tx as never, {
      communityId: 'hoa',
      householdId: 'house',
      assessmentId: 'assessment',
      amount: 100,
      source,
    });

  it('leaves balances untouched when generating dues', async () => {
    await expect(
      apply(HouseholdCreditApplicationSource.DUES_AUTOMATION),
    ).resolves.toEqual({ applied: 0, applications: [] });
    expect(tx.householdCredit.findMany).not.toHaveBeenCalled();
  });

  it('rejects payment attempts that spend disabled credit', async () => {
    await expect(
      apply(HouseholdCreditApplicationSource.PAYMENT),
    ).rejects.toThrow(BadRequestException);
  });
});
