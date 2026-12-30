import mongoose from 'mongoose';

const answerSchema = new mongoose.Schema(
  {
    attemptId: { type: mongoose.Schema.Types.ObjectId, ref: 'Attempt', required: true },
    questionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Question', required: true },
    answer: { type: mongoose.Schema.Types.Mixed, default: null },
    savedAt: { type: Date, default: Date.now },
    marksAwarded: { type: Number, default: 0 },
    adminVerdict: { type: String, enum: ['PENDING', 'CORRECT', 'WRONG'], default: 'PENDING' },
  },
  { timestamps: true }
);

answerSchema.index({ attemptId: 1, questionId: 1 }, { unique: true });

export const Answer = mongoose.model('Answer', answerSchema);
