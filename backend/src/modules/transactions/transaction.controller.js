import asyncHandler from '../../utils/asyncHandler.js';
import ApiError from '../../utils/apiError.js';
import { SendResponse } from '../../utils/apiResponse.js';
import {
  ingestTransactionsFromCsv,
  getTransactions,
  getTransactionById,
} from './transaction.service.js';
import { rescorePendingTransactions } from './transaction.service.js'
export const uploadCsv = asyncHandler(async (req, res) => {
  if (!req.file) {
    throw new ApiError(400, 'Please upload a CSV file under the field name "file"');
  }

  const result = await ingestTransactionsFromCsv(req.file.buffer);

  return SendResponse(res, 201, 'CSV transactions processed successfully', {
    summary: result.summary,
    errors: result.errors,
  });
});

// export const listTransactions = asyncHandler(async (req, res) => {
//   const result = await getTransactions(req.query);
//   return SendResponse(res, 200, 'Transactions retrieved successfully', result);
// });

export const listTransactions = asyncHandler(async (req, res) => {
    const result = await getTransactions(req.validated.query);
    return SendResponse(res, 200, 'Transactions retrieved successfully', result);
  });

export const fetchTransactionById = asyncHandler(async (req, res) => {
  const transaction = await getTransactionById(req.params.id);
  return SendResponse(res, 200, 'Transaction retrieved successfully', transaction);
});

export const rescorePending = asyncHandler(async (req, res) => {
    const mlSummary = await rescorePendingTransactions();
    return SendResponse(res, 200, 'Pending transactions scored successfully', mlSummary);
  });