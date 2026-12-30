import mongoose from 'mongoose';

const trainerProfileSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    phone: { type: String, trim: true, default: '' },
    organization: { type: String, trim: true, default: 'FIIT' },
    qualification: { type: String, trim: true, default: '' },
    experience: { type: String, trim: true, default: '' },
    specialization: { type: String, trim: true, default: '' },
    domain: { type: String, trim: true, default: 'General' },
    branch: { type: String, trim: true, default: '' },
    college: { type: String, trim: true, default: '' },
    location: { type: String, trim: true, default: '' },
    city: { type: String, trim: true, default: '' },
    passedOutYear: { type: String, trim: true, default: '' },
    degree: { type: String, trim: true, default: '' },
    skills: { type: [String], default: [] },
    certifications: { type: [String], default: [] },
    profileCompletedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

export const TrainerProfile = mongoose.model('TrainerProfile', trainerProfileSchema);
