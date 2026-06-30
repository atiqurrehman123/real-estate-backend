import { Request, Response } from 'express';
import slugify from 'slugify';
import { Community } from '../models/Community';
import { Property } from '../models/Property';
import { asyncHandler } from '../utils/asyncHandler';
import { AppError } from '../utils/AppError';
import { pageParams, pageResult } from '../utils/paginate';

async function uniqueSlug(name: string, ignoreId?: string): Promise<string> {
  const base = slugify(name, { lower: true, strict: true });
  let slug = base;
  let n = 1;
  while (true) {
    const existing = await Community.findOne({ slug });
    if (!existing || String(existing._id) === ignoreId) break;
    slug = `${base}-${n++}`;
  }
  return slug;
}

export const getCommunities = asyncHandler(
  async (req: Request, res: Response) => {
    const filter: Record<string, unknown> = {};
    if (req.query.city) filter.city = new RegExp(`^${req.query.city}$`, 'i');
    if (req.query.theme) filter.themes = req.query.theme;

    const { page, limit, skip } = pageParams(req);
    const q = Community.find(filter).sort({ rating: -1 });
    if (limit) q.skip(skip).limit(limit);
    const [items, total] = await Promise.all([
      q.lean(),
      Community.countDocuments(filter),
    ]);
    res.json(pageResult(items, total, page, limit));
  }
);

export const getCommunityBySlug = asyncHandler(
  async (req: Request, res: Response) => {
    const community = await Community.findOne({ slug: req.params.slug }).lean();
    if (!community) throw new AppError('Community not found', 404);

    const properties = await Property.find({
      'location.community': new RegExp(community.name, 'i'),
      status: 'active',
    })
      .limit(8)
      .populate('agent', 'name phone whatsapp agency avatar')
      .lean();

    res.json({ ...community, properties });
  }
);

export const createCommunity = asyncHandler(
  async (req: Request, res: Response) => {
    const { name } = req.body as { name?: string };
    if (!name || name.trim().length < 2) {
      throw new AppError('Name is required', 400);
    }
    const slug = await uniqueSlug(name);
    const community = await Community.create({ ...req.body, slug });
    res.status(201).json(community);
  }
);

export const updateCommunity = asyncHandler(
  async (req: Request, res: Response) => {
    const community = await Community.findById(req.params.id);
    if (!community) throw new AppError('Community not found', 404);

    Object.assign(community, req.body);
    if (req.body.name) {
      community.slug = await uniqueSlug(req.body.name, String(community._id));
    }
    await community.save();
    res.json(community);
  }
);

export const deleteCommunity = asyncHandler(
  async (req: Request, res: Response) => {
    const community = await Community.findByIdAndDelete(req.params.id);
    if (!community) throw new AppError('Community not found', 404);
    res.status(204).send();
  }
);
