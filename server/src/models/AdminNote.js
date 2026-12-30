import mongoose from 'mongoose';

const adminNoteSchema = new mongoose.Schema(
  {
    attemptId: { type: mongoose.Schema.Types.ObjectId, ref: 'Attempt', default: null, index: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null, index: true },
    authorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    note: { type: String, required: true, trim: true },
  },
  { timestamps: true }
);

export const AdminNote = mongoose.model('AdminNote', adminNoteSchema);
