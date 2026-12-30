import { Router } from 'express';
import { Attempt } from '../../models/Attempt.js';
import { Assessment } from '../../models/Assessment.js';
import { asyncHandler, AppError } from '../../utils/errors.js';
import { requireAuth } from '../../middleware/auth.js';

const router = Router();

router.get(
  '/:attemptId',
  requireAuth,
  asyncHandler(async (req, res) => {
    const attempt = await Attempt.findById(req.params.attemptId).lean();
    if (!attempt) {
      throw new AppError(404, 'Attempt not found', 'ATTEMPT_NOT_FOUND');
    }

    if (req.user.role !== 'admin' && attempt.userId.toString() !== req.user._id.toString()) {
      throw new AppError(403, 'Forbidden', 'FORBIDDEN');
    }

    const assessment = await Assessment.findById(attempt.assessmentId).lean();
    if (!assessment) {
      throw new AppError(404, 'Assessment not found', 'ASSESSMENT_NOT_FOUND');
    }

    const isStudent = req.user.role === 'student';
    const canViewScore =
      req.user.role === 'admin' ||
      isStudent ||
      (attempt.resultReleased && assessment.resultVisibility === 'IMMEDIATE');

    const canViewPassFail =
      req.user.role === 'admin' || (!isStudent && attempt.resultReleased);

    const visibleStatus =
      isStudent && ['CLEARED', 'NOT_CLEARED'].includes(attempt.status)
        ? 'SUBMITTED'
        : attempt.status;

    res.json({
      result: {
        attemptId: attempt._id,
        assessmentId: attempt.assessmentId,
        subjectId: attempt.subjectId || null,
        roundNumber: attempt.roundNumber || null,
        assessmentTitle: assessment.title,
        assessmentType: assessment.type,
        status: visibleStatus,
        startedAt: attempt.startedAt,
        submittedAt: attempt.submittedAt,
        strikeCount: attempt.strikeCount,
        resultReleased: attempt.resultReleased,
        resultVisibility: assessment.resultVisibility,
        score: canViewScore ? attempt.score : null,
        maxScore: canViewScore ? attempt.maxScore : null,
        percentage: canViewScore ? attempt.percentage : null,
        passed: canViewPassFail ? attempt.passed : null,
      },
    });
  })
);

export default router;
