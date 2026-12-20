import mongoose from 'mongoose';

const notificationSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    title: { type: String, required: true, trim: true },
    message: { type: String, required: true, trim: true },
    category: {
      type: String,
      enum: ['follow-up', 'meeting', 'site-visit', 'target', 'weekly-review', 'import', 'system'],
      default: 'system',
    },
    severity: { type: String, enum: ['info', 'success', 'warning', 'critical'], default: 'info' },
    link: { type: String, default: '/dashboard' },
    dedupeKey: { type: String, default: null, index: true },
    read: { type: Boolean, default: false, index: true },
    readAt: { type: Date, default: null },
    status: { type: String, enum: ['active', 'archived'], default: 'active' },
  },
  { timestamps: true }
);

notificationSchema.index({ owner: 1, read: 1, createdAt: -1 });

export default mongoose.model('Notification', notificationSchema);
