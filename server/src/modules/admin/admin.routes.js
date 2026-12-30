import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { User } from '../../models/User.js';
import { StudentProfile } from '../../models/StudentProfile.js';
import { TrainerProfile } from '../../models/TrainerProfile.js';
import { Assessment } from '../../models/Assessment.js';
import { Subject } from '../../models/Subject.js';
import { Question } from '../../models/Question.js';
import { Assignment } from '../../models/Assignment.js';
import { Attempt } from '../../models/Attempt.js';
import { AttemptHistory } from '../../models/AttemptHistory.js';
import { RetakeRequest } from '../../models/RetakeRequest.js';
import { Answer } from '../../models/Answer.js';
import { ProctoringEvent } from '../../models/ProctoringEvent.js';
import { AuditLog } from '../../models/AuditLog.js';
import { AdminNote } from '../../models/AdminNote.js';
import { PolicyVersion } from '../../models/PolicyVersion.js';
import { PolicyAcceptance } from '../../models/PolicyAcceptance.js';
import { SystemSetting } from '../../models/SystemSetting.js';
import { asyncHandler, AppError } from '../../utils/errors.js';
import { recordAudit } from '../../utils/audit.js';
import { requireAuth, requireRole, requireAdminLevel } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';

const router = Router();
router.use(requireAuth, requireRole('admin'));

