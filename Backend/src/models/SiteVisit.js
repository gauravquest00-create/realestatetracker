import mongoose from 'mongoose';

const siteVisitSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    visitId: { type: String, required: true, trim: true, index: true },
    entityType: { type: String, enum: ['Prospect', 'Lead'], default: 'Lead' },
    entityRef: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
    entityCode: { type: String, required: true, trim: true },
    clientName: { type: String, required: true, trim: true },
    clientPhone: { type: String, trim: true, default: '' },
    projectRef: { type: mongoose.Schema.Types.ObjectId, ref: 'Project', default: null },
    projectName: { type: String, required: true, trim: true },
    location: { type: String, trim: true, default: '' },
    scheduledAt: { type: Date, required: true, index: true },
    scheduledDateKey: { type: String, index: true },
    isWeekendVisit: { type: Boolean, default: false, index: true },
    confirmed: { type: Boolean, default: false },
    status: {
      type: String,
      enum: ['Planned', 'Pending', 'Confirmed', 'Completed', 'Rescheduled', 'Cancelled'],
      default: 'Planned',
      index: true,
    },
    feedback: { type: String, trim: true, default: '' },
    clientInterestLevel: { type: String, enum: ['High', 'Medium', 'Low', 'Pending'], default: 'Pending' },
    nextAction: { type: String, trim: true, default: '' },
  },
  { timestamps: true }
);

siteVisitSchema.index({ owner: 1, visitId: 1 }, { unique: true });
siteVisitSchema.index({ owner: 1, scheduledAt: 1, status: 1 });

export default mongoose.model('SiteVisit', siteVisitSchema);
