import { Router } from 'express';
import { z } from 'zod';
import { Assessment } from '../../models/Assessment.js';
import { Subject } from '../../models/Subject.js';
import { Question } from '../../models/Question.js';
import { Attempt } from '../../models/Attempt.js';
import { AttemptHistory } from '../../models/AttemptHistory.js';
import { Answer } from '../../models/Answer.js';
import { ProctoringEvent } from '../../models/ProctoringEvent.js';
import { asyncHandler, AppError } from '../../utils/errors.js';
import { recordAudit } from '../../utils/audit.js';
import { requireAuth, requireRole, requireOnboarded } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { findEligibleAssignment } from '../assessments/assessments.routes.js';
import { executeCodeAgainstTests } from '../../utils/codeRunner.js';

const router = Router();

function sanitizeQuestion(q) {
  return {
    id: q._id,
    roundNumber: q.roundNumber,
    type: q.type,
    questionSubType: q.questionSubType || '',
    title: q.title || '',
    prompt: q.prompt,
    options: q.options || [],
    marks: q.marks,
    negativeMarks: q.negativeMarks,
    codingConfig:
      q.type === 'CODING'
        ? {
            mode: q.codingConfig?.mode || 'WRITE',
            language: q.codingConfig?.language || 'javascript',
            starterCode: q.codingConfig?.starterCode || '',
            starterCodes: {
              javascript: q.codingConfig?.starterCodes?.javascript || '',
              python: q.codingConfig?.starterCodes?.python || '',
              java: q.codingConfig?.starterCodes?.java || '',
              c: q.codingConfig?.starterCodes?.c || '',
              cpp: q.codingConfig?.starterCodes?.cpp || '',
            },
            constraints: q.codingConfig?.constraints || '',
            sampleTests: q.codingConfig?.sampleTests || [],
          }
        : null,
    tags: q.tags || [],
    difficulty: q.difficulty,
  };
}

