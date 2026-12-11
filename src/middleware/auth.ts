import type { Request, Response, NextFunction } from 'express';
import type { DecodedIdToken } from 'firebase-admin/auth';
import { adminAuth } from '../lib/firebase-admin.ts';
import { upsertClinicUser } from '../db/queries.ts';
import type { ClinicUser, UserRole } from '../types/clinic.ts';

export interface AuthRequest extends Request {
  user?: DecodedIdToken;
  clinicUser?: ClinicUser;
}

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Unauthorized: Missing token' });
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({ error: 'Unauthorized: Empty token' });
    return;
  }

  try {
    const decoded = await adminAuth.verifyIdToken(token);
    req.user = decoded;

    const clinicUser = await upsertClinicUser({
      uid: decoded.uid,
      email: decoded.email ?? 'unknown@clinic.local',
      displayName: decoded.name ?? decoded.email?.split('@')[0] ?? 'Clinic Team Member',
      photoUrl: decoded.picture ?? null,
    });

    req.clinicUser = clinicUser;
    next();
  } catch (error) {
    console.error('Auth verification failed:', error);
    res.status(401).json({ error: 'Unauthorized: Invalid or expired session' });
  }
};

export const requireRole = (allowedRoles: UserRole[]) => {
  return (req: AuthRequest, res: Response, next: NextFunction): void => {
    if (!req.clinicUser) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }
    if (!allowedRoles.includes(req.clinicUser.role)) {
      res.status(403).json({
        error: `Forbidden: Requires one of roles [${allowedRoles.join(', ')}]. Current role: ${req.clinicUser.role}.`,
      });
      return;
    }
    next();
  };
};
