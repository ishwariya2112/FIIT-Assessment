import mongoose from 'mongoose';

const subjectSchema = new mongoose.Schema(
  {
    assessmentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Assessment',
      required: true,
      index: true,
    },
    name: { type: String, required: true, trim: true },
    description: { type: String, trim: true, default: '' },
    roundDurations: {
      round1: { type: Number, default: 20, min: 1 }, // MCQ
      round2: { type: Number, default: 20, min: 1 }, // Subjective
      round3: { type: Number, default: 30, min: 1 }, // Programs
    },
    roundPassMarks: {
      round1: { type: Number, default: 0, min: 0 }, // 0 = fallback to assessment passRule
      round2: { type: Number, default: 0, min: 0 },
      round3: { type: Number, default: 0, min: 0 },
    },
    roundQuestionCounts: {
      round1: { type: Number, default: 0, min: 0 }, // 0 = all uploaded questions
      round2: { type: Number, default: 0, min: 0 },
      round3: { type: Number, default: 0, min: 0 },
    },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);

subjectSchema.index({ assessmentId: 1, name: 1 }, { unique: true });

export const Subject = mongoose.model('Subject', subjectSchema);