export async function finalizeAttemptScoring(attempt, assessment, forcedStatus = null) {
  const qFilter = attempt.questionOrder?.length
    ? { _id: { $in: attempt.questionOrder } }
    : attempt.subjectId
    ? { assessmentId: assessment._id, subjectId: attempt.subjectId }
    : { assessmentId: assessment._id };

  const [questions, answers] = await Promise.all([
    Question.find(qFilter).lean(),
    Answer.find({ attemptId: attempt._id }).lean(),
  ]);

  const answerMap = new Map(answers.map((a) => [a.questionId.toString(), a]));
  let totalScore = 0;
  let maxScore = 0;

  for (const q of questions) {
    maxScore += q.marks || 0;
    const ans = answerMap.get(q._id.toString());
    if (!ans || ans.answer === null || ans.answer === undefined || ans.answer === '') {
      continue;
    }

    if (q.type === 'MCQ') {
      if (String(ans.answer) === String(q.correctAnswer)) {
        totalScore += q.marks || 0;
        await Answer.updateOne({ _id: ans._id }, { $set: { marksAwarded: q.marks || 0 } });
      } else {
        const penalty =
          q.negativeMarks > 0
            ? q.negativeMarks
            : assessment.negativeMarking?.enabled
            ? assessment.negativeMarking.penaltyPerWrong || 0
            : 0;
        totalScore -= penalty;
        await Answer.updateOne({ _id: ans._id }, { $set: { marksAwarded: -penalty } });
      }
    } else if (q.type === 'SUBJECTIVE') {
      const answerText = String(ans.answer || '').trim().toLowerCase();
      const kwList = Array.isArray(q.keywords) ? q.keywords.map((k) => String(k).trim().toLowerCase()).filter(Boolean) : [];
      if (answerText && kwList.length > 0) {
        const matchedCount = kwList.filter((kw) => answerText.includes(kw)).length;
        const awarded =
          matchedCount > 0
            ? Number(((matchedCount / kwList.length) * (q.marks || 1)).toFixed(2))
            : 0;
        totalScore += awarded;
        await Answer.updateOne({ _id: ans._id }, { $set: { marksAwarded: awarded } });
      } else {
        await Answer.updateOne({ _id: ans._id }, { $set: { marksAwarded: Number(ans.marksAwarded) || 0 } });
        totalScore += Number(ans.marksAwarded) || 0;
      }
    } else if (q.type === 'CODING') {
      const codeStr = typeof ans.answer === 'string' ? ans.answer : ans.answer?.code || '';
      const lang =
        (typeof ans.answer === 'object' && ans.answer?.language) ||
        q.codingConfig?.language ||
        'javascript';
      if (codeStr.trim()) {
        const allTests = [
          ...(q.codingConfig?.sampleTests || []),
          ...(q.codingConfig?.hiddenTests || []),
        ];
        let allPassed = false;
        if (allTests.length > 0) {
          const runRes = await executeCodeAgainstTests({
            language: lang,
            code: codeStr,
            testCases: allTests,
          });
          allPassed = runRes.allPassed;
        } else {
          allPassed = Boolean(typeof ans.answer === 'object' && ans.answer?.allPassed);
        }
        const awarded = allPassed ? q.marks || 0 : 0;
        totalScore += awarded;
        await Answer.updateOne({ _id: ans._id }, { $set: { marksAwarded: awarded } });
      }
    }
  }

  totalScore = Math.max(0, Number(totalScore.toFixed(2)));
  const percentage = maxScore > 0 ? Number(((totalScore / maxScore) * 100).toFixed(2)) : 0;

  let roundPassMark = 0;
  if (attempt.subjectId && attempt.roundNumber) {
    const subj = await Subject.findById(attempt.subjectId).select('roundPassMarks').lean();
    const pm = Number(subj?.roundPassMarks?.[`round${attempt.roundNumber}`]) || 0;
    if (pm > 0) roundPassMark = pm;
  }

  let passed = false;
  if (roundPassMark > 0) {
    passed = totalScore >= roundPassMark;
  } else if (assessment.passRule?.type === 'ABSOLUTE') {
    passed = totalScore >= (assessment.passRule.value || 0);
  } else {
    passed = percentage >= (assessment.passRule?.value ?? 60);
  }

  const isStudentTrack =
    Array.isArray(assessment.allowedRoles) &&
    assessment.allowedRoles.includes('student') &&
    !assessment.allowedRoles.includes('trainer');
  const isRound2PendingReview = attempt.roundNumber === 2 && !forcedStatus;
  const deferFinalStatus = !forcedStatus && (isStudentTrack || isRound2PendingReview);

  let finalStatus = forcedStatus;
  if (!finalStatus) {
    finalStatus = deferFinalStatus ? 'SUBMITTED' : passed ? 'CLEARED' : 'NOT_CLEARED';
  }

  const resultReleased = deferFinalStatus
    ? false
    : assessment.resultVisibility !== 'ADMIN_RELEASE';

  attempt.score = totalScore;
  attempt.maxScore = maxScore;
  attempt.percentage = percentage;
  attempt.passed = deferFinalStatus ? null : passed;
  attempt.status = finalStatus;
  attempt.submittedAt = new Date();
  attempt.lockedAt = new Date();
  attempt.resultReleased = resultReleased;
  await attempt.save();

  return attempt;
}

const startSchema = z.object({
  assessmentId: z.string().min(1, 'Assessment ID is required'),
  subjectId: z.string().nullable().optional(),
  roundNumber: z.number().int().min(1).max(3).nullable().optional(),
});

