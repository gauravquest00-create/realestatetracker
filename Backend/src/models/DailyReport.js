import mongoose from 'mongoose';

const dailyProspectEntrySchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    phone: { type: String, required: true, trim: true },
    propertyType: { type: String, trim: true, default: 'Plot' },
    projectName: { type: String, trim: true, default: '' },
    location: { type: String, trim: true, default: '' },
    budget: { type: String, trim: true, default: '' },
    source: { type: String, trim: true, default: 'Cold Call' },
    nextFollowUpAt: { type: Date, default: null },
    followUpType: { type: String, trim: true, default: 'Call' },
    notes: { type: String, trim: true, default: '' },
    isLead: { type: Boolean, default: false },
    leadType: { type: String, enum: ['Hot', 'Warm', 'Cold'], default: 'Hot' },
    prospectRef: { type: mongoose.Schema.Types.ObjectId, ref: 'Prospect', default: null },
    prospectId: { type: String, trim: true, default: '' },
    leadRef: { type: mongoose.Schema.Types.ObjectId, ref: 'Lead', default: null },
    leadId: { type: String, trim: true, default: '' },
    followUpRef: { type: mongoose.Schema.Types.ObjectId, ref: 'FollowUp', default: null },
    followUpId: { type: String, trim: true, default: '' },
  },
  { _id: true }
);

const dailyReportSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    dateKey: { type: String, required: true, index: true },
    weekday: { type: String, required: true },
    isWorkingDay: { type: Boolean, default: true },
    prospectTargetMin: { type: Number, default: 4 },
    prospectTargetMax: { type: Number, default: 5 },
    callsTarget: { type: Number, default: 15 },
    reportedTotalProspects: { type: Number, default: 0, min: 0 },
    prospectEntries: { type: [dailyProspectEntrySchema], default: [] },
    metrics: {
      calls: { type: Number, default: 0, min: 0 },
      newProspects: { type: Number, default: 0, min: 0 },
      leadConversions: { type: Number, default: 0, min: 0 },
      followUpsCompleted: { type: Number, default: 0, min: 0 },
      meetingsCompleted: { type: Number, default: 0, min: 0 },
      siteVisitsCompleted: { type: Number, default: 0, min: 0 },
      dealsClosed: { type: Number, default: 0, min: 0 },
    },
    dailyTargetAchieved: { type: Boolean, default: false },
    dailyCallsAchieved: { type: Boolean, default: false },
    checklist: {
      dailyCallsDone: { type: Boolean, default: false },
      newProspectsAdded: { type: Boolean, default: false },
      followUpsCompleted: { type: Boolean, default: false },
      meetingsScheduled: { type: Boolean, default: false },
      siteVisitsDone: { type: Boolean, default: false },
    },
    dailyRemarks: { type: String, trim: true, default: '' },
    tomorrowsPlan: { type: String, trim: true, default: '' },
    status: { type: String, enum: ['Draft', 'Submitted'], default: 'Draft', index: true },
    submittedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

dailyReportSchema.index({ owner: 1, dateKey: 1 }, { unique: true });

export default mongoose.model('DailyReport', dailyReportSchema);
