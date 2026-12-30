import { Router } from 'express';
import { Assessment } from '../../models/Assessment.js';
import { Assignment } from '../../models/Assignment.js';
import { Attempt } from '../../models/Attempt.js';
import { AttemptHistory } from '../../models/AttemptHistory.js';
import { RetakeRequest } from '../../models/RetakeRequest.js';
import { Question } from '../../models/Question.js';
import { Subject } from '../../models/Subject.js';
import { asyncHandler, AppError } from '../../utils/errors.js';
import { requireAuth, requireRole, requireOnboarded } from '../../middleware/auth.js';

const router = Router();

export async function findEligibleAssignment(user, assessmentId = null, subjectId = null) {
  const query = {
    status: 'ACTIVE',
    userId: user._id,
  };
  if (assessmentId) {
    query.assessmentId = assessmentId;
  }
  if (subjectId) {
    query.subjectId = subjectId;
  }
  return Assignment.find(query).lean();
}

function computeDisplayStatus(assessment, assignment, attempt, now = new Date()) {
  if (attempt) {
    if (attempt.status === 'DISQUALIFIED') return 'DISQUALIFIED';
    if (attempt.status === 'TIME_EXPIRED') return 'NOT_CLEARED';
    if (attempt.status === 'CLEARED') {
      return assessment.resultVisibility === 'ADMIN_RELEASE' && !attempt.resultReleased
        ? 'SUBMITTED'
        : 'CLEARED';
    }
    if (attempt.status === 'NOT_CLEARED') {
      return assessment.resultVisibility === 'ADMIN_RELEASE' && !attempt.resultReleased
        ? 'SUBMITTED'
        : 'NOT_CLEARED';
    }
    if (attempt.status === 'SUBMITTED') return 'SUBMITTED';
    if (attempt.status === 'IN_PROGRESS') {
      if (new Date(attempt.expiresAt) <= now) return 'SUBMITTED';
      return 'IN_PROGRESS';
    }
  }

  const startAt = assignment.availableFrom || assessment.availability?.startAt;
  const endAt = assignment.availableUntil || assessment.availability?.endAt;

  if (endAt && new Date(endAt) < now) return 'EXPIRED';
  if (startAt && new Date(startAt) > now) return 'NOT_STARTED';
  return 'READY';
}

