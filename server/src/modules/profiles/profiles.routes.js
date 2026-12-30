import { Router } from 'express';
import { z } from 'zod';
import { User } from '../../models/User.js';
import { StudentProfile } from '../../models/StudentProfile.js';
import { TrainerProfile } from '../../models/TrainerProfile.js';
import { asyncHandler, AppError } from '../../utils/errors.js';
import { recordAudit } from '../../utils/audit.js';
import { requireAuth } from '../../middleware/auth.js';

const router = Router();

const candidateProfileSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name is required').max(120),
  phone: z.string().trim().regex(/^\d{10}$/, 'Phone number must be exactly 10 digits'),
  registrationNumber: z.string().trim().min(2, 'Registration number is required'),
  batch: z.string().trim().min(1, 'Batch is required'),
  courseCompletion: z.string().trim().min(1, 'Course completion status is required'),
  college: z.string().trim().min(2, 'College name is required'),
  location: z.string().trim().min(2, 'Location is required'),
  passedOutYear: z.string().trim().min(4, 'Year of passed out is required'),
  degree: z.string().trim().min(2, 'Degree is required'),
  specialization: z.string().trim().min(2, 'Specialization is required'),
});

const trainerProfileSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name is required').max(120),
  phone: z.string().trim().regex(/^\d{10}$/, 'Phone number must be exactly 10 digits'),
  college: z.string().trim().min(2, 'College name is required'),
  location: z.string().trim().min(2, 'Location is required'),
  passedOutYear: z.string().trim().min(4, 'Year of passed out is required'),
  degree: z.string().trim().min(2, 'Degree is required'),
  specialization: z.string().trim().min(2, 'Specialization is required'),
});

router.get(
  '/',
  requireAuth,
  asyncHandler(async (req, res) => {
    let profile = null;
    if (req.user.role === 'student') {
      profile = await StudentProfile.findOne({ userId: req.user._id }).lean();
    } else if (req.user.role === 'trainer') {
      const tp = await TrainerProfile.findOne({ userId: req.user._id }).lean();
      profile = tp ? { ...tp, location: tp.location || tp.city || '' } : null;
    }
    res.json({
      role: req.user.role,
      fullName: req.user.fullName,
      email: req.user.email,
      profile,
    });
  })
);

router.put(
  '/',
  requireAuth,
  asyncHandler(async (req, res) => {
    if (!['student', 'trainer'].includes(req.user.role)) {
      throw new AppError(400, 'Profile form is only for candidates', 'INVALID_ROLE');
    }

    const schema = req.user.role === 'trainer' ? trainerProfileSchema : candidateProfileSchema;
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      const first = parsed.error.issues[0];
      throw new AppError(400, first?.message || 'Profile validation failed', 'VALIDATION_ERROR', parsed.error.issues);
    }

    const data = parsed.data;

    // Enforce unique phone number across all students & trainers
    const [dupStudentPhone, dupTrainerPhone] = await Promise.all([
      StudentProfile.findOne({ userId: { $ne: req.user._id }, phone: data.phone }).lean(),
      TrainerProfile.findOne({ userId: { $ne: req.user._id }, phone: data.phone }).lean(),
    ]);
    if (dupStudentPhone || dupTrainerPhone) {
      throw new AppError(
        409,
        'This phone number is already registered with another account.',
        'PHONE_EXISTS'
      );
    }

    // Enforce unique registration number (case-insensitive) across students
    if (req.user.role === 'student' && data.registrationNumber) {
      const regEscaped = data.registrationNumber.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const dupReg = await StudentProfile.findOne({
        userId: { $ne: req.user._id },
        registrationNumber: { $regex: `^${regEscaped}$`, $options: 'i' },
      }).lean();
      if (dupReg) {
        throw new AppError(
          409,
          'This registration number is already registered with another student.',
          'REG_NUMBER_EXISTS'
        );
      }
    }

    await User.findByIdAndUpdate(req.user._id, {
      fullName: data.fullName,
      domain: data.specialization || data.domain || '',
      cohort: data.batch || '',
    });

    let savedProfile;
    if (req.user.role === 'student') {
      savedProfile = await StudentProfile.findOneAndUpdate(
        { userId: req.user._id },
        {
          userId: req.user._id,
          phone: data.phone,
          registrationNumber: data.registrationNumber,
          batch: data.batch,
          courseCompletion: data.courseCompletion,
          college: data.college,
          location: data.location,
          passedOutYear: data.passedOutYear,
          degree: data.degree,
          specialization: data.specialization,
          profileCompletedAt: new Date(),
        },
        { upsert: true, new: true }
      );
    } else {
      savedProfile = await TrainerProfile.findOneAndUpdate(
        { userId: req.user._id },
        {
          userId: req.user._id,
          phone: data.phone,
          college: data.college,
          location: data.location,
          city: data.location,
          passedOutYear: data.passedOutYear,
          degree: data.degree,
          specialization: data.specialization,
          domain: data.specialization,
          profileCompletedAt: new Date(),
        },
        { upsert: true, new: true }
      );
    }

    await recordAudit({
      actorId: req.user._id,
      action: 'PROFILE_SAVED',
      targetType: req.user.role === 'student' ? 'StudentProfile' : 'TrainerProfile',
      targetId: savedProfile._id,
      after: { specialization: data.specialization, batch: data.batch || '' },
      req,
    });

    res.json({
      message: 'Profile saved successfully',
      profile: savedProfile,
      profileCompleted: true,
    });
  })
);

export default router;
