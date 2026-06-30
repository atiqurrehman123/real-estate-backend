import { z } from 'zod';

const csvToArray = (val: unknown) =>
  typeof val === 'string' ? val.split(',').filter(Boolean) : val;

// Query schema for GET /api/properties — coerces strings → typed filters.
export const propertyQuerySchema = z.object({
  purpose: z.enum(['rent', 'buy']).optional(),
  type: z.preprocess(csvToArray, z.array(z.string()).optional()),
  category: z.enum(['residential', 'commercial']).optional(),
  city: z.string().optional(),
  community: z.string().optional(),
  minPrice: z.coerce.number().optional(),
  maxPrice: z.coerce.number().optional(),
  beds: z.preprocess(
    csvToArray,
    z.array(z.coerce.number()).optional()
  ),
  baths: z.coerce.number().optional(),
  minArea: z.coerce.number().optional(),
  maxArea: z.coerce.number().optional(),
  amenities: z.preprocess(csvToArray, z.array(z.string()).optional()),
  furnished: z
    .union([z.literal('yes'), z.literal('no'), z.boolean()])
    .optional(),
  q: z.string().optional(),
  agent: z.string().optional(),
  completionStatus: z.enum(['ready', 'off-plan']).optional(),
  sort: z.enum(['newest', 'price-asc', 'price-desc', 'beds-desc']).default('newest'),
  page: z.coerce.number().min(1).default(1),
  limit: z.coerce.number().min(1).max(60).default(12),
});

export type PropertyQuery = z.infer<typeof propertyQuerySchema>;

const coordinates = z.object({
  type: z.literal('Point').default('Point'),
  coordinates: z.tuple([z.number(), z.number()]),
});

export const createPropertySchema = z.object({
  title: z.string().min(4),
  purpose: z.enum(['rent', 'buy']),
  category: z.enum(['residential', 'commercial']).default('residential'),
  type: z.enum([
    'apartment',
    'villa',
    'townhouse',
    'studio',
    'land',
    'office',
    'hotel-apartment',
    'penthouse',
  ]),
  price: z.coerce.number().positive(),
  priceFrequency: z.enum(['yearly', 'monthly']).optional(),
  beds: z.coerce.number().min(0).default(0),
  baths: z.coerce.number().min(0).default(0),
  areaSqft: z.coerce.number().positive(),
  furnished: z.coerce.boolean().default(false),
  amenities: z.array(z.string()).default([]),
  description: z.string().default(''),
  images: z.array(z.string()).optional(),
  location: z.object({
    city: z.string(),
    community: z.string(),
    address: z.string().optional(),
    coordinates: coordinates.optional(),
  }),
  completionStatus: z.enum(['ready', 'off-plan']).default('ready'),
});

export const updatePropertySchema = createPropertySchema.partial();

export type CreatePropertyInput = z.infer<typeof createPropertySchema>;
