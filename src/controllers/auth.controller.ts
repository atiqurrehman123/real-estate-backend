import { Request, Response } from 'express';
import crypto from 'crypto';
import { User } from '../models/User';
import { env } from '../config/env';
import { asyncHandler } from '../utils/asyncHandler';
import { AppError } from '../utils/AppError';
import {
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
} from '../utils/jwt';
import {
  sendPasswordResetEmail,
  sendWelcomeEmail,
  sendVerificationEmail,
} from '../services/emailService';
import { AuthRequest } from '../middleware/auth';

function tokensFor(user: { _id: { toString(): string }; role: string }) {
  const payload = { id: user._id.toString(), role: user.role };
  return {
    accessToken: signAccessToken(payload),
    refreshToken: signRefreshToken(payload),
  };
}

function publicUser(user: {
  _id: unknown;
  name: string;
  email: string;
  role: string;
  phone?: string;
  whatsapp?: string;
  agency?: string;
  avatar?: string;
  emailVerified?: boolean;
}) {
  return {
    id: user._id,
    name: user.name,
    email: user.email,
    role: user.role,
    phone: user.phone,
    whatsapp: user.whatsapp,
    agency: user.agency,
    avatar: user.avatar,
    emailVerified: user.emailVerified ?? false,
  };
}

// Creates a verification token, stores its hash, and emails the link.
async function sendVerify(user: {
  _id: unknown;
  email: string;
  emailVerifyToken?: string;
  save: () => Promise<unknown>;
}) {
  const raw = crypto.randomBytes(32).toString('hex');
  user.emailVerifyToken = crypto.createHash('sha256').update(raw).digest('hex');
  await user.save();
  const url = `${env.clientUrl}/verify-email?token=${raw}`;
  const mail = await sendVerificationEmail(user.email, url);
  return { url, previewUrl: mail.previewUrl };
}

export const register = asyncHandler(async (req: Request, res: Response) => {
  const { name, email, password, role, phone } = req.body;

  const existing = await User.findOne({ email });
  if (existing) throw new AppError('Email already registered', 409);

  const user = await User.create({ name, email, password, role, phone });
  const tokens = tokensFor(user);

  // Welcome + verification emails (best-effort, never block signup).
  void sendWelcomeEmail(user.email, user.name, user.role).catch((err) =>
    console.error('Welcome email error:', err.message)
  );
  void sendVerify(user).catch((err) =>
    console.error('Verification email error:', err.message)
  );

  res.status(201).json({ user: publicUser(user), ...tokens });
});

export const login = asyncHandler(async (req: Request, res: Response) => {
  const { email, password } = req.body;

  const user = await User.findOne({ email }).select('+password');
  if (!user || !(await user.comparePassword(password))) {
    throw new AppError('Invalid email or password', 401);
  }
  if (user.isActive === false) {
    throw new AppError(
      'Your account has been deactivated. Please contact support.',
      403
    );
  }

  const tokens = tokensFor(user);
  res.json({ user: publicUser(user), ...tokens });
});

export const refresh = asyncHandler(async (req: Request, res: Response) => {
  const { refreshToken } = req.body;
  if (!refreshToken) throw new AppError('Refresh token required', 400);

  let payload;
  try {
    payload = verifyRefreshToken(refreshToken);
  } catch {
    throw new AppError('Invalid refresh token', 401);
  }

  // Deactivated accounts cannot refresh their session.
  const user = await User.findById(payload.id);
  if (!user || user.isActive === false) {
    throw new AppError('Account is not active', 403);
  }

  res.json(tokensFor({ _id: payload.id, role: payload.role }));
});

export const me = asyncHandler(async (req: AuthRequest, res: Response) => {
  const user = await User.findById(req.user!.id);
  if (!user) throw new AppError('User not found', 404);
  res.json({ user: publicUser(user) });
});

