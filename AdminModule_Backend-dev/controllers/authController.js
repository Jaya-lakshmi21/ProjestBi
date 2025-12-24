import jwt from 'jsonwebtoken';
import UserDB from '../models/UserDB.js';
import { asyncHandler, AppError } from '../middleware/errorHandler.js';
import ResponseUtils from '../utils/ResponseUtils.js';
import PaginationService from '../utils/Pagination.js';

// JWT Secret (In production, use environment variable)
const JWT_SECRET = process.env.JWT_SECRET || 'your-super-secret-jwt-key-change-in-production';
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '24h';

// Generate JWT Token
const generateToken = userId => {
  return jwt.sign({ userId }, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN });
};

// Register new user
export const register = asyncHandler(async (req, res) => {
  const { username, email, password, role } = req.body;

  // Validate required fields
  if (!username || !email || !password) {
    throw new AppError('Username, email, and password are required', 400);
  }

  // Validate email format
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(email)) {
    throw new AppError('Please provide a valid email address', 400);
  }

  // Validate password strength (minimum 6 characters)
  if (password.length < 6) {
    throw new AppError('Password must be at least 6 characters long', 400);
  }

  // Create user
  const user = await UserDB.create({
    username,
    email,
    password,
    role: role || 'user',
  });

  // Generate token
  const token = generateToken(user.id);

  const traceId = req.headers['x-trace-id'] || null;

  return ResponseUtils.sendSuccess(res, {
    statusCode: 201,
    data: {
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        role: user.role,
      },
      token,
    },
    message: 'User registered successfully',
    traceId,
  });
});

// Login user
export const login = asyncHandler(async (req, res) => {
  const { identifier, password } = req.body;

  // Validate required fields
  if (!identifier || !password) {
    throw new AppError('Username/email and password are required', 400);
  }

  // Find user by email or username
  let user = await UserDB.findByEmail(identifier);
  if (!user) {
    user = await UserDB.findByUsername(identifier);
  }

  if (!user) {
    throw new AppError('Invalid username/email or password', 401);
  }

  // Validate password
  const isPasswordValid = await UserDB.validatePassword(password, user.password);
  if (!isPasswordValid) {
    throw new AppError('Invalid username/email or password', 401);
  }

  // Generate token
  const token = generateToken(user.id);

  const traceId = req.headers['x-trace-id'] || null;

  return ResponseUtils.sendSuccess(res, {
    data: {
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        role: user.role,
      },
      token,
    },
    message: 'Login successful',
    traceId,
  });
});

// Get current user profile
export const getProfile = asyncHandler(async (req, res) => {
  const user = await UserDB.findById(req.user.userId);

  if (!user) {
    throw new AppError('User not found', 404);
  }

  const traceId = req.headers['x-trace-id'] || null;

  return ResponseUtils.sendSuccess(res, {
    data: {
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        role: user.role,
        createdAt: user.createdAt,
      },
    },
    message: 'Profile retrieved successfully',
    traceId,
  });
});

// Update user profile
export const updateProfile = asyncHandler(async (req, res) => {
  const { username, email, password } = req.body;
  const updateData = {};

  if (username) updateData.username = username;
  if (email) updateData.email = email;

  if (password) {
    if (password.length < 6) {
      throw new AppError('Password must be at least 6 characters long', 400);
    }
    updateData.password = password;
  }

  const user = await UserDB.updateUser(req.user.userId, updateData);

  const traceId = req.headers['x-trace-id'] || null;

  return ResponseUtils.sendSuccess(res, {
    data: {
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        role: user.role,
      },
    },
    message: 'Profile updated successfully',
    traceId,
  });
});

// Logout user (client-side token removal)
export const logout = asyncHandler(async (req, res) => {
  const traceId = req.headers['x-trace-id'] || null;

  return ResponseUtils.sendSuccess(res, {
    data: {},
    message: 'Logged out successfully',
    traceId,
  });
});

// Verify token
export const verifyToken = asyncHandler(async (req, res) => {
  const user = await UserDB.findById(req.user.userId);

  if (!user) {
    throw new AppError('User not found', 404);
  }

  const traceId = req.headers['x-trace-id'] || null;

  return ResponseUtils.sendSuccess(res, {
    data: {
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        role: user.role,
      },
    },
    message: 'Token verified successfully',
    traceId,
  });
});
