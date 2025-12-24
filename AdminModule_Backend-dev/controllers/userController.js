import { PrismaClient } from '@prisma/client';
import { asyncHandler, AppError } from '../middleware/errorHandler.js';
import ResponseUtils from '../utils/ResponseUtils.js';
import PaginationService from '../utils/Pagination.js';

const prisma = new PrismaClient();

// =====================================
// USER MANAGEMENT
// =====================================

export const getAllUsers = asyncHandler(async (req, res) => {
  const { page = 1, limit = 10, search, role, isActive } = req.query;

  const skip = (page - 1) * limit;
  const where = {};

  if (search) {
    where.OR = [
      { username: { contains: search, mode: 'insensitive' } },
      { email: { contains: search, mode: 'insensitive' } },
      { firstName: { contains: search, mode: 'insensitive' } },
      { lastName: { contains: search, mode: 'insensitive' } },
    ];
  }

  if (role) {
    where.role = role;
  }

  if (isActive !== undefined) {
    where.isActive = isActive === 'true';
  }

  const [users, total] = await Promise.all([
    prisma.adminUsers.findMany({
      where,
      select: {
        id: true,
        username: true,
        email: true,
        firstName: true,
        lastName: true,
        role: true,
        isActive: true,
        createdAt: true,
        updatedAt: true,
      },
      skip: parseInt(skip),
      take: parseInt(limit),
      orderBy: { createdAt: 'desc' },
    }),
    prisma.adminUsers.count({ where }),
  ]);

  const traceId = req.headers['x-trace-id'] || null;

  const paginationMeta = ResponseUtils.paginationMeta({
    currentPage: parseInt(page),
    pageSize: parseInt(limit),
    totalCount: total,
  });

  return ResponseUtils.sendSuccess(res, {
    data: users,
    meta: paginationMeta,
    message: 'Users retrieved successfully',
    traceId,
  });
});

export const getUserById = asyncHandler(async (req, res) => {
  const { id } = req.params;

  if (!id) {
    throw new AppError('User ID is required', 400);
  }

  const user = await prisma.adminUsers.findUnique({
    where: { id: parseInt(id) },
    select: {
      id: true,
      username: true,
      email: true,
      firstName: true,
      lastName: true,
      phone: true,
      profileImage: true,
      role: true,
      isActive: true,
      isLocked: true,
      lastLoginAt: true,
      createdAt: true,
      updatedAt: true,
    },
  });

  if (!user) {
    throw new AppError('User not found', 404);
  }

  const traceId = req.headers['x-trace-id'] || null;

  return ResponseUtils.sendSuccess(res, {
    data: user,
    message: 'User retrieved successfully',
    traceId,
  });
});

export const createUser = asyncHandler(async (req, res) => {
  const { username, email, password, firstName, lastName, phone, role } = req.body;

  // Validate required fields
  if (!username || !email || !password) {
    throw new AppError('Username, email, and password are required', 400);
  }

  // Check if user already exists
  const existingUser = await prisma.adminUsers.findUnique({
    where: { email },
  });

  if (existingUser) {
    throw new AppError('User with this email already exists', 409);
  }

  // Create user
  const user = await prisma.adminUsers.create({
    data: {
      username,
      email,
      password,
      firstName: firstName || '',
      lastName: lastName || '',
      phone,
      role: role || 'VIEWER',
      isActive: true,
      isLocked: false,
    },
    select: {
      id: true,
      username: true,
      email: true,
      firstName: true,
      lastName: true,
      role: true,
    },
  });

  const traceId = req.headers['x-trace-id'] || null;

  return ResponseUtils.sendSuccess(res, {
    statusCode: 201,
    data: user,
    message: 'User created successfully',
    traceId,
  });
});

export const updateUser = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const updateData = req.body;

  if (!id) {
    throw new AppError('User ID is required', 400);
  }

  // Check if user exists
  const existingUser = await prisma.adminUsers.findUnique({
    where: { id: parseInt(id) },
  });

  if (!existingUser) {
    throw new AppError('User not found', 404);
  }

  // Update user
  const updatedUser = await prisma.adminUsers.update({
    where: { id: parseInt(id) },
    data: updateData,
    select: {
      id: true,
      username: true,
      email: true,
      firstName: true,
      lastName: true,
      phone: true,
      role: true,
      isActive: true,
    },
  });

  const traceId = req.headers['x-trace-id'] || null;

  return ResponseUtils.sendSuccess(res, {
    data: updatedUser,
    message: 'User updated successfully',
    traceId,
  });
});

export const deleteUser = asyncHandler(async (req, res) => {
  const { id } = req.params;

  if (!id) {
    throw new AppError('User ID is required', 400);
  }

  const user = await prisma.adminUsers.findUnique({
    where: { id: parseInt(id) },
  });

  if (!user) {
    throw new AppError('User not found', 404);
  }

  await prisma.adminUsers.delete({
    where: { id: parseInt(id) },
  });

  const traceId = req.headers['x-trace-id'] || null;

  return ResponseUtils.sendSuccess(res, {
    data: {},
    message: 'User deleted successfully',
    traceId,
  });
});

export const toggleUserStatus = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { isActive } = req.body;

  if (!id) {
    throw new AppError('User ID is required', 400);
  }

  const user = await prisma.adminUsers.findUnique({
    where: { id: parseInt(id) },
  });

  if (!user) {
    throw new AppError('User not found', 404);
  }

  const updatedUser = await prisma.adminUsers.update({
    where: { id: parseInt(id) },
    data: { isActive: isActive !== undefined ? isActive : !user.isActive },
    select: {
      id: true,
      username: true,
      email: true,
      isActive: true,
    },
  });

  const traceId = req.headers['x-trace-id'] || null;

  return ResponseUtils.sendSuccess(res, {
    data: updatedUser,
    message: `User ${updatedUser.isActive ? 'activated' : 'deactivated'} successfully`,
    traceId,
  });
});
