import { Schema, model, Document, Types } from 'mongoose';

export interface IBlog extends Document {
  _id: Types.ObjectId;
  title: string;
  slug: string;
  excerpt: string;
  content: string;
  category: string;
  coverImage?: string;
  author: string;
  readMinutes: number;
  publishedAt: Date;
  createdAt: Date;
}

const blogSchema = new Schema<IBlog>(
  {
    title: { type: String, required: true },
    slug: { type: String, required: true, unique: true, index: true },
    excerpt: { type: String, default: '' },
    content: { type: String, default: '' },
    category: { type: String, default: 'Guides' },
    coverImage: String,
    author: { type: String, default: 'Property Portal' },
    readMinutes: { type: Number, default: 4 },
    publishedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

export const Blog = model<IBlog>('Blog', blogSchema);
