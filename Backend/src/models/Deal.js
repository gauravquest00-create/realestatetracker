import mongoose from 'mongoose';

const dealSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    dealId: { type: String, required: true, trim: true, index: true },
    leadRef: { type: mongoose.Schema.Types.ObjectId, ref: 'Lead', required: true, index: true },
    leadId: { type: String, required: true, trim: true, index: true },
    prospectRef: { type: mongoose.Schema.Types.ObjectId, ref: 'Prospect', default: null },
    prospectId: { type: String, default: '' },
    clientName: { type: String, required: true, trim: true },
    clientPhone: { type: String, trim: true, default: '' },
    projectRef: { type: mongoose.Schema.Types.ObjectId, ref: 'Project', default: null },
    projectName: { type: String, required: true, trim: true },
    unitDetails: { type: String, trim: true, default: '' },
    dealValue: { type: Number, required: true, min: 0 },
    commissionAmount: { type: Number, default: 0, min: 0 },
    actualRevenueReceived: { type: Number, default: 0, min: 0 },
    paymentStatus: {
      type: String,
      enum: ['Pending', 'Token Received', 'Partial', 'Received'],
      default: 'Pending',
    },
    bookingDate: { type: Date, default: null },
    expectedClosingDate: { type: Date, default: null },
    closedAt: { type: Date, default: null, index: true },
    closedDateKey: { type: String, default: '', index: true },
    status: {
      type: String,
      enum: ['Negotiation', 'In Progress', 'Booked', 'Won', 'Lost'],
      default: 'In Progress',
      index: true,
    },
    notes: { type: String, trim: true, default: '' },
  },
  { timestamps: true }
);

dealSchema.index({ owner: 1, dealId: 1 }, { unique: true });
dealSchema.index({ owner: 1, status: 1, closedAt: 1 });

export default mongoose.model('Deal', dealSchema);
