import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { User } from '../models/User.js';
import { PolicyVersion } from '../models/PolicyVersion.js';
import { PolicyAcceptance } from '../models/PolicyAcceptance.js';
import { StudentProfile } from '../models/StudentProfile.js';
import { TrainerProfile } from '../models/TrainerProfile.js';
import { AppError } from '../utils/errors.js';

export function signToken(user) {
  return jwt.sign(
    { sub: user._id.toString(), role: user.role, adminLevel: user.adminLevel },
    env.jwtSecret,
    { expiresIn: env.jwtExpiresIn }
  );
}

export function setAuthCookie(res, token) {
  res.cookie(env.cookieName, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.nodeEnv === 'production',
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: '/',
  });
}

export function clearAuthCookie(res) {
  res.clearCookie(env.cookieName, {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.nodeEnv === 'production',
    path: '/',
  });
}

export async function getOnboardingState(user) {
  if (user.role === 'admin') {
    return { termsAccepted: true, profileCompleted: true, activePolicyVersion: null };
  }

  const activePolicy = await PolicyVersion.findOne({ active: true }).sort({ publishedAt: -1 }).lean();
  let termsAccepted = true;
  if (activePolicy) {
    const acceptance = await PolicyAcceptance.findOne({
      userId: user._id,
      policyVersionId: activePolicy._id,
    }).lean();
    termsAccepted = Boolean(acceptance);
  }

  let profileCompleted = false;
  if (user.role === 'student') {
    const sp = await StudentProfile.findOne({ userId: user._id }).lean();
    profileCompleted = Boolean(sp?.profileCompletedAt);
  } else if (user.role === 'trainer') {
    profileCompleted = true;
  }

  return {
    termsAccepted,
    profileCompleted,
    activePolicyVersion: activePolicy ? activePolicy.version : null,
  };
}

export async function requireAuth(req, res, next) {
  try {
    const bearerToken = req.headers.authorization?.startsWith('Bearer ')
      ? req.headers.authorization.slice(7)
      : null;
    const isStrictTabAuth = req.headers['x-tab-auth'] === '1';
    const token = isStrictTabAuth ? bearerToken : bearerToken || req.cookies?.[env.cookieName];

    if (!token) {
      return next(new AppError(401, 'Authentication required', 'UNAUTHORIZED'));
    }

    const payload = jwt.verify(token, env.jwtSecret);
    const user = await User.findById(payload.sub).lean();
    if (!user) {
      return next(new AppError(401, 'Invalid session', 'UNAUTHORIZED'));
    }
    if (user.status === 'INACTIVE') {
      return next(new AppError(403, 'Account is deactivated. Contact administrator.', 'ACCOUNT_INACTIVE'));
    }
    if (user.status === 'PENDING_APPROVAL') {
      return next(new AppError(403, 'Account is pending admin approval.', 'PENDING_APPROVAL'));
    }

    req.user = user;
    next();
  } catch (err) {
    next(new AppError(401, 'Invalid or expired session', 'UNAUTHORIZED'));
  }
}

export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return next(new AppError(403, 'Forbidden: insufficient role permissions', 'FORBIDDEN'));
    }
    next();
  };
}

export function requireAdminLevel(...levels) {
  return (req, res, next) => {
    if (!req.user || req.user.role !== 'admin') {
      return next(new AppError(403, 'Admin access required', 'FORBIDDEN'));
    }
    if (levels.length > 0 && !levels.includes(req.user.adminLevel)) {
      return next(new AppError(403, 'Insufficient admin level permissions', 'FORBIDDEN'));
    }
    next();
  };
}

export async function requireOnboarded(req, res, next) {
  try {
    if (req.user.role === 'admin') return next();
    const state = await getOnboardingState(req.user);
    if (!state.termsAccepted) {
      return next(new AppError(403, 'You must accept the current terms & code of conduct first.', 'TERMS_REQUIRED'));
    }
    if (!state.profileCompleted) {
      return next(new AppError(403, 'You must complete your profile before accessing assessments.', 'PROFILE_REQUIRED'));
    }
    next();
  } catch (err) {
    next(err);
  }
}
