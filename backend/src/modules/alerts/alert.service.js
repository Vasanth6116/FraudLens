import Alert from './alert.model.js';
import ApiError from '../../utils/apiError.js';

export const generateAlertsForFlaggedTransactions = async (scoredTransactions) => {
  // Generate alerts for HIGH_RISK (>= 70) and MEDIUM_RISK (40-69) transactions
  const flagged = scoredTransactions.filter(
    (tx) => tx.prediction === 'HIGH_RISK' || tx.prediction === 'MEDIUM_RISK'
  );

  if (flagged.length === 0) return 0;

  const bulkOps = flagged.map((tx) => ({
    updateOne: {
      filter: { transaction_id: tx.transaction_id },
      update: {
        $setOnInsert: {
          transaction: tx._id,
          transaction_id: tx.transaction_id,
          account_id: tx.account_id,
          severity: tx.prediction === 'HIGH_RISK' ? 'HIGH' : 'MEDIUM',
          risk_score: tx.risk_score,
          reasons: tx.reasons,
          status: 'OPEN',
        },
      },
      upsert: true,
    },
  }));

  const result = await Alert.bulkWrite(bulkOps);
  return result.upsertedCount || 0;
};

export const getAlerts = async ({ page = 1, limit = 20, status, severity }) => {
  const filter = {};
  if (status) filter.status = status;
  if (severity) filter.severity = severity;

  const skip = (Number(page) - 1) * Number(limit);

  const [alerts, total] = await Promise.all([
    Alert.find(filter)
      .populate('transaction', 'amount merchant_category transaction_type location fraud_probability anomaly_score')
      .populate('assignedTo', 'name email role')
      .sort({ risk_score: -1, createdAt: -1 })
      .skip(skip)
      .limit(Number(limit))
      .lean(),
    Alert.countDocuments(filter),
  ]);

  return {
    alerts,
    pagination: {
      page: Number(page),
      limit: Number(limit),
      total,
      totalPages: Math.ceil(total / Number(limit)) || 1,
    },
  };
};

export const getAlertById = async (alertId) => {
  const alert = await Alert.findById(alertId)
    .populate('transaction')
    .populate('assignedTo', 'name email role')
    .lean();

  if (!alert) {
    throw new ApiError(404, 'Alert not found');
  }
  return alert;
};