// 1. Admin Overview KPIs & Analytics
router.get(
  '/dashboard',
  asyncHandler(async (req, res) => {
    const [
      totalUsers,
      studentsCount,
      trainersCount,
      publishedAssessments,
      studentAssessmentsCount,
      trainerAssessmentsCount,
      totalQuestions,
      allAttemptsForStats,
      recentAudits,
      recentUsers,
      allUsersForTrend,
    ] = await Promise.all([
      User.countDocuments({ role: { $in: ['student', 'trainer'] } }),
      User.countDocuments({ role: 'student' }),
      User.countDocuments({ role: 'trainer' }),
      Assessment.countDocuments({ status: 'PUBLISHED' }),
      Assessment.countDocuments({ allowedRoles: 'student' }),
      Assessment.countDocuments({ allowedRoles: { $all: ['trainer'], $nin: ['student'] } }),
      Question.countDocuments(),
      Attempt.find()
        .populate('userId', 'role')
        .select('roundNumber status userId startedAt createdAt')
        .lean(),
      AuditLog.find().sort({ timestamp: -1 }).limit(15).populate('actorId', 'fullName email role').lean(),
      User.find({ role: { $in: ['student', 'trainer'] } })
        .sort({ createdAt: -1 })
        .limit(5)
        .select('fullName email role cohort domain status createdAt')
        .lean(),
      User.find({ role: { $in: ['student', 'trainer'] } }).select('createdAt').lean(),
    ]);

    const mkCounter = () => ({ total: 0, student: 0, trainer: 0 });
    const bump = (c, role) => {
      c.total += 1;
      if (role === 'trainer') c.trainer += 1;
      else c.student += 1;
    };

    const round1Cleared = mkCounter();
    const round2Cleared = mkCounter();
    const round3Cleared = mkCounter();
    const notCleared = mkCounter();
    const reEntryBlocked = mkCounter();
    let inProgressAttempts = 0;
    let clearedAttempts = 0;

    for (const at of allAttemptsForStats) {
      if (!at.userId) continue; // Ignore orphaned attempts from deleted users
      const role = at.userId.role === 'trainer' ? 'trainer' : 'student';
      if (at.status === 'IN_PROGRESS') inProgressAttempts += 1;
      if (at.status === 'CLEARED') {
        clearedAttempts += 1;
        if ((at.roundNumber || 1) === 1) bump(round1Cleared, role);
        else if (at.roundNumber === 2) bump(round2Cleared, role);
        else if (at.roundNumber === 3) bump(round3Cleared, role);
      } else if (['NOT_CLEARED', 'TIME_EXPIRED'].includes(at.status)) {
        bump(notCleared, role);
      } else if (at.status === 'DISQUALIFIED') {
        bump(reEntryBlocked, role);
      }
    }

    // Build last 6 months trend: Registrations vs Attempts Taken
    const now = new Date();
    const months = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${d.getMonth()}`;
      const label = d.toLocaleString('en-US', { month: 'short' });
      months.push({ key, label, year: d.getFullYear(), registrations: 0, attemptsStarted: 0 });
    }
    const monthMap = new Map(months.map((m) => [m.key, m]));
    for (const u of allUsersForTrend) {
      const d = new Date(u.createdAt);
      const m = monthMap.get(`${d.getFullYear()}-${d.getMonth()}`);
      if (m) m.registrations += 1;
    }
    for (const a of allAttemptsForStats) {
      const d = new Date(a.startedAt || a.createdAt);
      const m = monthMap.get(`${d.getFullYear()}-${d.getMonth()}`);
      if (m) m.attemptsStarted += 1;
    }

    res.json({
      kpis: {
        totalUsers,
        studentsCount,
        trainersCount,
        activeAssessments: publishedAssessments,
        totalQuestions,
        attemptsInProgress: inProgressAttempts,
        clearedAttempts,
        notClearedAttempts: notCleared.total,
        disqualifiedAttempts: reEntryBlocked.total,
        round1Cleared,
        round2Cleared,
        round3Cleared,
        notCleared,
        reEntryBlocked,
      },
      assessmentCounts: {
        student: studentAssessmentsCount,
        trainer: trainerAssessmentsCount,
        total: studentAssessmentsCount + trainerAssessmentsCount,
      },
      monthlyActivity: months,
      recentUsers,
      recentActivity: recentAudits,
    });
  })
);

// 2. User Management
router.get(
  '/users',
  asyncHandler(async (req, res) => {
    const { role, status, search } = req.query;
    const filter = {};
    if (role) filter.role = role;
    if (status) filter.status = status;
    if (search) {
      filter.$or = [
        { fullName: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } },
        { domain: { $regex: search, $options: 'i' } },
        { cohort: { $regex: search, $options: 'i' } },
      ];
    }

    const users = await User.find(filter).sort({ createdAt: -1 }).limit(200).lean();
    const userIds = users.map((u) => u._id);
    const [studentProfiles, trainerProfiles] = await Promise.all([
      StudentProfile.find({ userId: { $in: userIds } }).select('userId phone location batch').lean(),
      TrainerProfile.find({ userId: { $in: userIds } }).select('userId phone branch location city skills domain').lean(),
    ]);

    const spMap = new Map(studentProfiles.map((p) => [p.userId.toString(), p]));
    const tpMap = new Map(trainerProfiles.map((p) => [p.userId.toString(), p]));

    const enrichedUsers = users.map((u) => {
      const sp = spMap.get(u._id.toString());
      const tp = tpMap.get(u._id.toString());
      return {
        ...u,
        phone: sp?.phone || tp?.phone || '',
        location: sp?.location || tp?.branch || tp?.location || tp?.city || '',
        branch: tp?.branch || tp?.location || tp?.city || '',
        skills: tp?.skills || [],
      };
    });

    res.json({ users: enrichedUsers });
  })
);

router.get(
  '/users/:id',
  asyncHandler(async (req, res) => {
    const user = await User.findById(req.params.id).lean();
    if (!user) throw new AppError(404, 'User not found', 'USER_NOT_FOUND');

    let profile = null;
    if (user.role === 'student') {
      profile = await StudentProfile.findOne({ userId: user._id }).lean();
    } else if (user.role === 'trainer') {
      profile = await TrainerProfile.findOne({ userId: user._id }).lean();
    }
    const [acceptances, userAttempts] = await Promise.all([
      PolicyAcceptance.find({ userId: user._id }).sort({ acceptedAt: -1 }).lean(),
      Attempt.find({ userId: user._id })
        .sort({ startedAt: 1 })
        .populate('assessmentId', 'title')
        .populate('subjectId', 'name')
        .lean(),
    ]);

    const clearedRoundsCount = userAttempts.filter((a) => a.status === 'CLEARED').length;

    res.json({ user, profile, acceptances, attempts: userAttempts, clearedRoundsCount });
  })
);

router.patch(
  '/users/:id',
  requireAdminLevel('SUPER_ADMIN', 'ASSESSMENT_ADMIN'),
  asyncHandler(async (req, res) => {
    const user = await User.findById(req.params.id);
    if (!user) throw new AppError(404, 'User not found', 'USER_NOT_FOUND');

    const before = {
      status: user.status,
      role: user.role,
      adminLevel: user.adminLevel,
      cohort: user.cohort,
      domain: user.domain,
      accommodatedProctoring: user.accommodatedProctoring,
    };

    const { fullName, status, cohort, domain, accommodatedProctoring, adminLevel, phone, branch, skills } = req.body;
    if (adminLevel !== undefined && req.user.adminLevel !== 'SUPER_ADMIN') {
      throw new AppError(403, 'Only Super Admin can change admin levels', 'FORBIDDEN');
    }
    if (fullName !== undefined) user.fullName = String(fullName).trim();
    if (status) user.status = status;
    if (cohort !== undefined) user.cohort = cohort;
    if (domain !== undefined) user.domain = domain;
    if (accommodatedProctoring !== undefined) user.accommodatedProctoring = Boolean(accommodatedProctoring);
    if (adminLevel !== undefined && user.role === 'admin') user.adminLevel = adminLevel;

    await user.save();

    if (user.role === 'trainer' && (phone !== undefined || branch !== undefined || skills !== undefined || domain !== undefined)) {
      const tpUpdate = {};
      if (phone !== undefined) {
        const cleanPhone = String(phone).trim();
        if (cleanPhone) {
          const [dupSP, dupTP] = await Promise.all([
            StudentProfile.findOne({ userId: { $ne: user._id }, phone: cleanPhone }).lean(),
            TrainerProfile.findOne({ userId: { $ne: user._id }, phone: cleanPhone }).lean(),
          ]);
          if (dupSP || dupTP) {
            throw new AppError(
              409,
              'This phone number is already registered with another account.',
              'PHONE_EXISTS'
            );
          }
        }
        tpUpdate.phone = cleanPhone;
      }
      if (branch !== undefined) {
        tpUpdate.branch = String(branch).trim();
        tpUpdate.location = String(branch).trim();
      }
      if (domain !== undefined) {
        tpUpdate.domain = String(domain).trim();
        tpUpdate.specialization = String(domain).trim();
      }
      if (skills !== undefined) {
        tpUpdate.skills = Array.isArray(skills)
          ? skills.map((s) => String(s).trim()).filter(Boolean)
          : String(skills).split(',').map((s) => s.trim()).filter(Boolean);
      }
      await TrainerProfile.findOneAndUpdate(
        { userId: user._id },
        { $set: tpUpdate, $setOnInsert: { userId: user._id, profileCompletedAt: new Date() } },
        { upsert: true }
      );
    }

    await recordAudit({
      actorId: req.user._id,
      action: 'USER_UPDATED',
      targetType: 'User',
      targetId: user._id,
      before,
      after: {
        fullName: user.fullName,
        status: user.status,
        cohort: user.cohort,
        domain: user.domain,
        accommodatedProctoring: user.accommodatedProctoring,
        adminLevel: user.adminLevel,
      },
      req,
    });

    res.json({ user });
  })
);

const createTrainerSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name is required'),
  email: z.string().trim().email('Valid email is required').toLowerCase(),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  domain: z.string().trim().min(1, 'Domain is required'),
  skills: z.string().trim().optional().default(''),
  phone: z.string().trim().regex(/^\d{10}$/, 'Mobile number must be exactly 10 digits'),
  branch: z.string().trim().min(1, 'Branch is required'),
});

router.post(
  '/users/trainer',
  requireAdminLevel('SUPER_ADMIN', 'ASSESSMENT_ADMIN'),
  validate(createTrainerSchema),
  asyncHandler(async (req, res) => {
    const { fullName, email, password, domain, skills, phone, branch } = req.validated;
    const existing = await User.findOne({ email }).lean();
    if (existing) throw new AppError(409, 'Email already exists', 'EMAIL_EXISTS');

    const [dupSP, dupTP] = await Promise.all([
      StudentProfile.findOne({ phone }).lean(),
      TrainerProfile.findOne({ phone }).lean(),
    ]);
    if (dupSP || dupTP) {
      throw new AppError(409, 'This phone number is already registered with another account.', 'PHONE_EXISTS');
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const trainer = await User.create({
      fullName,
      email,
      passwordHash,
      role: 'trainer',
      status: 'ACTIVE',
      domain,
      emailVerifiedAt: new Date(),
    });

    const skillsArr = skills
      ? skills.split(',').map((s) => s.trim()).filter(Boolean)
      : [];

    await TrainerProfile.findOneAndUpdate(
      { userId: trainer._id },
      {
        $set: {
          userId: trainer._id,
          phone,
          branch,
          location: branch,
          organization: 'FIIT',
          specialization: domain,
          domain,
          skills: skillsArr,
          profileCompletedAt: new Date(),
        },
      },
      { upsert: true }
    );

    await recordAudit({
      actorId: req.user._id,
      action: 'TRAINER_CREATED',
      targetType: 'User',
      targetId: trainer._id,
      after: { email, domain, phone, branch, skills: skillsArr },
      req,
    });

    res.status(201).json({
      user: {
        _id: trainer._id,
        fullName: trainer.fullName,
        email: trainer.email,
        role: trainer.role,
        status: trainer.status,
        domain: trainer.domain,
        phone,
        branch,
        location: branch,
        skills: skillsArr,
      },
    });
  })
);

router.delete(
  '/users/:id',
  requireAdminLevel('SUPER_ADMIN', 'ASSESSMENT_ADMIN'),
  asyncHandler(async (req, res) => {
    const user = await User.findById(req.params.id);
    if (!user) throw new AppError(404, 'User not found', 'USER_NOT_FOUND');
    if (user.role === 'admin') {
      throw new AppError(403, 'Cannot delete admin accounts here', 'FORBIDDEN');
    }

    const userAttempts = await Attempt.find({ userId: user._id }).select('_id').lean();
    const attemptIds = userAttempts.map((a) => a._id);

    await Promise.all([
      StudentProfile.deleteOne({ userId: user._id }),
      TrainerProfile.deleteOne({ userId: user._id }),
      Assignment.deleteMany({ userId: user._id }),
      RetakeRequest.deleteMany({ userId: user._id }),
      AttemptHistory.deleteMany({ userId: user._id }),
      PolicyAcceptance.deleteMany({ userId: user._id }),
      attemptIds.length > 0 ? Answer.deleteMany({ attemptId: { $in: attemptIds } }) : Promise.resolve(),
      attemptIds.length > 0 ? ProctoringEvent.deleteMany({ attemptId: { $in: attemptIds } }) : Promise.resolve(),
      attemptIds.length > 0 ? AdminNote.deleteMany({ attemptId: { $in: attemptIds } }) : Promise.resolve(),
      Attempt.deleteMany({ userId: user._id }),
      User.deleteOne({ _id: user._id }),
    ]);

    await recordAudit({
      actorId: req.user._id,
      action: 'USER_DELETED',
      targetType: 'User',
      targetId: user._id,
      before: { email: user.email, role: user.role },
      req,
    });

    res.json({ message: 'User deleted successfully' });
  })
);

const createAdminSchema = z.object({
  fullName: z.string().trim().min(2),
  email: z.string().trim().email().toLowerCase(),
  password: z.string().min(8),
  adminLevel: z.enum(['SUPER_ADMIN', 'ASSESSMENT_ADMIN', 'REVIEWER']),
});

router.post(
  '/users/admin',
  requireAdminLevel('SUPER_ADMIN'),
  validate(createAdminSchema),
  asyncHandler(async (req, res) => {
    const { fullName, email, password, adminLevel } = req.validated;
    const existing = await User.findOne({ email }).lean();
    if (existing) throw new AppError(409, 'Email already exists', 'EMAIL_EXISTS');

    const passwordHash = await bcrypt.hash(password, 10);
    const adminUser = await User.create({
      fullName,
      email,
      passwordHash,
      role: 'admin',
      adminLevel,
      status: 'ACTIVE',
    });

    await recordAudit({
      actorId: req.user._id,
      action: 'ADMIN_CREATED',
      targetType: 'User',
      targetId: adminUser._id,
      after: { email, adminLevel },
      req,
    });

    res.status(201).json({
      user: {
        id: adminUser._id,
        fullName: adminUser.fullName,
        email: adminUser.email,
        role: adminUser.role,
        adminLevel: adminUser.adminLevel,
      },
    });
  })
);

// 3. Assessment Management
router.get(
  '/assessments',
  asyncHandler(async (req, res) => {
    const assessments = await Assessment.find().sort({ createdAt: -1 }).lean();
    const counts = await Question.aggregate([
      { $group: { _id: '$assessmentId', count: { $sum: 1 }, totalMarks: { $sum: '$marks' } } },
    ]);
    const countMap = new Map(counts.map((c) => [c._id.toString(), c]));
    const enriched = assessments.map((a) => ({
      ...a,
      actualQuestionCount: countMap.get(a._id.toString())?.count || 0,
      actualTotalMarks: countMap.get(a._id.toString())?.totalMarks || 0,
    }));
    res.json({ assessments: enriched });
  })
);

router.post(
  '/assessments',
  requireAdminLevel('SUPER_ADMIN', 'ASSESSMENT_ADMIN'),
  asyncHandler(async (req, res) => {
    const title = req.body?.title?.trim();
    if (!title) throw new AppError(400, 'Assessment title is required', 'VALIDATION_ERROR');
    const allowedRoles =
      Array.isArray(req.body.allowedRoles) && req.body.allowedRoles.length > 0
        ? req.body.allowedRoles.filter((r) => ['student', 'trainer'].includes(r))
        : ['student', 'trainer'];
    const assessment = await Assessment.create({
      title,
      type: req.body.type || 'MIXED',
      allowedRoles: allowedRoles.length > 0 ? allowedRoles : ['student', 'trainer'],
      domain: req.body.domain || 'General',
      durationMinutes: Number(req.body.durationMinutes) || 60,
      passRule: req.body.passRule || { type: 'PERCENTAGE', value: 60 },
      status: req.body.status || 'PUBLISHED',
      createdBy: req.user._id,
    });

    await recordAudit({
      actorId: req.user._id,
      action: 'ASSESSMENT_CREATED',
      targetType: 'Assessment',
      targetId: assessment._id,
      after: { title: assessment.title, status: assessment.status },
      req,
    });

    res.status(201).json({ assessment });
  })
);

router.put(
  '/assessments/:id',
  requireAdminLevel('SUPER_ADMIN', 'ASSESSMENT_ADMIN'),
  asyncHandler(async (req, res) => {
    const existing = await Assessment.findById(req.params.id).lean();
    if (!existing) throw new AppError(404, 'Assessment not found', 'ASSESSMENT_NOT_FOUND');

    const updated = await Assessment.findByIdAndUpdate(req.params.id, req.body, { new: true });

    await recordAudit({
      actorId: req.user._id,
      action: 'ASSESSMENT_UPDATED',
      targetType: 'Assessment',
      targetId: updated._id,
      before: { title: existing.title, status: existing.status },
      after: { title: updated.title, status: updated.status },
      req,
    });

    res.json({ assessment: updated });
  })
);

router.delete(
  '/assessments/:id',
  requireAdminLevel('SUPER_ADMIN', 'ASSESSMENT_ADMIN'),
  asyncHandler(async (req, res) => {
    const existing = await Assessment.findById(req.params.id);
    if (!existing) throw new AppError(404, 'Assessment not found', 'ASSESSMENT_NOT_FOUND');

    await Promise.all([
      Subject.deleteMany({ assessmentId: existing._id }),
      Question.deleteMany({ assessmentId: existing._id }),
      Assignment.deleteMany({ assessmentId: existing._id }),
      Assessment.deleteOne({ _id: existing._id }),
    ]);

    await recordAudit({
      actorId: req.user._id,
      action: 'ASSESSMENT_DELETED',
      targetType: 'Assessment',
      targetId: existing._id,
      before: { title: existing.title },
      req,
    });

    res.json({ message: 'Assessment and its subjects/questions deleted' });
  })
);

// 3.5 Subjects Management (inside Assessments)
router.get(
  '/subjects',
  asyncHandler(async (req, res) => {
    const filter = {};
    if (req.query.assessmentId) filter.assessmentId = req.query.assessmentId;
    const subjects = await Subject.find(filter)
      .sort({ createdAt: -1 })
      .populate('assessmentId', 'title')
      .lean();
    res.json({ subjects });
  })
);

router.post(
  '/subjects',
  requireAdminLevel('SUPER_ADMIN', 'ASSESSMENT_ADMIN'),
  asyncHandler(async (req, res) => {
    const { assessmentId, name, description, roundDurations, roundPassMarks, roundQuestionCounts } = req.body;
    if (!assessmentId || !name?.trim()) {
      throw new AppError(400, 'Assessment and subject name are required', 'VALIDATION_ERROR');
    }
    const existing = await Subject.findOne({ assessmentId, name: name.trim() }).lean();
    if (existing) {
      throw new AppError(409, 'Subject already exists in this assessment', 'SUBJECT_EXISTS');
    }
    const clampPass = (v) => {
      const n = Number(v);
      return Number.isFinite(n) ? Math.max(0, n) : 0;
    };
    const clampQCount = (v) => {
      const n = Number(v);
      return Number.isFinite(n) ? Math.max(0, Math.floor(n)) : 0;
    };
    const subject = await Subject.create({
      assessmentId,
      name: name.trim(),
      description: description?.trim() || '',
      roundDurations: {
        round1: Number(roundDurations?.round1) || 20,
        round2: Number(roundDurations?.round2) || 20,
        round3: Number(roundDurations?.round3) || 30,
      },
      roundPassMarks: {
        round1: clampPass(roundPassMarks?.round1),
        round2: clampPass(roundPassMarks?.round2),
        round3: clampPass(roundPassMarks?.round3),
      },
      roundQuestionCounts: {
        round1: clampQCount(roundQuestionCounts?.round1),
        round2: clampQCount(roundQuestionCounts?.round2),
        round3: clampQCount(roundQuestionCounts?.round3),
      },
      createdBy: req.user._id,
    });
    await recordAudit({
      actorId: req.user._id,
      action: 'SUBJECT_CREATED',
      targetType: 'Subject',
      targetId: subject._id,
      after: {
        assessmentId,
        name: subject.name,
        roundDurations: subject.roundDurations,
        roundPassMarks: subject.roundPassMarks,
        roundQuestionCounts: subject.roundQuestionCounts,
      },
      req,
    });
    res.status(201).json({ subject });
  })
);

router.patch(
  '/subjects/:id',
  requireAdminLevel('SUPER_ADMIN', 'ASSESSMENT_ADMIN'),
  asyncHandler(async (req, res) => {
    const { roundDurations, roundPassMarks, roundQuestionCounts, name } = req.body;
    const update = {};
    if (name?.trim()) update.name = name.trim();
    if (roundDurations) {
      update.roundDurations = {
        round1: Math.max(1, Number(roundDurations.round1) || 20),
        round2: Math.max(1, Number(roundDurations.round2) || 20),
        round3: Math.max(1, Number(roundDurations.round3) || 30),
      };
    }
    if (roundPassMarks) {
      const clampPass = (v) => {
        const n = Number(v);
        return Number.isFinite(n) ? Math.max(0, n) : 0;
      };
      update.roundPassMarks = {
        round1: clampPass(roundPassMarks.round1),
        round2: clampPass(roundPassMarks.round2),
        round3: clampPass(roundPassMarks.round3),
      };
    }
    if (roundQuestionCounts) {
      const clampQCount = (v) => {
        const n = Number(v);
        return Number.isFinite(n) ? Math.max(0, Math.floor(n)) : 0;
      };
      update.roundQuestionCounts = {
        round1: clampQCount(roundQuestionCounts.round1),
        round2: clampQCount(roundQuestionCounts.round2),
        round3: clampQCount(roundQuestionCounts.round3),
      };
    }
    const subject = await Subject.findByIdAndUpdate(req.params.id, { $set: update }, { new: true });
    if (!subject) throw new AppError(404, 'Subject not found', 'SUBJECT_NOT_FOUND');
    res.json({ subject });
  })
);

router.delete(
  '/subjects/:id',
  requireAdminLevel('SUPER_ADMIN', 'ASSESSMENT_ADMIN'),
  asyncHandler(async (req, res) => {
    const subject = await Subject.findByIdAndDelete(req.params.id);
    if (!subject) throw new AppError(404, 'Subject not found', 'SUBJECT_NOT_FOUND');
    res.json({ message: 'Subject deleted' });
  })
);

// 4. Question Bank
router.get(
  '/questions',
  asyncHandler(async (req, res) => {
    const filter = {};
    if (req.query.assessmentId) filter.assessmentId = req.query.assessmentId;
    if (req.query.subjectId) filter.subjectId = req.query.subjectId;
    if (req.query.type) filter.type = req.query.type;
    if (req.query.domain) filter.domain = req.query.domain;

    const questions = await Question.find(filter)
      .sort({ assessmentId: 1, subjectId: 1, createdAt: 1 })
      .populate('assessmentId', 'title')
      .populate('subjectId', 'name')
      .lean();
    res.json({ questions });
  })
);

router.post(
  '/questions',
  requireAdminLevel('SUPER_ADMIN', 'ASSESSMENT_ADMIN'),
  asyncHandler(async (req, res) => {
    const promptNorm = String(req.body.prompt || '').trim();
    if (!promptNorm) throw new AppError(400, 'Question prompt is required', 'VALIDATION_ERROR');

    const dup = await Question.findOne({
      assessmentId: req.body.assessmentId,
      subjectId: req.body.subjectId || null,
      roundNumber: Number(req.body.roundNumber) || 1,
      prompt: { $regex: `^${promptNorm.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, $options: 'i' },
    }).lean();
    if (dup) {
      throw new AppError(409, 'This question already exists in this round', 'DUPLICATE_QUESTION');
    }

    const kwRaw = req.body.keywords;
    const keywords = Array.isArray(kwRaw)
      ? kwRaw.map((k) => String(k).trim()).filter(Boolean)
      : typeof kwRaw === 'string'
      ? kwRaw.split(',').map((k) => k.trim()).filter(Boolean)
      : [];

    const question = await Question.create({ ...req.body, prompt: promptNorm, keywords });
    const count = await Question.countDocuments({ assessmentId: question.assessmentId });
    await Assessment.findByIdAndUpdate(question.assessmentId, { questionCount: count });

    await recordAudit({
      actorId: req.user._id,
      action: 'QUESTION_CREATED',
      targetType: 'Question',
      targetId: question._id,
      after: { assessmentId: question.assessmentId, type: question.type },
      req,
    });

    res.status(201).json({ question });
  })
);

