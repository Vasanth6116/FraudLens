import asyncHandler from '../../utils/asyncHandler.js';
import { SendResponse } from '../../utils/apiResponse.js';
import { getAlerts, getAlertById } from './alert.service.js';

export const listAlerts = asyncHandler(async (req, res) => {
  const result = await getAlerts(req.query);
  return SendResponse(res, 200, 'Alerts retrieved successfully', result);
});

export const fetchAlertById = asyncHandler(async (req, res) => {
  const alert = await getAlertById(req.params.id);
  return SendResponse(res, 200, 'Alert details retrieved', alert);
});