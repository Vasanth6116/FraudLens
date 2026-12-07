import { Router } from 'express';
import multer from 'multer';
import ApiError from '../../utils/apiError.js';
import { validate } from '../../middleware/validate.middleware.js';
import { transactionQuerySchema } from './transaction.validation.js';
import {
  uploadCsv,
  listTransactions,
  fetchTransactionById,
} from './transaction.controller.js';
import {rescorePending} from './transaction.controller.js';
const router = Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 }, // 5 MB max CSV size
  fileFilter: (req, file, cb) => {
    if (file.mimetype === 'text/csv' || file.originalname.toLowerCase().endsWith('.csv')) {
      cb(null, true);
    } else {
      cb(new ApiError(400, 'Only .csv files are allowed'), false);
    }
  },
});

router.post('/upload', upload.single('file'), uploadCsv);
router.get('/', validate(transactionQuerySchema, 'query'), listTransactions);
router.post('/rescore-pending', rescorePending);
router.get('/:id', fetchTransactionById);

export default router;