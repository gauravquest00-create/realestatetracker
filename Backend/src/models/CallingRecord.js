import mongoose from 'mongoose';

const callingRecordSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    sheet: { type: mongoose.Schema.Types.ObjectId, ref: 'CallingSheet', required: true, index: true },
    sheetRowNumber: { type: Number, required: true, index: true },
    name: { type: String, trim: true, default: '' },
    phone: { type: String, trim: true, default: '' },
    normalizedPhone: { type: String, trim: true, default: '', index: true },
    email: { type: String, trim: true, lowercase: true, default: '' },
    location: { type: String, trim: true, default: '' },
    requirement: { type: String, trim: true, default: '' },
    budget: { type: String, trim: true, default: '' },
    rawData: { type: mongoose.Schema.Types.Mixed, default: {} },
    callStatus: {
      type: String,
      enum: [
        'Not Called',
        'Connected',
        'Call Back',
        'Busy',
        'Switch Off',
        'No Response',
        'Not Interested',
        'Interested',
        'Prospect',
      ],
      default: 'Not Called',
      index: true,
    },
    remark: { type: String, trim: true, default: '' },
    callCount: { type: Number, default: 0 },
    lastCalledAt: { type: Date, default: null },
    lastCalledDateKey: { type: String, default: '', index: true },
    isProspect: { type: Boolean, default: false, index: true },
    prospectRef: { type: mongoose.Schema.Types.ObjectId, ref: 'Prospect', default: null },
    prospectId: { type: String, default: '' },
    sheetSyncStatus: {
      type: String,
      enum: ['synced', 'pending', 'error', 'local'],
      default: 'local',
    },
    lastSyncError: { type: String, default: '' },
  },
  { timestamps: true }
);

callingRecordSchema.index({ owner: 1, sheet: 1, sheetRowNumber: 1 }, { unique: true });

export default mongoose.model('CallingRecord', callingRecordSchema);
