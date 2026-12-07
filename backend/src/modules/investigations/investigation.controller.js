import asyncHandler from '../../utils/asyncHandler.js';
import { SendResponse } from '../../utils/apiResponse.js';
import { updateAlertInvestigation, getInvestigationByAlertId } from './investigation.service.js';

export const reviewAlert = asyncHandler(async (req, res) => {
  const { status, notes } = req.body;
  const investigation = await updateAlertInvestigation({
    alertId: req.params.alertId,
    status,
    notes,
    analyst: req.user,
  });

  return SendResponse(res, 200, `Alert marked as ${status}`, investigation);
});

export const fetchInvestigation = asyncHandler(async (req, res) => {
  const investigation = await getInvestigationByAlertId(req.params.alertId);
  return SendResponse(res, 200, 'Investigation audit trail retrieved', investigation);
});