import mongoose from 'mongoose';

const attemptHistorySchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    assessmentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Assessment', required: true, index: true },
    subjectId: { type: mongoose.Schema.Types.ObjectId, ref: 'Subject', default: null },
    roundNumber: { type: Number, default: null },
    originalAttemptId: { type: mongoose.Schema.Types.ObjectId, default: null },
    status: { type: String, required: true },
    score: { type: Number, default: 0 },
    maxScore: { type: Number, default: 0 },
    strikeCount: { type: Number, default: 0 },
    startedAt: { type: Date, default: null },
    submittedAt: { type: Date, default: null },
    questionOrder: { type: [mongoose.Schema.Types.ObjectId], default: [] },
    resetBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    resetAt: { type: Date, default: Date.now },
    reason: {
      type: String,
      enum: ['ADMIN_RESET', 'RETAKE_APPROVED'],
      default: 'ADMIN_RESET',
    },
  },
  { timestamps: true }
);

attemptHistorySchema.index({ userId: 1, assessmentId: 1, subjectId: 1, resetAt: -1 });

export const AttemptHistory = mongoose.model('AttemptHistory', attemptHistorySchema);
