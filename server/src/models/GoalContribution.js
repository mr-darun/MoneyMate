import mongoose from 'mongoose';

const goalContributionSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    goalId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'SavingsGoal',
      required: true,
    },
    transactionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Transaction',
      default: null,
    },
    type: {
      type: String,
      enum: ['contribution', 'withdrawal'],
      default: 'contribution',
    },
    amountMinor: {
      type: Number,
      required: true,
      min: 1,
      validate: {
        validator: Number.isSafeInteger,
        message: 'amountMinor must be an integer',
      },
    },
    occurredAt: {
      type: Date,
      default: Date.now,
    },
    notes: {
      type: String,
      trim: true,
      maxlength: 300,
    },
  },
  { timestamps: true }
);

goalContributionSchema.index({ userId: 1, goalId: 1, occurredAt: -1 });

export const GoalContribution = mongoose.model('GoalContribution', goalContributionSchema);
