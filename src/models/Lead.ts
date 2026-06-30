import { Schema, model, Document, Types } from 'mongoose';

export interface ILead extends Document {
  _id: Types.ObjectId;
  property?: Types.ObjectId;
  agent?: Types.ObjectId;
  name: string;
  email?: string;
  phone: string;
  message?: string;
  type: 'call' | 'whatsapp' | 'email' | 'form';
  createdAt: Date;
}

const leadSchema = new Schema<ILead>(
  {
    property: { type: Schema.Types.ObjectId, ref: 'Property' },
    agent: { type: Schema.Types.ObjectId, ref: 'User' },
    name: { type: String, required: true },
    email: String,
    phone: { type: String, required: true },
    message: String,
    type: {
      type: String,
      enum: ['call', 'whatsapp', 'email', 'form'],
      default: 'form',
    },
  },
  { timestamps: true }
);

export const Lead = model<ILead>('Lead', leadSchema);
