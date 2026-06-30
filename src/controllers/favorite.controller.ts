import { Response } from 'express';
import { User } from '../models/User';
import { Property } from '../models/Property';
import { asyncHandler } from '../utils/asyncHandler';
import { AppError } from '../utils/AppError';
import { AuthRequest } from '../middleware/auth';

export const toggleFavorite = asyncHandler(
  async (req: AuthRequest, res: Response) => {
    const { propertyId } = req.params;
    const exists = await Property.exists({ _id: propertyId });
    if (!exists) throw new AppError('Property not found', 404);

    const user = await User.findById(req.user!.id);
    if (!user) throw new AppError('User not found', 404);

    const idx = user.savedProperties.findIndex(
      (p) => p.toString() === propertyId
    );
    let saved: boolean;
    if (idx >= 0) {
      user.savedProperties.splice(idx, 1);
      saved = false;
    } else {
      user.savedProperties.push(propertyId as never);
      saved = true;
    }
    await user.save();
    res.json({ saved, propertyId });
  }
);

export const getFavorites = asyncHandler(
  async (req: AuthRequest, res: Response) => {
    const user = await User.findById(req.user!.id).populate({
      path: 'savedProperties',
      populate: { path: 'agent', select: 'name phone whatsapp agency avatar' },
    });
    if (!user) throw new AppError('User not found', 404);
    res.json({ items: user.savedProperties, total: user.savedProperties.length });
  }
);
