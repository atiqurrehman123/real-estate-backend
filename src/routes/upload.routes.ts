import { Router } from 'express';
import multer from 'multer';
import { protect, restrictTo } from '../middleware/auth';
import { uploadImages, uploadAvatar } from '../controllers/upload.controller';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 8 * 1024 * 1024 }, // 8MB per image
  fileFilter: (_req, file, cb) => {
    if (file.mimetype.startsWith('image/')) cb(null, true);
    else cb(new Error('Only image files are allowed'));
  },
});

const router = Router();

router.post(
  '/',
  protect,
  restrictTo('agent', 'admin'),
  upload.array('images', 10),
  uploadImages
);

// Avatar upload — any authenticated user.
router.post('/avatar', protect, upload.single('image'), uploadAvatar);

export default router;
