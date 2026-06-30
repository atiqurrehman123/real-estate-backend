import { Request, Response } from 'express';
import slugify from 'slugify';
import { Project } from '../models/Project';
import { asyncHandler } from '../utils/asyncHandler';
import { AppError } from '../utils/AppError';
import { pageParams, pageResult } from '../utils/paginate';

async function uniqueSlug(name: string, ignoreId?: string): Promise<string> {
  const base = slugify(name, { lower: true, strict: true });
  let slug = base;
  let n = 1;
  while (true) {
    const existing = await Project.findOne({ slug });
    if (!existing || String(existing._id) === ignoreId) break;
    slug = `${base}-${n++}`;
  }
  return slug;
}

export const getProjects = asyncHandler(async (req: Request, res: Response) => {
  const filter: Record<string, unknown> = {};
  if (req.query.city) filter.city = new RegExp(`^${req.query.city}$`, 'i');
  if (req.query.developer)
    filter.developer = new RegExp(String(req.query.developer), 'i');

  const { page, limit, skip } = pageParams(req);
  const q = Project.find(filter).sort({ createdAt: -1 });
  if (limit) q.skip(skip).limit(limit);
  const [items, total] = await Promise.all([
    q.lean(),
    Project.countDocuments(filter),
  ]);
  res.json(pageResult(items, total, page, limit));
});

export const getProjectBySlug = asyncHandler(
  async (req: Request, res: Response) => {
    const project = await Project.findOne({ slug: req.params.slug }).lean();
    if (!project) throw new AppError('Project not found', 404);
    res.json(project);
  }
);

export const createProject = asyncHandler(
  async (req: Request, res: Response) => {
    const { name } = req.body as { name?: string };
    if (!name || name.trim().length < 2) {
      throw new AppError('Name is required', 400);
    }
    const slug = await uniqueSlug(name);
    const project = await Project.create({ ...req.body, slug });
    res.status(201).json(project);
  }
);

export const updateProject = asyncHandler(
  async (req: Request, res: Response) => {
    const project = await Project.findById(req.params.id);
    if (!project) throw new AppError('Project not found', 404);

    Object.assign(project, req.body);
    if (req.body.name) {
      project.slug = await uniqueSlug(req.body.name, String(project._id));
    }
    await project.save();
    res.json(project);
  }
);

export const deleteProject = asyncHandler(
  async (req: Request, res: Response) => {
    const project = await Project.findByIdAndDelete(req.params.id);
    if (!project) throw new AppError('Project not found', 404);
    res.status(204).send();
  }
);
