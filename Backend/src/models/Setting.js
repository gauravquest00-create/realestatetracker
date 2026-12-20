import mongoose from 'mongoose';

const settingSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true, index: true },
    dailyProspectTargetMin: { type: Number, default: 4, min: 1 },
    dailyProspectTargetMax: { type: Number, default: 5, min: 1 },
    weeklyProspectMin: { type: Number, default: 24, min: 1 },
    weeklyProspectStretch: { type: Number, default: 30, min: 1 },
    workingDays: {
      type: [String],
      default: ['Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
    },
    weeklyReviewDay: { type: String, default: 'Mon' },
    monthlyDealTarget: { type: Number, default: 4, min: 1 },
    monthlyRevenueTarget: { type: Number, default: 5000000, min: 0 },
    scoringWeights: {
      prospectGeneration: { type: Number, default: 30 },
      followUpDiscipline: { type: Number, default: 20 },
      meetingsAndVisits: { type: Number, default: 20 },
      dealsAndRevenue: { type: Number, default: 20 },
      reportingDiscipline: { type: Number, default: 10 },
    },
    notifications: {
      morningBriefing: { type: Boolean, default: true },
      eveningTargetAlert: { type: Boolean, default: true },
      overdueFollowUpAlert: { type: Boolean, default: true },
      fridayVisitConfirmation: { type: Boolean, default: true },
      desktopNotifications: { type: Boolean, default: true },
    },
    automation: {
      enableCronJobs: { type: Boolean, default: true },
      timezone: { type: String, default: 'Asia/Kolkata' },
    },
    appearance: {
      theme: { type: String, enum: ['light', 'dark'], default: 'light' },
      compactTables: { type: Boolean, default: false },
    },
    status: { type: String, enum: ['active'], default: 'active' },
  },
  { timestamps: true }
);

export default mongoose.model('Setting', settingSchema);
