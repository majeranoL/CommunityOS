import { ForbiddenException } from '@nestjs/common';
import { PublicService } from './public.service';
import type { HoaSignupDto } from './dto/hoa-signup.dto';

describe('HOA installation', () => {
  const original = process.env.HOA_SETUP_KEY;
  const key = 'example-only-setup-key-for-tests-1234';
  const dto = {
    setupKey: key,
    email: 'owner@example.org',
    owner: { password: 'example-test-password' },
  } as HoaSignupDto;

  function setup(count: number) {
    const provision = jest.fn().mockResolvedValue({
      data: { community: { id: 'hoa' }, owner: { id: 'president' } },
    });
    const service = new PublicService(
      { community: { count: jest.fn().mockResolvedValue(count) } } as never,
      { provision } as never,
      { login: jest.fn().mockResolvedValue({}) } as never,
    );
    return { service, provision };
  }

  afterEach(() => {
    if (original === undefined) delete process.env.HOA_SETUP_KEY;
    else process.env.HOA_SETUP_KEY = original;
  });

  it('requires an explicitly configured matching server key', async () => {
    const { service, provision } = setup(0);
    delete process.env.HOA_SETUP_KEY;
    await expect(service.signup(dto)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    process.env.HOA_SETUP_KEY = key + 'x';
    await expect(service.signup(dto)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    expect(provision).not.toHaveBeenCalled();
  });

  it('closes setup after the first HOA, even with the correct key', async () => {
    process.env.HOA_SETUP_KEY = key;
    const { service, provision } = setup(1);
    await expect(service.signup(dto)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    expect(provision).not.toHaveBeenCalled();
  });

  it('keeps the key out of provisioning and the response', async () => {
    process.env.HOA_SETUP_KEY = key;
    const { service, provision } = setup(0);
    const result = await service.signup(dto);
    expect(provision.mock.calls[0][0]).not.toHaveProperty('setupKey');
    expect(JSON.stringify(result)).not.toContain(key);
  });
});
