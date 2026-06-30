import { Schema, model, Document, Types } from 'mongoose';

export interface ICommunity extends Document {
  _id: Types.ObjectId;
  name: string;
  slug: string;
  city: string;
  description?: string;
  rating: number;
  reviewsCount: number;
  image?: string;
  themes: string[];
  coordinates: { type: 'Point'; coordinates: [number, number] };
  createdAt: Date;
  updatedAt: Date;
}

const communitySchema = new Schema<ICommunity>(
  {
    name: { type: String, required: true },
    slug: { type: String, required: true, unique: true, index: true },
    city: { type: String, required: true },
    description: String,
    rating: { type: Number, default: 0 },
    reviewsCount: { type: Number, default: 0 },
    image: String,
    themes: [String],
    coordinates: {
      type: { type: String, enum: ['Point'], default: 'Point' },
      coordinates: { type: [Number], default: [0, 0] },
    },
  },
  { timestamps: true }
);

export const Community = model<ICommunity>('Community', communitySchema);
