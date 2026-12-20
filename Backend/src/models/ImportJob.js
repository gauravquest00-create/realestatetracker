import mongoose from 'mongoose';

const importJobSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    jobId: { type: String, required: true, index: true },
    targetModule: { type: String, enum: ['prospects', 'leads', 'projects'], default: 'prospects' },
    fileName: { type: String, required: true },
    fileType: { type: String, required: true },
    sheetName: { type: String, default: '' },
    headers: { type: [String], default: [] },
    suggestedMapping: { type: mongoose.Schema.Types.Mixed, default: {} },
    confirmedMapping: { type: mongoose.Schema.Types.Mixed, default: {} },
    duplicateStrategy: { type: String, enum: ['skip', 'update', 'create_new'], default: 'skip' },
    rawRows: { type: [mongoose.Schema.Types.Mixed], default: [] },
    summary: {
      totalRows: { type: Number, default: 0 },
      validRows: { type: Number, default: 0 },
      invalidRows: { type: Number, default: 0 },
      duplicateRows: { type: Number, default: 0 },
      importedCount: { type: Number, default: 0 },
      updatedCount: { type: Number, default: 0 },
      skippedCount: { type: Number, default: 0 },
      failedCount: { type: Number, default: 0 },
    },
    validationErrors: { type: [mongoose.Schema.Types.Mixed], default: [] },
    status: {
      type: String,
      enum: ['Uploaded', 'Previewed', 'Completed', 'Failed'],
      default: 'Uploaded',
      index: true,
    },
    completedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

importJobSchema.index({ owner: 1, jobId: 1 }, { unique: true });

export default mongoose.model('ImportJob', importJobSchema);
