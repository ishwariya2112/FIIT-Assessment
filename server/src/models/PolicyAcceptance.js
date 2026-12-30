import mongoose from 'mongoose';

const policyAcceptanceSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    policyVersionId: { type: mongoose.Schema.Types.ObjectId, ref: 'PolicyVersion', required: true },
    version: { type: String, required: true },
    acceptedAt: { type: Date, default: Date.now },
    metadata: {
      ip: { type: String, default: '' },
      userAgent: { type: String, default: '' },
    },
  },
  { timestamps: true }
);

policyAcceptanceSchema.index({ userId: 1, policyVersionId: 1 }, { unique: true });

export const PolicyAcceptance = mongoose.model('PolicyAcceptance', policyAcceptanceSchema);
