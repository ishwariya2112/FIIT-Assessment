import mongoose from 'mongoose';

const assignmentSchema = new mongoose.Schema(
  {
    assessmentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Assessment', required: true, index: true },
    subjectId: { type: mongoose.Schema.Types.ObjectId, ref: 'Subject', default: null, index: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null, index: true },
    cohortId: { type: String, default: null, index: true },
    roleTarget: { type: String, enum: ['student', 'trainer', 'all', null], default: null },
    assignedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    assignedAt: { type: Date, default: Date.now },
    availableFrom: { type: Date, default: null },
    availableUntil: { type: Date, default: null },
    status: { type: String, enum: ['ACTIVE', 'REVOKED', 'EXPIRED'], default: 'ACTIVE', index: true },
  },
  { timestamps: true }
);

assignmentSchema.index({ userId: 1, status: 1 });
assignmentSchema.index({ cohortId: 1, status: 1 });

export const Assignment = mongoose.model('Assignment', assignmentSchema);
