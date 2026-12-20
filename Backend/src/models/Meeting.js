import mongoose from 'mongoose';

const meetingSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    meetingId: { type: String, required: true, trim: true, index: true },
    title: { type: String, required: true, trim: true },
    entityType: { type: String, enum: ['Prospect', 'Lead', 'Internal'], default: 'Lead' },
    entityRef: { type: mongoose.Schema.Types.ObjectId, default: null, index: true },
    entityCode: { type: String, default: '' },
    clientName: { type: String, trim: true, default: '' },
    clientPhone: { type: String, trim: true, default: '' },
    projectRef: { type: mongoose.Schema.Types.ObjectId, ref: 'Project', default: null },
    projectName: { type: String, trim: true, default: '' },
    meetingType: {
      type: String,
      enum: ['In-Person', 'Phone Call', 'Video Call', 'Office Visit', 'Developer Office'],
      default: 'In-Person',
    },
    location: { type: String, trim: true, default: '' },
    scheduledAt: { type: Date, required: true, index: true },
    endAt: { type: Date, default: null },
    scheduledDateKey: { type: String, index: true },
    status: {
      type: String,
      enum: ['Scheduled', 'Confirmed', 'Completed', 'Rescheduled', 'Cancelled'],
      default: 'Scheduled',
      index: true,
    },
    agenda: { type: String, trim: true, default: '' },
    outcome: { type: String, trim: true, default: '' },
    notes: { type: String, trim: true, default: '' },
  },
  { timestamps: true }
);

meetingSchema.index({ owner: 1, meetingId: 1 }, { unique: true });
meetingSchema.index({ owner: 1, scheduledAt: 1, status: 1 });

export default mongoose.model('Meeting', meetingSchema);
