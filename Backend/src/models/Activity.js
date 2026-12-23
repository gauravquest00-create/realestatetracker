import mongoose from 'mongoose';

const activitySchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    entityId: { type: String, required: true, index: true },
    entityRef: { type: mongoose.Schema.Types.ObjectId, default: null, index: true },
    entityType: {
      type: String,
      enum: ['Prospect', 'Lead', 'FollowUp', 'Meeting', 'SiteVisit', 'Deal', 'DailyReport', 'Project', 'Import', 'System'],
      required: true,
      index: true,
    },
    relatedProspectId: { type: String, default: null, index: true },
    relatedLeadId: { type: String, default: null, index: true },
    relatedDealId: { type: String, default: null, index: true },
    eventType: { type: String, required: true, index: true },
    title: { type: String, required: true, trim: true },
    description: { type: String, trim: true, default: '' },
    occurredAt: { type: Date, default: Date.now, index: true },
    dateKey: { type: String, index: true },
    weekday: { type: String, default: '' },
    formattedTimestamp: { type: String, default: '' },
    actionSource: { type: String, enum: ['user', 'cron', 'import', 'calling_module', 'daily_report', 'system'], default: 'user' },
    metadata: { type: mongoose.Schema.Types.Mixed, default: {} },
    status: { type: String, default: 'recorded' },
  },
  { timestamps: true }
);

activitySchema.index({ owner: 1, occurredAt: -1 });
activitySchema.index({ owner: 1, relatedProspectId: 1, occurredAt: -1 });
activitySchema.index({ owner: 1, relatedLeadId: 1, occurredAt: -1 });

export default mongoose.model('Activity', activitySchema);
