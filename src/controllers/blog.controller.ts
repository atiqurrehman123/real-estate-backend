import { Request, Response } from 'express';
import slugify from 'slugify';
import { Blog } from '../models/Blog';
import { asyncHandler } from '../utils/asyncHandler';
import { AppError } from '../utils/AppError';
import { pageParams, pageResult } from '../utils/paginate';

async function uniqueSlug(title: string, ignoreId?: string): Promise<string> {
  const base = slugify(title, { lower: true, strict: true });
  let slug = base;
  let n = 1;
  // eslint-disable-next-line no-constant-condition
  while (true) {
    const existing = await Blog.findOne({ slug });
    if (!existing || String(existing._id) === ignoreId) break;
    slug = `${base}-${n++}`;
  }
  return slug;
}

export const getPosts = asyncHandler(async (req: Request, res: Response) => {
  const filter: Record<string, unknown> = {};
  if (req.query.category) filter.category = req.query.category;

  const { page, limit, skip } = pageParams(req);
  const q = Blog.find(filter).sort({ publishedAt: -1 });
  if (limit) q.skip(skip).limit(limit);
  const [items, total] = await Promise.all([
    q.lean(),
    Blog.countDocuments(filter),
  ]);
  res.json(pageResult(items, total, page, limit));
});

export const getPostBySlug = asyncHandler(async (req: Request, res: Response) => {
  const post = await Blog.findOne({ slug: req.params.slug }).lean();
  if (!post) throw new AppError('Article not found', 404);

  const related = await Blog.find({
    category: post.category,
    _id: { $ne: post._id },
  })
    .limit(3)
    .lean();

  res.json({ ...post, related });
});

export const createPost = asyncHandler(async (req: Request, res: Response) => {
  const { title } = req.body as { title?: string };
  if (!title || title.trim().length < 4) {
    throw new AppError('Title must be at least 4 characters', 400);
  }
  const slug = await uniqueSlug(title);
  const post = await Blog.create({ ...req.body, slug });
  res.status(201).json(post);
});

export const updatePost = asyncHandler(async (req: Request, res: Response) => {
  const post = await Blog.findById(req.params.id);
  if (!post) throw new AppError('Article not found', 404);

  Object.assign(post, req.body);
  if (req.body.title) {
    post.slug = await uniqueSlug(req.body.title, String(post._id));
  }
  await post.save();
  res.json(post);
});

export const deletePost = asyncHandler(async (req: Request, res: Response) => {
  const post = await Blog.findByIdAndDelete(req.params.id);
  if (!post) throw new AppError('Article not found', 404);
  res.status(204).send();
});
