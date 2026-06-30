import { z } from 'zod';

export const createLeadSchema = z.object({
  property: z.string().optional(),
  agent: z.string().optional(),
  name: z.string().min(2),
  email: z.string().email().optional(),
  phone: z.string().min(5),
  message: z.string().optional(),
  type: z.enum(['call', 'whatsapp', 'email', 'form']).default('form'),
});