router.post(
  '/start',
  requireAuth,
  requireRole('student', 'trainer'),
  requireOnboarded,
  validate(startSchema),
  asyncHandler(async (req, res) => {
    const { assessmentId, subjectId, roundNumber } = req.validated;
    const assessment = await Assessment.findOne({
      _id: assessmentId,
      status: 'PUBLISHED',
    }).lean();

    if (!assessment) {
      throw new AppError(404, 'Assessment not found or not accessible', 'ASSESSMENT_NOT_FOUND');
    }

    const assignments = await findEligibleAssignment(req.user, assessment._id, subjectId || null);
    if (!assignments.length) {
      throw new AppError(403, 'You are not assigned to this assessment/subject', 'NOT_ASSIGNED');
    }

    const assignment = assignments[0];
    const resolvedSubjectId = assignment.subjectId || subjectId || null;
    const resolvedRound = roundNumber || null;

    if (req.user.role === 'trainer' && resolvedRound === 3) {
      throw new AppError(403, 'Trainers only have 2 rounds (Round 1 & Round 2).', 'ROUND_NOT_APPLICABLE');
    }

    // Progressive round unlock validation applies to Trainers only (Students can attend all 3 rounds freely)
    if (req.user.role === 'trainer' && resolvedRound === 2) {
      const r1 = await Attempt.findOne({
        userId: req.user._id,
        assessmentId: assessment._id,
        subjectId: resolvedSubjectId,
        roundNumber: 1,
      }).lean();
      if (!r1 || r1.status !== 'CLEARED') {
        throw new AppError(403, 'Clear Round 1 to unlock Round 2.', 'ROUND_LOCKED');
      }
    }

    const now = new Date();
    const startAt = assignment.availableFrom || assessment.availability?.startAt;
    const endAt = assignment.availableUntil || assessment.availability?.endAt;

    if (startAt && new Date(startAt) > now) {
      throw new AppError(403, 'This assessment is not open yet', 'NOT_OPEN');
    }
    if (endAt && new Date(endAt) < now) {
      throw new AppError(403, 'This assessment availability window has expired', 'EXPIRED');
    }

    const policyKey = `${req.user._id.toString()}:${assessment._id.toString()}:${
      resolvedSubjectId ? resolvedSubjectId.toString() : 'all'
    }${resolvedRound ? `:r${resolvedRound}` : ''}`;
    const existing = await Attempt.findOne({ policyKey });

    if (existing) {
      if (existing.status === 'IN_PROGRESS' && assessment.allowResume && new Date(existing.expiresAt) > now) {
        return res.json({
          attempt: {
            id: existing._id,
            status: existing.status,
            startedAt: existing.startedAt,
            expiresAt: existing.expiresAt,
            strikeCount: existing.strikeCount,
          },
          resumed: true,
        });
      }
      throw new AppError(
        409,
        'Single attempt policy: an attempt has already been created or completed for this round.',
        'ATTEMPT_LOCKED'
      );
    }

    const qFilter = { assessmentId: assessment._id };
    if (resolvedSubjectId) qFilter.subjectId = resolvedSubjectId;
    if (resolvedRound) qFilter.roundNumber = resolvedRound;
    const questions = await Question.find(qFilter).sort({ roundNumber: 1, _id: 1 }).lean();
    if (!questions.length) {
      throw new AppError(400, 'No questions configured for this round', 'NO_QUESTIONS');
    }

    let durationMinutes = assessment.durationMinutes;
    let configuredQuestionCount = 0;
    if (resolvedSubjectId) {
      const subj = await Subject.findById(resolvedSubjectId).lean();
      if (subj?.roundDurations) {
        if (resolvedRound === 1) durationMinutes = subj.roundDurations.round1 || 20;
        else if (resolvedRound === 2) durationMinutes = subj.roundDurations.round2 || 20;
        else if (resolvedRound === 3) durationMinutes = subj.roundDurations.round3 || 30;
        else {
          const sum =
            (Number(subj.roundDurations.round1) || 0) +
            (Number(subj.roundDurations.round2) || 0) +
            (Number(subj.roundDurations.round3) || 0);
          if (sum > 0) durationMinutes = sum;
        }
      }
      if (resolvedRound && subj?.roundQuestionCounts) {
        configuredQuestionCount = Number(subj.roundQuestionCounts[`round${resolvedRound}`]) || 0;
      }
    }

    const fisherYatesShuffle = (arr) => {
      const copy = [...arr];
      for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
      }
      return copy;
    };

    let questionIds = questions.map((q) => q._id);
    if (resolvedRound === 3) {
      // Round 3 always serves 2 shuffled questions: Q1 = Write Code, Q2 = Debug Code
      const isDebugQ = (q) => q.codingConfig?.mode === 'DEBUG' || /^debug\b/i.test(q.title || '');
      const writePool = fisherYatesShuffle(questions.filter((q) => !isDebugQ(q)));
      const debugPool = fisherYatesShuffle(questions.filter((q) => isDebugQ(q)));
      const picked = [];
      if (writePool.length > 0) picked.push(writePool[0]);
      if (debugPool.length > 0) picked.push(debugPool[0]);
      if (picked.length < 2) {
        const usedIds = new Set(picked.map((x) => x._id.toString()));
        const remaining = fisherYatesShuffle(questions).filter((x) => !usedIds.has(x._id.toString()));
        while (picked.length < 2 && remaining.length > 0) {
          picked.push(remaining.shift());
        }
      }
      questionIds = picked.map((q) => q._id);
    } else if (req.user.role === 'trainer' && resolvedRound === 2) {
      // Trainer Round 2: exclude previously seen questions from Attempt 1/2, shuffle per category,
      // and strictly interleave: NORMAL -> SCENARIO -> CODING -> NORMAL -> SCENARIO -> CODING ...
      const prevHistories = await AttemptHistory.find({
        userId: req.user._id,
        assessmentId: assessment._id,
        subjectId: resolvedSubjectId,
        roundNumber: 2,
      })
        .select('questionOrder')
        .lean();
      const seenSet = new Set();
      for (const h of prevHistories) {
        for (const qid of h.questionOrder || []) seenSet.add(qid.toString());
      }

      const targetCount =
        configuredQuestionCount > 0 ? Math.min(configuredQuestionCount, questions.length) : questions.length;

      const unseen = questions.filter((q) => !seenSet.has(q._id.toString()));
      const seen = questions.filter((q) => seenSet.has(q._id.toString()));

      const buildInterleaved = (pool) => {
        const normal = fisherYatesShuffle(
          pool.filter((q) => !q.questionSubType || q.questionSubType === 'NORMAL')
        );
        const scenario = fisherYatesShuffle(
          pool.filter((q) => q.questionSubType === 'SCENARIO')
        );
        const coding = fisherYatesShuffle(
          pool.filter((q) => q.questionSubType === 'CODING')
        );
        const out = [];
        let idx = 0;
        while (out.length < targetCount && (normal.length > 0 || scenario.length > 0 || coding.length > 0)) {
          const buckets = [normal, scenario, coding];
          const b = buckets[idx % 3];
          idx += 1;
          if (b.length > 0) {
            out.push(b.shift());
          }
        }
        return out;
      };

      const picked = buildInterleaved(unseen);
      if (picked.length < targetCount && seen.length > 0) {
        const pickedSet = new Set(picked.map((x) => x._id.toString()));
        const fallback = buildInterleaved(seen.filter((x) => !pickedSet.has(x._id.toString())));
        for (const item of fallback) {
          if (picked.length >= targetCount) break;
          picked.push(item);
        }
      }
      questionIds = picked.map((q) => q._id);
    } else if (req.user.role === 'trainer') {
      // Trainer Round 1 retakes: exclude previous attempt's questions and fully reshuffle
      const prevHistories = await AttemptHistory.find({
        userId: req.user._id,
        assessmentId: assessment._id,
        subjectId: resolvedSubjectId,
        roundNumber: resolvedRound || 1,
      })
        .select('questionOrder')
        .lean();
      const seenSet = new Set();
      for (const h of prevHistories) {
        for (const qid of h.questionOrder || []) seenSet.add(qid.toString());
      }
      const targetCount =
        configuredQuestionCount > 0 ? Math.min(configuredQuestionCount, questions.length) : questions.length;
      const unseenIds = fisherYatesShuffle(
        questions.filter((q) => !seenSet.has(q._id.toString())).map((q) => q._id)
      );
      const seenIds = fisherYatesShuffle(
        questions.filter((q) => seenSet.has(q._id.toString())).map((q) => q._id)
      );
      questionIds = [...unseenIds, ...seenIds].slice(0, targetCount);
    } else if (configuredQuestionCount > 0 && configuredQuestionCount < questionIds.length) {
      // Shuffle per student and pick the configured subset (e.g., 50 out of 100)
      questionIds = fisherYatesShuffle(questionIds).slice(0, configuredQuestionCount);
    } else if (assessment.shuffleQuestions) {
      questionIds = fisherYatesShuffle(questionIds);
    }

    let initialStrikeCount = 0;
    if (req.user.role === 'trainer') {
      // Carry over warnings from the previous attempt of this same round; only Admin Reset clears them to 0
      const latestRetake = await AttemptHistory.findOne({
        userId: req.user._id,
        assessmentId: assessment._id,
        subjectId: resolvedSubjectId,
        roundNumber: resolvedRound || 1,
        reason: 'RETAKE_APPROVED',
      })
        .sort({ resetAt: -1 })
        .select('strikeCount')
        .lean();
      if (latestRetake?.strikeCount) {
        initialStrikeCount = latestRetake.strikeCount;
      }
    }

    const startedAt = new Date();
    const expiresAt = new Date(startedAt.getTime() + durationMinutes * 60 * 1000);

    try {
      const attempt = await Attempt.create({
        assessmentId: assessment._id,
        subjectId: resolvedSubjectId,
        roundNumber: resolvedRound,
        assignmentId: assignment._id,
        userId: req.user._id,
        policyKey,
        status: 'IN_PROGRESS',
        startedAt,
        expiresAt,
        strikeCount: initialStrikeCount,
        accommodated: Boolean(req.user.accommodatedProctoring),
        questionOrder: questionIds,
      });

      await recordAudit({
        actorId: req.user._id,
        action: 'ATTEMPT_STARTED',
        targetType: 'Attempt',
        targetId: attempt._id,
        after: { assessmentId: assessment._id, expiresAt },
        req,
      });

      res.status(201).json({
        attempt: {
          id: attempt._id,
          status: attempt.status,
          startedAt: attempt.startedAt,
          expiresAt: attempt.expiresAt,
          strikeCount: attempt.strikeCount,
        },
        resumed: false,
      });
    } catch (err) {
      if (err.code === 11000) {
        throw new AppError(
          409,
          'Single attempt policy: concurrent attempt creation blocked.',
          'ATTEMPT_LOCKED'
        );
      }
      throw err;
    }
  })
);

