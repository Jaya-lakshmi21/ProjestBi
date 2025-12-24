import { PrismaClient } from '@prisma/client';
import jwt from 'jsonwebtoken';
import { verifyPassword } from '../utils/passwordUtils.js';
import ResponseUtils from '../utils/ResponseUtils.js';

const prisma = new PrismaClient();

const JWT_SECRET = process.env.JWT_SECRET || 'your-super-secret-jwt-key-change-in-production';
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '24h';

// Account lockout configuration
const MAX_FAILED_ATTEMPTS = parseInt(process.env.MAX_FAILED_LOGIN_ATTEMPTS || '5', 10);
const LOCKOUT_DURATION_MS = parseInt(process.env.LOCKOUT_DURATION_MINUTES || '30', 10) * 60 * 1000;
const JWT_REFRESH_SECRET =
  process.env.JWT_REFRESH_SECRET ||
  process.env.JWT_SECRET ||
  'your-super-secret-refresh-key-change-in-production';
const JWT_REFRESH_EXPIRES_IN_DAYS = parseInt(process.env.JWT_REFRESH_EXPIRES_IN_DAYS || '7', 10);

const isProduction = process.env.NODE_ENV === 'production';
const cookieDomain = process.env.COOKIE_DOMAIN || undefined;

// Helper function to parse PostgreSQL JSON format
const parsePostgresJson = jsonValue => {
  try {
    const str = jsonValue.toString().trim();

    if (str.startsWith('{') && str.endsWith('}')) {
      // PostgreSQL array format: {1,2,4}
      const result = str
        .slice(1, -1)
        .split(',')
        .map(id => parseInt(id.trim()));
      return result;
    } else if (str.includes(',') && !str.startsWith('[') && !str.startsWith('{')) {
      // PostgreSQL array format without braces: 1,2,4
      const result = str.split(',').map(id => parseInt(id.trim()));
      return result;
    } else {
      // Standard JSON format: [1,2,4]
      const result = JSON.parse(str);
      return result;
    }
  } catch (error) {
    return [];
  }
};

// Note: Keep helpers for other endpoints if needed. The login method below is self-contained per request.

