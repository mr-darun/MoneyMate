import mongoose from 'mongoose';
import { SUPPORTED_CURRENCIES } from '../constants/defaults.js';

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 80,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    passwordHash: {
      type: String,
      required: true,
      select: false,
    },
    role: {
      type: String,
      enum: ['user', 'admin'],
      default: 'user',
    },
    currency: {
      type: String,
      enum: SUPPORTED_CURRENCIES,
      default: 'USD',
      uppercase: true,
    },
    timezone: {
      type: String,
      default: 'UTC',
      trim: true,
      maxlength: 64,
    },
    monthStartDay: {
      type: Number,
      default: 1,
      min: 1,
      max: 28,
    },
    monthlyIncomeTargetMinor: {
      type: Number,
      default: 0,
      min: 0,
    },
    notificationPreferences: {
      budgetAlerts: { type: Boolean, default: true },
      goalMilestones: { type: Boolean, default: true },
      recurringReminders: { type: Boolean, default: true },
    },
    aiPrivacy: {
      saveHistory: { type: Boolean, default: true },
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    lastLoginAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        delete ret.passwordHash;
        delete ret.__v;
        return ret;
      },
    },
  }
);

export const User = mongoose.model('User', userSchema);