router.get(
  '/:id',
  requireAuth,
  requireRole('student', 'trainer'),
  asyncHandler(async (req, res) => {
    const attempt = await Attempt.findById(req.params.id);
    if (!attempt) {
      throw new AppError(404, 'Attempt not found', 'ATTEMPT_NOT_FOUND');
    }
    if (attempt.userId.toString() !== req.user._id.toString()) {
      throw new AppError(403, 'You do not own this attempt', 'FORBIDDEN');
    }

    const assessment = await Assessment.findById(attempt.assessmentId).lean();
    if (!assessment) {
      throw new AppError(404, 'Assessment not found', 'ASSESSMENT_NOT_FOUND');
    }

    const now = new Date();
    if (attempt.status === 'IN_PROGRESS' && new Date(attempt.expiresAt) <= now) {
      await finalizeAttemptScoring(attempt, assessment, 'TIME_EXPIRED');
    }

    const [questions, answers] = await Promise.all([
      Question.find({ assessmentId: assessment._id }).lean(),
      Answer.find({ attemptId: attempt._id }).lean(),
    ]);

    const qMap = new Map(questions.map((q) => [q._id.toString(), q]));
    const orderedQuestions =
      attempt.questionOrder?.length > 0
        ? attempt.questionOrder.map((id) => qMap.get(id.toString())).filter(Boolean)
        : questions;

    const remainingSeconds =
      attempt.status === 'IN_PROGRESS'
        ? Math.max(0, Math.floor((new Date(attempt.expiresAt).getTime() - now.getTime()) / 1000))
        : 0;

    let effectivePassRule = assessment.passRule;
    if (attempt.subjectId && attempt.roundNumber) {
      const subj = await Subject.findById(attempt.subjectId).select('roundPassMarks').lean();
      const pm = Number(subj?.roundPassMarks?.[`round${attempt.roundNumber}`]) || 0;
      if (pm > 0) {
        effectivePassRule = { type: 'ABSOLUTE', value: pm };
      }
    }

    res.json({
      attempt: {
        id: attempt._id,
        assessmentId: attempt.assessmentId,
        subjectId: attempt.subjectId || null,
        roundNumber: attempt.roundNumber || null,
        status: attempt.status,
        startedAt: attempt.startedAt,
        expiresAt: attempt.expiresAt,
        submittedAt: attempt.submittedAt,
        lockedAt: attempt.lockedAt,
        strikeCount: attempt.strikeCount,
        remainingSeconds,
        accommodated: attempt.accommodated,
        warningThreshold: assessment.proctoringConfig?.warningThreshold ?? 3,
      },
      assessment: {
        id: assessment._id,
        title: assessment.title,
        type: assessment.type,
        durationMinutes: assessment.durationMinutes,
        passRule: effectivePassRule,
        proctoringConfig: assessment.proctoringConfig,
      },
      questions: attempt.status === 'IN_PROGRESS' ? orderedQuestions.map(sanitizeQuestion) : [],
      answers: answers.map((a) => ({
        questionId: a.questionId,
        answer: a.answer,
        savedAt: a.savedAt,
      })),
    });
  })
);