// Sub-app login
export const subAppLogin = async (req, res) => {
  try {
    const { identifier, password, appId, rememberMe } = req.body;

    // Validate required fields
    if (!identifier || !password) {
      return ResponseUtils.sendError(res, {
        statusCode: 400,
        code: 'BAD_REQUEST',
        message: 'Username/email and password are required',
        hint: 'Please provide both identifier (username/email) and password',
      });
    }

    // Find user by email or username with roles, permissions, and location
    let user = await prisma.users.findFirst({
      where: {
        OR: [{ email: identifier }, { username: identifier }],
      },
      include: {
        roles: {
          include: {
            role_permissions: true,
          },
        },
      },
    });

    if (!user) {
      return ResponseUtils.sendError(res, {
        statusCode: 401,
        code: 'UNAUTHORIZED',
        message: 'Invalid username/email or password',
        hint: 'Please check your credentials and try again',
      });
    }

    // Check if user is active
    if (!user.isActive) {
      return ResponseUtils.sendError(res, {
        statusCode: 401,
        code: 'UNAUTHORIZED',
        message: 'Account is deactivated',
        hint: 'Please contact your administrator to reactivate your account',
      });
    }

    // Check if user is locked, and auto-unlock if lockout has expired
    if (user.isLocked && user.lockoutUntil) {
      const now = new Date();
      if (user.lockoutUntil > now) {
        // Still locked - calculate remaining time
        const remainingMinutes = Math.ceil((user.lockoutUntil - now) / (60 * 1000));
        return ResponseUtils.sendError(res, {
          statusCode: 401,
          code: 'ACCOUNT_LOCKED',
          message: `Account is temporarily locked due to too many failed login attempts. Please try again in ${remainingMinutes} minute(s).`,
          details: {
            lockoutUntil: user.lockoutUntil,
            remainingMinutes,
          },
          hint: 'Please wait for the lockout period to expire before trying again',
        });
      } else {
        // Lockout has expired - auto-unlock
        await prisma.users.update({
          where: { id: user.id },
          data: {
            isLocked: false,
            lockoutUntil: null,
            failedLoginAttempts: 0, // Reset attempts when lockout expires
          },
        });
        // Update user object for continuation
        user.isLocked = false;
        user.lockoutUntil = null;
        user.failedLoginAttempts = 0;
      }
    }

    // Verify password
    if (!user.password) {
      return ResponseUtils.sendError(res, {
        statusCode: 401,
        code: 'UNAUTHORIZED',
        message: 'Invalid username/email or password',
        hint: 'Please check your credentials and try again',
      });
    }

    // Validate password input format
    if (!password || typeof password !== 'string' || password.length === 0) {
      return ResponseUtils.sendError(res, {
        statusCode: 400,
        code: 'BAD_REQUEST',
        message: 'Password is required',
        hint: 'Please provide a valid password',
      });
    }

    // Securely verify password using bcrypt
    const isPasswordMatch = await verifyPassword(password, user.password);
    if (!isPasswordMatch) {
      // Increment failed login attempts
      const failedAttempts = (user.failedLoginAttempts || 0) + 1;
      const remainingAttempts = MAX_FAILED_ATTEMPTS - failedAttempts;

      if (failedAttempts >= MAX_FAILED_ATTEMPTS) {
        // Lock the account
        const lockoutUntil = new Date(Date.now() + LOCKOUT_DURATION_MS);
        const lockoutMinutes = Math.ceil(LOCKOUT_DURATION_MS / (60 * 1000));

        await prisma.users.update({
          where: { id: user.id },
          data: {
            failedLoginAttempts: failedAttempts,
            isLocked: true,
            lockoutUntil,
          },
        });

        return ResponseUtils.sendError(res, {
          statusCode: 401,
          code: 'ACCOUNT_LOCKED',
          message: `Too many failed login attempts. Account locked for ${lockoutMinutes} minute(s).`,
          details: {
            lockoutUntil,
            lockoutMinutes,
          },
          hint: 'Please wait for the lockout period to expire before trying again',
        });
      } else {
        // Update failed attempts but don't lock yet
        await prisma.users.update({
          where: { id: user.id },
          data: { failedLoginAttempts: failedAttempts },
        });

        return ResponseUtils.sendError(res, {
          statusCode: 401,
          code: 'INVALID_CREDENTIALS',
          message: `Invalid username/email or password. ${remainingAttempts} attempt(s) remaining before account lockout.`,
          details: {
            remainingAttempts,
            failedAttempts,
          },
          hint: 'Please check your credentials and try again',
        });
      }
    }

    // Reset failed login attempts on successful login
    await prisma.users.update({
      where: { id: user.id },
      data: {
        failedLoginAttempts: 0,
        lockoutUntil: null,
        isLocked: false,
        lastLoginAt: new Date(),
      },
    });

    // Extract user roles and permissions
    const userRoles = user.roles ? [user.roles.name] : [];
    const userPermissions = [];

    // Permissions from role_permissions (schema uses single Int id per row)
    if (user.roles?.role_permissions?.length) {
      const uniquePermissionIds = [
        ...new Set(
          user.roles.role_permissions
            .filter(rp => rp.permissionId !== null && rp.permissionId !== undefined)
            .map(rp => rp.permissionId)
        ),
      ];
      if (uniquePermissionIds.length > 0) {
        const permissions = await prisma.permissions.findMany({
          where: { id: { in: uniquePermissionIds } },
        });
        userPermissions.push(...permissions.map(p => p.name));
      }
    }

    // Generate tokens (inline, short and clear)
    const token = jwt.sign(
      {
        userId: user.id,
        appId,
        type: 'sub-app',
        roles: userRoles,
        permissions: userPermissions,
        locationId: user.locationId,
      },
      JWT_SECRET,
      { expiresIn: JWT_EXPIRES_IN }
    );

    // Map accessLevel to role (fallback)
    const accessLevelToRole = {
      RESTRICTED: 'accountant',
      NORMAL: 'accountant',
      ELEVATED: 'moderator',
      ADMIN: 'admin',
      SUPER_ADMIN: 'admin',
    };

    const userRole =
      userRoles.length > 0 ? userRoles[0] : accessLevelToRole[user.accessLevel] || 'accountant';

    // Store user details in cookies for easy access in controllers
    const userDetailsCookie = {
      userId: user.id,
      username: user.username,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      role: userRole,
      roles: userRoles,
      permissions: userPermissions,
      accessLevel: user.accessLevel,
      locationId: user.locationId,
      appId: appId,
    };

    // Set user details cookie (non-httpOnly for easy access)

    res.cookie('userDetails', JSON.stringify(userDetailsCookie), {
      httpOnly: false,
      secure: false, // Set to false for localhost development
      sameSite: 'lax', // Use 'lax' for localhost development
      maxAge: 24 * 60 * 60 * 1000,
      path: '/',
      domain: undefined, // Remove domain for localhost
    });

    // Store access token in cookie
    res.cookie('GMRAccesstoken', token, {
      httpOnly: false, // Set to false for localhost development
      secure: isProduction, // Use secure in production (HTTPS only)
      sameSite: isProduction ? 'none' : 'lax',
      maxAge: 24 * 60 * 60 * 1000,
      path: '/',
      domain: cookieDomain,
    });

    // Always generate and store refresh token for secure authentication
    const refreshToken = jwt.sign(
      {
        userId: user.id,
        appId: appId,
        type: 'refresh',
      },
      JWT_REFRESH_SECRET,
      { expiresIn: `${JWT_REFRESH_EXPIRES_IN_DAYS}d` }
    );
    const expiresAt = new Date(Date.now() + JWT_REFRESH_EXPIRES_IN_DAYS * 24 * 60 * 60 * 1000);

    // Upsert refresh token (replaces existing if user logs in from another device)
    await prisma.refresh_tokens.upsert({
      where: { userId: user.id },
      update: { token: refreshToken, expiresAt },
      create: { userId: user.id, token: refreshToken, expiresAt },
    });

    // Set refresh token cookie (HttpOnly for security)
    res.cookie('refreshToken', refreshToken, {
      httpOnly: true, // Always HttpOnly for refresh tokens
      secure: isProduction, // Secure in production
      sameSite: isProduction ? 'none' : 'lax',
      path: '/',
      maxAge: JWT_REFRESH_EXPIRES_IN_DAYS * 24 * 60 * 60 * 1000,
      domain: cookieDomain,
    });

    return ResponseUtils.sendSuccess(res, {
      data: {
        user: {
          id: user.id,
          username: user.username,
          email: user.email,
          firstName: user.firstName,
          lastName: user.lastName,
          role: userRole,
          roles: userRoles,
          permissions: userPermissions,
          accessLevel: user.accessLevel,
          locationId: user.locationId,
          location: user.locations
            ? {
                id: user.locations.id,
                name: user.locations.name,
                code: user.locations.code,
                address: user.locations.address,
              }
            : null,
        },
        accessToken: token,
        refreshToken: refreshToken,
        expiresIn: 24 * 60 * 60, // 24 hours in seconds
        refreshExpiresIn: JWT_REFRESH_EXPIRES_IN_DAYS * 24 * 60 * 60, // in seconds
        appId,
      },
      message: 'Login successful',
    });
  } catch (error) {
    console.error('Login error:', error);
    return ResponseUtils.handleControllerError(error, res, 'Sub App Login');
  }
};

