import asyncHandler from '../../utils/asyncHandler.js';
import { SendResponse } from '../../utils/apiResponse.js';
import { registerAnalyst, loginAnalyst } from './auth.service.js';

export const register = asyncHandler(async (req, res) => {
  const result = await registerAnalyst(req.body);
  return SendResponse(res, 201, 'Analyst registered successfully', result);
});

export const login = asyncHandler(async (req, res) => {
  const result = await loginAnalyst(req.body);
  return SendResponse(res, 200, 'Login successful', result);
});

export const getMe = asyncHandler(async (req, res) => {
  return SendResponse(res, 200, 'Current analyst retrieved', { user: req.user });
});
