import mongoose from 'mongoose';

const callingSheetSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    name: { type: String, required: true, trim: true },
    sourceType: { type: String, enum: ['google_sheet', 'file_import'], default: 'file_import' },
    webAppUrl: { type: String, trim: true, default: '' },
    sheetTabName: { type: String, trim: true, default: '' },
    headers: [{ type: String }],
    totalRows: { type: Number, default: 0 },
    lastSyncedAt: { type: Date, default: null },
    lastSyncError: { type: String, default: '' },
  },
  { timestamps: true }
);

callingSheetSchema.index({ owner: 1, createdAt: -1 });

export default mongoose.model('CallingSheet', callingSheetSchema);