// Verify sub-app token
export const verifySubAppToken = async (req, res) => {
  try {
    if (!req.user || !req.user.userId) {
      return ResponseUtils.sendError(res, {
        statusCode: 401,
        code: 'UNAUTHORIZED',
        message: 'User not authenticated',
        hint: 'Please log in to access this resource',
      });
    }

    const user = await prisma.users.findFirst({
      where: { id: req.user.userId },
      include: {
        roles: {
          include: {
            role_permissions: true,
          },
        },
      },
    });

    if (!user) {
      return ResponseUtils.sendError(res, {
        statusCode: 404,
        code: 'NOT_FOUND',
        message: 'User not found',
        hint: 'Please verify your user ID and try again',
      });
    }

    // Extract user roles and permissions
    const userRoles = user.roles ? [user.roles.name] : [];
    const userPermissions = [];

    // Extract permissions from role_permissions
    if (user.roles?.role_permissions) {
      user.roles.role_permissions.forEach(rolePerm => {
        if (rolePerm.permissionId) {
          const parsed = parsePostgresJson(rolePerm.permissionId);
          const idsArray = Array.isArray(parsed)
            ? parsed
            : typeof parsed === 'number' && !Number.isNaN(parsed)
              ? [parsed]
              : [];
        }
      });
    }

    // Fetch permission names from permission IDs
    if (user.roles?.role_permissions) {
      const allPermissionIds = [];
      user.roles.role_permissions.forEach(rolePerm => {
        if (rolePerm.permissionId) {
          const parsed = parsePostgresJson(rolePerm.permissionId);
          const idsArray = Array.isArray(parsed)
            ? parsed
            : typeof parsed === 'number' && !Number.isNaN(parsed)
              ? [parsed]
              : [];
          allPermissionIds.push(...idsArray);
        }
      });
      const uniquePermissionIds = [...new Set(allPermissionIds)];
      if (uniquePermissionIds.length > 0) {
        const permissions = await prisma.permissions.findMany({
          where: { id: { in: uniquePermissionIds } },
        });
        userPermissions.push(...permissions.map(p => p.name));
      }
    }

    // Map accessLevel to role (fallback)
    const accessLevelToRole = {
      RESTRICTED: 'accountant',
      NORMAL: 'accountant',
      ELEVATED: 'moderator',
      ADMIN: 'admin',
      SUPER_ADMIN: 'admin',
    };

    const userRole =
      userRoles.length > 0 ? userRoles[0] : accessLevelToRole[user.accessLevel] || 'accountant';

    return ResponseUtils.sendSuccess(res, {
      data: {
        user: {
          id: user.id,
          username: user.username,
          email: user.email,
          firstName: user.firstName,
          lastName: user.lastName,
          role: userRole,
          roles: userRoles,
          permissions: userPermissions,
          accessLevel: user.accessLevel,
          locationId: user.locationId,
          location: user.locations
            ? {
                id: user.locations.id,
                name: user.locations.name,
                code: user.locations.code,
                address: user.locations.address,
              }
            : null,
        },
        appId: req.user.appId,
      },
      message: 'Token verified successfully',
    });
  } catch (error) {
    return ResponseUtils.handleControllerError(error, res, 'Verify Sub App Token');
  }
};