router.get(
  '/assigned',
  requireAuth,
  requireRole('student', 'trainer'),
  requireOnboarded,
  asyncHandler(async (req, res) => {
    const assignments = await findEligibleAssignment(req.user);
    if (!assignments.length) {
      return res.json({ assessments: [] });
    }

    const byKey = new Map();
    for (const a of assignments) {
      const key = `${a.assessmentId.toString()}:${a.subjectId ? a.subjectId.toString() : 'all'}`;
      if (!byKey.has(key)) byKey.set(key, a);
    }

    const uniqueAssignments = Array.from(byKey.values());
    const assessmentIds = [...new Set(uniqueAssignments.map((a) => a.assessmentId.toString()))];
    const subjectIds = [...new Set(uniqueAssignments.map((a) => a.subjectId?.toString()).filter(Boolean))];

    const isTrainer = req.user.role === 'trainer';

    const [assessments, subjects, attempts, allQuestions, histories, retakeRequests] = await Promise.all([
      Assessment.find({ _id: { $in: assessmentIds }, status: 'PUBLISHED' }).lean(),
      subjectIds.length > 0 ? Subject.find({ _id: { $in: subjectIds } }).lean() : Promise.resolve([]),
      Attempt.find({ userId: req.user._id, assessmentId: { $in: assessmentIds } }).lean(),
      Question.find({ assessmentId: { $in: assessmentIds } })
        .select('assessmentId subjectId roundNumber marks')
        .lean(),
      isTrainer
        ? AttemptHistory.find({
            userId: req.user._id,
            assessmentId: { $in: assessmentIds },
            reason: 'RETAKE_APPROVED',
          })
            .select('assessmentId subjectId roundNumber')
            .lean()
        : Promise.resolve([]),
      isTrainer
        ? RetakeRequest.find({
            userId: req.user._id,
            assessmentId: { $in: assessmentIds },
            status: 'PENDING',
          }).lean()
        : Promise.resolve([]),
    ]);

    const asmtMap = new Map(assessments.map((a) => [a._id.toString(), a]));
    const subjMap = new Map(subjects.map((s) => [s._id.toString(), s]));
    const attemptMap = new Map(
      attempts.map((at) => [
        `${at.assessmentId.toString()}:${at.subjectId ? at.subjectId.toString() : 'all'}:${
          at.roundNumber ? `r${at.roundNumber}` : 'all'
        }`,
        at,
      ])
    );

    const now = new Date();
    const items = [];

    for (const assignment of uniqueAssignments) {
      const asmt = asmtMap.get(assignment.assessmentId.toString());
      if (!asmt) continue;

      const subjIdStr = assignment.subjectId ? assignment.subjectId.toString() : 'all';
      const subj = assignment.subjectId ? subjMap.get(subjIdStr) : null;

      const matchingQuestions = allQuestions.filter((q) => {
        if (q.assessmentId.toString() !== asmt._id.toString()) return false;
        if (assignment.subjectId) {
          return q.subjectId && q.subjectId.toString() === subjIdStr;
        }
        return true;
      });

      const d = subj?.roundDurations || { round1: 20, round2: 20, round3: 30 };

      const r1Attempt = attemptMap.get(`${asmt._id.toString()}:${subjIdStr}:r1`) || null;
      const r2Attempt = attemptMap.get(`${asmt._id.toString()}:${subjIdStr}:r2`) || null;
      const r3Attempt = attemptMap.get(`${asmt._id.toString()}:${subjIdStr}:r3`) || null;
      const legacyAttempt = attemptMap.get(`${asmt._id.toString()}:${subjIdStr}:all`) || null;

      const r1Status = computeDisplayStatus(asmt, assignment, r1Attempt, now);
      // Students can attend all 3 rounds immediately (no progressive lock); Trainers keep Round 1 -> Round 2 lock
      const r2Unlocked = !isTrainer || r1Status === 'CLEARED';
      const r2Status = r2Attempt
        ? computeDisplayStatus(asmt, assignment, r2Attempt, now)
        : r2Unlocked
        ? 'READY'
        : 'LOCKED';
      const r3Unlocked = !isTrainer || r2Status === 'CLEARED';
      const r3Status = r3Attempt
        ? computeDisplayStatus(asmt, assignment, r3Attempt, now)
        : r3Unlocked
        ? 'READY'
        : 'LOCKED';

      const buildRoundInfo = (num, title, type, durationMinutes, attempt, status, unlocked) => {
        const rQs = matchingQuestions.filter((q) => (q.roundNumber || 1) === num);
        const uploadedCount = rQs.length;
        const configuredCount = Number(subj?.roundQuestionCounts?.[`round${num}`]) || 0;
        const effectiveCount =
          num === 3 && configuredCount === 0 && uploadedCount >= 2
            ? 2
            : configuredCount > 0
            ? Math.min(configuredCount, uploadedCount)
            : uploadedCount;
        const totalUploadedMarks = rQs.reduce((sum, q) => sum + (q.marks || 1), 0);
        const effectiveMarks =
          uploadedCount > 0 && effectiveCount < uploadedCount
            ? Math.round((totalUploadedMarks / uploadedCount) * effectiveCount)
            : totalUploadedMarks;
        const passMark = Number(subj?.roundPassMarks?.[`round${num}`]) || 0;

        const historyCount = isTrainer
          ? histories.filter(
              (h) =>
                h.assessmentId.toString() === asmt._id.toString() &&
                (h.subjectId ? h.subjectId.toString() : 'all') === subjIdStr &&
                (h.roundNumber || 1) === num
            ).length
          : 0;
        const pendingReq = isTrainer
          ? retakeRequests.find(
              (rq) =>
                rq.assessmentId.toString() === asmt._id.toString() &&
                (rq.subjectId ? rq.subjectId.toString() : 'all') === subjIdStr &&
                rq.roundNumber === num
            ) || null
          : null;
        const attemptsUsed = historyCount + (attempt ? 1 : 0);
        const failedAttempt = Boolean(attempt) && status === 'NOT_CLEARED';
        const canRequestNextAttempt =
          isTrainer && failedAttempt && attemptsUsed < 3 && !pendingReq;

        const visibleStatus =
          !isTrainer && ['CLEARED', 'NOT_CLEARED'].includes(status) ? 'SUBMITTED' : status;

        return {
          roundNumber: num,
          title,
          type,
          durationMinutes,
          questionCount: effectiveCount,
          uploadedQuestionCount: uploadedCount,
          totalMarks: effectiveMarks,
          passMark,
          passMarkType: passMark > 0 ? 'MARKS' : 'PERCENTAGE',
          fallbackPassPercentage: asmt.passRule?.value ?? 60,
          status: visibleStatus,
          unlocked,
          ...(isTrainer
            ? {
                maxAttempts: 3,
                attemptsUsed,
                attemptNumber: Math.min(3, Math.max(1, attempt ? attemptsUsed : historyCount + 1)),
                nextAttemptNumber: Math.min(3, attemptsUsed + 1),
                canRequestNextAttempt,
                pendingRequest: pendingReq
                  ? {
                      id: pendingReq._id,
                      attemptNumber: pendingReq.attemptNumber,
                      status: pendingReq.status,
                      requestedAt: pendingReq.requestedAt,
                    }
                  : null,
              }
            : {}),
          attempt: attempt
            ? {
                id: attempt._id,
                status: visibleStatus,
                score: !isTrainer || attempt.resultReleased ? attempt.score : null,
                maxScore: attempt.maxScore,
                percentage: !isTrainer || attempt.resultReleased ? attempt.percentage : null,
                passed: !isTrainer ? null : attempt.resultReleased ? attempt.passed : null,
              }
            : null,
        };
      };

      const roundsSummary = isTrainer
        ? [
            buildRoundInfo(1, 'Round 1 – MCQ', 'MCQ', d.round1 || 20, r1Attempt, r1Status, true),
            buildRoundInfo(2, 'Round 2 – Subjective', 'Subjective', d.round2 || 20, r2Attempt, r2Status, r2Unlocked),
          ]
        : [
            buildRoundInfo(1, 'Round 1 – MCQ', 'MCQ', d.round1 || 20, r1Attempt, r1Status, true),
            buildRoundInfo(2, 'Round 2 – Subjective', 'Subjective', d.round2 || 20, r2Attempt, r2Status, r2Unlocked),
            buildRoundInfo(3, 'Round 3 – Programs', 'Programs', d.round3 || 30, r3Attempt, r3Status, r3Unlocked),
          ];

      const displayStatus = computeDisplayStatus(asmt, assignment, legacyAttempt, now);

      items.push({
        assessmentId: asmt._id,
        subjectId: assignment.subjectId || null,
        subjectName: subj?.name || asmt.domain,
        assignmentId: assignment._id,
        title: asmt.title,
        description: asmt.description,
        type: asmt.type,
        domain: subj?.name || asmt.domain,
        rounds: roundsSummary,
        durationMinutes: isTrainer
          ? (d.round1 || 20) + (d.round2 || 20)
          : (d.round1 || 20) + (d.round2 || 20) + (d.round3 || 30),
        questionCount: matchingQuestions.length,
        totalMarks: matchingQuestions.reduce((sum, q) => sum + (q.marks || 1), 0),
        passRule: asmt.passRule,
        availability: {
          startAt: assignment.availableFrom || asmt.availability?.startAt || null,
          endAt: assignment.availableUntil || asmt.availability?.endAt || null,
          timezone: asmt.availability?.timezone || 'Asia/Kolkata',
        },
        allowResume: asmt.allowResume,
        resultVisibility: asmt.resultVisibility,
        proctoringConfig: asmt.proctoringConfig,
        displayStatus,
        attempt: legacyAttempt
          ? {
              id: legacyAttempt._id,
              status: legacyAttempt.status,
              strikeCount: legacyAttempt.strikeCount,
              score: legacyAttempt.resultReleased ? legacyAttempt.score : null,
              maxScore: legacyAttempt.maxScore,
              percentage: legacyAttempt.resultReleased ? legacyAttempt.percentage : null,
              passed: legacyAttempt.resultReleased ? legacyAttempt.passed : null,
              resultReleased: legacyAttempt.resultReleased,
            }
          : null,
      });
    }

    res.json({ assessments: items });
  })
);

