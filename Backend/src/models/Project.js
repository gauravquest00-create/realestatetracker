import mongoose from 'mongoose';

const projectSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    projectCode: { type: String, required: true, trim: true, index: true },
    name: { type: String, required: true, trim: true, index: true },
    developer: { type: String, trim: true, default: '' },
    location: { type: String, required: true, trim: true, index: true },
    microMarket: { type: String, trim: true, default: '' },
    propertyTypes: { type: [String], default: [] },
    priceRange: { type: String, trim: true, default: '' },
    sizeRange: { type: String, trim: true, default: '' },
    reraNumber: { type: String, trim: true, default: '' },
    possessionStatus: {
      type: String,
      enum: ['Pre-Launch', 'Under Construction', 'Ready to Move', 'Sold Out'],
      default: 'Under Construction',
    },
    commissionPercent: { type: Number, default: 2 },
    description: { type: String, trim: true, default: '' },
    media: [
      {
        url: String,
        publicId: String,
        caption: String,
        uploadedAt: { type: Date, default: Date.now },
      },
    ],
    status: { type: String, enum: ['Active', 'Upcoming', 'Archived'], default: 'Active', index: true },
  },
  { timestamps: true }
);

projectSchema.index({ owner: 1, projectCode: 1 }, { unique: true });

export default mongoose.model('Project', projectSchema);