router.post(
  '/questions/bulk',
  requireAdminLevel('SUPER_ADMIN', 'ASSESSMENT_ADMIN'),
  asyncHandler(async (req, res) => {
    const { assessmentId, subjectId, roundNumber, questions } = req.body;
    if (!assessmentId || !subjectId || !Array.isArray(questions) || questions.length === 0) {
      throw new AppError(400, 'Assessment, subject, and at least one question are required', 'VALIDATION_ERROR');
    }

    const roundNum = Number(roundNumber) || 1;
    const qType = roundNum === 1 ? 'MCQ' : roundNum === 2 ? 'SUBJECTIVE' : 'CODING';
    const asmtDoc = await Assessment.findById(assessmentId).select('allowedRoles').lean();
    const isTrainerTrack =
      Array.isArray(asmtDoc?.allowedRoles) &&
      asmtDoc.allowedRoles.includes('trainer') &&
      !asmtDoc.allowedRoles.includes('student');

    const existingQuestions = await Question.find({
      assessmentId,
      subjectId,
      roundNumber: roundNum,
    })
      .select('prompt')
      .lean();
    const seenPrompts = new Set(existingQuestions.map((q) => q.prompt.trim().toLowerCase()));

    const docs = [];
    let skippedCount = 0;

    const normalizeRow = (raw) => {
      const norm = {};
      for (const [k, v] of Object.entries(raw || {})) {
        const cleanKey = String(k).trim().toLowerCase().replace(/[\s_-]+/g, '');
        norm[cleanKey] = v;
      }
      return {
        title: raw.title ?? norm.title ?? norm.problemtitle ?? '',
        prompt: raw.prompt ?? norm.prompt ?? norm.question ?? norm.questiontext ?? '',
        questionSubType: raw.questionSubType ?? raw.type ?? norm.questionsubtype ?? norm.type ?? '',
        optA: raw.optA ?? norm.opta ?? norm.optiona ?? norm.a ?? '',
        optB: raw.optB ?? norm.optb ?? norm.optionb ?? norm.b ?? '',
        optC: raw.optC ?? norm.optc ?? norm.optionc ?? norm.c ?? '',
        optD: raw.optD ?? norm.optd ?? norm.optiond ?? norm.d ?? '',
        correctAnswer: raw.correctAnswer ?? norm.correctanswer ?? norm.correct ?? norm.answer ?? 'A',
        marks: raw.marks ?? norm.marks ?? norm.mark ?? norm.score ?? 1,
        subjectiveGuideline: raw.subjectiveGuideline ?? norm.subjectiveguideline ?? norm.guideline ?? '',
        keywords: raw.keywords ?? norm.keywords ?? norm.keyword ?? '',
        language: raw.language ?? norm.language ?? 'javascript',
        programMode: raw.programMode ?? norm.programmode ?? norm.mode ?? norm.type ?? 'WRITE',
        starterCode: raw.starterCode ?? norm.startercode ?? norm.buggycode ?? '',
        starterCodeJs: raw.starterCodeJs ?? norm.startercodejs ?? norm.js ?? norm.javascript ?? '',
        starterCodePython: raw.starterCodePython ?? norm.startercodepython ?? norm.python ?? norm.py ?? '',
        starterCodeJava: raw.starterCodeJava ?? norm.startercodejava ?? norm.java ?? '',
        starterCodeC: raw.starterCodeC ?? norm.startercodec ?? norm.c ?? '',
        starterCodeCpp: raw.starterCodeCpp ?? norm.startercodecpp ?? norm.cpp ?? norm['c++'] ?? '',
        constraints: raw.constraints ?? norm.constraints ?? '',
        sampleInput: raw.sampleInput ?? norm.sampleinput ?? '',
        sampleOutput: raw.sampleOutput ?? norm.sampleoutput ?? '',
      };
    };

    for (let idx = 0; idx < questions.length; idx++) {
      const rawRow = questions[idx] || {};
      const hasAnyValue = Object.values(rawRow).some((v) => String(v ?? '').trim() !== '');
      if (!hasAnyValue) continue;

      const q = normalizeRow(rawRow);
      const rowNum = idx + 2; // Excel row number (1-indexed + header)
      const promptText = q.prompt ? String(q.prompt).trim() : '';
      if (!promptText) {
        throw new AppError(
          400,
          `Row ${rowNum}: Question prompt is required. All fields must be filled in Excel before uploading.`,
          'VALIDATION_ERROR'
        );
      }

      const marksNum = Number(q.marks);
      if (!Number.isFinite(marksNum) || marksNum <= 0) {
        throw new AppError(
          400,
          `Row ${rowNum}: Valid marks (> 0) is required. All fields must be filled in Excel before uploading.`,
          'VALIDATION_ERROR'
        );
      }

      const key = promptText.toLowerCase();
      if (seenPrompts.has(key)) {
        skippedCount += 1;
        continue;
      }
      seenPrompts.add(key);

      const doc = {
        assessmentId,
        subjectId,
        roundNumber: roundNum,
        type: qType,
        title: String(q.title || '').trim(),
        prompt: promptText,
        marks: marksNum,
      };
      if (qType === 'MCQ') {
        const optA = String(q.optA ?? '').trim();
        const optB = String(q.optB ?? '').trim();
        const optC = String(q.optC ?? '').trim();
        const optD = String(q.optD ?? '').trim();
        const corr = String(q.correctAnswer ?? '').trim().toUpperCase();

        if (!optA || !optB || !optC || !optD || !['A', 'B', 'C', 'D'].includes(corr)) {
          throw new AppError(
            400,
            `Row ${rowNum} ("${promptText.slice(0, 35)}"): All 4 options (optA, optB, optC, optD) and correctAnswer (A/B/C/D) must be filled in Excel.`,
            'VALIDATION_ERROR'
          );
        }

        doc.options = [
          { id: 'A', text: optA },
          { id: 'B', text: optB },
          { id: 'C', text: optC },
          { id: 'D', text: optD },
        ];
        doc.correctAnswer = corr;
      } else if (qType === 'SUBJECTIVE') {
        if (isTrainerTrack) {
          const subType = String(q.questionSubType || '').trim().toUpperCase();
          if (!['NORMAL', 'SCENARIO', 'CODING'].includes(subType)) {
            throw new AppError(
              400,
              `Row ${rowNum} ("${promptText.slice(0, 35)}"): type must be NORMAL, SCENARIO, or CODING.`,
              'VALIDATION_ERROR'
            );
          }
          doc.questionSubType = subType;
        }
        doc.subjectiveGuideline = String(q.subjectiveGuideline ?? '').trim();
        doc.keywords = Array.isArray(q.keywords)
          ? q.keywords.map((k) => String(k).trim()).filter(Boolean)
          : String(q.keywords || '')
              .split(',')
              .map((k) => k.trim())
              .filter(Boolean);
      } else if (qType === 'CODING') {
        const titleStr = String(q.title ?? '').trim();
        const modeVal = String(q.programMode ?? '').trim().toUpperCase();
        const jsCode = String(q.starterCodeJs ?? '').trim() ? String(q.starterCodeJs) : '';
        const pyCode = String(q.starterCodePython ?? '').trim() ? String(q.starterCodePython) : '';
        const javaCode = String(q.starterCodeJava ?? '').trim() ? String(q.starterCodeJava) : '';
        const cCode = String(q.starterCodeC ?? '').trim() ? String(q.starterCodeC) : '';
        const cppCode = String(q.starterCodeCpp ?? '').trim() ? String(q.starterCodeCpp) : '';
        const starterStr = String(q.starterCode ?? '') || jsCode || pyCode || javaCode || cCode || cppCode;
        const sampleOut = String(q.sampleOutput ?? '').trim();
        if (!titleStr || !['WRITE', 'DEBUG'].includes(modeVal) || !sampleOut) {
          throw new AppError(
            400,
            `Row ${rowNum}: title, programMode (WRITE or DEBUG), and sampleOutput must be filled in Excel.`,
            'VALIDATION_ERROR'
          );
        }
        if (modeVal === 'DEBUG' && !starterStr.trim()) {
          throw new AppError(
            400,
            `Row ${rowNum} ("${titleStr}"): At least one language starter/buggy code (starterCodeJs, starterCodePython, starterCodeJava, starterCodeC, or starterCodeCpp) is required for DEBUG questions.`,
            'VALIDATION_ERROR'
          );
        }
        doc.codingConfig = {
          mode: modeVal,
          language: String(q.language || 'javascript').trim().toLowerCase(),
          starterCode: starterStr,
          starterCodes: {
            javascript: jsCode,
            python: pyCode,
            java: javaCode,
            c: cCode,
            cpp: cppCode,
          },
          constraints: String(q.constraints || ''),
          sampleTests: [{ input: String(q.sampleInput ?? ''), expectedOutput: sampleOut }],
        };
      }
      docs.push(doc);
    }

    let inserted = [];
    if (docs.length > 0) {
      inserted = await Question.insertMany(docs);
      const count = await Question.countDocuments({ assessmentId });
      await Assessment.findByIdAndUpdate(assessmentId, { questionCount: count });

      await recordAudit({
        actorId: req.user._id,
        action: 'QUESTIONS_BULK_UPLOADED',
        targetType: 'Subject',
        targetId: subjectId,
        after: { roundNumber: roundNum, count: inserted.length, skippedCount },
        req,
      });
    }

    res.status(201).json({ insertedCount: inserted.length, skippedCount, questions: inserted });
  })
);

