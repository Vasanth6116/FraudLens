import ApiError from '../utils/apiError.js';

export const validate = (schema, source = 'body') => {
  return (req, res, next) => {
    const result = schema.safeParse(req[source]);

    if (!result.success) {
      const formattedErrors = result.error.issues.map((issue) => ({
        field: issue.path.join('.'),
        message: issue.message,
      }));
      return next(new ApiError(400, 'Validation failed', formattedErrors));
    }

    req.validated = req.validated || {};
    req.validated[source] = result.data;

    // req.body is writable in Express 5, whereas req.query is getter-only
    if (source === 'body') {
      req.body = result.data;
    }

    next();
  };
};