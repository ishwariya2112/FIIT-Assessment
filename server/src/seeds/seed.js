import bcrypt from 'bcryptjs';
import { connectDB } from '../config/db.js';
import { env } from '../config/env.js';
import { User } from '../models/User.js';
import { StudentProfile } from '../models/StudentProfile.js';
import { TrainerProfile } from '../models/TrainerProfile.js';
import { PolicyVersion } from '../models/PolicyVersion.js';
import { PolicyAcceptance } from '../models/PolicyAcceptance.js';
import { Assessment } from '../models/Assessment.js';
import { Subject } from '../models/Subject.js';
import { Question } from '../models/Question.js';
import { Assignment } from '../models/Assignment.js';
import { Attempt } from '../models/Attempt.js';
import { ProctoringEvent } from '../models/ProctoringEvent.js';
import { SystemSetting } from '../models/SystemSetting.js';

async function upsertUser(data) {
  const existing = await User.findOne({ email: data.email });
  if (existing) return existing;
  return User.create(data);
}

export async function runSeed({ withDemoAssessments = false } = {}) {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Refusing to run seed script in production environment.');
  }

  const adminHash = await bcrypt.hash('FiitAdmin@2026', 10);
  const userHash = await bcrypt.hash('FiitUser@2026', 10);

  // 1. Admin accounts
  const superAdmin = await upsertUser({
    fullName: 'FIIT Super Admin',
    email: 'superadmin@fiit.co.in',
    passwordHash: adminHash,
    role: 'admin',
    adminLevel: 'SUPER_ADMIN',
    status: 'ACTIVE',
    emailVerifiedAt: new Date(),
  });

  await upsertUser({
    fullName: 'FIIT Assessment Admin',
    email: 'assessment.admin@fiit.co.in',
    passwordHash: adminHash,
    role: 'admin',
    adminLevel: 'ASSESSMENT_ADMIN',
    status: 'ACTIVE',
    emailVerifiedAt: new Date(),
  });

  await upsertUser({
    fullName: 'FIIT Reviewer',
    email: 'reviewer@fiit.co.in',
    passwordHash: adminHash,
    role: 'admin',
    adminLevel: 'REVIEWER',
    status: 'ACTIVE',
    emailVerifiedAt: new Date(),
  });

  // 2. Policy Version
  let policy = await PolicyVersion.findOne({ version: '1.0' });
  if (!policy) {
    await PolicyVersion.updateMany({ active: true }, { $set: { active: false } });
    policy = await PolicyVersion.create({
      version: '1.0',
      title: 'FIIT Assessment Instructions & Code of Conduct (v1.0)',
      active: true,
      publishedBy: superAdmin._id,
      content: `1. Single-Attempt Policy: Each assigned assessment permits strictly ONE attempt. Once started, you cannot restart or retake it.\n2. Fullscreen & Focus: You must remain in fullscreen mode throughout the assessment. Exiting fullscreen, switching tabs, or losing window focus will be recorded as a violation.\n3. Three-Warnings Maximum: Strikes 1, 2, and 3 issue progressive warnings. A 4th confirmed violation automatically disqualifies and locks your attempt.\n4. Webcam Proctoring: Keep your face clearly visible in the webcam frame. No secondary devices, impersonation, or external assistance is permitted.\n5. Academic Integrity: Copy, paste, cut, context-menu, and screenshot shortcuts are restricted and monitored.`,
    });
  }

  await SystemSetting.findOneAndUpdate(
    { key: 'requireTrainerApproval' },
    { key: 'requireTrainerApproval', value: false, updatedBy: superAdmin._id },
    { upsert: true }
  );

  // 3. Students (5) & Trainers (3)
  const students = [];
  for (let i = 1; i <= 5; i++) {
    const s = await upsertUser({
      fullName: `Student Demo ${i}`,
      email: `student${i}@fiit.co.in`,
      passwordHash: userHash,
      role: 'student',
      status: 'ACTIVE',
      cohort: i <= 3 ? 'BATCH-2026-A' : 'BATCH-2026-B',
      domain: i % 2 === 0 ? 'Data Science' : 'Full Stack Development',
      emailVerifiedAt: new Date(),
    });
    students.push(s);

    // Leave student5 without onboarding so fresh onboarding can be tested directly
    if (i <= 4) {
      await PolicyAcceptance.findOneAndUpdate(
        { userId: s._id, policyVersionId: policy._id },
        {
          $setOnInsert: {
            userId: s._id,
            policyVersionId: policy._id,
            version: policy.version,
            acceptedAt: new Date(),
            metadata: { ip: '127.0.0.1', userAgent: 'seed-script' },
          },
        },
        { upsert: true }
      );
      await StudentProfile.findOneAndUpdate(
        { userId: s._id },
        {
          $setOnInsert: {
            userId: s._id,
            phone: `987654321${i}`,
            registrationNumber: `FIIT-2026-00${i}`,
            batch: i <= 3 ? 'BATCH-2026-A' : 'BATCH-2026-B',
            courseCompletion: '100% (Completed)',
            college: 'FIIT Partner Institute of Technology',
            location: 'Chennai',
            passedOutYear: '2026',
            degree: 'B.E / B.Tech',
            specialization: 'Computer Science & Engineering',
            profileCompletedAt: new Date(),
          },
        },
        { upsert: true }
      );
    }
  }

  const trainers = [];
  for (let i = 1; i <= 3; i++) {
    const t = await upsertUser({
      fullName: `Trainer Demo ${i}`,
      email: `trainer${i}@fiit.co.in`,
      passwordHash: userHash,
      role: 'trainer',
      status: 'ACTIVE',
      cohort: 'TRAINER-COHORT-2026',
      domain: 'Full Stack Development',
      emailVerifiedAt: new Date(),
    });
    trainers.push(t);

    await PolicyAcceptance.findOneAndUpdate(
      { userId: t._id, policyVersionId: policy._id },
      {
        $setOnInsert: {
          userId: t._id,
          policyVersionId: policy._id,
          version: policy.version,
          acceptedAt: new Date(),
          metadata: { ip: '127.0.0.1', userAgent: 'seed-script' },
        },
      },
      { upsert: true }
    );
    await TrainerProfile.findOneAndUpdate(
      { userId: t._id },
      {
        $setOnInsert: {
          userId: t._id,
          phone: `912345678${i}`,
          organization: 'FIIT Skill Development Centre',
          qualification: 'M.Tech Computer Science',
          experience: `${3 + i} years`,
          specialization: 'MERN Stack & Cloud',
          domain: 'Full Stack Development',
          city: 'Bengaluru',
          skills: ['React', 'Express', 'MongoDB', 'System Design'],
          certifications: ['AWS Certified Developer'],
          profileCompletedAt: new Date(),
        },
      },
      { upsert: true }
    );
  }

  if (!withDemoAssessments) {
    return {
      studentsCount: students.length,
      trainersCount: trainers.length,
      assessments: [],
    };
  }

  // 4. Assessments & Questions (only when withDemoAssessments = true, e.g. automated tests)
  async function ensureAssessment(spec, questionsFactory) {
    let asmt = await Assessment.findOne({ title: spec.title });
    if (!asmt) {
      asmt = await Assessment.create({ ...spec, createdBy: superAdmin._id });
      const qs = questionsFactory(asmt._id);
      await Question.insertMany(qs);
      asmt.questionCount = qs.length;
      asmt.totalMarks = qs.reduce((sum, q) => sum + (q.marks || 1), 0);
      await asmt.save();
    }
    return asmt;
  }

  // Clean up legacy multi-round assessments so only the single-round assessment is active
  await Assessment.updateMany(
    {
      title: {
        $in: [
          'Round 1 – Computer Fundamentals',
          'Round 2 – Technical MCQ Assessment',
          'Round 3 – Technical Coding Round',
          'HR Executive – Single Round Evaluation',
        ],
      },
    },
    { $set: { status: 'ARCHIVED' } }
  );

  const compFundamentals = await ensureAssessment(
    {
      title: 'FIIT Assessment – Technical & Aptitude Evaluation',
      description: 'Single-round comprehensive evaluation covering core CS, aptitude, and technical fundamentals.',
      instructions: 'Answer all 25 MCQs within 30 minutes. Minimum 65% required to clear.',
      type: 'MCQ',
      allowedRoles: ['student', 'trainer'],
      domain: 'Computer Fundamentals',
      rounds: [
        {
          roundNumber: 1,
          name: 'Single-Round Assessment',
          purpose: 'Comprehensive MCQs',
          durationMinutes: 30,
          qualifyingScorePercent: 65,
          progressionMode: 'AUTO',
        },
      ],
      durationMinutes: 30,
      passRule: { type: 'PERCENTAGE', value: 65 },
      resultVisibility: 'IMMEDIATE',
      status: 'PUBLISHED',
    },
    (assessmentId) =>
      Array.from({ length: 25 }, (_, idx) => ({
        assessmentId,
        roundNumber: 1,
        type: 'MCQ',
        prompt: `Question ${idx + 1}: Which of the following best describes ${
          ['TCP three-way handshake', 'ACID properties in DBMS', 'Virtual Memory Paging', 'HTTP idempotency', 'B-Tree indexing'][
            idx % 5
          ]
        }?`,
        options: [
          { id: 'A', text: 'Correct architectural definition and standard behaviour' },
          { id: 'B', text: 'Unrelated transport layer broadcast mechanism' },
          { id: 'C', text: 'Deprecated legacy hardware interrupt' },
          { id: 'D', text: 'None of the above' },
        ],
        correctAnswer: 'A',
        marks: 1,
        domain: 'Computer Fundamentals',
        difficulty: idx < 10 ? 'EASY' : idx < 20 ? 'MEDIUM' : 'HARD',
      }))
  );

  // 5. Subject & Per-User Assignments
  let defaultSubject = await Subject.findOne({
    assessmentId: compFundamentals._id,
    name: 'Computer Fundamentals',
  });
  if (!defaultSubject) {
    defaultSubject = await Subject.create({
      assessmentId: compFundamentals._id,
      name: 'Computer Fundamentals',
      description: 'Core computer science, networking, OS, and DBMS concepts',
      createdBy: superAdmin._id,
    });
  }

  // Link any unlinked questions on compFundamentals to defaultSubject
  await Question.updateMany(
    { assessmentId: compFundamentals._id, subjectId: null },
    { $set: { subjectId: defaultSubject._id } }
  );

  // Revoke any legacy broadcast roleTarget assignments so only explicit user assignments apply
  await Assignment.updateMany(
    { userId: null, status: 'ACTIVE' },
    { $set: { status: 'REVOKED' } }
  );

  for (const u of [...students, ...trainers]) {
    const existing = await Assignment.findOne({
      assessmentId: compFundamentals._id,
      subjectId: defaultSubject._id,
      userId: u._id,
      status: 'ACTIVE',
    });
    if (!existing) {
      await Assignment.create({
        assessmentId: compFundamentals._id,
        subjectId: defaultSubject._id,
        userId: u._id,
        assignedBy: superAdmin._id,
        status: 'ACTIVE',
      });
    }
  }

  // 6. Demo attempts & DEMO proctoring events for student2, student3, student4
  async function ensureDemoAttempt(user, assessment, overrides) {
    const policyKey = `${user._id}:${assessment._id}`;
    const existing = await Attempt.findOne({ policyKey });
    if (existing) return existing;
    return Attempt.create({
      assessmentId: assessment._id,
      userId: user._id,
      policyKey,
      startedAt: new Date(Date.now() - 25 * 60 * 1000),
      expiresAt: new Date(Date.now() + 5 * 60 * 1000),
      submittedAt: new Date(Date.now() - 5 * 60 * 1000),
      lockedAt: new Date(Date.now() - 5 * 60 * 1000),
      ...overrides,
    });
  }

  const clearedAttempt = await ensureDemoAttempt(students[1], compFundamentals, {
    status: 'CLEARED',
    score: 21,
    maxScore: 25,
    percentage: 84,
    passed: true,
    strikeCount: 0,
    resultReleased: true,
  });

  await ensureDemoAttempt(students[2], compFundamentals, {
    status: 'NOT_CLEARED',
    score: 12,
    maxScore: 25,
    percentage: 48,
    passed: false,
    strikeCount: 1,
    resultReleased: true,
  });

  const disqAttempt = await ensureDemoAttempt(students[3], compFundamentals, {
    status: 'DISQUALIFIED',
    score: 0,
    maxScore: 25,
    percentage: 0,
    passed: false,
    strikeCount: 4,
    resultReleased: true,
  });

  const demoEventCount = await ProctoringEvent.countDocuments({ attemptId: disqAttempt._id });
  if (demoEventCount === 0) {
    await ProctoringEvent.insertMany([
      {
        attemptId: disqAttempt._id,
        userId: students[3]._id,
        eventType: 'FULLSCREEN_EXIT',
        strikeNumber: 1,
        action: 'WARNING_ISSUED',
        metadata: { note: 'DEMO proctoring event' },
        isDemo: true,
      },
      {
        attemptId: disqAttempt._id,
        userId: students[3]._id,
        eventType: 'TAB_SWITCH',
        strikeNumber: 2,
        action: 'WARNING_ISSUED',
        metadata: { note: 'DEMO proctoring event' },
        isDemo: true,
      },
      {
        attemptId: disqAttempt._id,
        userId: students[3]._id,
        eventType: 'FACE_ABSENT',
        strikeNumber: 3,
        action: 'WARNING_ISSUED',
        metadata: { note: 'DEMO proctoring event' },
        isDemo: true,
      },
      {
        attemptId: disqAttempt._id,
        userId: students[3]._id,
        eventType: 'PHONE_DETECTED',
        confidence: 0.91,
        strikeNumber: 4,
        action: 'DISQUALIFIED',
        metadata: { note: 'DEMO proctoring event' },
        modelVersion: 'demo-cv-v1',
        isDemo: true,
      },
    ]);
  }

  return {
    studentsCount: students.length,
    trainersCount: trainers.length,
    assessments: [compFundamentals.title],
    clearedAttemptId: clearedAttempt._id,
  };
}

if (process.argv[1] && process.argv[1].endsWith('seed.js')) {
  connectDB(env.mongodbUri)
    .then(() => runSeed())
    .then((summary) => {
      console.log('Seed completed successfully:', summary);
      process.exit(0);
    })
    .catch((err) => {
      console.error('Seed failed:', err);
      process.exit(1);
    });
}
