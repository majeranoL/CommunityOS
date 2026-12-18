import {
  CallHandler,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { Observable } from 'rxjs';

import { CommunityStatus } from '@prisma/client';

@Injectable()
export class SuspendedInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const req = context.switchToHttp().getRequest();
    const user = req.user as
      | {
          community?: {
            status: CommunityStatus;
            suspendedAt: Date | null;
            deletedAt: Date | null;
          } | null;
        }
      | undefined;

    // Only applies to authenticated, community-scoped requests.
    if (!user || !user.community) {
      return next.handle();
    }

    // Deleted communities are fully disabled — block everything.
    if (user.community.deletedAt) {
      throw new ForbiddenException(
        'This community has been removed and is no longer accessible.',
      );
    }

    // Not suspended → allow.
    if (user.community.status !== CommunityStatus.INACTIVE) {
      return next.handle();
    }

    const method = (req.method as string).toUpperCase();
    const rawPath: string = req.path ?? req.url ?? '/';

    const path = rawPath.startsWith('/api') ? rawPath : `/api${rawPath}`;

    if (this.isAllowed(method, path)) {
      return next.handle();
    }

    throw new ForbiddenException(
      'This community is inactive. Contact your HOA officer.',
    );
  }

  private isAllowed(method: string, path: string): boolean {
    // Session/login endpoints always allowed so users aren't locked out.
    if (path.startsWith('/api/auth/')) {
      return true;
    }

    // Billing data required to calculate and submit dues payments.
    if (
      method === 'GET' &&
      (path === '/api/payments/gateway-status' ||
        path === '/api/assessments' ||
        path === '/api/assessments/dues-tracker' ||
        path === '/api/billing-periods' ||
        path === '/api/charge-types' ||
        path === '/api/households/me' ||
        path === '/api/payments' ||
        path.match(/^\/api\/payments\/[0-9a-f-]{36}(\/receipt)?$/) ||
        path.match(/^\/api\/assessments\/[0-9a-f-]{36}$/) ||
        path.match(/^\/api\/billing-periods\/[0-9a-f-]{36}$/) ||
        path.match(/^\/api\/charge-types\/[0-9a-f-]{36}$/))
    ) {
      return true;
    }

    return method === 'POST' && path === '/api/payments/checkout';
  }
}
