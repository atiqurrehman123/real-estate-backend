import { Schema, model, Document, Types } from 'mongoose';

export type Purpose = 'rent' | 'buy';
export type Category = 'residential' | 'commercial';
export type PropertyType =
  | 'apartment'
  | 'villa'
  | 'townhouse'
  | 'studio'
  | 'land'
  | 'office'
  | 'hotel-apartment'
  | 'penthouse';
export type PropertyStatus = 'active' | 'sold' | 'rented' | 'draft';

export interface IProperty extends Document {
  _id: Types.ObjectId;
  title: string;
  slug: string;
  purpose: Purpose;
  category: Category;
  type: PropertyType;
  price: number;
  priceFrequency?: 'yearly' | 'monthly';
  beds: number;
  baths: number;
  areaSqft: number;
  furnished: boolean;
  amenities: string[];
  description: string;
  images: string[];
  location: {
    city: string;
    community: string;
    address?: string;
    coordinates: { type: 'Point'; coordinates: [number, number] };
  };
  agent: Types.ObjectId;
  status: PropertyStatus;
  isVerified: boolean;
  referenceNo: string;
  completionStatus: 'ready' | 'off-plan';
  views: number;
  createdAt: Date;
  updatedAt: Date;
}

const propertySchema = new Schema<IProperty>(
  {
    title: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, index: true },
    purpose: { type: String, enum: ['rent', 'buy'], required: true },
    category: {
      type: String,
      enum: ['residential', 'commercial'],
      default: 'residential',
    },
    type: {
      type: String,
      enum: [
        'apartment',
        'villa',
        'townhouse',
        'studio',
        'land',
        'office',
        'hotel-apartment',
        'penthouse',
      ],
      required: true,
    },
    price: { type: Number, required: true },
    priceFrequency: { type: String, enum: ['yearly', 'monthly'] },
    beds: { type: Number, default: 0 },
    baths: { type: Number, default: 0 },
    areaSqft: { type: Number, required: true },
    furnished: { type: Boolean, default: false },
    amenities: [String],
    description: { type: String, default: '' },
    images: [String],
    location: {
      city: { type: String, required: true },
      community: { type: String, required: true },
      address: String,
      coordinates: {
        type: { type: String, enum: ['Point'], default: 'Point' },
        coordinates: { type: [Number], default: [0, 0] },
      },
    },
    agent: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    status: {
      type: String,
      enum: ['active', 'sold', 'rented', 'draft'],
      default: 'active',
    },
    isVerified: { type: Boolean, default: false },
    referenceNo: { type: String, default: '' },
    completionStatus: {
      type: String,
      enum: ['ready', 'off-plan'],
      default: 'ready',
    },
    views: { type: Number, default: 0 },
  },
  { timestamps: true }
);

// Indexes
propertySchema.index({ 'location.coordinates': '2dsphere' });
propertySchema.index({ title: 'text', 'location.community': 'text' });
propertySchema.index({ purpose: 1, type: 1, status: 1 });

export const Property = model<IProperty>('Property', propertySchema);