router.post(
  '/:id/request-attempt',
  requireAuth,
  requireRole('trainer'),
  requireOnboarded,
  asyncHandler(async (req, res) => {
    const { subjectId, roundNumber } = req.body || {};
    const rNum = Number(roundNumber);
    if (![1, 2].includes(rNum)) {
      throw new AppError(400, 'Invalid round number for trainer', 'VALIDATION_ERROR');
    }

    const resolvedSubjectId = subjectId && subjectId !== 'all' ? subjectId : null;
    const latestAttempt = await Attempt.findOne({
      userId: req.user._id,
      assessmentId: req.params.id,
      subjectId: resolvedSubjectId,
      roundNumber: rNum,
    }).lean();

    if (!latestAttempt) {
      throw new AppError(400, 'You must complete Attempt 1 before requesting another attempt.', 'NO_ATTEMPT');
    }
    if (latestAttempt.status === 'CLEARED') {
      throw new AppError(409, 'Round already cleared. No further attempts allowed.', 'ALREADY_CLEARED');
    }
    if (latestAttempt.status !== 'NOT_CLEARED') {
      throw new AppError(
        409,
        'Retake requests are only allowed when the round is Not Cleared (not for disqualified attempts).',
        'INVALID_STATUS'
      );
    }

    const historyCount = await AttemptHistory.countDocuments({
      userId: req.user._id,
      assessmentId: req.params.id,
      subjectId: resolvedSubjectId,
      roundNumber: rNum,
      reason: 'RETAKE_APPROVED',
    });
    const attemptsUsed = historyCount + 1;
    if (attemptsUsed >= 3) {
      throw new AppError(409, 'Maximum 3 attempts already reached for this round.', 'MAX_ATTEMPTS');
    }

    const existingPending = await RetakeRequest.findOne({
      userId: req.user._id,
      assessmentId: req.params.id,
      subjectId: resolvedSubjectId,
      roundNumber: rNum,
      status: 'PENDING',
    }).lean();
    if (existingPending) {
      return res.json({ request: existingPending, message: 'Request already pending admin approval.' });
    }

    const created = await RetakeRequest.create({
      userId: req.user._id,
      assessmentId: req.params.id,
      subjectId: resolvedSubjectId,
      roundNumber: rNum,
      attemptNumber: attemptsUsed + 1,
      previousAttemptId: latestAttempt._id,
      status: 'PENDING',
    });

    res.status(201).json({ request: created, message: `Attempt ${attemptsUsed + 1} request sent to admin.` });
  })
);

