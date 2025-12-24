import prisma from '../config/prisma.js';

/**
 * Middleware to add location-based filtering for non-admin users
 * This middleware adds req.locationFilter with meter IDs that the user can access
 * Admin users get access to all meters, regular users get only their consumer's meters
 *
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 * @param {Function} next - Express next middleware function
 */
export const addLocationFilter = async (req, res, next) => {
  try {
    // Get user details from cookie
    const userDetailsCookie = req.cookies?.userDetails;

    if (!userDetailsCookie) {
      // If no user details, allow all access (for public endpoints)
      req.locationFilter = {
        meterIds: [],
        isAdmin: false,
      };
      return next();
    }

    const userDetails = JSON.parse(userDetailsCookie);
    const { username, role, roles, accessLevel } = userDetails;

    // Check if user is admin
    const isAdmin =
      role === 'admin' ||
      role === 'ADMIN' ||
      accessLevel === 'ADMIN' ||
      accessLevel === 'SUPER_ADMIN' ||
      (roles && Array.isArray(roles) && roles.includes('ADMIN')) ||
      (roles && Array.isArray(roles) && roles.includes('admin'));

    if (isAdmin) {
      // Admin users can access all data
      req.locationFilter = {
        isAdmin: true,
      };
      return next();
    }

    // For non-admin users, get their consumer's meters

    // Step 1: Find consumer by username (UID)
    const consumer = await prisma.consumers.findUnique({
      where: { uid: username },
      select: {
        id: true,
        locationId: true,
        consumerNumber: true,
      },
    });

    if (!consumer) {
      // No consumer found, restrict access
      req.locationFilter = {
        meterIds: [],
        isAdmin: false,
      };
      return next();
    }

    // Step 2: Get all meters for this location
    const meters = await prisma.meters.findMany({
      where: {
        locationId: consumer.locationId,
        isInUse: true,
        status: 'ACTIVE',
      },
      select: {
        id: true,
      },
    });

    if (meters.length === 0) {
      // No meters found for this location
      req.locationFilter = {
        meterIds: [],
        isAdmin: false,
      };
      return next();
    }

    // Step 3: Create filter values
    const meterIds = meters.map(m => m.id);

    // Ensure meterIds is not empty
    if (!meterIds || meterIds.length === 0) {
      req.locationFilter = {
        meterIds: [],
        locationId: consumer.locationId,
        consumerId: consumer.id,
        isAdmin: false,
      };
      return next();
    }

    req.locationFilter = {
      meterIds,
      locationId: consumer.locationId,
      consumerId: consumer.id,
      isAdmin: false,
    };

    next();
  } catch (error) {
    // On error, restrict access
    req.locationFilter = {
      meterIds: [],
      isAdmin: false,
    };
    next();
  }
};
