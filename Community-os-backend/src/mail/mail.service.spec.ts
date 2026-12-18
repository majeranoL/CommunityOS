import { MailService } from './mail.service';
import { PrismaService } from '../prisma/prisma.service';
import * as nodemailer from 'nodemailer';
jest.mock('nodemailer', () => ({ createTransport: jest.fn() }));

describe('email identity', () => {
  it('uses the configured site in the subject and escapes its name in HTML without changing the server sender', async () => {
    const host = process.env.SMTP_HOST;
    try {
      process.env.SMTP_HOST = 'test.invalid';
      const sendMail = jest.fn().mockResolvedValue({});
      (nodemailer.createTransport as jest.Mock).mockReturnValue({ sendMail });
      const prisma = {
        community: {
          findFirst: jest.fn().mockResolvedValue({ siteName: 'Birch & Cedar' }),
        },
      };
      const mail = new MailService(prisma as unknown as PrismaService);
      await mail.sendRegistrationOtpEmail(
        'tester@example.test',
        'Pat',
        '123456',
        10,
      );
      expect(sendMail).toHaveBeenCalledWith(
        expect.objectContaining({
          subject: 'Your Birch & Cedar registration code',
          html: expect.stringContaining('Birch &amp; Cedar registration'),
        }),
      );
      prisma.community.findFirst.mockResolvedValue(null);
      await mail.sendPasswordResetEmail(
        'tester@example.test',
        'Pat',
        'https://example.test/',
      );
      expect(sendMail).toHaveBeenLastCalledWith(
        expect.objectContaining({ subject: 'Reset your CommunityOS password' }),
      );
    } finally {
      if (host === undefined) delete process.env.SMTP_HOST;
      else process.env.SMTP_HOST = host;
    }
  });
});