const answerSchema = z.object({
  answer: z.any(),
});

router.put(
  '/:id/answers/:questionId',
  requireAuth,
  requireRole('student', 'trainer'),
  validate(answerSchema),
  asyncHandler(async (req, res) => {
    const attempt = await Attempt.findById(req.params.id);
    if (!attempt) {
      throw new AppError(404, 'Attempt not found', 'ATTEMPT_NOT_FOUND');
    }
    if (attempt.userId.toString() !== req.user._id.toString()) {
      throw new AppError(403, 'Forbidden', 'FORBIDDEN');
    }
    if (attempt.status !== 'IN_PROGRESS' || attempt.lockedAt) {
      throw new AppError(409, 'Attempt is locked or already completed', 'ATTEMPT_LOCKED');
    }

    const now = new Date();
    if (new Date(attempt.expiresAt) <= now) {
      const assessment = await Assessment.findById(attempt.assessmentId).lean();
      await finalizeAttemptScoring(attempt, assessment, 'TIME_EXPIRED');
      throw new AppError(409, 'Assessment time has expired', 'TIME_EXPIRED');
    }

    const question = await Question.findOne({
      _id: req.params.questionId,
      assessmentId: attempt.assessmentId,
    }).lean();
    if (!question) {
      throw new AppError(404, 'Question not found in this assessment', 'QUESTION_NOT_FOUND');
    }

    const saved = await Answer.findOneAndUpdate(
      { attemptId: attempt._id, questionId: question._id },
      {
        $set: {
          answer: req.validated.answer,
          savedAt: now,
        },
      },
      { upsert: true, new: true }
    );

    res.json({
      questionId: saved.questionId,
      savedAt: saved.savedAt,
    });
  })
);

