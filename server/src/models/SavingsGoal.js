import mongoose from 'mongoose';
import { SUPPORTED_CURRENCIES } from '../constants/defaults.js';

const savingsGoalSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: 80,
    },
    targetAmountMinor: {
      type: Number,
      required: true,
      min: 1,
      validate: {
        validator: Number.isSafeInteger,
        message: 'targetAmountMinor must be an integer',
      },
    },
    currentAmountMinor: {
      type: Number,
      default: 0,
      min: 0,
      validate: {
        validator: Number.isSafeInteger,
        message: 'currentAmountMinor must be an integer',
      },
    },
    currency: {
      type: String,
      enum: SUPPORTED_CURRENCIES,
      required: true,
      uppercase: true,
    },
    targetDate: {
      type: Date,
      default: null,
    },
    priority: {
      type: String,
      enum: ['low', 'medium', 'high'],
      default: 'medium',
    },
    status: {
      type: String,
      enum: ['active', 'completed', 'paused'],
      default: 'active',
    },
    milestonesNotified: {
      type: [Number],
      default: [],
    },
    color: {
      type: String,
      default: '#10B981',
      match: /^#[0-9A-Fa-f]{6}$/,
    },
    icon: {
      type: String,
      default: 'piggy-bank',
      maxlength: 32,
    },
  },
  { timestamps: true }
);

savingsGoalSchema.index({ userId: 1, status: 1, targetDate: 1 });

export const SavingsGoal = mongoose.model('SavingsGoal', savingsGoalSchema);