// Logout function to clear cookies and invalidate refresh tokens
export const logout = async (req, res) => {
  try {
    // Extract refresh token from cookies or body
    const refreshToken = req.cookies?.refreshToken || req.body?.refreshToken;

    // Invalidate refresh token in database if we have it
    if (refreshToken) {
      try {
        let userId = req.user?.userId;

        // If no userId from req.user, decode refresh token to get it
        if (!userId) {
          try {
            const decoded = jwt.verify(refreshToken, JWT_REFRESH_SECRET);
            userId = decoded.userId;
          } catch (error) {
            // Refresh token is invalid/expired, but try to find by token in DB
            const tokenRecord = await prisma.refresh_tokens.findFirst({
              where: { token: refreshToken },
            });
            if (tokenRecord) {
              userId = tokenRecord.userId;
            }
          }
        }

        // Delete refresh token(s) from database for this user
        if (userId) {
          await prisma.refresh_tokens.deleteMany({
            where: { userId: userId },
          });
        } else {
          // Fallback: try to delete by token value directly
          await prisma.refresh_tokens.deleteMany({
            where: { token: refreshToken },
          });
        }
      } catch (error) {
        // Token might be invalid, but continue with logout
        console.warn('Error invalidating refresh token during logout:', error.message);
      }
    } else if (req.user?.userId) {
      // No refresh token but we have userId, delete any tokens for this user
      try {
        await prisma.refresh_tokens.deleteMany({
          where: { userId: req.user.userId },
        });
      } catch (error) {
        console.warn('Error deleting refresh tokens during logout:', error.message);
      }
    }

    // Clear all authentication cookies
    const cookieOptions = {
      path: '/',
      domain: cookieDomain,
      secure: isProduction,
      sameSite: isProduction ? 'none' : 'lax',
    };

    res.clearCookie('GMRAccesstoken', cookieOptions);
    res.clearCookie('token', cookieOptions);
    res.clearCookie('refreshToken', cookieOptions);
    res.clearCookie('userDetails', cookieOptions);

    return ResponseUtils.sendSuccess(res, {
      message: 'Logout successful',
    });
  } catch (error) {
    console.error('Logout error:', error);
    return ResponseUtils.handleControllerError(error, res, 'Logout');
  }
};