const STRIKE_EVENT_TYPES = new Set([
  'FULLSCREEN_EXIT',
  'TAB_SWITCH',
  'WINDOW_BLUR',
  'COPY_PASTE',
  'CONTEXT_MENU',
  'PRINT_SCREEN',
  'CAMERA_LOST',
  'FACE_ABSENT',
  'MULTIPLE_FACES',
  'GAZE_AWAY',
  'PHONE_DETECTED',
]);

const eventSchema = z.object({
  eventType: z.enum([
    'FULLSCREEN_EXIT',
    'TAB_SWITCH',
    'WINDOW_BLUR',
    'COPY_PASTE',
    'CONTEXT_MENU',
    'PRINT_SCREEN',
    'CAMERA_LOST',
    'FACE_ABSENT',
    'MULTIPLE_FACES',
    'GAZE_AWAY',
    'PHONE_DETECTED',
  ]),
  confidence: z.number().min(0).max(1).optional().default(1),
  idempotencyKey: z.string().max(120).optional(),
  metadata: z.record(z.any()).optional().default({}),
  modelVersion: z.string().max(60).optional().default('browser-v1'),
});

router.post(
  '/:id/events',
  requireAuth,
  requireRole('student', 'trainer'),
  validate(eventSchema),
  asyncHandler(async (req, res) => {
    const attempt = await Attempt.findById(req.params.id);
    if (!attempt) {
      throw new AppError(404, 'Attempt not found', 'ATTEMPT_NOT_FOUND');
    }
    if (attempt.userId.toString() !== req.user._id.toString()) {
      throw new AppError(403, 'Forbidden', 'FORBIDDEN');
    }

    if (attempt.status !== 'IN_PROGRESS') {
      return res.json({
        status: attempt.status,
        strikeCount: attempt.strikeCount,
        disqualified: attempt.status === 'DISQUALIFIED',
        message: 'Attempt is no longer in progress',
      });
    }

    const { eventType, confidence, idempotencyKey, metadata, modelVersion } = req.validated;

    if (idempotencyKey) {
      const existingEvent = await ProctoringEvent.findOne({
        attemptId: attempt._id,
        idempotencyKey,
      }).lean();
      if (existingEvent) {
        return res.json({
          status: attempt.status,
          strikeCount: attempt.strikeCount,
          strikeNumber: existingEvent.strikeNumber,
          action: existingEvent.action,
          disqualified: attempt.status === 'DISQUALIFIED',
          deduplicated: true,
        });
      }
    }

    const assessment = await Assessment.findById(attempt.assessmentId).lean();
    const warningThreshold = assessment?.proctoringConfig?.warningThreshold ?? 3;

    // Prevent double-strikes from a single user action (e.g., PrintScreen + window blur firing together)
    const lastStrikeEvent = await ProctoringEvent.findOne({
      attemptId: attempt._id,
      action: { $in: ['WARNING_ISSUED', 'DISQUALIFIED'] },
    })
      .sort({ occurredAt: -1 })
      .lean();
    const withinCooldown =
      lastStrikeEvent && Date.now() - new Date(lastStrikeEvent.occurredAt).getTime() < 800;

    const issuesStrike = STRIKE_EVENT_TYPES.has(eventType) && !attempt.accommodated && !withinCooldown;
    let action = 'LOGGED';
    let strikeNumber = attempt.strikeCount;

    if (issuesStrike) {
      attempt.strikeCount += 1;
      strikeNumber = attempt.strikeCount;

      if (strikeNumber > warningThreshold) {
        action = 'DISQUALIFIED';
        attempt.status = 'DISQUALIFIED';
        attempt.lockedAt = new Date();
        attempt.submittedAt = new Date();
      } else {
        action = 'WARNING_ISSUED';
      }
      await attempt.save();
    }

    await ProctoringEvent.create({
      attemptId: attempt._id,
      userId: req.user._id,
      eventType,
      confidence,
      strikeNumber,
      action,
      idempotencyKey: idempotencyKey || undefined,
      metadata,
      modelVersion,
      occurredAt: new Date(),
    });

    if (action === 'DISQUALIFIED') {
      await recordAudit({
        actorId: req.user._id,
        action: 'ATTEMPT_DISQUALIFIED',
        targetType: 'Attempt',
        targetId: attempt._id,
        after: { strikeCount: attempt.strikeCount, triggerEvent: eventType },
        reason: `Exceeded maximum warnings (${warningThreshold})`,
        req,
      });
    }

    res.json({
      status: attempt.status,
      strikeCount: attempt.strikeCount,
      strikeNumber,
      warningThreshold,
      action,
      disqualified: attempt.status === 'DISQUALIFIED',
    });
  })
);

