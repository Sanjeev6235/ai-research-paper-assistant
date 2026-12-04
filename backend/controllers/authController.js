import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import User, { publicUser } from '../models/User.js';
import { env } from '../config/env.js';
import { HttpError } from '../utils/httpError.js';

const email = z.string().trim().toLowerCase()
  .refine((v) => /^\S+@\S+\.\S+$/.test(v) && v.length <= 254, 'Please enter a valid email');

export const registerSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(50, 'Name cannot exceed 50 characters'),
  email,
  password: z.string().min(8, 'Password must be at least 8 characters').max(72, 'Password cannot exceed 72 characters')
});

export const loginSchema = z.object({
  email,
  password: z.string().min(1, 'Password is required').max(72)
});

export const preferencesSchema = z.object({
  theme: z.enum(['light', 'dark']).optional(),
  eli5Mode: z.boolean().optional()
});

const signToken = (userId) =>
  jwt.sign({ userId }, env.JWT_SECRET, { expiresIn: env.JWT_EXPIRES_IN, algorithm: 'HS256' });

// A real bcrypt hash used to keep login timing constant when the email is unknown.
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', 12);

export const register = async (req, res) => {
  const { name, email: addr, password } = req.body;

  if (await User.exists({ email: addr })) {
    throw new HttpError(409, 'Email already registered');
  }
  const user = await User.create({ name, email: addr, password });
  res.status(201).json({ token: signToken(user._id), user: publicUser(user) });
};

export const login = async (req, res) => {
  const { email: addr, password } = req.body;
  const user = await User.findOne({ email: addr }).select('+password');

  const ok = user
    ? await user.comparePassword(password)
    : (await bcrypt.compare(password, DUMMY_HASH), false);
  if (!ok) throw new HttpError(401, 'Invalid email or password');

  res.json({ token: signToken(user._id), user: publicUser(user) });
};

export const getMe = async (req, res) => {
  res.json({ user: publicUser(req.user) });
};

export const updatePreferences = async (req, res) => {
  const update = {};
  if (req.body.theme !== undefined) update['preferences.theme'] = req.body.theme;
  if (req.body.eli5Mode !== undefined) update['preferences.eli5Mode'] = req.body.eli5Mode;

  const user = Object.keys(update).length
    ? await User.findByIdAndUpdate(req.user._id, { $set: update }, { new: true })
    : req.user;
  res.json({ preferences: user.preferences });
};
