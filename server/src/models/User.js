import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    fullName: { type: String, required: true, trim: true, maxlength: 120 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: ['student', 'trainer', 'admin'], required: true, index: true },
    adminLevel: {
      type: String,
      enum: ['SUPER_ADMIN', 'ASSESSMENT_ADMIN', 'REVIEWER', null],
      default: null,
    },
    status: {
      type: String,
      enum: ['ACTIVE', 'PENDING_APPROVAL', 'INACTIVE'],
      default: 'ACTIVE',
      index: true,
    },
    cohort: { type: String, trim: true, default: '' },
    domain: { type: String, trim: true, default: '' },
    accommodatedProctoring: { type: Boolean, default: false },
    emailVerifiedAt: { type: Date, default: null },
    lastLoginAt: { type: Date, default: null },
  },
  { timestamps: true }
);

userSchema.index({ role: 1, status: 1 });
userSchema.index({ cohort: 1 });

export const User = mongoose.model('User', userSchema);
