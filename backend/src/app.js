import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import asyncHandler from './utils/asyncHandler.js';
import ApiError from './utils/apiError.js';
import { SendResponse } from './utils/apiResponse.js';
import { errorHandler } from './middleware/error.middleware.js';

const app = express();

// 1. Global middleware
app.use(helmet());
app.use(cors());
app.use(express.json());

// 2. Health check route
app.get(
  '/api/health',
  asyncHandler(async (req, res) => {
    return SendResponse(res, 200, 'FraudLens backend is healthy', {
      service: 'fraudlens-backend',
      timestamp: new Date().toISOString(),
    });
  })
);

// 3. 404 handler for unmatched routes (must come after all valid routes)
app.use((req, res, next) => {
  next(new ApiError(404, `Route not found: ${req.method} ${req.originalUrl}`));
});

// 4. Centralized error-handling middleware (must be registered last)
app.use(errorHandler);

export default app;