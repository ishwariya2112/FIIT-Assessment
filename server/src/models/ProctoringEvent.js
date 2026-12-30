import mongoose from 'mongoose';

const proctoringEventSchema = new mongoose.Schema(
  {
    attemptId: { type: mongoose.Schema.Types.ObjectId, ref: 'Attempt', required: true, index: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    eventType: {
      type: String,
      enum: [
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
      ],
      required: true,
    },
    confidence: { type: Number, default: 1.0, min: 0, max: 1 },
    strikeNumber: { type: Number, default: 0 },
    action: {
      type: String,
      enum: ['LOGGED', 'WARNING_ISSUED', 'DISQUALIFIED'],
      default: 'LOGGED',
    },
    idempotencyKey: { type: String },
    metadata: { type: mongoose.Schema.Types.Mixed, default: {} },
    modelVersion: { type: String, default: 'browser-v1' },
    isDemo: { type: Boolean, default: false },
    occurredAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

proctoringEventSchema.index({ attemptId: 1, occurredAt: 1 });
proctoringEventSchema.index(
  { attemptId: 1, idempotencyKey: 1 },
  { unique: true, partialFilterExpression: { idempotencyKey: { $type: 'string' } } }
);

export const ProctoringEvent = mongoose.model('ProctoringEvent', proctoringEventSchema);