// Get sub-app user profile
export const getSubAppProfile = async (req, res) => {
  try {
    if (!req.user || !req.user.userId) {
      return ResponseUtils.sendError(res, {
        statusCode: 401,
        code: 'UNAUTHORIZED',
        message: 'User not authenticated',
        hint: 'Please log in to access this resource',
      });
    }

    const user = await prisma.users.findUnique({
      where: { id: req.user.userId },
    });

    if (!user) {
      return ResponseUtils.sendError(res, {
        statusCode: 404,
        code: 'NOT_FOUND',
        message: 'User not found',
        hint: 'Please verify your user ID and try again',
      });
    }

    return ResponseUtils.sendSuccess(res, {
      data: {
        user: {
          id: user.id,
          username: user.username,
          email: user.email,
          firstName: user.firstName,
          lastName: user.lastName,
          accessLevel: user.accessLevel,
        },
      },
      message: 'User profile retrieved successfully',
    });
  } catch (error) {
    return ResponseUtils.handleControllerError(error, res, 'Get Profile');
  }
};

// Refresh access token using refresh token with rotation
export const refreshAccessToken = async (req, res) => {
  try {
    // Extract refresh token from cookie (preferred) or request body
    const tokenFromCookie = req.cookies?.refreshToken;
    const tokenFromBody = req.body?.refreshToken;
    const refreshToken = tokenFromCookie || tokenFromBody;

    if (!refreshToken) {
      return ResponseUtils.sendError(res, {
        statusCode: 401,
        code: 'REFRESH_TOKEN_MISSING',
        message: 'Refresh token missing',
        hint: 'Please provide a refresh token in the request',
      });
    }

    // Verify refresh token signature and expiry
    let decoded;
    try {
      decoded = jwt.verify(refreshToken, JWT_REFRESH_SECRET);
    } catch (error) {
      if (error.name === 'TokenExpiredError') {
        return ResponseUtils.sendError(res, {
          statusCode: 401,
          code: 'REFRESH_TOKEN_EXPIRED',
          message: 'Refresh token expired',
          hint: 'Please log in again to get a new refresh token',
        });
      }
      return ResponseUtils.sendError(res, {
        statusCode: 401,
        code: 'INVALID_REFRESH_TOKEN',
        message: 'Invalid refresh token',
        hint: 'Please provide a valid refresh token',
      });
    }

    // Check if refresh token exists in database and matches
    const existing = await prisma.refresh_tokens.findUnique({
      where: { userId: decoded.userId },
    });

    if (!existing) {
      return ResponseUtils.sendError(res, {
        statusCode: 401,
        code: 'REFRESH_TOKEN_NOT_FOUND',
        message: 'Refresh token not found',
        hint: 'Please log in again to get a new refresh token',
      });
    }

    // Verify token matches and is not expired
    if (existing.token !== refreshToken) {
      // Token mismatch - possible token theft or rotation
      // Invalidate all tokens for this user for security
      await prisma.refresh_tokens.deleteMany({
        where: { userId: decoded.userId },
      });
      return ResponseUtils.sendError(res, {
        statusCode: 401,
        code: 'REFRESH_TOKEN_MISMATCH',
        message: 'Refresh token invalidated',
        hint: 'Token mismatch detected. Please log in again for security',
      });
    }

    if (existing.expiresAt <= new Date()) {
      // Token expired in database
      await prisma.refresh_tokens.delete({
        where: { userId: decoded.userId },
      });
      return ResponseUtils.sendError(res, {
        statusCode: 401,
        code: 'REFRESH_TOKEN_EXPIRED',
        message: 'Refresh token expired',
        hint: 'Please log in again to get a new refresh token',
      });
    }

    // Fetch user with roles and permissions to rebuild claims
    const user = await prisma.users.findFirst({
      where: { id: decoded.userId },
      include: {
        roles: { include: { role_permissions: true } },
      },
    });

    if (!user) {
      return ResponseUtils.sendError(res, {
        statusCode: 404,
        code: 'USER_NOT_FOUND',
        message: 'User not found',
        hint: 'Please verify your user ID and try again',
      });
    }

    if (!user.isActive) {
      return ResponseUtils.sendError(res, {
        statusCode: 401,
        code: 'USER_INACTIVE',
        message: 'User account is deactivated',
        hint: 'Please contact your administrator to reactivate your account',
      });
    }

    // Extract user roles and permissions
    const userRoles = user.roles ? [user.roles.name] : [];
    const userPermissions = [];
    if (user.roles?.role_permissions?.length) {
      const uniquePermissionIds = [
        ...new Set(
          user.roles.role_permissions
            .filter(rp => rp.permissionId !== null && rp.permissionId !== undefined)
            .map(rp => rp.permissionId)
        ),
      ];
      if (uniquePermissionIds.length > 0) {
        const permissions = await prisma.permissions.findMany({
          where: { id: { in: uniquePermissionIds } },
        });
        userPermissions.push(...permissions.map(p => p.name));
      }
    }

    // Get appId from decoded token or request
    const appId = decoded.appId || req.body?.appId || null;

    // Generate new access token
    const newAccessToken = jwt.sign(
      {
        userId: user.id,
        appId: appId,
        type: 'sub-app',
        roles: userRoles,
        permissions: userPermissions,
        locationId: user.locationId,
      },
      JWT_SECRET,
      { expiresIn: JWT_EXPIRES_IN }
    );

    // Calculate expiry times
    const expiresInSeconds = JWT_EXPIRES_IN.includes('h')
      ? parseInt(JWT_EXPIRES_IN) * 3600
      : JWT_EXPIRES_IN.includes('m')
        ? parseInt(JWT_EXPIRES_IN) * 60
        : parseInt(JWT_EXPIRES_IN);

    // Set access token cookie
    res.cookie('GMRAccesstoken', newAccessToken, {
      httpOnly: false, // Accessible to JavaScript for auth headers
      secure: isProduction,
      sameSite: isProduction ? 'none' : 'lax',
      maxAge: expiresInSeconds * 1000,
      path: '/',
      domain: cookieDomain,
    });

    // Rotate refresh token (security best practice)
    const newRefreshToken = jwt.sign(
      {
        userId: user.id,
        appId: appId,
        type: 'refresh',
      },
      JWT_REFRESH_SECRET,
      { expiresIn: `${JWT_REFRESH_EXPIRES_IN_DAYS}d` }
    );
    const expiresAt = new Date(Date.now() + JWT_REFRESH_EXPIRES_IN_DAYS * 24 * 60 * 60 * 1000);

    // Update refresh token in database (rotation)
    await prisma.refresh_tokens.update({
      where: { userId: user.id },
      data: { token: newRefreshToken, expiresAt },
    });

    // Set new refresh token cookie
    res.cookie('refreshToken', newRefreshToken, {
      httpOnly: true, // HttpOnly for security
      secure: isProduction,
      sameSite: isProduction ? 'none' : 'lax',
      path: '/',
      maxAge: JWT_REFRESH_EXPIRES_IN_DAYS * 24 * 60 * 60 * 1000,
      domain: cookieDomain,
    });

    return ResponseUtils.sendSuccess(res, {
      data: {
        accessToken: newAccessToken,
        refreshToken: newRefreshToken,
        expiresIn: expiresInSeconds,
        refreshExpiresIn: JWT_REFRESH_EXPIRES_IN_DAYS * 24 * 60 * 60,
      },
      message: 'Token refreshed successfully',
    });
  } catch (error) {
    console.error('Token refresh error:', error);
    return ResponseUtils.handleControllerError(error, res, 'Refresh Access Token');
  }
};
