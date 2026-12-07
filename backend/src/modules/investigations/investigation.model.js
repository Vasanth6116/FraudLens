import mongoose from 'mongoose';

const auditEntrySchema = new mongoose.Schema(
  {
    action: { type: String, required: true },
    fromStatus: { type: String, default: null },
    toStatus: { type: String, required: true },
    notes: { type: String, default: '' },
    analyst: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    analystName: { type: String, required: true },
    timestamp: { type: Date, default: Date.now },
  },
  { _id: false }
);

const investigationSchema = new mongoose.Schema(
  {
    alert: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Alert',
      required: true,
      unique: true,
    },
    transaction: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Transaction',
      required: true,
    },
    currentStatus: {
      type: String,
      enum: ['Under Investigation', 'Confirmed Fraud', 'False Positive', 'Resolved'],
      required: true,
    },
    leadAnalyst: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    summaryNotes: {
      type: String,
      default: '',
    },
    auditTrail: {
      type: [auditEntrySchema],
      default: [],
    },
  },
  { timestamps: true }
);

const Investigation = mongoose.model('Investigation', investigationSchema);

export default Investigation;
