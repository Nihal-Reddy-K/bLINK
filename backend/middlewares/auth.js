import jwt from 'jsonwebtoken';
import User from '../models/User.js';

export const getJwtSecret = () => {
  if (process.env.JWT_SECRET) {
    return process.env.JWT_SECRET;
  }
  if (process.env.NODE_ENV === 'production') {
    throw new Error('JWT_SECRET environment variable must be set in production');
  }
  return 'blink_dev_secret_key_change_in_production';
};

export const sanitizeUser = (user) => {
  if (!user) return null;
  return {
    _id: user._id,
    name: user.name,
    username: user.username,
    avatar: user.avatar || 'avatar1',
    preferences: {
      defaultCameraOn: user.preferences?.defaultCameraOn ?? true,
      defaultMicOn: user.preferences?.defaultMicOn ?? true,
      waitingRoomEnabled: user.preferences?.waitingRoomEnabled ?? false,
      notificationsEnabled: user.preferences?.notificationsEnabled ?? true,
      preferredVideoDevice: user.preferences?.preferredVideoDevice ?? '',
      preferredAudioDevice: user.preferences?.preferredAudioDevice ?? ''
    },
    createdAt: user.createdAt
  };
};

export const verifyTokenAndFetchUser = async (token) => {
  if (!token || typeof token !== 'string') {
    return null;
  }
  const decoded = jwt.verify(token, getJwtSecret());
  if (!decoded || !decoded.id) {
    return null;
  }
  const user = await User.findById(decoded.id);
  return user || null;
};

export const protect = async (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ success: false, message: 'Not authorized, no token provided' });
  }

  const token = authHeader.split(' ')[1];
  try {
    const user = await verifyTokenAndFetchUser(token);
    if (!user) {
      return res.status(401).json({ success: false, message: 'Not authorized, user not found' });
    }
    req.user = user;
    next();
  } catch (error) {
    return res.status(401).json({ success: false, message: 'Not authorized, token invalid or expired' });
  }
};
