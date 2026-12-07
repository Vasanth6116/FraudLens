import { z } from 'zod';

export const transactionRowSchema = z.object({
  transaction_id: z.string().trim().min(1, 'transaction_id is required'),
  account_id: z.string().trim().min(1, 'account_id is required'),
  amount: z.coerce.number().positive('amount must be positive'),
  account_avg_amount: z.coerce.number().positive('account_avg_amount must be positive'),
  tx_count_24h: z.coerce.number().int().min(1).default(1),
  tx_hour: z.coerce.number().int().min(0).max(23).default(12),
  is_new_location: z.coerce.number().int().min(0).max(1).default(0),
  merchant_category: z.string().trim().min(1, 'merchant_category is required'),
  transaction_type: z.enum(['POS', 'UPI', 'ONLINE', 'ATM']),
  location: z.string().trim().default('Unknown'),
});

export const transactionQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  prediction: z.enum(['PENDING', 'LOW_RISK', 'MEDIUM_RISK', 'HIGH_RISK']).optional(),
  search: z.string().trim().optional(),
  minRiskScore: z.coerce.number().min(0).max(100).optional(),
});
