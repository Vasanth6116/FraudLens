import { z } from 'zod';
import Alert from '../alerts/alert.model.js';
import Investigation from './investigation.model.js';
import ApiError from '../../utils/apiError.js';

export const updateInvestigationSchema = z.object({
  status: z.enum(['Under Investigation', 'Confirmed Fraud', 'False Positive', 'Resolved']),
  notes: z.string().trim().min(3, 'Please provide brief investigation notes (min 3 chars)'),
});

export const updateAlertInvestigation = async ({ alertId, status, notes, analyst }) => {
  const alert = await Alert.findById(alertId);
  if (!alert) {
    throw new ApiError(404, 'Alert not found');
  }

  const previousStatus = alert.status;

  // Update the Alert document's live status & assignee
  alert.status = status;
  alert.assignedTo = analyst._id;
  await alert.save();

  const auditEntry = {
    action: previousStatus === 'OPEN' ? 'INVESTIGATION_OPENED' : 'STATUS_UPDATED',
    fromStatus: previousStatus,
    toStatus: status,
    notes,
    analyst: analyst._id,
    analystName: analyst.name,
    timestamp: new Date(),
  };

  // Upsert the Investigation record and append the immutable audit entry
  const investigation = await Investigation.findOneAndUpdate(
    { alert: alert._id },
    {
      $set: {
        transaction: alert.transaction,
        currentStatus: status,
        leadAnalyst: analyst._id,
        summaryNotes: notes,
      },
      $push: { auditTrail: auditEntry },
    },
    { new: true, upsert: true, runValidators: true }
  )
    .populate('alert')
    .populate('leadAnalyst', 'name email role');

  return investigation;
};

export const getInvestigationByAlertId = async (alertId) => {
  const investigation = await Investigation.findOne({ alert: alertId })
    .populate('alert')
    .populate('transaction')
    .populate('leadAnalyst', 'name email role')
    .lean();

  if (!investigation) {
    throw new ApiError(404, 'No investigation history found for this alert yet');
  }
  return investigation;
};