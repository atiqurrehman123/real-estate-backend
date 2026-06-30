import { Response } from 'express';
import { asyncHandler } from '../utils/asyncHandler';
import { AppError } from '../utils/AppError';
import { AuthRequest } from '../middleware/auth';
import { uploadBuffer, cloudinaryEnabled } from '../config/cloudinary';

export const uploadImages = asyncHandler(
  async (req: AuthRequest, res: Response) => {
    const files = (req.files as Express.Multer.File[] | undefined) ?? [];
    if (files.length === 0) throw new AppError('No images uploaded', 400);

    if (!cloudinaryEnabled) {
      // Graceful fallback: echo data URLs so the flow still works without keys.
      const urls = files.map(
        (f) => `data:${f.mimetype};base64,${f.buffer.toString('base64')}`
      );
      return res.status(201).json({ urls });
    }

    const urls = await Promise.all(files.map((f) => uploadBuffer(f.buffer)));
    res.status(201).json({ urls });
  }
);

// Single-image upload for avatars — available to any authenticated user.
export const uploadAvatar = asyncHandler(
  async (req: AuthRequest, res: Response) => {
    const file = (req as unknown as { file?: Express.Multer.File }).file;
    if (!file) throw new AppError('No image uploaded', 400);

    if (!cloudinaryEnabled) {
      return res.status(201).json({
        url: `data:${file.mimetype};base64,${file.buffer.toString('base64')}`,
      });
    }

    const url = await uploadBuffer(file.buffer, 'property-portal/avatars');
    res.status(201).json({ url });
  }
);
