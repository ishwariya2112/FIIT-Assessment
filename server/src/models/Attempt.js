import mongoose from 'mongoose';

const attemptSchema = new mongoose.Schema(
  {
    assessmentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Assessment', required: true, index: true },
    subjectId: { type: mongoose.Schema.Types.ObjectId, ref: 'Subject', default: null, index: true },
    roundNumber: { type: Number, default: null },
    assignmentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Assignment', default: null },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    policyKey: { type: String, required: true, unique: true },
    status: {
      type: String,
      enum: ['IN_PROGRESS', 'SUBMITTED', 'CLEARED', 'NOT_CLEARED', 'DISQUALIFIED', 'TIME_EXPIRED'],
      default: 'IN_PROGRESS',
      index: true,
    },
    startedAt: { type: Date, required: true, default: Date.now },
    expiresAt: { type: Date, required: true },
    submittedAt: { type: Date, default: null },
    lockedAt: { type: Date, default: null },
    strikeCount: { type: Number, default: 0, min: 0 },
    score: { type: Number, default: null },
    maxScore: { type: Number, default: 0 },
    percentage: { type: Number, default: null },
    passed: { type: Boolean, default: null },
    resultReleased: { type: Boolean, default: true },
    accommodated: { type: Boolean, default: false },
    questionOrder: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Question' }],
    overrideInfo: {
      overriddenBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
      reason: { type: String, default: '' },
      originalStatus: { type: String, default: '' },
      overriddenAt: { type: Date, default: null },
    },
  },
  { timestamps: true }
);

attemptSchema.index({ userId: 1, assessmentId: 1 });
attemptSchema.index({ status: 1, startedAt: -1 });

export const Attempt = mongoose.model('Attempt', attemptSchema);
