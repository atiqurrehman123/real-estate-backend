import { FilterQuery } from 'mongoose';
import { IProperty } from '../models/Property';
import { PropertyQuery } from '../schemas/property.schema';

/**
 * Builds a Mongo filter from parsed property query params. Shared by the public
 * listings endpoint (GET /properties) and the saved-search alert matcher so both
 * interpret a serialized search the exact same way.
 */
export function buildPropertyFilter(
  f: Partial<PropertyQuery>,
  base: FilterQuery<IProperty> = {}
): FilterQuery<IProperty> {
  const filter: FilterQuery<IProperty> = { ...base };

  if (f.purpose) filter.purpose = f.purpose;
  if (f.category) filter.category = f.category;
  if (f.type?.length) filter.type = { $in: f.type };
  if (f.completionStatus) filter.completionStatus = f.completionStatus;
  if (f.city) filter['location.city'] = new RegExp(`^${f.city}$`, 'i');
  if (f.community) filter['location.community'] = new RegExp(f.community, 'i');

  if (f.minPrice || f.maxPrice) {
    filter.price = {};
    if (f.minPrice) filter.price.$gte = f.minPrice;
    if (f.maxPrice) filter.price.$lte = f.maxPrice;
  }

  if (f.beds?.length) filter.beds = { $in: f.beds };
  if (f.baths) filter.baths = { $gte: f.baths };

  if (f.minArea || f.maxArea) {
    filter.areaSqft = {};
    if (f.minArea) filter.areaSqft.$gte = f.minArea;
    if (f.maxArea) filter.areaSqft.$lte = f.maxArea;
  }

  if (f.amenities?.length) filter.amenities = { $all: f.amenities };
  if (f.furnished === 'yes' || f.furnished === true) filter.furnished = true;
  if (f.q) filter.$text = { $search: f.q };

  return filter;
}
