import { Schema, model, Document, Types } from 'mongoose';

export interface IAlert extends Document {
  _id: Types.ObjectId;
  user: Types.ObjectId;
  name: string;
  query: string; // serialized search query string
  frequency: 'instant' | 'daily' | 'weekly';
  lastSentAt: Date; // watermark — only listings newer than this are emailed
  createdAt: Date;
}

const alertSchema = new Schema<IAlert>(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    name: { type: String, required: true },
    query: { type: String, default: '' },
    frequency: {
      type: String,
      enum: ['instant', 'daily', 'weekly'],
      default: 'daily',
    },
    // Defaults to creation time so the first run only matches listings added
    // after the user saved the search — never floods them with the back catalog.
    lastSentAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

export const Alert = model<IAlert>('Alert', alertSchema);
