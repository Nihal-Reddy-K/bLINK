import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import Meeting from '../models/Meeting.js';
import { getJwtSecret, sanitizeUser } from '../middlewares/auth.js';

const generateToken = (id) => {
  return jwt.sign({ id }, getJwtSecret(), {
    expiresIn: '30d'
  });
};

const USERNAME_REGEX = /^[a-zA-Z0-9_]{3,30}$/;

// @desc    Register a new user
// @route   POST /api/users/register
// @access  Public
export const registerUser = async (req, res) => {
  const { name, username, password, avatar } = req.body;

  try {
    if (typeof name !== 'string' || typeof username !== 'string' || typeof password !== 'string') {
      return res.status(400).json({ success: false, message: 'Name, username, and password are required' });
    }

    const cleanName = name.trim();
    const cleanUsername = username.trim().toLowerCase();

    if (cleanName.length < 2 || cleanName.length > 80) {
      return res.status(400).json({ success: false, message: 'Name must be between 2 and 80 characters' });
    }
    if (!USERNAME_REGEX.test(cleanUsername)) {
      return res.status(400).json({
        success: false,
        message: 'Username must be 3-30 characters and contain only letters, numbers, and underscores'
      });
    }
    if (password.length < 6 || password.length > 128) {
      return res.status(400).json({ success: false, message: 'Password must be between 6 and 128 characters' });
    }

    const userExists = await User.findOne({ username: cleanUsername });
    if (userExists) {
      return res.status(409).json({ success: false, message: 'Username is already taken' });
    }

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    const user = await User.create({
      name: cleanName,
      username: cleanUsername,
      password: hashedPassword,
      avatar: typeof avatar === 'string' && avatar ? avatar : 'avatar1'
    });

    const token = generateToken(user._id);
    const updatedUser = await User.findByIdAndUpdate(user._id, { token });

    res.status(201).json({
      success: true,
      ...sanitizeUser(updatedUser || user),
      token
    });
  } catch (error) {
    console.error('Register error:', error.message);
    res.status(500).json({ success: false, message: 'Server error during registration' });
  }
};

// @desc    Auth user & get token
// @route   POST /api/users/login
// @access  Public
export const loginUser = async (req, res) => {
  const { username, password } = req.body;

  try {
    if (typeof username !== 'string' || typeof password !== 'string' || !username.trim() || !password) {
      return res.status(400).json({ success: false, message: 'Please provide username and password' });
    }

    const cleanUsername = username.trim().toLowerCase();
    const user = await User.findOne({ username: cleanUsername });
    if (!user) {
      return res.status(401).json({ success: false, message: 'Invalid username or password' });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(401).json({ success: false, message: 'Invalid username or password' });
    }

    const token = generateToken(user._id);
    const updatedUser = await User.findByIdAndUpdate(user._id, { token });

    res.json({
      success: true,
      ...sanitizeUser(updatedUser || user),
      token
    });
  } catch (error) {
    console.error('Login error:', error.message);
    res.status(500).json({ success: false, message: 'Server error during login' });
  }
};

// @desc    Logout user
// @route   POST /api/users/logout
// @access  Private
export const logoutUser = async (req, res) => {
  try {
    await User.findByIdAndUpdate(req.user._id, { token: '' });
    res.json({ success: true, message: 'Logged out successfully' });
  } catch (error) {
    console.error('Logout error:', error.message);
    res.status(500).json({ success: false, message: 'Server error during logout' });
  }
};

// @desc    Get user profile & statistics
// @route   GET /api/users/profile
// @access  Private
export const getUserProfile = async (req, res) => {
  try {
    const user = req.user;
    const meetings = await Meeting.find({
      $or: [{ creator: user.username }, { participants: user.username }]
    });

    const totalMeetings = meetings.length;
    const totalDurationSeconds = meetings.reduce((acc, curr) => acc + (curr.duration || 0), 0);
    const totalHours = parseFloat((totalDurationSeconds / 3600).toFixed(2));

    res.json({
      success: true,
      user: sanitizeUser(user),
      stats: {
        totalMeetings,
        totalHours,
        totalMinutes: parseFloat((totalDurationSeconds / 60).toFixed(1))
      }
    });
  } catch (error) {
    console.error('Get profile error:', error.message);
    res.status(500).json({ success: false, message: 'Server error retrieving profile' });
  }
};

// @desc    Update user profile settings
// @route   PUT /api/users/profile
// @access  Private
export const updateUserProfile = async (req, res) => {
  const { name, avatar, preferences } = req.body;

  try {
    const updates = {};
    if (typeof name === 'string') {
      const cleanName = name.trim();
      if (cleanName.length < 2 || cleanName.length > 80) {
        return res.status(400).json({ success: false, message: 'Display name must be between 2 and 80 characters' });
      }
      updates.name = cleanName;
    }
    if (typeof avatar === 'string' && avatar.trim()) {
      updates.avatar = avatar.trim().slice(0, 64);
    }
    if (preferences && typeof preferences === 'object') {
      const existingPrefs = req.user.preferences || {};
      updates.preferences = {
        defaultCameraOn:
          typeof preferences.defaultCameraOn === 'boolean'
            ? preferences.defaultCameraOn
            : existingPrefs.defaultCameraOn ?? true,
        defaultMicOn:
          typeof preferences.defaultMicOn === 'boolean'
            ? preferences.defaultMicOn
            : existingPrefs.defaultMicOn ?? true,
        waitingRoomEnabled:
          typeof preferences.waitingRoomEnabled === 'boolean'
            ? preferences.waitingRoomEnabled
            : existingPrefs.waitingRoomEnabled ?? false,
        notificationsEnabled:
          typeof preferences.notificationsEnabled === 'boolean'
            ? preferences.notificationsEnabled
            : existingPrefs.notificationsEnabled ?? true,
        preferredVideoDevice:
          typeof preferences.preferredVideoDevice === 'string'
            ? preferences.preferredVideoDevice.slice(0, 128)
            : existingPrefs.preferredVideoDevice ?? '',
        preferredAudioDevice:
          typeof preferences.preferredAudioDevice === 'string'
            ? preferences.preferredAudioDevice.slice(0, 128)
            : existingPrefs.preferredAudioDevice ?? ''
      };
    }

    const updatedUser = await User.findByIdAndUpdate(req.user._id, { $set: updates }, { new: true });

    res.json({
      success: true,
      user: sanitizeUser(updatedUser)
    });
  } catch (error) {
    console.error('Update profile error:', error.message);
    res.status(500).json({ success: false, message: 'Server error updating profile' });
  }
};
