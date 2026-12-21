import mongoose from 'mongoose';

const weeklyPerformanceSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    weekKey: { type: String, required: true, index: true },
    weekStartKey: { type: String, required: true },
    weekEndKey: { type: String, required: true },
    reviewMondayKey: { type: String, required: true },
    dailyBreakdown: [
      {
        dateKey: String,
        weekday: String,
        prospects: Number,
        leads: Number,
        calls: { type: Number, default: 0 },
        followUps: { type: Number, default: 0 },
        followUpsDone: { type: Number, default: 0 },
        meetings: { type: Number, default: 0 },
        siteVisits: { type: Number, default: 0 },
        dailyTargetMin: Number,
        dailyTargetAchieved: Boolean,
        reportSubmitted: Boolean,
      },
    ],
    totals: {
      prospects: { type: Number, default: 0 },
      calls: { type: Number, default: 0 },
      leadsConverted: { type: Number, default: 0 },
      followUpsTotal: { type: Number, default: 0 },
      followUpsCompleted: { type: Number, default: 0 },
      meetings: { type: Number, default: 0 },
      siteVisits: { type: Number, default: 0 },
      dealsClosed: { type: Number, default: 0 },
      revenue: { type: Number, default: 0 },
      reportsSubmitted: { type: Number, default: 0 },
    },
    targets: {
      weeklyMin: { type: Number, default: 24 },
      weeklyStretch: { type: Number, default: 30 },
      weeklyMinAchieved: { type: Boolean, default: false },
      weeklyStretchAchieved: { type: Boolean, default: false },
      daysAchievedCount: { type: Number, default: 0 },
      daysMissedCount: { type: Number, default: 0 },
    },
    scores: {
      prospectGeneration: { type: Number, default: 0 },
      followUpDiscipline: { type: Number, default: 0 },
      meetingsAndVisits: { type: Number, default: 0 },
      dealsAndRevenue: { type: Number, default: 0 },
      reportingDiscipline: { type: Number, default: 0 },
      overallScore: { type: Number, default: 0 },
    },
    immutableSnapshot: { type: Boolean, default: false },
    status: {
      type: String,
      enum: ['In Progress', 'Pending Publish', 'Published', 'Finalized'],
      default: 'In Progress',
    },
    publishedAt: { type: Date, default: null },
    publishMode: { type: String, enum: ['manual', 'auto', null], default: null },
    publishNote: { type: String, default: '' },
    autoPublishAt: { type: Date, default: null },
  },
  { timestamps: true }
);

weeklyPerformanceSchema.index({ owner: 1, weekKey: 1 }, { unique: true });

export default mongoose.model('WeeklyPerformance', weeklyPerformanceSchema);
