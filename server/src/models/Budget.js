import mongoose from 'mongoose';

const budgetSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    categoryId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Category',
      required: true,
    },
    periodType: {
      type: String,
      enum: ['monthly'],
      default: 'monthly',
    },
    periodKey: {
      type: String,
      required: true,
      match: /^\d{4}-(0[1-9]|1[0-2])$/,
    },
    limitMinor: {
      type: Number,
      required: true,
      min: 1,
      validate: {
        validator: Number.isSafeInteger,
        message: 'limitMinor must be an integer',
      },
    },
    alertThresholdPct: {
      type: Number,
      default: 75,
      min: 50,
      max: 100,
    },
    thresholdsNotified: {
      type: [Number],
      default: [],
    },
    lastAlertLevel: {
      type: String,
      enum: ['none', '50', '75', '90', '100', 'above_100'],
      default: 'none',
    },
    notes: {
      type: String,
      trim: true,
      maxlength: 250,
    },
  },
  { timestamps: true }
);

budgetSchema.index({ userId: 1, periodKey: 1, categoryId: 1 }, { unique: true });
budgetSchema.index({ userId: 1, periodKey: -1 });

export const Budget = mongoose.model('Budget', budgetSchema);
