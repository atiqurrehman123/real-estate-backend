import { Schema, model, Document, Types } from 'mongoose';

export interface IProject extends Document {
  _id: Types.ObjectId;
  name: string;
  slug: string;
  developer: string;
  city: string;
  community: string;
  description?: string;
  deliveryDate?: string;
  launchPrice: number;
  paymentPlan?: string;
  bedsRange?: string;
  images: string[];
  coordinates: { type: 'Point'; coordinates: [number, number] };
  createdAt: Date;
  updatedAt: Date;
}

const projectSchema = new Schema<IProject>(
  {
    name: { type: String, required: true },
    slug: { type: String, required: true, unique: true, index: true },
    developer: { type: String, required: true },
    city: { type: String, required: true },
    community: { type: String, default: '' },
    description: String,
    deliveryDate: String,
    launchPrice: { type: Number, default: 0 },
    paymentPlan: String,
    bedsRange: String,
    images: [String],
    coordinates: {
      type: { type: String, enum: ['Point'], default: 'Point' },
      coordinates: { type: [Number], default: [0, 0] },
    },
  },
  { timestamps: true }
);

export const Project = model<IProject>('Project', projectSchema);