router.post(
  '/:id/run-code',
  requireAuth,
  requireRole('student', 'trainer'),
  asyncHandler(async (req, res) => {
    const { questionId, language, code } = req.body || {};
    if (!questionId) {
      throw new AppError(400, 'Question ID is required', 'VALIDATION_ERROR');
    }

    const attempt = await Attempt.findById(req.params.id);
    if (!attempt) throw new AppError(404, 'Attempt not found', 'ATTEMPT_NOT_FOUND');
    if (attempt.userId.toString() !== req.user._id.toString()) {
      throw new AppError(403, 'You do not own this attempt', 'FORBIDDEN');
    }
    if (attempt.status !== 'IN_PROGRESS') {
      throw new AppError(409, 'Attempt is locked', 'ATTEMPT_LOCKED');
    }

    const question = await Question.findById(questionId).lean();
    if (!question || question.type !== 'CODING') {
      throw new AppError(404, 'Coding question not found', 'QUESTION_NOT_FOUND');
    }

    const allTests = [
      ...(question.codingConfig?.sampleTests || []),
      ...(question.codingConfig?.hiddenTests || []),
    ];

    const runRes = await executeCodeAgainstTests({
      language: language || question.codingConfig?.language || 'javascript',
      code: code || '',
      testCases: allTests,
    });

    const answerPayload = {
      language: language || question.codingConfig?.language || 'javascript',
      code: code || '',
      testResults: runRes.results,
      allPassed: runRes.allPassed,
    };

    await Answer.findOneAndUpdate(
      { attemptId: attempt._id, questionId: question._id },
      { $set: { answer: answerPayload, savedAt: new Date() } },
      { upsert: true, new: true }
    );

    res.json({
      results: runRes.results,
      allPassed: runRes.allPassed,
    });
  })
);

