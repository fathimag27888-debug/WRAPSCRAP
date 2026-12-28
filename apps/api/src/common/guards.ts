import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  SetMetadata,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import * as jwt from 'jsonwebtoken';
import type { UserRole } from '@wrapscrap/shared-types';
import { env } from '../config/env';

export interface AuthPayload {
  sub: string;
  role: UserRole;
  phone: string;
  cityCode: string;
}

export const ROLES_KEY = 'roles';
export const Roles = (...roles: UserRole[]) => SetMetadata(ROLES_KEY, roles);

@Injectable()
export class JwtAuthGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest();
    const header = req.headers?.authorization as string | undefined;
    if (!header?.startsWith('Bearer ')) {
      throw new UnauthorizedException('Bearer token required');
    }
    try {
      const token = header.slice(7).trim();
      req.user = jwt.verify(token, env.jwtAccessSecret) as AuthPayload;
      return true;
    } catch {
      throw new UnauthorizedException('Invalid or expired access token');
    }
  }
}

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredRoles = this.reflector.getAllAndOverride<UserRole[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!requiredRoles || requiredRoles.length === 0) return true;
    const { user } = context.switchToHttp().getRequest();
    if (!user || !requiredRoles.some((required) => roleSatisfies(user.role, required))) {
      throw new ForbiddenException('Insufficient role permissions');
    }
    return true;
  }
}

/**
 * Role hierarchy with legacy compatibility:
 * - Operational ADMIN endpoints accept ADMIN, SUPER_ADMIN and OPS_ADMIN.
 * - SUPER_ADMIN endpoints (credential management) accept SUPER_ADMIN and the legacy ADMIN role.
 */
export function roleSatisfies(userRole: string, required: UserRole): boolean {
  if (userRole === required) return true;
  if (required === 'ADMIN' || required === 'OPS_ADMIN') {
    return ['ADMIN', 'SUPER_ADMIN', 'OPS_ADMIN'].includes(userRole);
  }
  if (required === 'SUPER_ADMIN') return ['SUPER_ADMIN', 'ADMIN'].includes(userRole);
  return false;
}
