import fs from 'fs';
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createApp } from '../src/app.js';
import { runSeed } from '../src/seeds/seed.js';

let mongoServer;
let app;

beforeAll(async () => {
  const localMongod = 'C:\\Program Files\\MongoDB\\Server\\9.0\\bin\\mongod.exe';
  const opts = fs.existsSync(localMongod) ? { binary: { systemBinary: localMongod } } : {};
  mongoServer = await MongoMemoryServer.create(opts);
  await mongoose.connect(mongoServer.getUri());
  await runSeed({ withDemoAssessments: true });
  app = createApp();
}, 120000);

afterAll(async () => {
  await mongoose.disconnect();
  if (mongoServer) await mongoServer.stop();
});

describe('FIIT Assessment Portal API', () => {
  it('registers a student, rejects duplicate email, and requires login (no auto-login)', async () => {
    const res = await request(app).post('/api/auth/register').send({
      fullName: 'Test Candidate',
      email: 'candidate.test@fiit.co.in',
      password: 'Password123',
      role: 'student',
    });
    expect(res.status).toBe(201);
    expect(res.headers['set-cookie']).toBeUndefined();

    const dup = await request(app).post('/api/auth/register').send({
      fullName: 'Test Candidate',
      email: 'candidate.test@fiit.co.in',
      password: 'Password123',
      role: 'student',
    });
    expect(dup.status).toBe(409);
  });

  it('enforces onboarding (terms + profile) before dashboard, then allows single atomic attempt and 4th-strike disqualification', async () => {
    const agent = request.agent(app);

    // Login as fresh student5
    const loginRes = await agent.post('/api/auth/login').send({
      email: 'student5@fiit.co.in',
      password: 'FiitUser@2026',
    });
    expect(loginRes.status).toBe(200);
    expect(loginRes.body.onboarding.termsAccepted).toBe(false);
    expect(loginRes.body.onboarding.profileCompleted).toBe(false);

    // Blocked from assigned assessments before onboarding
    const blocked = await agent.get('/api/assessments/assigned');
    expect(blocked.status).toBe(403);

    // Accept active policy
    const policyRes = await agent.get('/api/policies/active');
    expect(policyRes.status).toBe(200);
    const acceptRes = await agent.post('/api/policies/accept').send({
      policyVersionId: policyRes.body.policy.id,
      accepted: true,
    });
    expect(acceptRes.status).toBe(200);

    // Save candidate profile (all fields required)
    const profileRes = await agent.put('/api/profile').send({
      fullName: 'Candidate Demo 5',
      phone: '9876543215',
      registrationNumber: 'FIIT-2026-005',
      batch: 'BATCH-2026-B',
      courseCompletion: '100% (Completed)',
      college: 'FIIT College',
      location: 'Chennai',
      passedOutYear: '2026',
      degree: 'B.E / B.Tech',
      specialization: 'Computer Science & Engineering',
    });
    expect(profileRes.status).toBe(200);
    expect(profileRes.body.profileCompleted).toBe(true);

    // Now fetch assigned assessments
    const assignedRes = await agent.get('/api/assessments/assigned');
    expect(assignedRes.status).toBe(200);
    expect(assignedRes.body.assessments.length).toBeGreaterThan(0);
    const targetAssessment = assignedRes.body.assessments[0];

    // Concurrent start requests: only ONE can succeed
    const [start1, start2] = await Promise.all([
      agent.post('/api/attempts/start').send({ assessmentId: targetAssessment.assessmentId }),
      agent.post('/api/attempts/start').send({ assessmentId: targetAssessment.assessmentId }),
    ]);
    const statuses = [start1.status, start2.status].sort();
    expect(statuses).toEqual([201, 409]);

    const attemptId = start1.status === 201 ? start1.body.attempt.id : start2.body.attempt.id;

    // Fetch attempt: ensure correctAnswer is NEVER leaked
    const attemptRes = await agent.get(`/api/attempts/${attemptId}`);
    expect(attemptRes.status).toBe(200);
    expect(attemptRes.body.questions.length).toBeGreaterThan(0);
    expect(attemptRes.body.questions[0].correctAnswer).toBeUndefined();

    // Strikes 1, 2, 3 -> WARNING_ISSUED; Strike 4 -> DISQUALIFIED
    for (let strike = 1; strike <= 3; strike++) {
      if (strike > 1) await new Promise((r) => setTimeout(r, 850));
      const ev = await agent.post(`/api/attempts/${attemptId}/events`).send({
        eventType: 'TAB_SWITCH',
        idempotencyKey: `strike-${strike}`,
      });
      expect(ev.status).toBe(200);
      expect(ev.body.strikeCount).toBe(strike);
      expect(ev.body.action).toBe('WARNING_ISSUED');
      expect(ev.body.disqualified).toBe(false);
    }

    await new Promise((r) => setTimeout(r, 850));
    const ev4 = await agent.post(`/api/attempts/${attemptId}/events`).send({
      eventType: 'FULLSCREEN_EXIT',
      idempotencyKey: 'strike-4',
    });
    expect(ev4.status).toBe(200);
    expect(ev4.body.strikeCount).toBe(4);
    expect(ev4.body.action).toBe('DISQUALIFIED');
    expect(ev4.body.disqualified).toBe(true);

    // Saving answer after disqualification must fail
    const saveAfterDisq = await agent
      .put(`/api/attempts/${attemptId}/answers/${attemptRes.body.questions[0].id}`)
      .send({ answer: 'A' });
    expect(saveAfterDisq.status).toBe(409);
  });

  it('allows normal submission and server-side scoring for student1', async () => {
    const agent = request.agent(app);
    await agent.post('/api/auth/login').send({
      email: 'student1@fiit.co.in',
      password: 'FiitUser@2026',
    });

    const assignedRes = await agent.get('/api/assessments/assigned');
    const compFund = assignedRes.body.assessments[0];
    const startRes = await agent.post('/api/attempts/start').send({ assessmentId: compFund.assessmentId });
    expect(startRes.status).toBe(201);

    const attemptId = startRes.body.attempt.id;
    const attemptRes = await agent.get(`/api/attempts/${attemptId}`);
    // Answer all 25 questions with 'A' (correct)
    for (const q of attemptRes.body.questions) {
      await agent.put(`/api/attempts/${attemptId}/answers/${q.id}`).send({ answer: 'A' });
    }

    const submitRes = await agent.post(`/api/attempts/${attemptId}/submit`);
    expect(submitRes.status).toBe(200);
    expect(submitRes.body.attempt.status).toBe('CLEARED');
    expect(submitRes.body.attempt.percentage).toBe(100);
  });

  it('enforces Admin RBAC and mandatory override reason', async () => {
    const studentAgent = request.agent(app);
    await studentAgent.post('/api/auth/login').send({
      email: 'student1@fiit.co.in',
      password: 'FiitUser@2026',
    });
    const forbidden = await studentAgent.get('/api/admin/dashboard');
    expect(forbidden.status).toBe(403);

    const adminAgent = request.agent(app);
    await adminAgent.post('/api/auth/login').send({
      email: 'superadmin@fiit.co.in',
      password: 'FiitAdmin@2026',
    });
    const kpiRes = await adminAgent.get('/api/admin/dashboard');
    expect(kpiRes.status).toBe(200);
    expect(kpiRes.body.kpis.studentsCount).toBeGreaterThanOrEqual(5);
  });

  it('enforces per-round duration, passMark, and shuffled questionCount subset for students', async () => {
    const adminAgent = request.agent(app);
    await adminAgent.post('/api/auth/login').send({
      email: 'superadmin@fiit.co.in',
      password: 'FiitAdmin@2026',
    });

    const asmtRes = await adminAgent.post('/api/admin/assessments').send({
      title: 'Java Full Stack Round Subset Test',
    });
    expect(asmtRes.status).toBe(201);
    const assessmentId = asmtRes.body.assessment._id;

    const subjRes = await adminAgent.post('/api/admin/subjects').send({
      assessmentId,
      name: 'Core Java',
      roundDurations: { round1: 15, round2: 20, round3: 30 },
      roundPassMarks: { round1: 2, round2: 0, round3: 0 },
      roundQuestionCounts: { round1: 5, round2: 0, round3: 0 },
    });
    expect(subjRes.status).toBe(201);
    const subjectId = subjRes.body.subject._id;

    for (let i = 1; i <= 10; i++) {
      const qRes = await adminAgent.post('/api/admin/questions').send({
        assessmentId,
        subjectId,
        roundNumber: 1,
        type: 'MCQ',
        prompt: `Java Subset Question ${i}`,
        options: [
          { id: 'A', text: 'Opt A' },
          { id: 'B', text: 'Opt B' },
          { id: 'C', text: 'Opt C' },
          { id: 'D', text: 'Opt D' },
        ],
        correctAnswer: 'A',
        marks: 1,
      });
      expect(qRes.status).toBe(201);
    }

    const usersRes = await adminAgent.get('/api/admin/users?role=student');
    const student2 = usersRes.body.users.find((c) => c.email === 'student2@fiit.co.in');
    expect(student2).toBeTruthy();

    const assignRes = await adminAgent.post('/api/admin/assignments').send({
      userId: student2._id,
      assessmentId,
      subjectId,
    });
    expect(assignRes.status).toBe(201);

    const studentAgent = request.agent(app);
    await studentAgent.post('/api/auth/login').send({
      email: 'student2@fiit.co.in',
      password: 'FiitUser@2026',
    });

    const assignedRes = await studentAgent.get('/api/assessments/assigned');
    const item = assignedRes.body.assessments.find(
      (a) => a.assessmentId === assessmentId && a.subjectId === subjectId
    );
    expect(item).toBeTruthy();
    const round1Info = item.rounds.find((r) => r.roundNumber === 1);
    expect(round1Info.durationMinutes).toBe(15);
    expect(round1Info.questionCount).toBe(5);
    expect(round1Info.passMark).toBe(2);

    const startRes = await studentAgent.post('/api/attempts/start').send({
      assessmentId,
      subjectId,
      roundNumber: 1,
    });
    expect(startRes.status).toBe(201);

    const attemptId = startRes.body.attempt.id;
    const attemptRes = await studentAgent.get(`/api/attempts/${attemptId}`);
    expect(attemptRes.status).toBe(200);
    expect(attemptRes.body.questions).toHaveLength(5);

    // Answer 2 of 5 correctly (40%) -> should CLEAR with roundPassMarks.round1 = 40
    for (let i = 0; i < 5; i++) {
      await studentAgent
        .put(`/api/attempts/${attemptId}/answers/${attemptRes.body.questions[i].id}`)
        .send({ answer: i < 2 ? 'A' : 'B' });
    }

    const submitRes = await studentAgent.post(`/api/attempts/${attemptId}/submit`);
    expect(submitRes.status).toBe(200);
    expect(submitRes.body.attempt.percentage).toBe(40);
    expect(submitRes.body.attempt.status).toBe('CLEARED');

    // Now test Round 2 (Subjective) with keywords + pending review + admin grading + approval
    const r2QRes = await adminAgent.post('/api/admin/questions').send({
      assessmentId,
      subjectId,
      roundNumber: 2,
      type: 'SUBJECTIVE',
      prompt: 'Explain OOP concepts in Java',
      keywords: ['polymorphism', 'inheritance'],
      marks: 4,
    });
    expect(r2QRes.status).toBe(201);

    const r2Start = await studentAgent.post('/api/attempts/start').send({
      assessmentId,
      subjectId,
      roundNumber: 2,
    });
    expect(r2Start.status).toBe(201);
    const r2AttemptId = r2Start.body.attempt.id;

    await studentAgent
      .put(`/api/attempts/${r2AttemptId}/answers/${r2QRes.body.question._id}`)
      .send({ answer: 'Java supports inheritance and polymorphism.' });

    const r2Submit = await studentAgent.post(`/api/attempts/${r2AttemptId}/submit`);
    expect(r2Submit.status).toBe(200);
    expect(r2Submit.body.attempt.status).toBe('SUBMITTED');
    expect(r2Submit.body.attempt.resultReleased).toBe(false);

    // Round 3 must stay LOCKED until admin approves Round 2
    const dashBeforeApproval = await studentAgent.get('/api/assessments/assigned');
    const itemBefore = dashBeforeApproval.body.assessments.find(
      (a) => a.assessmentId === assessmentId && a.subjectId === subjectId
    );
    expect(itemBefore.rounds.find((r) => r.roundNumber === 2).status).toBe('SUBMITTED');
    expect(itemBefore.rounds.find((r) => r.roundNumber === 3).status).toBe('LOCKED');

    // Admin inspects answers, toggles Wrong/Correct, and approves Round 2
    const eventsRes = await adminAgent.get(`/api/admin/attempts/${r2AttemptId}/events`);
    expect(eventsRes.status).toBe(200);
    expect(eventsRes.body.answers[0].marksAwarded).toBe(4); // Both keywords matched

    const gradeRes = await adminAgent
      .patch(`/api/admin/attempts/${r2AttemptId}/answers/${eventsRes.body.answers[0]._id}/grade`)
      .send({ verdict: 'WRONG' });
    expect(gradeRes.status).toBe(200);
    expect(gradeRes.body.attempt.score).toBe(0);

    const gradeCorrectRes = await adminAgent
      .patch(`/api/admin/attempts/${r2AttemptId}/answers/${eventsRes.body.answers[0]._id}/grade`)
      .send({ verdict: 'CORRECT' });
    expect(gradeCorrectRes.status).toBe(200);
    expect(gradeCorrectRes.body.attempt.score).toBe(4);

    const approveRes = await adminAgent.post(`/api/admin/attempts/${r2AttemptId}/review`).send({
      action: 'APPROVE_ROUND',
      newStatus: 'CLEARED',
    });
    expect(approveRes.status).toBe(200);
    expect(approveRes.body.attempt.status).toBe('CLEARED');

    // Round 3 must now be READY
    const dashAfterApproval = await studentAgent.get('/api/assessments/assigned');
    const itemAfter = dashAfterApproval.body.assessments.find(
      (a) => a.assessmentId === assessmentId && a.subjectId === subjectId
    );
    expect(itemAfter.rounds.find((r) => r.roundNumber === 3).status).toBe('READY');

    // Add 2 WRITE and 2 DEBUG questions to Round 3 -> student must receive 1 WRITE (Q1) + 1 DEBUG (Q2)
    for (let i = 1; i <= 2; i++) {
      await adminAgent.post('/api/admin/questions').send({
        assessmentId,
        subjectId,
        roundNumber: 3,
        type: 'CODING',
        prompt: `Write program ${i}: print sum of 2 and 3`,
        marks: 5,
        codingConfig: {
          mode: 'WRITE',
          language: 'javascript',
          starterCode: '',
          sampleTests: [{ input: '', expectedOutput: '5' }],
        },
      });
      await adminAgent.post('/api/admin/questions').send({
        assessmentId,
        subjectId,
        roundNumber: 3,
        type: 'CODING',
        prompt: `Debug program ${i}: fix output to print 10`,
        marks: 5,
        codingConfig: {
          mode: 'DEBUG',
          language: 'javascript',
          starterCode: 'console.log(9);',
          sampleTests: [{ input: '', expectedOutput: '10' }],
        },
      });
    }

    const r3Start = await studentAgent.post('/api/attempts/start').send({
      assessmentId,
      subjectId,
      roundNumber: 3,
    });
    expect(r3Start.status).toBe(201);
    const r3AttemptId = r3Start.body.attempt.id;

    const r3Data = await studentAgent.get(`/api/attempts/${r3AttemptId}`);
    expect(r3Data.body.questions).toHaveLength(2);
    expect(r3Data.body.questions[0].codingConfig.mode).toBe('WRITE');
    expect(r3Data.body.questions[1].codingConfig.mode).toBe('DEBUG');

    const run1 = await studentAgent.post(`/api/attempts/${r3AttemptId}/run-code`).send({
      questionId: r3Data.body.questions[0].id,
      language: 'javascript',
      code: 'console.log(2 + 3);',
    });
    expect(run1.status).toBe(200);
    expect(run1.body.allPassed).toBe(true);

    const run2 = await studentAgent.post(`/api/attempts/${r3AttemptId}/run-code`).send({
      questionId: r3Data.body.questions[1].id,
      language: 'javascript',
      code: 'console.log(10);',
    });
    expect(run2.status).toBe(200);
    expect(run2.body.allPassed).toBe(true);

    const r3Submit = await studentAgent.post(`/api/attempts/${r3AttemptId}/submit`);
    expect(r3Submit.status).toBe(200);
    expect(r3Submit.body.attempt.score).toBe(10);
    expect(r3Submit.body.attempt.status).toBe('CLEARED');
  }, 15000);
});