router.put(
  '/questions/:id',
  requireAdminLevel('SUPER_ADMIN', 'ASSESSMENT_ADMIN'),
  asyncHandler(async (req, res) => {
    const updateBody = { ...req.body };
    if (updateBody.keywords !== undefined) {
      updateBody.keywords = Array.isArray(updateBody.keywords)
        ? updateBody.keywords.map((k) => String(k).trim()).filter(Boolean)
        : String(updateBody.keywords || '')
            .split(',')
            .map((k) => k.trim())
            .filter(Boolean);
    }
    const question = await Question.findByIdAndUpdate(req.params.id, updateBody, { new: true });
    if (!question) throw new AppError(404, 'Question not found', 'QUESTION_NOT_FOUND');
    res.json({ question });
  })
);

router.delete(
  '/questions/:id',
  requireAdminLevel('SUPER_ADMIN', 'ASSESSMENT_ADMIN'),
  asyncHandler(async (req, res) => {
    const question = await Question.findByIdAndDelete(req.params.id);
    if (!question) throw new AppError(404, 'Question not found', 'QUESTION_NOT_FOUND');
    const count = await Question.countDocuments({ assessmentId: question.assessmentId });
    await Assessment.findByIdAndUpdate(question.assessmentId, { questionCount: count });
    res.json({ message: 'Question deleted' });
  })
);

router.delete(
  '/subjects/:subjectId/rounds/:roundNumber/questions',
  requireAdminLevel('SUPER_ADMIN', 'ASSESSMENT_ADMIN'),
  asyncHandler(async (req, res) => {
    const roundNum = Number(req.params.roundNumber);
    const subj = await Subject.findById(req.params.subjectId).lean();
    if (!subj) throw new AppError(404, 'Subject not found', 'SUBJECT_NOT_FOUND');

    const delRes = await Question.deleteMany({
      assessmentId: subj.assessmentId,
      subjectId: subj._id,
      roundNumber: roundNum,
    });
    const count = await Question.countDocuments({ assessmentId: subj.assessmentId });
    await Assessment.findByIdAndUpdate(subj.assessmentId, { questionCount: count });
    res.json({ deletedCount: delRes.deletedCount || 0 });
  })
);

