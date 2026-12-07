import { env } from '../config/env.js';

export const scoreTransactionsBatch = async (transactions) => {
  if (!transactions || transactions.length === 0) {
    return { success: true, predictions: [], latencyMs: 0, modelVersion: null };
  }

  // Map MongoDB documents to the exact Pydantic schema expected by FastAPI
  const payload = {
    transactions: transactions.map((tx) => ({
      transaction_id: tx.transaction_id,
      account_id: tx.account_id,
      amount: tx.amount,
      account_avg_amount: tx.account_avg_amount,
      tx_count_24h: tx.tx_count_24h,
      tx_hour: tx.tx_hour,
      is_new_location: tx.is_new_location,
      merchant_category: tx.merchant_category,
      transaction_type: tx.transaction_type,
      location: tx.location || 'Unknown',
    })),
  };

  const startTime = performance.now();

  try {
    const response = await fetch(`${env.ML_SERVICE_URL}/predict/batch`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(10000), // 10-second timeout protection
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`ML service responded with ${response.status}: ${errorText}`);
    }

    const data = await response.json();
    const latencyMs = Math.round(performance.now() - startTime);

    return {
      success: true,
      predictions: data.predictions,
      modelVersion: data.model_version,
      latencyMs,
    };
  } catch (error) {
    const latencyMs = Math.round(performance.now() - startTime);
    console.error(`[ML Service Error] ${error.message}`);

    return {
      success: false,
      predictions: [],
      modelVersion: null,
      latencyMs,
      error: error.message,
    };
  }
};