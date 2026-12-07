import mongoose from 'mongoose';

const alertSchema = new mongoose.Schema(
  {
    transaction: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Transaction',
      required: true,
      unique: true,
    },
    transaction_id: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    account_id: {
      type: String,
      required: true,
      index: true,
    },
    severity: {
      type: String,
      enum: ['MEDIUM', 'HIGH'],
      required: true,
      index: true,
    },
    risk_score: {
      type: Number,
      required: true,
    },
    reasons: {
      type: [String],
      default: [],
    },
    status: {
      type: String,
      enum: ['OPEN', 'Under Investigation', 'Confirmed Fraud', 'False Positive', 'Resolved'],
      default: 'OPEN',
      index: true,
    },
    assignedTo: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  { timestamps: true }
);

alertSchema.index({ status: 1, risk_score: -1, createdAt: -1 });

const Alert = mongoose.model('Alert', alertSchema);

export default Alert;