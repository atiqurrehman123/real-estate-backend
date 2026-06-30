import { Request, Response } from 'express';
import { FilterQuery } from 'mongoose';
import { Transaction, ITransaction } from '../models/Transaction';
import { asyncHandler } from '../utils/asyncHandler';

const SORT_MAP: Record<string, Record<string, 1 | -1>> = {
  newest: { date: -1 },
  'price-asc': { price: 1 },
  'price-desc': { price: -1 },
};

export const getTransactions = asyncHandler(
  async (req: Request, res: Response) => {
    const {
      type,
      city,
      community,
      propertyType,
      sort = 'newest',
      page = '1',
      limit = '20',
    } = req.query as Record<string, string>;

    const filter: FilterQuery<ITransaction> = {};
    if (type === 'sale' || type === 'rent') filter.type = type;
    if (city) filter.city = new RegExp(`^${city}$`, 'i');
    if (community) filter.community = new RegExp(community, 'i');
    if (propertyType) filter.propertyType = propertyType;

    const pageNum = Math.max(1, Number(page));
    const limitNum = Math.min(60, Math.max(1, Number(limit)));
    const skip = (pageNum - 1) * limitNum;

    const [items, total] = await Promise.all([
      Transaction.find(filter)
        .sort(SORT_MAP[sort] ?? SORT_MAP.newest)
        .skip(skip)
        .limit(limitNum)
        .lean(),
      Transaction.countDocuments(filter),
    ]);

    res.json({
      items,
      total,
      page: pageNum,
      limit: limitNum,
      totalPages: Math.ceil(total / limitNum),
    });
  }
);

// Aggregated stats per community — powers price comparison + the price map.
export const getTransactionStats = asyncHandler(
  async (req: Request, res: Response) => {
    const { city, type = 'sale' } = req.query as Record<string, string>;

    const match: FilterQuery<ITransaction> = {
      type: type === 'rent' ? 'rent' : 'sale',
    };
    if (city) match.city = new RegExp(`^${city}$`, 'i');

    const byCommunity = await Transaction.aggregate([
      { $match: match },
      {
        $group: {
          _id: { community: '$community', city: '$city' },
          avgPrice: { $avg: '$price' },
          avgPricePerSqft: { $avg: '$pricePerSqft' },
          count: { $sum: 1 },
          lng: { $first: { $arrayElemAt: ['$coordinates.coordinates', 0] } },
          lat: { $first: { $arrayElemAt: ['$coordinates.coordinates', 1] } },
        },
      },
      { $sort: { count: -1 } },
      { $limit: 40 },
      {
        $project: {
          _id: 0,
          community: '$_id.community',
          city: '$_id.city',
          avgPrice: { $round: ['$avgPrice', 0] },
          avgPricePerSqft: { $round: ['$avgPricePerSqft', 0] },
          count: 1,
          lng: 1,
          lat: 1,
        },
      },
    ]);

    const overall = await Transaction.aggregate([
      { $match: match },
      {
        $group: {
          _id: null,
          avgPrice: { $avg: '$price' },
          avgPricePerSqft: { $avg: '$pricePerSqft' },
          count: { $sum: 1 },
        },
      },
    ]);

    res.json({
      type: match.type,
      city: city ?? 'All',
      overall: overall[0]
        ? {
            avgPrice: Math.round(overall[0].avgPrice),
            avgPricePerSqft: Math.round(overall[0].avgPricePerSqft),
            count: overall[0].count,
          }
        : { avgPrice: 0, avgPricePerSqft: 0, count: 0 },
      byCommunity,
    });
  }
);
