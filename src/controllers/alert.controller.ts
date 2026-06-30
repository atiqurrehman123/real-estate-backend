import { Response } from 'express';
import { Alert } from '../models/Alert';
import { asyncHandler } from '../utils/asyncHandler';
import { AppError } from '../utils/AppError';
import { AuthRequest } from '../middleware/auth';
import { processAlert } from '../services/alertService';

export const createAlert = asyncHandler(async (req: AuthRequest, res: Response) => {
  const { name, query, frequency } = req.body;
  const alert = await Alert.create({
    user: req.user!.id,
    name: name || 'My search alert',
    query: query || '',
    frequency: frequency || 'daily',
  });
  res.status(201).json(alert);
});

export const getAlerts = asyncHandler(async (req: AuthRequest, res: Response) => {
  const items = await Alert.find({ user: req.user!.id })
    .sort({ createdAt: -1 })
    .lean();
  res.json({ items, total: items.length });
});

export const deleteAlert = asyncHandler(async (req: AuthRequest, res: Response) => {
  const alert = await Alert.findOne({ _id: req.params.id, user: req.user!.id });
  if (!alert) throw new AppError('Alert not found', 404);
  await alert.deleteOne();
  res.status(204).send();
});

// Run an alert on demand — emails the owner any matches newer than the
// watermark right now, instead of waiting for the scheduled run.
export const runAlert = asyncHandler(async (req: AuthRequest, res: Response) => {
  const alert = await Alert.findOne({ _id: req.params.id, user: req.user!.id });
  if (!alert) throw new AppError('Alert not found', 404);
  const matched = await processAlert(alert);
  res.json({
    matched,
    message:
      matched > 0
        ? `Found ${matched} new ${matched === 1 ? 'listing' : 'listings'} — sent to your email.`
        : 'No new listings since the last check.',
  });
});
