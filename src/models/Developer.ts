import { Schema, model, Document, Types } from 'mongoose';

export interface IDeveloper extends Document {
  _id: Types.ObjectId;
  name: string;
  slug: string;
  logo?: string;
  description?: string;
  established?: number;
  projectsCount: number;
  createdAt: Date;
  updatedAt: Date;
}

const developerSchema = new Schema<IDeveloper>(
  {
    name: { type: String, required: true },
    slug: { type: String, required: true, unique: true, index: true },
    logo: String,
    description: String,
    established: Number,
    projectsCount: { type: Number, default: 0 },
  },
  { timestamps: true }
);

export const Developer = model<IDeveloper>('Developer', developerSchema);
