import { Router } from 'express';
import Transaction from '../transactions/transaction.model.js';
import Alert from './alert.model.js';
import asyncHandler from '../../utils/asyncHandler.js';
import { SendResponse } from '../../utils/apiResponse.js';
import { protect } from '../../middleware/auth.middleware.js';

const router = Router();

router.get(
  '/overview',
  protect,
  asyncHandler(async (req, res) => {
    const [txStats, riskBreakdown, categoryBreakdown, alertStats] = await Promise.all([
      Transaction.aggregate([
        {
          $group: {
            _id: null,
            totalTransactions: { $sum: 1 },
            totalVolume: { $sum: '$amount' },
            avgRiskScore: { $avg: '$risk_score' },
          },
        },
      ]),
      Transaction.aggregate([
        { $group: { _id: '$prediction', count: { $sum: 1 } } },
      ]),
      Transaction.aggregate([
        { $match: { prediction: { $in: ['HIGH_RISK', 'MEDIUM_RISK'] } } },
        {
          $group: {
            _id: '$merchant_category',
            flaggedCount: { $sum: 1 },
            flaggedVolume: { $sum: '$amount' },
          },
        },
        { $sort: { flaggedCount: -1 } },
      ]),
      Alert.aggregate([
        { $group: { _id: '$status', count: { $sum: 1 } } },
      ]),
    ]);

    const summary = txStats[0] || { totalTransactions: 0, totalVolume: 0, avgRiskScore: 0 };

    return SendResponse(res, 200, 'Dashboard analytics retrieved', {
      kpis: {
        totalTransactions: summary.totalTransactions,
        totalVolume: Math.round(summary.totalVolume || 0),
        avgRiskScore: Number((summary.avgRiskScore || 0).toFixed(1)),
      },
      riskDistribution: riskBreakdown,
      flaggedByCategory: categoryBreakdown,
      alertsByStatus: alertStats,
    });
  })
);

export default router;