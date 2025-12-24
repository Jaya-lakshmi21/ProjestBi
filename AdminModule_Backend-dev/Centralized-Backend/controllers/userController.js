import UserDB from '../models/UserDB.js';
import pagination from '../utils/Pagination.js';
import { getOrSet, generateCacheKey, invalidatePattern } from '../utils/redisCache.js';
import ResponseUtils from '../utils/ResponseUtils.js';

export const getAllUsers = async (req, res) => {
  try {
    const { page, limit } = pagination.validatePaginationParams(req.query.page, req.query.limit);
    const search = req.query.search || '';
    const userLocationId = req.user?.locationId;

    // Cache key with parameters (2 minutes TTL)
    const cacheKey = generateCacheKey('users:list', {
      page,
      limit,
      search,
      locationId: userLocationId,
    });
    const result = await getOrSet(
      cacheKey,
      async () => {
        const dbResult = await UserDB.getAllUsers(page, limit, userLocationId, search);
        const offsetStart = pagination.calculateSkip(
          dbResult.pagination.currentPage,
          dbResult.pagination.limit
        );
        const formatted = dbResult.data.map((u, idx) => ({
          sNo: offsetStart + idx + 1,
          userId: u.userId || u.id,
          name: u.name || `${u.firstName || ''} ${u.lastName || ''}`.trim(),
          email: u.email,
          phone: u.phone || u.phoneNumber || '-',
          role: u.roles?.name || '-',
          client: u.departments?.name || '-',
          lastActive: u.lastActive || '-',
          createdDate: u.createdAt ? new Date(u.createdAt).toLocaleDateString() : '-',
        }));

        return {
          data: formatted,
          pagination: dbResult.pagination,
          userLocation: userLocationId,
          filteredByLocation: !!userLocationId,
        };
      },
      120
    ); // Cache for 2 minutes

    return ResponseUtils.sendSuccess(res, {
      data: result.data,
      meta: {
        pagination: result.pagination,
        userLocation: result.userLocation,
        filteredByLocation: result.filteredByLocation,
      },
      message: 'Users retrieved successfully',
    });
  } catch (error) {
    console.error('getAllUsers: Error fetching users:', error);
    return ResponseUtils.handleControllerError(error, res, 'Get All Users');
  }
};

export const getUserStats = async (req, res) => {
  try {
    const userLocationId = req.user?.locationId;

    // Cache user stats (5 minutes TTL)
    const cacheKey = generateCacheKey('users:stats', { locationId: userLocationId || 'all' });
    const result = await getOrSet(
      cacheKey,
      async () => {
        const stats = await UserDB.getUserStats(userLocationId);
        return {
          data: stats,
          userLocation: userLocationId,
          filteredByLocation: !!userLocationId,
        };
      },
      300
    ); // Cache for 5 minutes

    return ResponseUtils.sendSuccess(res, {
      data: result.data,
      meta: {
        userLocation: result.userLocation,
        filteredByLocation: result.filteredByLocation,
      },
      message: 'User statistics retrieved successfully',
    });
  } catch (error) {
    console.error('getUserStats: Error fetching user stats:', error);
    return ResponseUtils.handleControllerError(error, res, 'Get User Stats');
  }
};

export const addUser = async (req, res) => {
  try {
    const userData = req.validatedData;
    const newUser = await UserDB.addUser(userData);

    // Invalidate user-related caches
    await invalidatePattern('users:*');

    return ResponseUtils.sendSuccess(res, {
      statusCode: 201,
      data: newUser,
      message: 'User created successfully',
    });
  } catch (error) {
    console.error('addUser: Error creating user:', error);
    return ResponseUtils.handleControllerError(error, res, 'Add User');
  }
};

export const getUserById = async (req, res) => {
  try {
    const { id } = req.params;
    const user = await UserDB.getUserById(parseInt(id));

    if (!user) {
      return ResponseUtils.sendError(res, {
        statusCode: 404,
        code: 'NOT_FOUND',
        message: 'User not found',
        hint: 'Please verify the user ID and try again',
      });
    }

    return ResponseUtils.sendSuccess(res, {
      data: user,
      message: 'User retrieved successfully',
    });
  } catch (error) {
    console.error('getUserById: Error fetching user:', error);
    return ResponseUtils.handleControllerError(error, res, 'Get User By ID');
  }
};

export const updateUser = async (req, res) => {
  try {
    const { id } = req.params;
    const userData = req.body;

    delete userData.id;
    delete userData.createdAt;
    delete userData.updatedAt;

    const updatedUser = await UserDB.updateUserPassword(parseInt(id), userData);

    // Invalidate user-related caches
    await invalidatePattern('users:*');

    return ResponseUtils.sendSuccess(res, {
      data: updatedUser,
      message: 'User updated successfully',
    });
  } catch (error) {
    console.error('updateUser: Error updating user:', error);
    return ResponseUtils.handleControllerError(error, res, 'Update User');
  }
};

export const deleteUser = async (req, res) => {
  try {
    const { id } = req.params;
    await UserDB.deleteUser(parseInt(id));

    // Invalidate user-related caches
    await invalidatePattern('users:*');

    return ResponseUtils.sendSuccess(res, {
      message: 'User deleted successfully',
    });
  } catch (error) {
    console.error('deleteUser: Error deleting user:', error);
    return ResponseUtils.handleControllerError(error, res, 'Delete User');
  }
};

export const getAllLocations = async (req, res) => {
  try {
    const locations = await UserDB.getAllLocations();

    return ResponseUtils.sendSuccess(res, {
      data: locations,
      message: 'Locations retrieved successfully',
    });
  } catch (error) {
    console.error('getAllLocations: Error fetching locations:', error);
    return ResponseUtils.handleControllerError(error, res, 'Get All Locations');
  }
};

export const getUsersByRoleId = async (req, res) => {
  try {
    const { roleId } = req.params;
    const result = await UserDB.getUsersByRoleId(parseInt(roleId));

    return ResponseUtils.sendSuccess(res, {
      data: result,
      message: 'Users by role retrieved successfully',
    });
  } catch (error) {
    console.error('getUsersByRoleId: Error fetching users by role:', error);
    return ResponseUtils.handleControllerError(error, res, 'Get Users By Role ID');
  }
};