// 5. Assignment Management
router.get(
  '/assignments',
  asyncHandler(async (req, res) => {
    const filter = {};
    if (req.query.userId) filter.userId = req.query.userId;
    const assignments = await Assignment.find(filter)
      .sort({ createdAt: -1 })
      .populate('assessmentId', 'title type domain')
      .populate('subjectId', 'name')
      .populate('userId', 'fullName email role')
      .lean();
    res.json({ assignments });
  })
);

router.post(
  '/assignments',
  requireAdminLevel('SUPER_ADMIN', 'ASSESSMENT_ADMIN'),
  asyncHandler(async (req, res) => {
    const { assessmentId, subjectId, userId } = req.body;
    if (!assessmentId || !userId) {
      throw new AppError(400, 'Assessment and user are required', 'VALIDATION_ERROR');
    }

    const existing = await Assignment.findOne({
      assessmentId,
      subjectId: subjectId || null,
      userId,
      status: 'ACTIVE',
    }).lean();

    if (existing) {
      throw new AppError(409, 'This assessment and subject is already assigned to this user', 'ALREADY_ASSIGNED');
    }

    const assignment = await Assignment.create({
      assessmentId,
      subjectId: subjectId || null,
      userId,
      assignedBy: req.user._id,
      status: 'ACTIVE',
    });

    await recordAudit({
      actorId: req.user._id,
      action: 'ASSIGNMENT_CREATED',
      targetType: 'Assignment',
      targetId: assignment._id,
      after: {
        assessmentId: assignment.assessmentId,
        subjectId: assignment.subjectId,
        userId: assignment.userId,
      },
      req,
    });

    res.status(201).json({ assignment });
  })
);

router.patch(
  '/assignments/:id',
  requireAdminLevel('SUPER_ADMIN', 'ASSESSMENT_ADMIN'),
  asyncHandler(async (req, res) => {
    const assignment = await Assignment.findByIdAndUpdate(req.params.id, req.body, { new: true });
    if (!assignment) throw new AppError(404, 'Assignment not found', 'ASSIGNMENT_NOT_FOUND');
    res.json({ assignment });
  })
);

// 6. Attempt Monitoring, Violation Centre, Reset, Block & Overrides
router.get(
  '/attempts',
  asyncHandler(async (req, res) => {
    const { status, assessmentId, minStrikes } = req.query;
    const filter = {};
    if (status) filter.status = status;
    if (assessmentId) filter.assessmentId = assessmentId;
    if (minStrikes) filter.strikeCount = { $gte: Number(minStrikes) };

    const attempts = await Attempt.find(filter)
      .sort({ startedAt: -1 })
      .limit(200)
      .populate('userId', 'fullName email role cohort domain status')
      .populate('assessmentId', 'title type durationMinutes passRule')
      .populate('subjectId', 'name roundQuestionCounts')
      .lean();

    const userIds = [...new Set(attempts.map((a) => a.userId?._id).filter(Boolean))];
    const attemptIds = attempts.map((a) => a._id);
    const assessmentIds = [...new Set(attempts.map((a) => a.assessmentId?._id).filter(Boolean))];

    const [studentProfiles, trainerProfiles, answers, allQuestions, histories, pendingRetakes] = await Promise.all([
      StudentProfile.find({ userId: { $in: userIds } }).select('userId phone').lean(),
      TrainerProfile.find({ userId: { $in: userIds } }).select('userId phone').lean(),
      Answer.find({ attemptId: { $in: attemptIds } })
        .populate('questionId', 'roundNumber marks')
        .lean(),
      Question.find({ assessmentId: { $in: assessmentIds } })
        .select('assessmentId subjectId roundNumber marks')
        .lean(),
      AttemptHistory.find()
        .sort({ resetAt: -1 })
        .populate('userId', 'fullName email role cohort domain status')
        .populate('assessmentId', 'title type durationMinutes passRule')
        .populate('subjectId', 'name roundQuestionCounts')
        .populate('resetBy', 'fullName email')
        .lean(),
      RetakeRequest.find({ status: 'PENDING' }).lean(),
    ]);

    // Also include phones for users who only appear in AttemptHistory (all attempts were reset)
    const historyUserIds = [...new Set(histories.map((h) => h.userId?._id).filter(Boolean))];
    const extraUserIds = historyUserIds.filter((id) => !userIds.some((u) => u.toString() === id.toString()));
    if (extraUserIds.length > 0) {
      const [extraSp, extraTp] = await Promise.all([
        StudentProfile.find({ userId: { $in: extraUserIds } }).select('userId phone').lean(),
        TrainerProfile.find({ userId: { $in: extraUserIds } }).select('userId phone').lean(),
      ]);
      studentProfiles.push(...extraSp);
      trainerProfiles.push(...extraTp);
    }

    const phoneMap = new Map();
    for (const p of [...trainerProfiles, ...studentProfiles]) {
      if (p.phone) phoneMap.set(p.userId.toString(), p.phone);
    }

    const answerStatsByAttempt = new Map();
    for (const ans of answers) {
      const aid = ans.attemptId.toString();
      if (!answerStatsByAttempt.has(aid)) {
        answerStatsByAttempt.set(aid, { score: 0, correctCount: 0, answeredCount: 0 });
      }
      const st = answerStatsByAttempt.get(aid);
      st.answeredCount += 1;
      if ((ans.marksAwarded || 0) > 0) {
        st.score += ans.marksAwarded;
        st.correctCount += 1;
      }
    }

    // Group by (userId, assessmentId, subjectId) across active Attempts AND AttemptHistory
    const subjectGroups = new Map();

    const ensureGroup = (userDoc, asmtDoc, subjDoc) => {
      if (!userDoc || !asmtDoc) return null;
      const uid = userDoc._id.toString();
      const aid = asmtDoc._id.toString();
      const sid = subjDoc?._id?.toString() || 'all';
      const key = `${uid}:${aid}:${sid}`;
      if (!subjectGroups.has(key)) {
        subjectGroups.set(key, {
          key,
          user: userDoc,
          assessment: asmtDoc,
          subject: subjDoc || null,
          phone: phoneMap.get(uid) || '',
          activeAttempts: [],
          resetHistory: [],
        });
      }
      return subjectGroups.get(key);
    };

    for (const at of attempts) {
      const grp = ensureGroup(at.userId, at.assessmentId, at.subjectId);
      if (grp) grp.activeAttempts.push(at);
    }

    for (const h of histories) {
      const grp = ensureGroup(h.userId, h.assessmentId, h.subjectId);
      if (grp) grp.resetHistory.push(h);
    }

    const subjectSummaries = [];
    for (const grp of subjectGroups.values()) {
      const aid = grp.assessment._id.toString();
      const sid = grp.subject?._id?.toString() || 'all';

      const subjQuestions = allQuestions.filter((q) => {
        if (q.assessmentId.toString() !== aid) return false;
        if (sid !== 'all') return q.subjectId && q.subjectId.toString() === sid;
        return true;
      });

      const buildRoundStat = (rNum) => {
        const rQs = subjQuestions.filter((q) => (q.roundNumber || 1) === rNum);
        const configuredCount = Number(grp.subject?.roundQuestionCounts?.[`round${rNum}`]) || 0;
        const rAttempt = grp.activeAttempts.find((a) => (a.roundNumber || 1) === rNum) || null;

        let totalQuestions =
          configuredCount > 0
            ? rQs.length > 0
              ? Math.min(rQs.length, configuredCount)
              : configuredCount
            : rQs.length;

        if (rAttempt && Array.isArray(rAttempt.questionOrder) && rAttempt.questionOrder.length > 0) {
          totalQuestions = rAttempt.questionOrder.length;
        }

        const effectiveQs = totalQuestions > 0 && rQs.length > totalQuestions ? rQs.slice(0, totalQuestions) : rQs;
        const maxMarks = effectiveQs.reduce((s, q) => s + (q.marks || 1), 0);

        const retakeHistoryCount = grp.resetHistory.filter(
          (h) => (h.roundNumber || 1) === rNum && h.reason === 'RETAKE_APPROVED'
        ).length;
        const attemptsCount = retakeHistoryCount + (rAttempt ? 1 : 0);

        if (!rAttempt) {
          return {
            attemptId: null,
            totalQuestions,
            maxMarks,
            score: 0,
            correctCount: 0,
            status: 'NOT_STARTED',
            strikeCount: 0,
            attemptsCount,
          };
        }

        const ansStat = answerStatsByAttempt.get(rAttempt._id.toString()) || {
          score: 0,
          correctCount: 0,
        };
        return {
          attemptId: rAttempt._id,
          totalQuestions,
          maxMarks: rAttempt.maxScore || maxMarks,
          score: rAttempt.score ?? ansStat.score,
          correctCount: ansStat.correctCount,
          status: rAttempt.status,
          strikeCount: rAttempt.strikeCount || 0,
          attemptsCount,
        };
      };

      const r1 = buildRoundStat(1);
      const r2 = buildRoundStat(2);
      const r3 = buildRoundStat(3);

      const isTrainerUser = grp.user.role === 'trainer';
      const roundsToCheck = isTrainerUser ? [r1, r2] : [r1, r2, r3];

      // Overall status: CLEARED when final round is cleared (R2 for trainer, R3 for student)
      let overallStatus = 'NOT_STARTED';
      const anyDisq = roundsToCheck.some((r) => r.status === 'DISQUALIFIED');
      const anyNotCleared = roundsToCheck.some((r) => r.status === 'NOT_CLEARED');
      if (anyDisq) overallStatus = 'DISQUALIFIED';
      else if (isTrainerUser ? r2.status === 'CLEARED' : r3.status === 'CLEARED') overallStatus = 'CLEARED';
      else if (anyNotCleared) overallStatus = 'NOT_CLEARED';
      else if (roundsToCheck.some((r) => ['IN_PROGRESS', 'CLEARED', 'SUBMITTED'].includes(r.status))) {
        overallStatus = 'IN_PROGRESS';
      }

      const totalStrikes = roundsToCheck.reduce((s, r) => s + r.strikeCount, 0);
      const latestAttempt = grp.activeAttempts[0] || null;
      const pendingRetakeRequests = pendingRetakes.filter(
        (rq) =>
          rq.userId.toString() === grp.user._id.toString() &&
          rq.assessmentId.toString() === aid &&
          (rq.subjectId ? rq.subjectId.toString() : 'all') === sid
      );

      subjectSummaries.push({
        _id: latestAttempt?._id || grp.key,
        key: grp.key,
        userId: grp.user,
        assessmentId: grp.assessment,
        subjectId: grp.subject,
        phone: grp.phone,
        roundDetails: { round1: r1, round2: r2, round3: r3 },
        roundScores: { round1: r1.score, round2: r2.score, round3: r3.score },
        status: overallStatus,
        strikeCount: totalStrikes,
        resetCount: grp.resetHistory.length,
        resetHistory: grp.resetHistory,
        pendingRetakeRequests,
        activeAttempts: grp.activeAttempts,
        latestAttemptId: latestAttempt?._id || null,
      });
    }

    res.json({ attempts: subjectSummaries, pendingRetakeRequests: pendingRetakes });
  })
);

