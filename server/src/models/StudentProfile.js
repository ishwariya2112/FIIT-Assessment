import mongoose from 'mongoose';

const studentProfileSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    phone: { type: String, required: true, trim: true },
    registrationNumber: { type: String, required: true, trim: true },
    batch: { type: String, required: true, trim: true },
    courseCompletion: { type: String, required: true, trim: true },
    college: { type: String, required: true, trim: true },
    location: { type: String, required: true, trim: true },
    passedOutYear: { type: String, required: true, trim: true },
    degree: { type: String, required: true, trim: true },
    specialization: { type: String, required: true, trim: true },
    profileCompletedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

export const StudentProfile = mongoose.model('StudentProfile', studentProfileSchema);
