import { parse } from 'csv-parse/sync';
import Transaction from './transaction.model.js';
import { transactionRowSchema } from './transaction.validation.js';
import { scoreTransactionsBatch } from '../../services/ml.service.js';
import { generateAlertsForFlaggedTransactions } from '../alerts/alert.service.js';
import ApiError from '../../utils/apiError.js';

const applyMlPredictions = async (transactions) => {
  if (!transactions.length) {
    return { mlStatus: 'SKIPPED', scoredCount: 0, highRiskCount: 0, latencyMs: 0 };
  }

  const mlResult = await scoreTransactionsBatch(transactions);

  if (!mlResult.success) {
    return {
      mlStatus: 'UNAVAILABLE',
      scoredCount: 0,
      highRiskCount: 0,
      latencyMs: mlResult.latencyMs,
      mlError: mlResult.error,
    };
  }

  const now = new Date();
  let highRiskCount = 0;

  const bulkOps = mlResult.predictions.map((pred) => {
    if (pred.prediction === 'HIGH_RISK') highRiskCount++;

    return {
      updateOne: {
        filter: { transaction_id: pred.transaction_id },
        update: {
          $set: {
            fraud_probability: pred.fraud_probability,
            anomaly_score: pred.anomaly_score,
            risk_score: pred.risk_score,
            prediction: pred.prediction,
            reasons: pred.reasons,
            model_version: pred.model_version,
            predicted_at: now,
          },
        },
      },
    };
  });

  if (bulkOps.length > 0) {
    await Transaction.bulkWrite(bulkOps);
  }

  // return {
  //   mlStatus: 'COMPLETED',
  //   scoredCount: mlResult.predictions.length,
  //   highRiskCount,
  //   latencyMs: mlResult.latencyMs,
  //   modelVersion: mlResult.modelVersion,
  // };
  const updatedDocs = await Transaction.find({
    transaction_id: { $in: mlResult.predictions.map((p) => p.transaction_id) },
  }).lean();

  const alertsCreated = await generateAlertsForFlaggedTransactions(updatedDocs);

  return {
    mlStatus: 'COMPLETED',
    scoredCount: mlResult.predictions.length,
    highRiskCount,
    alertsCreated,
    latencyMs: mlResult.latencyMs,
    modelVersion: mlResult.modelVersion,
  };

};

export const ingestTransactionsFromCsv = async (fileBuffer) => {
  let rawRecords;
  try {
    rawRecords = parse(fileBuffer, {
      columns: true,
      skip_empty_lines: true,
      trim: true,
    });
  } catch (err) {
    throw new ApiError(400, `Malformed CSV file: ${err.message}`);
  }

  if (!rawRecords.length) {
    throw new ApiError(400, 'Uploaded CSV file contains no data rows');
  }

  const validRows = [];
  const rowErrors = [];

  rawRecords.forEach((row, index) => {
    const parsed = transactionRowSchema.safeParse(row);
    if (!parsed.success) {
      rowErrors.push({
        row: index + 2,
        transaction_id: row.transaction_id || 'UNKNOWN',
        issues: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`),
      });
    } else {
      validRows.push(parsed.data);
    }
  });

  const candidateIds = validRows.map((r) => r.transaction_id);
  const existingDocs = await Transaction.find(
    { transaction_id: { $in: candidateIds } },
    { transaction_id: 1 }
  ).lean();

  const existingIdSet = new Set(existingDocs.map((d) => d.transaction_id));
  const seenInBatch = new Set();
  const newTransactions = [];
  let duplicateCount = 0;

  for (const row of validRows) {
    if (existingIdSet.has(row.transaction_id) || seenInBatch.has(row.transaction_id)) {
      duplicateCount++;
      continue;
    }
    seenInBatch.add(row.transaction_id);
    newTransactions.push(row);
  }

  let insertedDocs = [];
  if (newTransactions.length > 0) {
    insertedDocs = await Transaction.insertMany(newTransactions, { ordered: false });
  }

  // Score newly inserted transactions via FastAPI
  const mlSummary = await applyMlPredictions(insertedDocs);

  return {
    summary: {
      totalRows: rawRecords.length,
      insertedCount: insertedDocs.length,
      duplicateCount,
      invalidCount: rowErrors.length,
      ml: mlSummary,
    },
    errors: rowErrors.slice(0, 20),
  };
};

export const rescorePendingTransactions = async () => {
  const pendingDocs = await Transaction.find({ prediction: 'PENDING' }).limit(500).lean();
  const mlSummary = await applyMlPredictions(pendingDocs);
  return mlSummary;
};

export const getTransactions = async ({ page, limit, prediction, search, minRiskScore }) => {
  const filter = {};

  if (prediction) {
    filter.prediction = prediction;
  }

  if (minRiskScore !== undefined) {
    filter.risk_score = { $gte: minRiskScore };
  }

  if (search) {
    filter.$or = [
      { transaction_id: { $regex: search, $options: 'i' } },
      { account_id: { $regex: search, $options: 'i' } },
      { merchant_category: { $regex: search, $options: 'i' } },
      { location: { $regex: search, $options: 'i' } },
    ];
  }

  const skip = (page - 1) * limit;

  // Execute data query and total count in parallel for lower latency
  const [transactions, total] = await Promise.all([
    Transaction.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    Transaction.countDocuments(filter),
  ]);

  return {
    transactions,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    },
  };
};

export const getTransactionById = async (id) => {
  const transaction = await Transaction.findById(id).lean();
  if (!transaction) {
    throw new ApiError(404, 'Transaction not found');
  }
  return transaction;
};