router.get(
  '/:id/instructions',
  requireAuth,
  requireRole('student', 'trainer'),
  requireOnboarded,
  asyncHandler(async (req, res) => {
    const subjectId = req.query.subjectId || null;
    const roundNumber = req.query.roundNumber ? Number(req.query.roundNumber) : null;

    const assessment = await Assessment.findOne({
      _id: req.params.id,
      status: 'PUBLISHED',
    }).lean();

    if (!assessment) {
      throw new AppError(404, 'Assessment not found or not accessible', 'ASSESSMENT_NOT_FOUND');
    }

    const assignments = await findEligibleAssignment(req.user, assessment._id, subjectId);
    if (!assignments.length) {
      throw new AppError(403, 'This assessment/subject is not assigned to you', 'NOT_ASSIGNED');
    }

    const qFilter = { assessmentId: assessment._id };
    if (subjectId) qFilter.subjectId = subjectId;
    if (roundNumber) qFilter.roundNumber = roundNumber;

    const [qCount, subjectDoc, existingAttempt] = await Promise.all([
      Question.countDocuments(qFilter),
      subjectId ? Subject.findById(subjectId).lean() : Promise.resolve(null),
      Attempt.findOne({
        userId: req.user._id,
        assessmentId: assessment._id,
        subjectId: subjectId || null,
        roundNumber: roundNumber || null,
      }).lean(),
    ]);

    let durationMinutes = assessment.durationMinutes;
    let effectiveQuestionCount = qCount;
    let effectivePassRule = assessment.passRule;

    if (subjectDoc) {
      if (subjectDoc.roundDurations) {
        if (roundNumber === 1) durationMinutes = subjectDoc.roundDurations.round1 || 20;
        else if (roundNumber === 2) durationMinutes = subjectDoc.roundDurations.round2 || 20;
        else if (roundNumber === 3) durationMinutes = subjectDoc.roundDurations.round3 || 30;
        else {
          durationMinutes =
            (subjectDoc.roundDurations.round1 || 20) +
            (subjectDoc.roundDurations.round2 || 20) +
            (subjectDoc.roundDurations.round3 || 30);
        }
      }
      if (roundNumber && subjectDoc.roundQuestionCounts) {
        const configured = Number(subjectDoc.roundQuestionCounts[`round${roundNumber}`]) || 0;
        if (roundNumber === 3 && configured === 0 && qCount >= 2) {
          effectiveQuestionCount = 2;
        } else if (configured > 0) {
          effectiveQuestionCount = Math.min(configured, qCount);
        }
      }
      if (roundNumber && subjectDoc.roundPassMarks) {
        const pm = Number(subjectDoc.roundPassMarks[`round${roundNumber}`]) || 0;
        if (pm > 0) {
          effectivePassRule = { type: 'ABSOLUTE', value: pm };
        }
      }
    }

    res.json({
      assessment: {
        id: assessment._id,
        subjectId: subjectId || null,
        subjectName: subjectDoc?.name || assessment.domain,
        roundNumber,
        title: assessment.title,
        description: assessment.description,
        instructions: assessment.instructions,
        type:
          roundNumber === 1
            ? 'MCQ'
            : roundNumber === 2
            ? 'Subjective'
            : roundNumber === 3
            ? 'Programs'
            : assessment.type,
        domain: subjectDoc?.name || assessment.domain,
        durationMinutes,
        questionCount: effectiveQuestionCount,
        passRule: effectivePassRule,
        negativeMarking: assessment.negativeMarking,
        proctoringConfig: assessment.proctoringConfig,
        allowResume: assessment.allowResume,
      },
      accommodatedProctoring: Boolean(req.user.accommodatedProctoring),
      existingAttempt: existingAttempt
        ? {
            id: existingAttempt._id,
            status: existingAttempt.status,
            strikeCount: existingAttempt.strikeCount,
          }
        : null,
    });
  })
);

export default router;
