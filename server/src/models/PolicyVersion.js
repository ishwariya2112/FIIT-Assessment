import mongoose from 'mongoose';

const policyVersionSchema = new mongoose.Schema(
  {
    version: { type: String, required: true, unique: true, trim: true },
    title: { type: String, required: true, trim: true },
    content: { type: String, required: true },
    active: { type: Boolean, default: true, index: true },
    publishedAt: { type: Date, default: Date.now },
    publishedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);

export const PolicyVersion = mongoose.model('PolicyVersion', policyVersionSchema);
