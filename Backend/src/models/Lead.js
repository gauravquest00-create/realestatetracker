import mongoose from 'mongoose';

const leadSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    leadId: { type: String, required: true, trim: true, index: true },
    prospectRef: { type: mongoose.Schema.Types.ObjectId, ref: 'Prospect', required: true, index: true },
    prospectId: { type: String, required: true, trim: true, index: true },
    name: { type: String, required: true, trim: true, index: true },
    phone: { type: String, required: true, trim: true, index: true },
    normalizedPhone: { type: String, required: true, trim: true, index: true },
    email: { type: String, trim: true, lowercase: true, default: '' },
    source: { type: String, trim: true, default: 'Website' },
    location: { type: String, trim: true, default: '' },
    propertyType: { type: String, trim: true, default: 'Plot' },
    budget: { type: String, trim: true, default: '' },
    budgetValue: { type: Number, default: 0 },
    budgetMin: { type: String, trim: true, default: '' },
    budgetMax: { type: String, trim: true, default: '' },
    currentResidency: { type: String, trim: true, default: '' },
    fundingMode: {
      type: String,
      enum: ['Not Decided', 'Self-Funded', 'Home Loan', 'Self + Loan', 'Investor / Cash', 'NRI Funding'],
      default: 'Not Decided',
    },
    loanPreApproved: {
      type: String,
      enum: ['Not Applicable', 'Yes', 'No', 'In Process'],
      default: 'Not Applicable',
    },
    sizeMin: { type: String, trim: true, default: '' },
    sizeMax: { type: String, trim: true, default: '' },
    sizeUnit: {
      type: String,
      enum: ['Sq. Yd.', 'Sq. Ft.', 'Sq. Mtr.', 'Marla', 'Kanal', 'Acre', 'BHK'],
      default: 'Sq. Yd.',
    },
    bhkConfig: { type: String, trim: true, default: '' },
    facingPreference: { type: String, trim: true, default: 'Any' },
    floorPreference: { type: String, trim: true, default: 'Any' },
    possessionPreference: { type: String, trim: true, default: 'Any' },
    additionalRequirements: [
      {
        label: { type: String, trim: true, default: '' },
        value: { type: String, trim: true, default: '' },
      },
    ],
    preferredLocation: { type: String, trim: true, default: '' },
    sizeRequirement: { type: String, trim: true, default: '' },
    buyingPurpose: { type: String, trim: true, default: 'End Use' },
    purchaseTimeline: { type: String, trim: true, default: '' },
    leadType: { type: String, enum: ['Hot', 'Warm', 'Cold'], default: 'Warm', index: true },
    status: {
      type: String,
      enum: ['Active', 'Follow-up', 'Meeting Scheduled', 'Site Visit', 'Negotiation', 'Won', 'Lost'],
      default: 'Active',
      index: true,
    },
    qualificationReason: { type: String, trim: true, default: '' },
    convertedAt: { type: Date, required: true, default: Date.now, index: true },
    convertedDateKey: { type: String, index: true },
    convertedWeekday: { type: String, default: '' },
    convertedTimeLabel: { type: String, default: '' },
    nextFollowUpAt: { type: Date, default: null, index: true },
    projectName: { type: String, trim: true, default: '' },
    projectRef: { type: mongoose.Schema.Types.ObjectId, ref: 'Project', default: null },
    notes: { type: String, trim: true, default: '' },
    documents: [
      {
        name: String,
        url: String,
        publicId: String,
        fileType: String,
        uploadedAt: { type: Date, default: Date.now },
      },
    ],
  },
  { timestamps: true }
);

leadSchema.index({ owner: 1, leadId: 1 }, { unique: true });
leadSchema.index({ owner: 1, leadType: 1, status: 1 });

export default mongoose.model('Lead', leadSchema);