router.post(
  '/:id/submit',
  requireAuth,
  requireRole('student', 'trainer'),
  asyncHandler(async (req, res) => {
    const attempt = await Attempt.findById(req.params.id);
    if (!attempt) {
      throw new AppError(404, 'Attempt not found', 'ATTEMPT_NOT_FOUND');
    }
    if (attempt.userId.toString() !== req.user._id.toString()) {
      throw new AppError(403, 'Forbidden', 'FORBIDDEN');
    }

    if (attempt.status === 'DISQUALIFIED') {
      throw new AppError(409, 'Attempt was disqualified and locked', 'ATTEMPT_DISQUALIFIED');
    }

    const assessment = await Assessment.findById(attempt.assessmentId).lean();
    if (!assessment) {
      throw new AppError(404, 'Assessment not found', 'ASSESSMENT_NOT_FOUND');
    }

    // Idempotent submit
    if (['CLEARED', 'NOT_CLEARED', 'SUBMITTED', 'TIME_EXPIRED'].includes(attempt.status)) {
      return res.json({
        attempt: {
          id: attempt._id,
          status: attempt.status,
          score: attempt.resultReleased ? attempt.score : null,
          maxScore: attempt.maxScore,
          percentage: attempt.resultReleased ? attempt.percentage : null,
          passed: attempt.resultReleased ? attempt.passed : null,
          resultReleased: attempt.resultReleased,
          submittedAt: attempt.submittedAt,
        },
      });
    }

    const isExpired = new Date(attempt.expiresAt) <= new Date();
    await finalizeAttemptScoring(attempt, assessment, isExpired ? 'TIME_EXPIRED' : null);

    await recordAudit({
      actorId: req.user._id,
      action: 'ATTEMPT_SUBMITTED',
      targetType: 'Attempt',
      targetId: attempt._id,
      after: { status: attempt.status, score: attempt.score, percentage: attempt.percentage },
      req,
    });

    res.json({
      attempt: {
        id: attempt._id,
        assessmentId: attempt.assessmentId,
        subjectId: attempt.subjectId || null,
        roundNumber: attempt.roundNumber || null,
        status: attempt.status,
        score: attempt.resultReleased ? attempt.score : null,
        maxScore: attempt.maxScore,
        percentage: attempt.resultReleased ? attempt.percentage : null,
        passed: attempt.resultReleased ? attempt.passed : null,
        resultReleased: attempt.resultReleased,
        submittedAt: attempt.submittedAt,
      },
    });
  })
);

export default router;
