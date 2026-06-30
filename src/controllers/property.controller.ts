import { Request, Response } from 'express';
import slugify from 'slugify';
import { Property } from '../models/Property';
import { asyncHandler } from '../utils/asyncHandler';
import { AppError } from '../utils/AppError';
import { AuthRequest } from '../middleware/auth';
import { propertyQuerySchema } from '../schemas/property.schema';
import { getRandomPropertyImages } from '../services/imageService';
import { buildPropertyFilter } from '../utils/propertyFilter';

const SORT_MAP: Record<string, Record<string, 1 | -1>> = {
  newest: { createdAt: -1 },
  'price-asc': { price: 1 },
  'price-desc': { price: -1 },
  'beds-desc': { beds: -1 },
};

export const getProperties = asyncHandler(async (req: Request, res: Response) => {
  const f = propertyQuerySchema.parse(req.query);

  // When browsing by a specific agent (dashboard), show all their listings
  // regardless of status; otherwise only active listings are public.
  const filter = buildPropertyFilter(
    f,
    f.agent ? { agent: f.agent } : { status: 'active' }
  );

  const skip = (f.page - 1) * f.limit;

  const [items, total] = await Promise.all([
    Property.find(filter)
      .sort(SORT_MAP[f.sort] ?? SORT_MAP.newest)
      .skip(skip)
      .limit(f.limit)
      .populate('agent', 'name phone whatsapp agency avatar')
      .lean(),
    Property.countDocuments(filter),
  ]);

  res.json({
    items,
    total,
    page: f.page,
    limit: f.limit,
    totalPages: Math.ceil(total / f.limit),
  });
});

export const getPropertyBySlug = asyncHandler(
  async (req: Request, res: Response) => {
    // Increment the view counter atomically on each fetch.
    const property = await Property.findOneAndUpdate(
      { slug: req.params.slug },
      { $inc: { views: 1 } },
      { new: true }
    ).populate('agent', 'name phone whatsapp agency avatar email');
    if (!property) throw new AppError('Property not found', 404);

    // Similar listings: same community, or same type + purpose elsewhere.
    const similar = await Property.find({
      _id: { $ne: property._id },
      status: 'active',
      purpose: property.purpose,
      $or: [
        { 'location.community': property.location.community },
        { type: property.type },
      ],
    })
      .sort({ isVerified: -1, createdAt: -1 })
      .limit(4)
      .populate('agent', 'name phone whatsapp agency avatar')
      .lean();

    res.json({ ...property.toObject(), similar });
  }
);

export const getNearby = asyncHandler(async (req: Request, res: Response) => {
  const lng = Number(req.query.lng);
  const lat = Number(req.query.lat);
  const maxDistance = Number(req.query.maxDistance ?? 5000);

  if (Number.isNaN(lng) || Number.isNaN(lat)) {
    throw new AppError('lng and lat are required', 400);
  }

  const items = await Property.find({
    status: 'active',
    'location.coordinates': {
      $near: {
        $geometry: { type: 'Point', coordinates: [lng, lat] },
        $maxDistance: maxDistance,
      },
    },
  })
    .limit(30)
    .populate('agent', 'name phone whatsapp agency avatar')
    .lean();

  res.json({ items, total: items.length });
});

async function uniqueSlug(title: string): Promise<string> {
  const base = slugify(title, { lower: true, strict: true });
  let slug = base;
  let n = 1;
  while (await Property.exists({ slug })) {
    slug = `${base}-${n++}`;
  }
  return slug;
}

export const createProperty = asyncHandler(
  async (req: AuthRequest, res: Response) => {
    const body = req.body;
    const slug = await uniqueSlug(body.title);

    const images =
      body.images?.length > 0
        ? body.images
        : await getRandomPropertyImages(5);

    const property = await Property.create({
      ...body,
      slug,
      images,
      agent: req.user!.id,
      referenceNo: `PF-${Date.now().toString().slice(-7)}`,
    });

    res.status(201).json(property);
  }
);

export const updateProperty = asyncHandler(
  async (req: AuthRequest, res: Response) => {
    const property = await Property.findById(req.params.id);
    if (!property) throw new AppError('Property not found', 404);

    if (
      req.user!.role !== 'admin' &&
      property.agent.toString() !== req.user!.id
    ) {
      throw new AppError('Not authorized to edit this listing', 403);
    }

    Object.assign(property, req.body);
    if (req.body.title) {
      property.slug = await uniqueSlug(req.body.title);
    }
    await property.save();
    res.json(property);
  }
);

export const deleteProperty = asyncHandler(
  async (req: AuthRequest, res: Response) => {
    const property = await Property.findById(req.params.id);
    if (!property) throw new AppError('Property not found', 404);

    if (
      req.user!.role !== 'admin' &&
      property.agent.toString() !== req.user!.id
    ) {
      throw new AppError('Not authorized to delete this listing', 403);
    }

    await property.deleteOne();
    res.status(204).send();
  }
);
