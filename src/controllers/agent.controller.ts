import { Request, Response } from 'express';
import { User } from '../models/User';
import { Property } from '../models/Property';
import { asyncHandler } from '../utils/asyncHandler';
import { AppError } from '../utils/AppError';

export const getAgents = asyncHandler(async (_req: Request, res: Response) => {
  const agents = await User.find({ role: 'agent' })
    .select('name email phone whatsapp agency avatar')
    .lean();

  // attach listing counts
  const withCounts = await Promise.all(
    agents.map(async (a) => ({
      ...a,
      listingsCount: await Property.countDocuments({
        agent: a._id,
        status: 'active',
      }),
    }))
  );

  res.json({ items: withCounts, total: withCounts.length });
});

export const getAgentById = asyncHandler(async (req: Request, res: Response) => {
  const agent = await User.findOne({ _id: req.params.id, role: 'agent' })
    .select('name email phone whatsapp agency avatar')
    .lean();
  if (!agent) throw new AppError('Agent not found', 404);

  const listings = await Property.find({ agent: agent._id, status: 'active' })
    .sort({ createdAt: -1 })
    .lean();

  res.json({ ...agent, listings });
});
