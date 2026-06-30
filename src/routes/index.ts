import { Router } from 'express';
import authRoutes from './auth.routes';
import propertyRoutes from './property.routes';
import { protect, restrictTo } from '../middleware/auth';
import { validate } from '../middleware/validate';
import {
  toggleFavorite,
  getFavorites,
} from '../controllers/favorite.controller';
import { createLead, getLeads, deleteLead } from '../controllers/lead.controller';
import { createLeadSchema } from '../schemas/lead.schema';
import {
  getCommunities,
  getCommunityBySlug,
  createCommunity,
  updateCommunity,
  deleteCommunity,
} from '../controllers/community.controller';
import {
  getProjects,
  getProjectBySlug,
  createProject,
  updateProject,
  deleteProject,
} from '../controllers/project.controller';
import { getAgents, getAgentById } from '../controllers/agent.controller';
import {
  getTransactions,
  getTransactionStats,
} from '../controllers/transaction.controller';
import {
  getDevelopers,
  getDeveloperBySlug,
  createDeveloper,
  updateDeveloper,
  deleteDeveloper,
} from '../controllers/developer.controller';
import {
  getPosts,
  getPostBySlug,
  createPost,
  updatePost,
  deletePost,
} from '../controllers/blog.controller';
import {
  createAlert,
  getAlerts,
  deleteAlert,
  runAlert,
} from '../controllers/alert.controller';
import {
  getReviews,
  createReview,
  deleteReview,
} from '../controllers/review.controller';
import uploadRoutes from './upload.routes';
import adminRoutes from './admin.routes';

const router = Router();

router.use('/auth', authRoutes);
router.use('/properties', propertyRoutes);

// Favorites
router.post('/favorites/:propertyId', protect, toggleFavorite);
router.get('/favorites', protect, getFavorites);

// Leads
router.post('/leads', validate(createLeadSchema), createLead);
router.get('/leads', protect, getLeads);
router.delete('/leads/:id', protect, restrictTo('agent', 'admin'), deleteLead);

// Communities (public reads; admin writes)
router.get('/communities', getCommunities);
router.post('/communities', protect, restrictTo('admin'), createCommunity);
router.get('/communities/:slug', getCommunityBySlug);
router.patch('/communities/:id', protect, restrictTo('admin'), updateCommunity);
router.delete('/communities/:id', protect, restrictTo('admin'), deleteCommunity);

// Community reviews
router.get('/communities/:slug/reviews', getReviews);
router.post('/communities/:slug/reviews', protect, createReview);
router.delete('/reviews/:id', protect, deleteReview);

// Projects (public reads; admin writes)
router.get('/projects', getProjects);
router.post('/projects', protect, restrictTo('admin'), createProject);
router.get('/projects/:slug', getProjectBySlug);
router.patch('/projects/:id', protect, restrictTo('admin'), updateProject);
router.delete('/projects/:id', protect, restrictTo('admin'), deleteProject);

// Agents
router.get('/agents', getAgents);
router.get('/agents/:id', getAgentById);

// Transactions (stats must precede any future :id route)
router.get('/transactions', getTransactions);
router.get('/transactions/stats', getTransactionStats);

// Developers (public reads; admin writes)
router.get('/developers', getDevelopers);
router.post('/developers', protect, restrictTo('admin'), createDeveloper);
router.get('/developers/:slug', getDeveloperBySlug);
router.patch('/developers/:id', protect, restrictTo('admin'), updateDeveloper);
router.delete('/developers/:id', protect, restrictTo('admin'), deleteDeveloper);

// Blog / insights (public reads; admin writes)
router.get('/blog', getPosts);
router.post('/blog', protect, restrictTo('admin'), createPost);
router.get('/blog/:slug', getPostBySlug);
router.patch('/blog/:id', protect, restrictTo('admin'), updatePost);
router.delete('/blog/:id', protect, restrictTo('admin'), deletePost);

// Alerts (protected)
router.post('/alerts', protect, createAlert);
router.get('/alerts', protect, getAlerts);
router.post('/alerts/:id/run', protect, runAlert);
router.delete('/alerts/:id', protect, deleteAlert);

// Image uploads (agent/admin)
router.use('/uploads', uploadRoutes);

// Admin (admin only)
router.use('/admin', adminRoutes);

export default router;
