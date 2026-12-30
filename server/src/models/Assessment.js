import mongoose from 'mongoose';

const roundSchema = new mongoose.Schema(
  {
    roundNumber: { type: Number, required: true },
    name: { type: String, required: true },
    purpose: { type: String, default: '' },
    durationMinutes: { type: Number, required: true },
    qualifyingScorePercent: { type: Number, default: 60 },
    progressionMode: { type: String, enum: ['AUTO', 'ADMIN_REVIEW'], default: 'AUTO' },
  },
  { _id: false }
);

const assessmentSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    instructions: { type: String, default: '' },
    type: { type: String, enum: ['MCQ', 'CODING', 'MIXED'], default: 'MCQ' },
    allowedRoles: { type: [String], enum: ['student', 'trainer'], default: ['student', 'trainer'] },
    domain: { type: String, trim: true, default: 'General' },
    rounds: { type: [roundSchema], default: [] },
    durationMinutes: { type: Number, required: true, min: 1 },
    questionCount: { type: Number, default: 0 },
    totalMarks: { type: Number, default: 0 },
    negativeMarking: {
      enabled: { type: Boolean, default: false },
      penaltyPerWrong: { type: Number, default: 0 },
    },
    shuffleQuestions: { type: Boolean, default: false },
    passRule: {
      type: { type: String, enum: ['PERCENTAGE', 'ABSOLUTE'], default: 'PERCENTAGE' },
      value: { type: Number, required: true, default: 60 },
    },
    availability: {
      startAt: { type: Date, default: null },
      endAt: { type: Date, default: null },
      timezone: { type: String, default: 'Asia/Kolkata' },
    },
    attemptLimit: { type: Number, default: 1, min: 1 },
    allowResume: { type: Boolean, default: false },
    proctoringConfig: {
      requireFullscreen: { type: Boolean, default: true },
      requireWebcam: { type: Boolean, default: true },
      faceDetectionEnabled: { type: Boolean, default: true },
      phoneDetectionEnabled: { type: Boolean, default: false },
      phoneModelAvailable: { type: Boolean, default: false },
      warningThreshold: { type: Number, default: 3, min: 1, max: 10 },
      gracePeriodSeconds: { type: Number, default: 60 },
      allowAccommodation: { type: Boolean, default: true },
    },
    resultVisibility: {
      type: String,
      enum: ['IMMEDIATE', 'PASS_FAIL_ONLY', 'ADMIN_RELEASE'],
      default: 'IMMEDIATE',
    },
    status: {
      type: String,
      enum: ['DRAFT', 'PUBLISHED', 'ARCHIVED'],
      default: 'DRAFT',
      index: true,
    },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);

assessmentSchema.index({ status: 1, 'availability.startAt': 1, 'availability.endAt': 1 });

export const Assessment = mongoose.model('Assessment', assessmentSchema);
