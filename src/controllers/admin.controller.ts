import { Response } from 'express';
import { User } from '../models/User';
import { Property } from '../models/Property';
import { Lead } from '../models/Lead';
import { Transaction } from '../models/Transaction';
import { Community } from '../models/Community';
import { Project } from '../models/Project';
import { Blog } from '../models/Blog';
import { Review } from '../models/Review';
import { asyncHandler } from '../utils/asyncHandler';
import { AppError } from '../utils/AppError';
import { pageParams, pageResult } from '../utils/paginate';
import { AuthRequest } from '../middleware/auth';

export const getStats = asyncHandler(async (_req: AuthRequest, res: Response) => {
  const [
    totalUsers,
    agents,
    admins,
    properties,
    activeProperties,
    leads,
    transactions,
    communities,
    projects,
    posts,
  ] = await Promise.all([
    User.countDocuments(),
    User.countDocuments({ role: 'agent' }),
    User.countDocuments({ role: 'admin' }),
    Property.countDocuments(),
    Property.countDocuments({ status: 'active' }),
    Lead.countDocuments(),
    Transaction.countDocuments(),
    Community.countDocuments(),
    Project.countDocuments(),
    Blog.countDocuments(),
  ]);

  res.json({
    users: { total: totalUsers, agents, admins, regular: totalUsers - agents - admins },
    properties: { total: properties, active: activeProperties },
    leads,
    transactions,
    communities,
    projects,
    posts,
  });
});

export const getUsers = asyncHandler(async (req: AuthRequest, res: Response) => {
  const { page, limit, skip } = pageParams(req);
  const q = User.find().select('-password').sort({ createdAt: -1 });
  if (limit) q.skip(skip).limit(limit);
  const [users, total] = await Promise.all([q.lean(), User.countDocuments()]);

  // Listing counts per agent in one aggregation.
  const counts = await Property.aggregate([
    { $group: { _id: '$agent', count: { $sum: 1 } } },
  ]);
  const countMap = new Map(counts.map((c) => [String(c._id), c.count]));

  const items = users.map((u) => ({
    ...u,
    listingsCount: countMap.get(String(u._id)) ?? 0,
  }));

  res.json(pageResult(items, total, page, limit));
});

export const updateUserRole = asyncHandler(
  async (req: AuthRequest, res: Response) => {
    const { role } = req.body as { role?: string };
    if (!role || !['user', 'agent', 'admin'].includes(role)) {
      throw new AppError('Invalid role', 400);
    }
    if (req.params.id === req.user!.id) {
      throw new AppError('You cannot change your own role', 400);
    }
    const user = await User.findByIdAndUpdate(
      req.params.id,
      { role },
      { new: true }
    ).select('-password');
    if (!user) throw new AppError('User not found', 404);
    res.json(user);
  }
);

export const updateUserStatus = asyncHandler(
  async (req: AuthRequest, res: Response) => {
    const { isActive } = req.body as { isActive?: boolean };
    if (typeof isActive !== 'boolean') {
      throw new AppError('isActive (boolean) is required', 400);
    }
    if (req.params.id === req.user!.id) {
      throw new AppError('You cannot deactivate your own account', 400);
    }
    const user = await User.findByIdAndUpdate(
      req.params.id,
      { isActive },
      { new: true }
    ).select('-password');
    if (!user) throw new AppError('User not found', 404);
    res.json(user);
  }
);

export const deleteUser = asyncHandler(
  async (req: AuthRequest, res: Response) => {
    if (req.params.id === req.user!.id) {
      throw new AppError('You cannot delete your own account', 400);
    }
    const user = await User.findById(req.params.id);
    if (!user) throw new AppError('User not found', 404);
    await user.deleteOne();
    res.status(204).send();
  }
);

// All reviews across communities — admin moderation view.
export const getAllReviews = asyncHandler(
  async (req: AuthRequest, res: Response) => {
    const { page, limit, skip } = pageParams(req);
    const q = Review.find()
      .sort({ createdAt: -1 })
      .populate('community', 'name slug');
    if (limit) q.skip(skip).limit(limit);
    const [items, total] = await Promise.all([
      q.lean(),
      Review.countDocuments(),
    ]);
    res.json(pageResult(items, total, page, limit));
  }
);

// All properties (any status) with agent info — admin global listings view.
export const getAllProperties = asyncHandler(
  async (req: AuthRequest, res: Response) => {
    const page = Math.max(1, Number(req.query.page ?? 1));
    const limit = Math.min(100, Number(req.query.limit ?? 50));
    const skip = (page - 1) * limit;

    const [items, total] = await Promise.all([
      Property.find()
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .populate('agent', 'name email agency')
        .lean(),
      Property.countDocuments(),
    ]);

    res.json({ items, total, page, limit, totalPages: Math.ceil(total / limit) });
  }
);
