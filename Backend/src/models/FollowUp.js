import mongoose from 'mongoose';

const followUpSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    followUpId: { type: String, required: true, trim: true, index: true },
    entityType: { type: String, enum: ['Prospect', 'Lead'], required: true, index: true },
    entityRef: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
    entityCode: { type: String, required: true, trim: true },
    clientName: { type: String, required: true, trim: true },
    clientPhone: { type: String, trim: true, default: '' },
    followUpType: {
      type: String,
      enum: ['Call', 'WhatsApp', 'Meeting', 'Site Visit', 'Email', 'Message'],
      default: 'Call',
    },
    scheduledAt: { type: Date, required: true, index: true },
    scheduledDateKey: { type: String, index: true },
    status: {
      type: String,
      enum: ['Pending', 'Confirmed', 'Scheduled', 'Completed', 'Rescheduled', 'Overdue', 'Cancelled'],
      default: 'Pending',
      index: true,
    },
    outcome: { type: String, trim: true, default: '' },
    notes: { type: String, trim: true, default: '' },
    completedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

followUpSchema.index({ owner: 1, followUpId: 1 }, { unique: true });
followUpSchema.index({ owner: 1, status: 1, scheduledAt: 1 });

export default mongoose.model('FollowUp', followUpSchema);