// Step 1: request a reset link. Always responds 200 to avoid leaking which
// emails are registered. The raw token is emailed (here: logged + returned in
// dev) and only its SHA-256 hash is stored.
export const forgotPassword = asyncHandler(
  async (req: Request, res: Response) => {
    const { email } = req.body as { email: string };
    const generic = {
      message: 'If an account with that email exists, a reset link has been sent.',
    };

    const user = await User.findOne({ email });
    if (!user) return res.json(generic);

    const rawToken = crypto.randomBytes(32).toString('hex');
    user.resetPasswordToken = crypto
      .createHash('sha256')
      .update(rawToken)
      .digest('hex');
    user.resetPasswordExpires = new Date(Date.now() + 60 * 60 * 1000); // 1h
    await user.save();

    const resetUrl = `${env.clientUrl}/reset-password?token=${rawToken}`;

    // Send the email (real SMTP if configured, else an Ethereal preview).
    const mail = await sendPasswordResetEmail(email, resetUrl);

    // In production only the generic message is returned; in dev we also return
    // the link and the Ethereal preview URL so the flow is testable without SMTP.
    res.json(
      env.isProd
        ? generic
        : { ...generic, resetUrl, emailPreviewUrl: mail.previewUrl }
    );
  }
);

// Step 2: set a new password using the token from the reset link.
export const resetPassword = asyncHandler(
  async (req: Request, res: Response) => {
    const { token, password } = req.body as { token: string; password: string };

    const hash = crypto.createHash('sha256').update(token).digest('hex');
    const user = await User.findOne({
      resetPasswordToken: hash,
      resetPasswordExpires: { $gt: new Date() },
    }).select('+password +resetPasswordToken +resetPasswordExpires');

    if (!user) throw new AppError('Invalid or expired reset link', 400);

    user.password = password; // hashed by the pre-save hook
    user.resetPasswordToken = undefined;
    user.resetPasswordExpires = undefined;
    await user.save();

    res.json({ message: 'Your password has been updated. You can now sign in.' });
  }
);

// Update the current user's own profile (any logged-in role).
export const updateProfile = asyncHandler(
  async (req: AuthRequest, res: Response) => {
    const user = await User.findById(req.user!.id);
    if (!user) throw new AppError('User not found', 404);

    const { name, phone, whatsapp, agency, avatar } = req.body as Record<
      string,
      string | undefined
    >;
    if (name !== undefined) user.name = name;
    if (phone !== undefined) user.phone = phone;
    if (whatsapp !== undefined) user.whatsapp = whatsapp;
    if (agency !== undefined) user.agency = agency;
    if (avatar !== undefined) user.avatar = avatar;

    await user.save();
    res.json({ user: publicUser(user) });
  }
);

// Verify email via the token from the verification link.
export const verifyEmail = asyncHandler(async (req: Request, res: Response) => {
  const { token } = req.body as { token: string };
  const hash = crypto.createHash('sha256').update(token).digest('hex');
  const user = await User.findOne({ emailVerifyToken: hash }).select(
    '+emailVerifyToken'
  );
  if (!user) throw new AppError('Invalid or expired verification link', 400);

  user.emailVerified = true;
  user.emailVerifyToken = undefined;
  await user.save();
  res.json({ message: 'Email verified successfully.', user: publicUser(user) });
});

// Resend the verification email to the logged-in user.
export const resendVerification = asyncHandler(
  async (req: AuthRequest, res: Response) => {
    const user = await User.findById(req.user!.id).select('+emailVerifyToken');
    if (!user) throw new AppError('User not found', 404);
    if (user.emailVerified) {
      return res.json({ message: 'Your email is already verified.' });
    }
    const { previewUrl } = await sendVerify(user);
    res.json({
      message: 'Verification email sent.',
      ...(env.isProd ? {} : { emailPreviewUrl: previewUrl }),
    });
  }
);

// Change password while logged in (requires the current password).
export const changePassword = asyncHandler(
  async (req: AuthRequest, res: Response) => {
    const { currentPassword, newPassword } = req.body as {
      currentPassword: string;
      newPassword: string;
    };
    const user = await User.findById(req.user!.id).select('+password');
    if (!user) throw new AppError('User not found', 404);
    if (!(await user.comparePassword(currentPassword))) {
      throw new AppError('Current password is incorrect', 400);
    }
    user.password = newPassword; // hashed by the pre-save hook
    await user.save();
    res.json({ message: 'Password changed successfully.' });
  }
);
