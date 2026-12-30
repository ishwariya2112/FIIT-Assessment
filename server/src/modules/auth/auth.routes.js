import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { User } from '../../models/User.js';
import { SystemSetting } from '../../models/SystemSetting.js';
import { env } from '../../config/env.js';
import { asyncHandler, AppError } from '../../utils/errors.js';
import { recordAudit } from '../../utils/audit.js';
import { validate } from '../../middleware/validate.js';
import { authLimiter } from '../../middleware/rateLimit.js';
import {
  signToken,
  setAuthCookie,
  clearAuthCookie,
  getOnboardingState,
  requireAuth,
} from '../../middleware/auth.js';

const router = Router();

const registerSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name must be at least 2 characters').max(120),
  email: z.string().trim().email('Invalid email address').toLowerCase(),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .regex(/[A-Za-z]/, 'Password must contain at least one letter')
    .regex(/[0-9]/, 'Password must contain at least one number'),
  role: z.enum(['student', 'trainer'], { message: 'Role must be student or trainer' }).optional().default('student'),
});

const loginSchema = z.object({
  email: z.string().trim().email('Invalid email address').toLowerCase(),
  password: z.string().min(1, 'Password is required'),
});

router.post(
  '/register',
  authLimiter,
  validate(registerSchema),
  asyncHandler(async (req, res) => {
    const { fullName, email, password, role } = req.validated;

    const existing = await User.findOne({ email }).lean();
    if (existing) {
      throw new AppError(409, 'An account with this email already exists', 'EMAIL_EXISTS');
    }

    let status = 'ACTIVE';
    if (role === 'trainer') {
      const setting = await SystemSetting.findOne({ key: 'requireTrainerApproval' }).lean();
      const requireApproval = setting ? Boolean(setting.value) : env.requireTrainerApproval;
      if (requireApproval) {
        status = 'PENDING_APPROVAL';
      }
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await User.create({
      fullName,
      email,
      passwordHash,
      role,
      status,
    });

    await recordAudit({
      actorId: user._id,
      action: 'USER_REGISTERED',
      targetType: 'User',
      targetId: user._id,
      after: { email: user.email, role: user.role, status: user.status },
      req,
    });

    res.status(201).json({
      message:
        status === 'PENDING_APPROVAL'
          ? 'Registration successful. Your trainer account is pending admin approval.'
          : 'Registration successful. Please log in with your credentials.',
      user: {
        id: user._id,
        fullName: user.fullName,
        email: user.email,
        role: user.role,
        status: user.status,
      },
    });
  })
);

router.post(
  '/login',
  authLimiter,
  validate(loginSchema),
  asyncHandler(async (req, res) => {
    const { email, password } = req.validated;

    const user = await User.findOne({ email }).select('+passwordHash');
    if (!user) {
      throw new AppError(401, 'Invalid email or password', 'INVALID_CREDENTIALS');
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      await recordAudit({
        actorId: user._id,
        action: 'LOGIN_FAILED',
        targetType: 'User',
        targetId: user._id,
        reason: 'Invalid password',
        req,
      });
      throw new AppError(401, 'Invalid email or password', 'INVALID_CREDENTIALS');
    }

    if (user.status === 'INACTIVE') {
      throw new AppError(403, 'Account is deactivated. Contact administrator.', 'ACCOUNT_INACTIVE');
    }
    if (user.status === 'PENDING_APPROVAL') {
      throw new AppError(403, 'Trainer account is pending administrator approval.', 'PENDING_APPROVAL');
    }

    user.lastLoginAt = new Date();
    await user.save();

    const token = signToken(user);
    setAuthCookie(res, token);

    const onboarding = await getOnboardingState(user);

    await recordAudit({
      actorId: user._id,
      action: 'LOGIN_SUCCESS',
      targetType: 'User',
      targetId: user._id,
      req,
    });

    res.json({
      token,
      user: {
        id: user._id,
        fullName: user.fullName,
        email: user.email,
        role: user.role,
        adminLevel: user.adminLevel,
        status: user.status,
        cohort: user.cohort,
        domain: user.domain,
        accommodatedProctoring: user.accommodatedProctoring,
      },
      onboarding,
    });
  })
);

router.post(
  '/logout',
  asyncHandler(async (req, res) => {
    clearAuthCookie(res);
    res.json({ message: 'Logged out successfully' });
  })
);

router.get(
  '/me',
  requireAuth,
  asyncHandler(async (req, res) => {
    const onboarding = await getOnboardingState(req.user);
    res.json({
      user: {
        id: req.user._id,
        fullName: req.user.fullName,
        email: req.user.email,
        role: req.user.role,
        adminLevel: req.user.adminLevel,
        status: req.user.status,
        cohort: req.user.cohort,
        domain: req.user.domain,
        accommodatedProctoring: req.user.accommodatedProctoring,
      },
      onboarding,
    });
  })
);

export default router;
