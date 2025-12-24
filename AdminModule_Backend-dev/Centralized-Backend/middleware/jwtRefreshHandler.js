/**
 * JWT Refresh Token Handler with Tenant Context
 *
 * This middleware handles JWT expiry and refresh flows in a tenant-aware manner
 */

import jwt from 'jsonwebtoken';

const JWT_SECRET = process.env.JWT_SECRET || 'your-super-secret-jwt-key-change-in-production';
const JWT_REFRESH_SECRET = process.env.JWT_REFRESH_SECRET || 'your-refresh-secret-key';

/**
 * Check if JWT token is expired
 * @param {string} token - JWT token
 * @returns {boolean} True if token is expired
 */
const isTokenExpired = token => {
  try {
    const decoded = jwt.decode(token);
    if (!decoded || !decoded.exp) return false;

    const currentTime = Math.floor(Date.now() / 1000);
    return decoded.exp < currentTime;
  } catch (error) {
    return true; // Assume expired if can't decode
  }
};

/**
 * Verify JWT token with expiry check
 * Returns decoded token or throws error if expired
 * @param {string} token - JWT token
 * @returns {Object} Decoded token
 */
const verifyWithExpiryCheck = token => {
  try {
    // This will throw if token is expired or invalid
    const decoded = jwt.verify(token, JWT_SECRET);
    return { decoded, expired: false };
  } catch (error) {
    // Check if error is due to expiry
    if (error.name === 'TokenExpiredError') {
      return { decoded: null, expired: true, error };
    }
    // Other JWT errors (invalid signature, etc.)
    return { decoded: null, expired: false, error };
  }
};

/**
 * JWT Middleware with automatic refresh handling
 * Extracts tenant context even from expired tokens (for context preservation)
 */
export const jwtWithTenantContext = async (req, res, next) => {
  try {
    const authHeader = req.headers['authorization'];

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return next(); // No token, let other auth middleware handle it
    }

    const token = authHeader.split(' ')[1];
    const verificationResult = verifyWithExpiryCheck(token);

    if (verificationResult.expired) {
      // Token is expired but still decode it for tenant context
      const decoded = jwt.decode(token); // Decode without verification

      // Attach tenant context even for expired token
      if (decoded && decoded.appId) {
        req.tenant = {
          id: decoded.appId,
          identifier: decoded.appId,
          appId: decoded.appId,
          locationId: decoded.locationId,
          userId: decoded.userId,
          username: decoded.username,
          accessLevel: decoded.accessLevel,
          tokenExpired: true, // ⚠️ Flag that token is expired
        };
      }

      // Return 401 with refresh instruction
      return res.status(401).json({
        success: false,
        message: 'Token expired',
        code: 'TOKEN_EXPIRED',
        requiresRefresh: true,
        refreshEndpoint: '/api/auth/refresh',
      });
    }

    if (verificationResult.error) {
      // Token is invalid (not just expired)
      return res.status(403).json({
        success: false,
        message: 'Invalid token',
        code: 'INVALID_TOKEN',
      });
    }

    // Token is valid - attach user and tenant context
    const decoded = verificationResult.decoded;
    req.user = {
      userId: decoded.userId,
      appId: decoded.appId,
      type: decoded.type,
      roles: decoded.roles || [],
      permissions: decoded.permissions || [],
      locationId: decoded.locationId || null,
      accessLevel: decoded.accessLevel,
      ...decoded,
    };

    next();
  } catch (error) {
    console.error('JWT middleware error:', error);
    next(); // Don't block, let request proceed
  }
};

/**
 * Refresh Token Handler Endpoint
 * This should be used in a controller
 */
export const handleTokenRefresh = async (req, res) => {
  try {
    const { refreshToken } = req.body;

    if (!refreshToken) {
      return res.status(400).json({
        success: false,
        message: 'Refresh token required',
      });
    }

    // Verify refresh token
    const decoded = jwt.verify(refreshToken, JWT_REFRESH_SECRET);

    // Extract tenant context from refresh token
    const tenantId = decoded.appId;

    // Generate new access token
    const newAccessToken = jwt.sign(
      {
        userId: decoded.userId,
        appId: decoded.appId,
        locationId: decoded.locationId,
        accessLevel: decoded.accessLevel,
        roles: decoded.roles,
        type: decoded.type,
      },
      JWT_SECRET,
      { expiresIn: '15m' } // Short-lived access token
    );

    // Optionally rotate refresh token
    const newRefreshToken = jwt.sign(
      {
        userId: decoded.userId,
        appId: decoded.appId,
      },
      JWT_REFRESH_SECRET,
      { expiresIn: '7d' } // Long-lived refresh token
    );

    res.json({
      success: true,
      data: {
        accessToken: newAccessToken,
        refreshToken: newRefreshToken,
        tenantId,
        expiresIn: 900, // 15 minutes in seconds
      },
    });
  } catch (error) {
    console.error('Token refresh error:', error);
    res.status(401).json({
      success: false,
      message: 'Invalid refresh token',
      code: 'INVALID_REFRESH_TOKEN',
    });
  }
};

/**
 * Fix for tenantContext.js - Don't decode expired tokens for tenant extraction
 * Better approach: Extract tenant from refresh token or cookie
 */
export const extractTenantFromToken = req => {
  try {
    // Priority 1: From valid user object
    if (req.user && req.user.appId) {
      return req.user.appId.toString();
    }

    // Priority 2: From refresh token (if available in cookies)
    const refreshToken = req.cookies?.refreshToken;
    if (refreshToken) {
      try {
        const decoded = jwt.verify(refreshToken, JWT_REFRESH_SECRET);
        if (decoded && decoded.appId) {
          return decoded.appId.toString();
        }
      } catch (error) {
        // Refresh token is invalid, continue to other sources
      }
    }

    // Priority 3: From headers
    if (req.headers['x-tenant-id']) {
      return req.headers['x-tenant-id'].toString();
    }

    // Priority 4: From query parameters
    if (req.query.tenantId) {
      return req.query.tenantId.toString();
    }

    return null;
  } catch (error) {
    console.error('Error extracting tenant from token:', error.message);
    return null;
  }
};
