import mongoose from 'mongoose';

const retakeRequestSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    assessmentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Assessment', required: true, index: true },
    subjectId: { type: mongoose.Schema.Types.ObjectId, ref: 'Subject', default: null },
    roundNumber: { type: Number, required: true, min: 1, max: 3 },
    attemptNumber: { type: Number, required: true, min: 2, max: 3 },
    previousAttemptId: { type: mongoose.Schema.Types.ObjectId, ref: 'Attempt', default: null },
    status: {
      type: String,
      enum: ['PENDING', 'APPROVED', 'REJECTED'],
      default: 'PENDING',
      index: true,
    },
    requestedAt: { type: Date, default: Date.now },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    reviewedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

retakeRequestSchema.index({ userId: 1, assessmentId: 1, subjectId: 1, roundNumber: 1, status: 1 });

export const RetakeRequest = mongoose.model('RetakeRequest', retakeRequestSchema);
