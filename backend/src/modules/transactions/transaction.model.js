import mongoose from 'mongoose';

const transactionSchema = new mongoose.Schema(
  {
    transaction_id: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    account_id: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    amount: {
      type: Number,
      required: true,
      min: [0.01, 'Amount must be greater than 0'],
    },
    account_avg_amount: {
      type: Number,
      required: true,
      min: [0.01, 'Account average amount must be greater than 0'],
    },
    tx_count_24h: {
      type: Number,
      default: 1,
      min: 1,
    },
    tx_hour: {
      type: Number,
      default: 12,
      min: 0,
      max: 23,
    },
    is_new_location: {
      type: Number,
      enum: [0, 1],
      default: 0,
    },
    merchant_category: {
      type: String,
      required: true,
      trim: true,
    },
    transaction_type: {
      type: String,
      enum: ['POS', 'UPI', 'ONLINE', 'ATM'],
      required: true,
    },
    location: {
      type: String,
      default: 'Unknown',
      trim: true,
    },

    // --- ML Risk Engine Outputs ---
    fraud_probability: {
      type: Number,
      default: null,
      min: 0,
      max: 1,
    },
    anomaly_score: {
      type: Number,
      default: null,
      min: 0,
      max: 1,
    },
    risk_score: {
      type: Number,
      default: null,
      min: 0,
      max: 100,
      index: true,
    },
    prediction: {
      type: String,
      enum: ['PENDING', 'LOW_RISK', 'MEDIUM_RISK', 'HIGH_RISK'],
      default: 'PENDING',
      index: true,
    },
    reasons: {
      type: [String],
      default: [],
    },
    model_version: {
      type: String,
      default: null,
    },
    predicted_at: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true, // Automatically manages createdAt and updatedAt
  }
);

// Compound index for fast dashboard sorting (e.g., High Risk transactions newest first)
transactionSchema.index({ prediction: 1, createdAt: -1 });

const Transaction = mongoose.model('Transaction', transactionSchema);

export default Transaction;