import mongoose from 'mongoose';

const insightCardSchema = new mongoose.Schema(
  {
    label: { type: String, required: true, maxlength: 80 },
    value: { type: String, required: true, maxlength: 80 },
    detail: { type: String, maxlength: 160 },
    tone: { type: String, enum: ['neutral', 'positive', 'warning', 'danger'], default: 'neutral' },
  },
  { _id: false }
);

const aiMessageSchema = new mongoose.Schema(
  {
    role: {
      type: String,
      enum: ['user', 'assistant'],
      required: true,
    },
    content: {
      type: String,
      required: true,
      maxlength: 8000,
    },
    mode: {
      type: String,
      enum: ['user', 'ai', 'fallback_summary'],
      default: 'user',
    },
    isAiGenerated: {
      type: Boolean,
      default: false,
    },
    provider: {
      type: String,
      default: null,
    },
    model: {
      type: String,
      default: null,
    },
    providerNotice: {
      type: String,
      default: null,
    },
    insightCards: {
      type: [insightCardSchema],
      default: [],
    },
    createdAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: true }
);

const aiThreadSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    title: {
      type: String,
      default: 'New Financial Chat',
      trim: true,
      maxlength: 100,
    },
    messages: {
      type: [aiMessageSchema],
      default: [],
    },
    lastMessageAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true }
);

aiThreadSchema.index({ userId: 1, lastMessageAt: -1 });

export const AiThread = mongoose.model('AiThread', aiThreadSchema);
