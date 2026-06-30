import { Request, Response } from 'express';
import { Lead } from '../models/Lead';
import { User } from '../models/User';
import { Property } from '../models/Property';
import { asyncHandler } from '../utils/asyncHandler';
import { AppError } from '../utils/AppError';
import { pageParams, pageResult } from '../utils/paginate';
import { sendLeadNotificationEmail } from '../services/emailService';
import { AuthRequest } from '../middleware/auth';

export const createLead = asyncHandler(async (req: Request, res: Response) => {
  const lead = await Lead.create(req.body);

  // Notify the agent by email (best-effort, never blocks the response).
  if (lead.agent) {
    void (async () => {
      const [agent, property] = await Promise.all([
        User.findById(lead.agent).select('email'),
        lead.property ? Property.findById(lead.property).select('title') : null,
      ]);
      if (agent?.email) {
        await sendLeadNotificationEmail(
          agent.email,
          {
            name: lead.name,
            phone: lead.phone,
            email: lead.email,
            message: lead.message,
          },
          property?.title
        );
      }
    })().catch((err) => console.error('Lead email error:', err.message));
  }

  res.status(201).json({ message: 'Enquiry received', id: lead._id });
});

export const deleteLead = asyncHandler(async (req: AuthRequest, res: Response) => {
  const filter =
    req.user?.role === 'admin'
      ? { _id: req.params.id }
      : { _id: req.params.id, agent: req.user!.id };
  const lead = await Lead.findOneAndDelete(filter);
  if (!lead) throw new AppError('Lead not found', 404);
  res.status(204).send();
});

export const getLeads = asyncHandler(async (req: AuthRequest, res: Response) => {
  // Agents see only their own leads; admins see everything.
  const filter =
    req.user?.role === 'admin' ? {} : { agent: req.user!.id };

  const { page, limit, skip } = pageParams(req);
  const q = Lead.find(filter)
    .sort({ createdAt: -1 })
    .populate('property', 'title slug')
    .populate('agent', 'name');
  if (limit) q.skip(skip).limit(limit);
  const [items, total] = await Promise.all([
    q.lean(),
    Lead.countDocuments(filter),
  ]);
  res.json(pageResult(items, total, page, limit));
});
