import { Request, Response } from 'express';
import slugify from 'slugify';
import { Developer } from '../models/Developer';
import { Project } from '../models/Project';
import { asyncHandler } from '../utils/asyncHandler';
import { AppError } from '../utils/AppError';
import { pageParams, pageResult } from '../utils/paginate';

async function uniqueSlug(name: string, ignoreId?: string): Promise<string> {
  const base = slugify(name, { lower: true, strict: true });
  let slug = base;
  let n = 1;
  while (true) {
    const existing = await Developer.findOne({ slug });
    if (!existing || String(existing._id) === ignoreId) break;
    slug = `${base}-${n++}`;
  }
  return slug;
}

export const getDevelopers = asyncHandler(
  async (req: Request, res: Response) => {
    const { page, limit, skip } = pageParams(req);
    const q = Developer.find().sort({ projectsCount: -1 });
    if (limit) q.skip(skip).limit(limit);
    const [items, total] = await Promise.all([
      q.lean(),
      Developer.countDocuments(),
    ]);
    res.json(pageResult(items, total, page, limit));
  }
);

export const getDeveloperBySlug = asyncHandler(
  async (req: Request, res: Response) => {
    const developer = await Developer.findOne({ slug: req.params.slug }).lean();
    if (!developer) throw new AppError('Developer not found', 404);

    const projects = await Project.find({
      developer: new RegExp(`^${developer.name}$`, 'i'),
    })
      .sort({ createdAt: -1 })
      .lean();

    res.json({ ...developer, projects });
  }
);

export const createDeveloper = asyncHandler(
  async (req: Request, res: Response) => {
    const { name } = req.body as { name?: string };
    if (!name || name.trim().length < 2) {
      throw new AppError('Name is required', 400);
    }
    const slug = await uniqueSlug(name);
    const developer = await Developer.create({ ...req.body, slug });
    res.status(201).json(developer);
  }
);

export const updateDeveloper = asyncHandler(
  async (req: Request, res: Response) => {
    const developer = await Developer.findById(req.params.id);
    if (!developer) throw new AppError('Developer not found', 404);

    Object.assign(developer, req.body);
    if (req.body.name) {
      developer.slug = await uniqueSlug(req.body.name, String(developer._id));
    }
    await developer.save();
    res.json(developer);
  }
);

export const deleteDeveloper = asyncHandler(
  async (req: Request, res: Response) => {
    const developer = await Developer.findByIdAndDelete(req.params.id);
    if (!developer) throw new AppError('Developer not found', 404);
    res.status(204).send();
  }
);
