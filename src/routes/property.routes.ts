import { Router } from 'express';
import {
  getProperties,
  getPropertyBySlug,
  getNearby,
  createProperty,
  updateProperty,
  deleteProperty,
} from '../controllers/property.controller';
import { protect, restrictTo } from '../middleware/auth';
import { validate } from '../middleware/validate';
import {
  createPropertySchema,
  updatePropertySchema,
} from '../schemas/property.schema';

const router = Router();

router.get('/', getProperties);
router.get('/near', getNearby);
router.get('/:slug', getPropertyBySlug);

router.post(
  '/',
  protect,
  restrictTo('agent', 'admin'),
  validate(createPropertySchema),
  createProperty
);
router.patch(
  '/:id',
  protect,
  restrictTo('agent', 'admin'),
  validate(updatePropertySchema),
  updateProperty
);
router.delete('/:id', protect, restrictTo('agent', 'admin'), deleteProperty);

export default router;
