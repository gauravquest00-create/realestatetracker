import mongoose from 'mongoose';

const auditLogSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    entityType: { type: String, required: true, index: true },
    entityId: { type: String, required: true, index: true },
    action: { type: String, required: true },
    source: { type: String, enum: ['user', 'cron', 'import', 'calling_module', 'daily_report', 'restore', 'system'], default: 'user' },
    before: { type: mongoose.Schema.Types.Mixed, default: null },
    after: { type: mongoose.Schema.Types.Mixed, default: null },
    ipAddress: { type: String, default: '' },
    status: { type: String, enum: ['success', 'failed'], default: 'success' },
  },
  { timestamps: true }
);

auditLogSchema.index({ owner: 1, createdAt: -1 });

export default mongoose.model('AuditLog', auditLogSchema);