router.post(
  '/retake-requests/:id/approve',
  requireAdminLevel('SUPER_ADMIN', 'ASSESSMENT_ADMIN'),
  asyncHandler(async (req, res) => {
    const reqDoc = await RetakeRequest.findById(req.params.id);
    if (!reqDoc) throw new AppError(404, 'Retake request not found', 'REQUEST_NOT_FOUND');
    if (reqDoc.status !== 'PENDING') {
      throw new AppError(409, `Request already ${reqDoc.status.toLowerCase()}`, 'ALREADY_PROCESSED');
    }

    const activeAttempt = await Attempt.findOne({
      userId: reqDoc.userId,
      assessmentId: reqDoc.assessmentId,
      subjectId: reqDoc.subjectId,
      roundNumber: reqDoc.roundNumber,
    });

    if (activeAttempt) {
      await AttemptHistory.create({
        userId: activeAttempt.userId,
        assessmentId: activeAttempt.assessmentId,
        subjectId: activeAttempt.subjectId || null,
        roundNumber: activeAttempt.roundNumber || null,
        originalAttemptId: activeAttempt._id,
        status: activeAttempt.status,
        score: activeAttempt.score || 0,
        maxScore: activeAttempt.maxScore || 0,
        strikeCount: activeAttempt.strikeCount || 0,
        startedAt: activeAttempt.startedAt,
        submittedAt: activeAttempt.submittedAt,
        questionOrder: activeAttempt.questionOrder || [],
        resetBy: req.user._id,
        resetAt: new Date(),
        reason: 'RETAKE_APPROVED',
      });
      await Promise.all([
        Answer.deleteMany({ attemptId: activeAttempt._id }),
        ProctoringEvent.deleteMany({ attemptId: activeAttempt._id }),
        Attempt.deleteOne({ _id: activeAttempt._id }),
      ]);
    }

    reqDoc.status = 'APPROVED';
    reqDoc.reviewedBy = req.user._id;
    reqDoc.reviewedAt = new Date();
    await reqDoc.save();

    await recordAudit({
      actorId: req.user._id,
      action: 'RETAKE_APPROVED',
      targetType: 'RetakeRequest',
      targetId: reqDoc._id,
      after: {
        userId: reqDoc.userId,
        roundNumber: reqDoc.roundNumber,
        attemptNumber: reqDoc.attemptNumber,
      },
      req,
    });

    res.json({ request: reqDoc, message: `Attempt ${reqDoc.attemptNumber} approved for trainer.` });
  })
);

router.post(
  '/attempts/:id/reset',
  requireAdminLevel('SUPER_ADMIN', 'ASSESSMENT_ADMIN'),
  asyncHandler(async (req, res) => {
    const attempt = await Attempt.findById(req.params.id);
    if (!attempt) throw new AppError(404, 'Attempt not found', 'ATTEMPT_NOT_FOUND');

    // Save snapshot in AttemptHistory before resetting warnings
    await AttemptHistory.create({
      userId: attempt.userId,
      assessmentId: attempt.assessmentId,
      subjectId: attempt.subjectId || null,
      roundNumber: attempt.roundNumber || null,
      originalAttemptId: attempt._id,
      status: attempt.status,
      score: attempt.score ?? 0,
      maxScore: attempt.maxScore ?? 0,
      strikeCount: attempt.strikeCount ?? 0,
      startedAt: attempt.startedAt,
      submittedAt: attempt.submittedAt,
      questionOrder: attempt.questionOrder || [],
      resetBy: req.user._id,
      resetAt: new Date(),
      reason: 'ADMIN_RESET',
    });

    // Reset warnings/strikes ONLY — keep attempt & answers intact (attempt count unchanged)
    await ProctoringEvent.deleteMany({ attemptId: attempt._id });
    attempt.strikeCount = 0;
    if (attempt.status === 'DISQUALIFIED') {
      attempt.status = 'IN_PROGRESS';
      attempt.lockedAt = null;
      attempt.submittedAt = null;
      if (!attempt.expiresAt || new Date(attempt.expiresAt) <= new Date()) {
        attempt.expiresAt = new Date(Date.now() + 30 * 60 * 1000);
      }
    }
    await attempt.save();

    await recordAudit({
      actorId: req.user._id,
      action: 'ATTEMPT_RESET',
      targetType: 'Attempt',
      targetId: attempt._id,
      before: { userId: attempt.userId, assessmentId: attempt.assessmentId, status: attempt.status },
      req,
    });

    res.json({ message: 'Attempt reset successfully. History preserved and candidate can retake.' });
  })
);

router.post(
  '/attempts/:id/block',
  requireAdminLevel('SUPER_ADMIN', 'ASSESSMENT_ADMIN'),
  asyncHandler(async (req, res) => {
    const attempt = await Attempt.findById(req.params.id);
    if (!attempt) throw new AppError(404, 'Attempt not found', 'ATTEMPT_NOT_FOUND');

    const prevStatus = attempt.status;
    attempt.status = 'DISQUALIFIED';
    attempt.lockedAt = new Date();
    await attempt.save();

    await User.findByIdAndUpdate(attempt.userId, { status: 'INACTIVE' });

    await recordAudit({
      actorId: req.user._id,
      action: 'ATTEMPT_AND_USER_BLOCKED',
      targetType: 'Attempt',
      targetId: attempt._id,
      before: { status: prevStatus },
      after: { status: 'DISQUALIFIED', userStatus: 'INACTIVE' },
      req,
    });

    res.json({ message: 'Attempt locked and user account blocked.' });
  })
);

router.get(
  '/attempts/:id/events',
  asyncHandler(async (req, res) => {
    const [attempt, events, answers, notes] = await Promise.all([
      Attempt.findById(req.params.id)
        .populate('userId', 'fullName email role')
        .populate('assessmentId', 'title type')
        .lean(),
      ProctoringEvent.find({ attemptId: req.params.id }).sort({ occurredAt: 1 }).lean(),
      Answer.find({ attemptId: req.params.id })
        .populate('questionId', 'prompt type questionSubType marks keywords subjectiveGuideline correctAnswer options')
        .lean(),
      AdminNote.find({ attemptId: req.params.id })
        .sort({ createdAt: -1 })
        .populate('authorId', 'fullName email')
        .lean(),
    ]);

    if (!attempt) throw new AppError(404, 'Attempt not found', 'ATTEMPT_NOT_FOUND');

    const orderedIds = Array.isArray(attempt.questionOrder) && attempt.questionOrder.length > 0
      ? attempt.questionOrder
      : [];
    const qFilter = orderedIds.length > 0
      ? { _id: { $in: orderedIds } }
      : {
          assessmentId: attempt.assessmentId?._id || attempt.assessmentId,
          ...(attempt.subjectId ? { subjectId: attempt.subjectId } : {}),
          ...(attempt.roundNumber ? { roundNumber: attempt.roundNumber } : {}),
        };
    const questions = await Question.find(qFilter)
      .select('prompt title type questionSubType marks keywords subjectiveGuideline correctAnswer options')
      .lean();
    const qMap = new Map(questions.map((q) => [q._id.toString(), q]));
    const orderedQuestions =
      orderedIds.length > 0
        ? orderedIds.map((id) => qMap.get(id.toString())).filter(Boolean)
        : questions;

    const ansByQId = new Map(
      answers.map((a) => [(a.questionId?._id || a.questionId).toString(), a])
    );

    const questionsWithAnswers = orderedQuestions.map((q) => {
      const ans = ansByQId.get(q._id.toString()) || null;
      const ansText =
        typeof ans?.answer === 'string'
          ? ans.answer.toLowerCase()
          : JSON.stringify(ans?.answer || '').toLowerCase();
      const matchedKeywords = Array.isArray(q.keywords)
        ? q.keywords.filter((kw) => kw && ansText.includes(String(kw).trim().toLowerCase()))
        : [];
      return {
        question: q,
        answerId: ans?._id || null,
        answer: ans?.answer ?? '',
        marksAwarded: Number(ans?.marksAwarded) || 0,
        adminVerdict: ans?.adminVerdict || 'PENDING',
        matchedKeywords,
      };
    });

    res.json({ attempt, events, answers, questionsWithAnswers, notes });
  })
);

