import mongoose from 'mongoose';

const questionSchema = new mongoose.Schema(
  {
    assessmentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Assessment', required: true, index: true },
    subjectId: { type: mongoose.Schema.Types.ObjectId, ref: 'Subject', default: null, index: true },
    roundNumber: { type: Number, default: 1 },
    type: { type: String, enum: ['MCQ', 'SUBJECTIVE', 'CODING'], default: 'MCQ' },
    questionSubType: { type: String, enum: ['NORMAL', 'SCENARIO', 'CODING', ''], default: '' },
    title: { type: String, trim: true, default: '' },
    prompt: { type: String, required: true },
    subjectiveGuideline: { type: String, default: '' },
    keywords: { type: [String], default: [] },
    options: [
      {
        id: { type: String, required: true },
        text: { type: String, required: true },
      },
    ],
    correctAnswer: { type: String, default: '' },
    marks: { type: Number, default: 1, min: 0 },
    negativeMarks: { type: Number, default: 0, min: 0 },
    codingConfig: {
      mode: { type: String, enum: ['WRITE', 'DEBUG'], default: 'WRITE' },
      language: { type: String, default: 'javascript' },
      starterCode: { type: String, default: '' },
      starterCodes: {
        javascript: { type: String, default: '' },
        python: { type: String, default: '' },
        java: { type: String, default: '' },
        c: { type: String, default: '' },
        cpp: { type: String, default: '' },
      },
      constraints: { type: String, default: '' },
      sampleTests: [
        {
          input: String,
          expectedOutput: String,
          explanation: String,
        },
      ],
      hiddenTests: [
        {
          input: String,
          expectedOutput: String,
        },
      ],
    },
    tags: { type: [String], default: [] },
    domain: { type: String, default: 'General' },
    difficulty: { type: String, enum: ['EASY', 'MEDIUM', 'HARD'], default: 'MEDIUM' },
  },
  { timestamps: true }
);

questionSchema.index({ assessmentId: 1, roundNumber: 1 });

export const Question = mongoose.model('Question', questionSchema);
