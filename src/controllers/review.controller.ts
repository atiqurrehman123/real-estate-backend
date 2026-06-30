import { Request, Response } from 'express';
import { Types } from 'mongoose';
import { Review } from '../models/Review';
import { Community } from '../models/Community';
import { User } from '../models/User';
import { asyncHandler } from '../utils/asyncHandler';
import { AppError } from '../utils/AppError';
import { AuthRequest } from '../middleware/auth';

// Recompute a community's headline rating + count from its real reviews.
async function recomputeRating(communityId: string) {
  const [agg] = await Review.aggregate([
    { $match: { community: new Types.ObjectId(communityId) } },
    { $group: { _id: null, avg: { $avg: '$rating' }, count: { $sum: 1 } } },
  ]);
  await Community.findByIdAndUpdate(communityId, {
    rating: agg ? Math.round(agg.avg * 10) / 10 : 0,
    reviewsCount: agg ? agg.count : 0,
  });
}

export const getReviews = asyncHandler(async (req: Request, res: Response) => {
  const community = await Community.findOne({ slug: req.params.slug }).select('_id');
  if (!community) throw new AppError('Community not found', 404);

  const items = await Review.find({ community: community._id })
    .sort({ createdAt: -1 })
    .lean();

  const avg =
    items.length > 0
      ? Math.round((items.reduce((s, r) => s + r.rating, 0) / items.length) * 10) / 10
      : 0;

  res.json({ items, total: items.length, average: avg });
});

export const createReview = asyncHandler(
  async (req: AuthRequest, res: Response) => {
    const { rating, comment } = req.body as { rating?: number; comment?: string };
    if (!rating || rating < 1 || rating > 5) {
      throw new AppError('Rating must be between 1 and 5', 400);
    }

    const community = await Community.findOne({ slug: req.params.slug }).select('_id');
    if (!community) throw new AppError('Community not found', 404);

    const user = await User.findById(req.user!.id).select('name');
    if (!user) throw new AppError('User not found', 404);

    // Upsert: one review per user per community.
    const review = await Review.findOneAndUpdate(
      { community: community._id, user: user._id },
      { rating, comment: comment ?? '', name: user.name },
      { new: true, upsert: true, setDefaultsOnInsert: true }
    );

    await recomputeRating(String(community._id));
    res.status(201).json(review);
  }
);

export const deleteReview = asyncHandler(
  async (req: AuthRequest, res: Response) => {
    const review = await Review.findById(req.params.id);
    if (!review) throw new AppError('Review not found', 404);

    // Author or admin may delete.
    if (
      req.user!.role !== 'admin' &&
      review.user.toString() !== req.user!.id
    ) {
      throw new AppError('Not authorized to delete this review', 403);
    }

    const communityId = String(review.community);
    await review.deleteOne();
    await recomputeRating(communityId);
    res.status(204).send();
  }
);