async function recalculateAttemptScore(attempt) {
  const allAnswers = await Answer.find({ attemptId: attempt._id }).lean();
  const totalScore = Math.max(
    0,
    Number(allAnswers.reduce((sum, a) => sum + (Number(a.marksAwarded) || 0), 0).toFixed(2))
  );
  const maxScore = attempt.maxScore || 0;
  const percentage = maxScore > 0 ? Number(((totalScore / maxScore) * 100).toFixed(2)) : 0;

  attempt.score = totalScore;
  attempt.percentage = percentage;

  if (attempt.status !== 'SUBMITTED') {
    const [asmt, subj] = await Promise.all([
      Assessment.findById(attempt.assessmentId).select('passRule').lean(),
      attempt.subjectId ? Subject.findById(attempt.subjectId).select('roundPassMarks').lean() : Promise.resolve(null),
    ]);
    const roundPm = attempt.roundNumber ? Number(subj?.roundPassMarks?.[`round${attempt.roundNumber}`]) || 0 : 0;
    const passed =
      roundPm > 0
        ? totalScore >= roundPm
        : asmt?.passRule?.type === 'ABSOLUTE'
        ? totalScore >= (asmt.passRule.value || 0)
        : percentage >= (asmt?.passRule?.value ?? 60);
    attempt.passed = passed;
    if (['CLEARED', 'NOT_CLEARED'].includes(attempt.status)) {
      attempt.status = passed ? 'CLEARED' : 'NOT_CLEARED';
    }
  }

  await attempt.save();
  return attempt;
}

router.post(
  '/attempts/:attemptId/questions/:questionId/grade',
  requireAdminLevel('SUPER_ADMIN', 'ASSESSMENT_ADMIN'),
  asyncHandler(async (req, res) => {
    const { verdict, marksAwarded } = req.body || {};
    const attempt = await Attempt.findById(req.params.attemptId);
    if (!attempt) throw new AppError(404, 'Attempt not found', 'ATTEMPT_NOT_FOUND');

    const question = await Question.findById(req.params.questionId).select('marks').lean();
    if (!question) throw new AppError(404, 'Question not found', 'QUESTION_NOT_FOUND');

    const existingAns = await Answer.findOne({ attemptId: attempt._id, questionId: question._id });
    if (
      marksAwarded === undefined &&
      existingAns &&
      ['CORRECT', 'WRONG'].includes(existingAns.adminVerdict)
    ) {
      throw new AppError(
        409,
        `Question already marked ${existingAns.adminVerdict} and cannot be edited.`,
        'VERDICT_LOCKED'
      );
    }

    const maxQMarks = question.marks || 1;
    let nextMarks = 0;
    let nextVerdict = existingAns?.adminVerdict || 'PENDING';
    if (marksAwarded !== undefined && marksAwarded !== null && marksAwarded !== '') {
      const parsed = Number(marksAwarded);
      if (!Number.isFinite(parsed) || parsed < 0 || parsed > maxQMarks) {
        throw new AppError(400, `Marks must be between 0 and ${maxQMarks}`, 'VALIDATION_ERROR');
      }
      nextMarks = Number(parsed.toFixed(2));
      nextVerdict = nextMarks > 0 ? 'CORRECT' : 'WRONG';
    } else if (verdict === 'CORRECT') {
      nextMarks = maxQMarks;
      nextVerdict = 'CORRECT';
    } else if (verdict === 'WRONG') {
      nextMarks = 0;
      nextVerdict = 'WRONG';
    } else {
      throw new AppError(400, 'Provide marksAwarded or verdict (CORRECT/WRONG)', 'VALIDATION_ERROR');
    }

    const answer = await Answer.findOneAndUpdate(
      { attemptId: attempt._id, questionId: question._id },
      { $set: { marksAwarded: nextMarks, adminVerdict: nextVerdict } },
      { upsert: true, new: true }
    );

    await recalculateAttemptScore(attempt);
    res.json({ answer, attempt });
  })
);

router.patch(
  '/attempts/:attemptId/answers/:answerId/grade',
  requireAdminLevel('SUPER_ADMIN', 'ASSESSMENT_ADMIN'),
  asyncHandler(async (req, res) => {
    const { verdict, marksAwarded } = req.body || {};
    const attempt = await Attempt.findById(req.params.attemptId);
    if (!attempt) throw new AppError(404, 'Attempt not found', 'ATTEMPT_NOT_FOUND');

    const answer = await Answer.findOne({ _id: req.params.answerId, attemptId: attempt._id }).populate(
      'questionId',
      'marks'
    );
    if (!answer) throw new AppError(404, 'Answer not found', 'ANSWER_NOT_FOUND');

    const maxQMarks = answer.questionId?.marks || 1;
    if (marksAwarded !== undefined && marksAwarded !== null && marksAwarded !== '') {
      const parsed = Number(marksAwarded);
      if (!Number.isFinite(parsed) || parsed < 0 || parsed > maxQMarks) {
        throw new AppError(400, `Marks must be between 0 and ${maxQMarks}`, 'VALIDATION_ERROR');
      }
      answer.marksAwarded = Number(parsed.toFixed(2));
    } else if (['CORRECT', 'WRONG'].includes(verdict)) {
      answer.marksAwarded = verdict === 'CORRECT' ? maxQMarks : 0;
    } else {
      throw new AppError(400, 'Provide marksAwarded or verdict (CORRECT/WRONG)', 'VALIDATION_ERROR');
    }
    await answer.save();

    await recalculateAttemptScore(attempt);
    res.json({ answer, attempt });
  })
);

const reviewSchema = z.object({
  action: z.enum(['ADD_NOTE', 'RELEASE_RESULT', 'OVERRIDE_STATUS', 'APPROVE_ROUND']),
  note: z.string().optional(),
  newStatus: z.enum(['CLEARED', 'NOT_CLEARED', 'SUBMITTED']).optional(),
  reason: z.string().optional(),
  score: z.number().min(0).optional(),
});

router.post(
  '/attempts/:id/review',
  validate(reviewSchema),
  asyncHandler(async (req, res) => {
    const attempt = await Attempt.findById(req.params.id);
    if (!attempt) throw new AppError(404, 'Attempt not found', 'ATTEMPT_NOT_FOUND');

    const { action, note, newStatus, reason, score } = req.validated;

    if (action === 'ADD_NOTE') {
      if (!note?.trim()) throw new AppError(400, 'Note text is required', 'VALIDATION_ERROR');
      const created = await AdminNote.create({
        attemptId: attempt._id,
        userId: attempt.userId,
        authorId: req.user._id,
        note: note.trim(),
      });
      return res.status(201).json({ note: created });
    }

    if (action === 'RELEASE_RESULT') {
      if (!['SUPER_ADMIN', 'ASSESSMENT_ADMIN'].includes(req.user.adminLevel)) {
        throw new AppError(403, 'Insufficient permissions to release results', 'FORBIDDEN');
      }
      attempt.resultReleased = true;
      await attempt.save();
      await recordAudit({
        actorId: req.user._id,
        action: 'RESULT_RELEASED',
        targetType: 'Attempt',
        targetId: attempt._id,
        req,
      });
      return res.json({ attempt });
    }

    if (action === 'APPROVE_ROUND') {
      if (!['SUPER_ADMIN', 'ASSESSMENT_ADMIN'].includes(req.user.adminLevel)) {
        throw new AppError(403, 'Insufficient permissions to approve round', 'FORBIDDEN');
      }
      const nextStatus = newStatus || 'CLEARED';
      if (score !== undefined && score !== null) {
        const maxS = attempt.maxScore || 0;
        const clamped = maxS > 0 ? Math.min(maxS, Math.max(0, Number(score))) : Math.max(0, Number(score));
        attempt.score = Number(clamped.toFixed(2));
        attempt.percentage = maxS > 0 ? Number(((attempt.score / maxS) * 100).toFixed(2)) : 0;
      }
      attempt.resultReleased = true;
      attempt.status = nextStatus;
      attempt.passed = nextStatus === 'CLEARED';
      await attempt.save();
      await recordAudit({
        actorId: req.user._id,
        action: 'ROUND_APPROVED',
        targetType: 'Attempt',
        targetId: attempt._id,
        after: { status: attempt.status, score: attempt.score, roundNumber: attempt.roundNumber },
        req,
      });
      return res.json({ attempt });
    }

    if (action === 'OVERRIDE_STATUS') {
      if (req.user.adminLevel !== 'SUPER_ADMIN') {
        throw new AppError(403, 'Only Super Admin can override attempt decisions', 'FORBIDDEN');
      }
      if (!reason || reason.trim().length < 5) {
        throw new AppError(400, 'A detailed reason (min 5 chars) is mandatory for overrides', 'REASON_REQUIRED');
      }
      if (!newStatus) {
        throw new AppError(400, 'newStatus is required', 'VALIDATION_ERROR');
      }

      const originalStatus = attempt.status;
      attempt.overrideInfo = {
        overriddenBy: req.user._id,
        reason: reason.trim(),
        originalStatus,
        overriddenAt: new Date(),
      };
      attempt.status = newStatus;
      attempt.passed = newStatus === 'CLEARED';
      attempt.resultReleased = true;
      await attempt.save();

      await recordAudit({
        actorId: req.user._id,
        action: 'ATTEMPT_OVERRIDDEN',
        targetType: 'Attempt',
        targetId: attempt._id,
        before: { status: originalStatus },
        after: { status: newStatus },
        reason: reason.trim(),
        req,
      });

      return res.json({ attempt });
    }
  })
);

