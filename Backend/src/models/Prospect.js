import mongoose from 'mongoose';

const prospectSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    prospectId: { type: String, required: true, trim: true, index: true },
    name: { type: String, required: true, trim: true, index: true },
    phone: { type: String, required: true, trim: true, index: true },
    normalizedPhone: { type: String, required: true, trim: true, index: true },
    email: { type: String, trim: true, lowercase: true, default: '' },
    source: {
      type: String,
      enum: ['Website', 'Reference', 'Ads', 'Walk-in', 'Broker Network', 'Cold Call', 'Portal', 'Import', 'Other'],
      default: 'Website',
      index: true,
    },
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
    buyingPurpose: {
      type: String,
      enum: ['End Use', 'Investment', 'Both', 'Rental Income', 'Not Specified'],
      default: 'Not Specified',
    },
    purchaseTimeline: { type: String, trim: true, default: '' },
    temperature: { type: String, enum: ['Hot', 'Warm', 'Cold'], default: 'Warm', index: true },
    status: {
      type: String,
      enum: ['New', 'Contacted', 'Follow-up', 'Call Back', 'Busy', 'Switch Off / Unreachable', 'No Response', 'Interested', 'Visit Scheduled', 'Meeting Scheduled', 'Not Interested', 'Converted', 'Lost'],
      default: 'New',
      index: true,
    },
    notes: { type: String, trim: true, default: '' },
    isLost: { type: Boolean, default: false, index: true },
    lostAt: { type: Date, default: null },
    lostReason: { type: String, trim: true, default: '' },
    previousStatus: { type: String, trim: true, default: 'New' },
    projectName: { type: String, trim: true, default: '' },
    projectRef: { type: mongoose.Schema.Types.ObjectId, ref: 'Project', default: null },
    convertedLead: { type: mongoose.Schema.Types.ObjectId, ref: 'Lead', default: null },
    convertedLeadId: { type: String, default: null },
    convertedAt: { type: Date, default: null },
    createdDateKey: { type: String, index: true },
    createdWeekday: { type: String, default: '' },
    avatar: {
      url: { type: String, default: '' },
      publicId: { type: String, default: '' },
    },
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

prospectSchema.index({ owner: 1, prospectId: 1 }, { unique: true });
prospectSchema.index({ owner: 1, normalizedPhone: 1 });
prospectSchema.index({ owner: 1, createdDateKey: 1, status: 1 });

export default mongoose.model('Prospect', prospectSchema);
