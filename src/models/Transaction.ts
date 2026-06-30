import { Schema, model, Document, Types } from 'mongoose';

export type TransactionType = 'sale' | 'rent';

export interface ITransaction extends Document {
  _id: Types.ObjectId;
  type: TransactionType;
  propertyType: string;
  city: string;
  community: string;
  building?: string;
  price: number;
  areaSqft: number;
  pricePerSqft: number;
  beds: number;
  date: Date;
  coordinates: { type: 'Point'; coordinates: [number, number] };
  createdAt: Date;
}

const transactionSchema = new Schema<ITransaction>(
  {
    type: { type: String, enum: ['sale', 'rent'], required: true },
    propertyType: { type: String, required: true },
    city: { type: String, required: true },
    community: { type: String, required: true },
    building: String,
    price: { type: Number, required: true },
    areaSqft: { type: Number, required: true },
    pricePerSqft: { type: Number, required: true },
    beds: { type: Number, default: 0 },
    date: { type: Date, required: true },
    coordinates: {
      type: { type: String, enum: ['Point'], default: 'Point' },
      coordinates: { type: [Number], default: [0, 0] },
    },
  },
  { timestamps: true }
);

transactionSchema.index({ city: 1, community: 1, type: 1, date: -1 });
transactionSchema.index({ coordinates: '2dsphere' });

export const Transaction = model<ITransaction>('Transaction', transactionSchema);