// 7. Reports & CSV Export
router.get(
  '/reports',
  asyncHandler(async (req, res) => {
    const attempts = await Attempt.find()
      .sort({ startedAt: -1 })
      .populate('userId', 'fullName email role cohort domain')
      .populate('assessmentId', 'title type domain passRule')
      .lean();

    if (req.query.format === 'csv') {
      const header = [
        'AttemptID',
        'Name',
        'Email',
        'Role',
        'Assessment',
        'Status',
        'Score',
        'MaxScore',
        'Percentage',
        'Strikes',
        'StartedAt',
        'SubmittedAt',
      ].join(',');

      const rows = attempts.map((a) =>
        [
          a._id,
          `"${(a.userId?.fullName || '').replace(/"/g, '""')}"`,
          a.userId?.email || '',
          a.userId?.role || '',
          `"${(a.assessmentId?.title || '').replace(/"/g, '""')}"`,
          a.status,
          a.score ?? '',
          a.maxScore ?? '',
          a.percentage ?? '',
          a.strikeCount ?? 0,
          a.startedAt ? new Date(a.startedAt).toISOString() : '',
          a.submittedAt ? new Date(a.submittedAt).toISOString() : '',
        ].join(',')
      );

      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', 'attachment; filename="fiit-assessment-report.csv"');
      return res.send([header, ...rows].join('\n'));
    }

    res.json({ attempts });
  })
);

// 8. Audit Logs & System Settings / Policy Versions
router.get(
  '/audit-logs',
  asyncHandler(async (req, res) => {
    const logs = await AuditLog.find()
      .sort({ timestamp: -1 })
      .limit(200)
      .populate('actorId', 'fullName email role adminLevel')
      .lean();

    const idsByType = {
      User: new Set(),
      Assessment: new Set(),
      Subject: new Set(),
      Attempt: new Set(),
      Question: new Set(),
      Assignment: new Set(),
    };
    const isOid = (v) => typeof v === 'string' && /^[a-f\d]{24}$/i.test(v);

    for (const l of logs) {
      if (idsByType[l.targetType] && isOid(l.targetId)) {
        idsByType[l.targetType].add(l.targetId);
      }
    }

    const [users, assessments, subjects, attempts, questions, assignments] = await Promise.all([
      idsByType.User.size ? User.find({ _id: { $in: [...idsByType.User] } }).select('fullName email').lean() : [],
      idsByType.Assessment.size
        ? Assessment.find({ _id: { $in: [...idsByType.Assessment] } }).select('title').lean()
        : [],
      idsByType.Subject.size ? Subject.find({ _id: { $in: [...idsByType.Subject] } }).select('name').lean() : [],
      idsByType.Attempt.size
        ? Attempt.find({ _id: { $in: [...idsByType.Attempt] } })
            .populate('userId', 'fullName email')
            .populate('assessmentId', 'title')
            .populate('subjectId', 'name')
            .select('userId assessmentId subjectId roundNumber')
            .lean()
        : [],
      idsByType.Question.size
        ? Question.find({ _id: { $in: [...idsByType.Question] } }).select('title prompt').lean()
        : [],
      idsByType.Assignment.size
        ? Assignment.find({ _id: { $in: [...idsByType.Assignment] } })
            .populate('userId', 'fullName')
            .populate('assessmentId', 'title')
            .populate('subjectId', 'name')
            .lean()
        : [],
    ]);

    const userMap = new Map(users.map((u) => [u._id.toString(), `${u.fullName} (${u.email})`]));
    const asmtMap = new Map(assessments.map((a) => [a._id.toString(), a.title]));
    const subjMap = new Map(subjects.map((s) => [s._id.toString(), s.name]));
    const attemptMap = new Map(
      attempts.map((at) => [
        at._id.toString(),
        `${at.userId?.fullName || 'Candidate'} — ${at.assessmentId?.title || 'Assessment'}${
          at.subjectId?.name ? ` → ${at.subjectId.name}` : ''
        }${at.roundNumber ? ` (Round ${at.roundNumber})` : ''}`,
      ])
    );
    const qMap = new Map(
      questions.map((q) => [q._id.toString(), q.title || String(q.prompt || '').slice(0, 50)])
    );
    const asgnMap = new Map(
      assignments.map((ag) => [
        ag._id.toString(),
        `${ag.userId?.fullName || 'Candidate'} — ${ag.assessmentId?.title || 'Assessment'}${
          ag.subjectId?.name ? ` (${ag.subjectId.name})` : ''
        }`,
      ])
    );

    const enrichedLogs = logs.map((l) => {
      let targetLabel = '';
      if (l.targetType === 'User') {
        targetLabel = userMap.get(l.targetId) || l.after?.fullName || l.before?.fullName || l.after?.email || l.before?.email || '';
      } else if (l.targetType === 'Assessment') {
        targetLabel = asmtMap.get(l.targetId) || l.after?.title || l.before?.title || '';
      } else if (l.targetType === 'Subject') {
        targetLabel = subjMap.get(l.targetId) || l.after?.name || l.before?.name || '';
      } else if (l.targetType === 'Attempt') {
        targetLabel =
          attemptMap.get(l.targetId) ||
          (l.actorId?.fullName ? `${l.actorId.fullName} (Round ${l.after?.roundNumber || 1})` : '');
      } else if (l.targetType === 'Question') {
        targetLabel = qMap.get(l.targetId) || l.after?.title || l.after?.type || '';
      } else if (l.targetType === 'Assignment') {
        targetLabel = asgnMap.get(l.targetId) || l.after?.title || '';
      } else {
        targetLabel = l.after?.title || l.after?.key || l.targetId || '';
      }

      return {
        ...l,
        targetLabel: targetLabel || l.targetType,
      };
    });

    res.json({ logs: enrichedLogs });
  })
);

router.delete(
  '/audit-logs/:id',
  requireAdminLevel('SUPER_ADMIN'),
  asyncHandler(async (req, res) => {
    const deleted = await AuditLog.findByIdAndDelete(req.params.id);
    if (!deleted) throw new AppError(404, 'Audit log not found', 'NOT_FOUND');
    res.json({ message: 'Audit log deleted' });
  })
);

router.delete(
  '/audit-logs',
  requireAdminLevel('SUPER_ADMIN'),
  asyncHandler(async (req, res) => {
    await AuditLog.deleteMany({});
    res.json({ message: 'All audit logs cleared' });
  })
);

router.get(
  '/settings',
  asyncHandler(async (req, res) => {
    const [policies, settings] = await Promise.all([
      PolicyVersion.find().sort({ publishedAt: -1 }).lean(),
      SystemSetting.find().lean(),
    ]);
    res.json({ policies, settings });
  })
);

router.post(
  '/settings/policy',
  requireAdminLevel('SUPER_ADMIN'),
  asyncHandler(async (req, res) => {
    const { version, title, content } = req.body;
    if (!version || !title || !content) {
      throw new AppError(400, 'Version, title, and content are required', 'VALIDATION_ERROR');
    }

    await PolicyVersion.updateMany({ active: true }, { $set: { active: false } });
    const policy = await PolicyVersion.create({
      version,
      title,
      content,
      active: true,
      publishedAt: new Date(),
      publishedBy: req.user._id,
    });

    await recordAudit({
      actorId: req.user._id,
      action: 'POLICY_PUBLISHED',
      targetType: 'PolicyVersion',
      targetId: policy._id,
      after: { version: policy.version },
      req,
    });

    res.status(201).json({ policy });
  })
);

router.put(
  '/settings/flag',
  requireAdminLevel('SUPER_ADMIN'),
  asyncHandler(async (req, res) => {
    const { key, value } = req.body;
    if (!key) throw new AppError(400, 'Setting key is required', 'VALIDATION_ERROR');

    const setting = await SystemSetting.findOneAndUpdate(
      { key },
      { key, value, updatedBy: req.user._id },
      { upsert: true, new: true }
    );

    await recordAudit({
      actorId: req.user._id,
      action: 'SETTING_UPDATED',
      targetType: 'SystemSetting',
      targetId: key,
      after: { value },
      req,
    });

    res.json({ setting });
  })
);

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newPassword: z
    .string()
    .min(8, 'New password must be at least 8 characters')
    .regex(/[A-Za-z]/, 'New password must contain at least one letter')
    .regex(/[0-9]/, 'New password must contain at least one number'),
  confirmPassword: z.string().min(1, 'Confirm password is required'),
});

router.post(
  '/settings/change-password',
  validate(changePasswordSchema),
  asyncHandler(async (req, res) => {
    const { currentPassword, newPassword, confirmPassword } = req.validated;
    if (newPassword !== confirmPassword) {
      throw new AppError(400, 'New password and confirm password do not match', 'PASSWORD_MISMATCH');
    }

    const adminUser = await User.findById(req.user._id).select('+passwordHash');
    if (!adminUser) throw new AppError(404, 'Admin user not found', 'USER_NOT_FOUND');

    const valid = await bcrypt.compare(currentPassword, adminUser.passwordHash);
    if (!valid) {
      throw new AppError(400, 'Current password is incorrect', 'INVALID_PASSWORD');
    }

    adminUser.passwordHash = await bcrypt.hash(newPassword, 10);
    await adminUser.save();

    await recordAudit({
      actorId: req.user._id,
      action: 'ADMIN_PASSWORD_CHANGED',
      targetType: 'User',
      targetId: adminUser._id,
      req,
    });

    res.json({ message: 'Password updated successfully' });
  })
);

export default router;
