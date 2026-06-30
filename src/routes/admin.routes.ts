import { Router } from 'express';
import { protect, restrictTo } from '../middleware/auth';
import {
  getStats,
  getUsers,
  updateUserRole,
  updateUserStatus,
  deleteUser,
  getAllProperties,
  getAllReviews,
} from '../controllers/admin.controller';

const router = Router();

// Every admin route requires an authenticated admin.
router.use(protect, restrictTo('admin'));

router.get('/stats', getStats);
router.get('/users', getUsers);
router.patch('/users/:id/role', updateUserRole);
router.patch('/users/:id/status', updateUserStatus);
router.delete('/users/:id', deleteUser);
router.get('/properties', getAllProperties);
router.get('/reviews', getAllReviews);

export default router;
