import RoleDB from '../models/RoleDB.js';
import UserDB from '../models/UserDB.js';
import { getOrSet, generateCacheKey, invalidatePattern } from '../utils/redisCache.js';
import ResponseUtils from '../utils/ResponseUtils.js';

export const getAllRoles = async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const search = req.query.search || '';

    // Get user's location from req.user (populated by middleware)
    const userLocationId = req.user?.locationId;

    const result = await RoleDB.getAllRoles(userLocationId, page, limit, search);

    // Map to clean structure
    const mappedRoles = result.data.map(role => ({
      id: role.id,
      name: role.name,
      users: (role.users || []).map(u => ({
        id: u.id,
        username: u.username,
        firstName: u.firstName,
        lastName: u.lastName,
        email: u.email,
        isActive: u.isActive,
      })),
      permissions: (role.role_permissions || []).map(p => ({
        id: p.permissions.id,
        name: p.permissions.name,
        description: p.permissions.description,
      })),
      createdAt: role.createdAt,
      updatedAt: role.updatedAt,
    }));

    // Cache key with parameters (5 minutes TTL - roles don't change often)
    const cacheKey = generateCacheKey('roles:all', {
      page,
      limit,
      search,
      locationId: userLocationId,
    });
    const cachedResult = await getOrSet(
      cacheKey,
      async () => {
        const result = await RoleDB.getAllRoles(userLocationId, page, limit, search);

        // Map to clean structure
        const mappedRoles = result.data.map(role => ({
          id: role.id,
          name: role.name,
          users: (role.users || []).map(u => ({
            id: u.id,
            username: u.username,
            firstName: u.firstName,
            lastName: u.lastName,
            email: u.email,
            isActive: u.isActive,
          })),
          permissions: (role.role_permissions || []).map(p => ({
            id: p.permissions.id,
            name: p.permissions.name,
            description: p.permissions.description,
          })),
          createdAt: role.createdAt,
          updatedAt: role.updatedAt,
        }));

        return {
          data: mappedRoles,
          pagination: result.pagination,
          userLocation: userLocationId,
          filteredByLocation: !!userLocationId,
        };
      },
      300
    ); // Cache for 5 minutes

    return ResponseUtils.sendSuccess(res, {
      data: cachedResult.data,
      meta: {
        pagination: cachedResult.pagination,
        userLocation: cachedResult.userLocation,
        filteredByLocation: cachedResult.filteredByLocation,
      },
      message: 'Roles retrieved successfully',
    });
  } catch (error) {
    console.error('Error fetching roles:', error);
    return ResponseUtils.handleControllerError(error, res, 'Get All Roles');
  }
};

export const addRole = async (req, res) => {
  try {
    // Use validated data from middleware
    const roleData = req.validatedData;

    const newRole = await RoleDB.addRole(roleData);

    // Invalidate role-related caches
    await invalidatePattern('roles:*');

    return ResponseUtils.sendSuccess(res, {
      statusCode: 201,
      data: newRole,
      message: 'Role created successfully',
    });
  } catch (error) {
    console.error(' addRole: Error creating role:', error);
    return ResponseUtils.handleControllerError(error, res, 'Add Role');
  }
};

export const getRoleById = async (req, res) => {
  try {
    const { id } = req.params;
    // Cache role by ID (5 minutes TTL)
    const cacheKey = generateCacheKey('roles:detail', { id });
    const result = await getOrSet(
      cacheKey,
      async () => {
        const role = await RoleDB.getRoleById(parseInt(id));

        if (!role) {
          return {
            success: false,
            message: 'Role not found',
            statusCode: 404,
          };
        }

        return {
          data: role,
        };
      },
      300
    ); // Cache for 5 minutes

    if (!result.success && result.statusCode) {
      return ResponseUtils.sendError(res, {
        statusCode: result.statusCode,
        code: 'NOT_FOUND',
        message: result.message,
        hint: 'Please verify the role ID and try again',
      });
    }

    return ResponseUtils.sendSuccess(res, {
      data: result.data,
      message: 'Role retrieved successfully',
    });
  } catch (error) {
    console.error(' getRoleById: Error fetching role:', error);
    return ResponseUtils.handleControllerError(error, res, 'Get Role By ID');
  }
};

export const updateRole = async (req, res) => {
  try {
    const { id } = req.params;
    const roleData = req.body;

    if (roleData.name) {
      const nameRegex = /^[a-zA-Z0-9\s]+$/;
      if (!nameRegex.test(roleData.name)) {
        return ResponseUtils.sendError(res, {
          statusCode: 400,
          code: 'BAD_REQUEST',
          message: 'Role name can only contain letters, numbers, and spaces',
          hint: 'Please provide a valid role name without special characters',
        });
      }

      if (roleData.name.length < 2 || roleData.name.length > 50) {
        return ResponseUtils.sendError(res, {
          statusCode: 400,
          code: 'BAD_REQUEST',
          message: 'Role name must be between 2 and 50 characters',
          hint: 'Please provide a role name between 2 and 50 characters',
        });
      }
    }

    const updatedRole = await RoleDB.updateRole(parseInt(id), roleData);

    // Invalidate role-related caches
    await invalidatePattern('roles:*');

    return ResponseUtils.sendSuccess(res, {
      data: updatedRole,
      message: 'Role updated successfully',
    });
  } catch (error) {
    console.error(' updateRole: Error updating role:', error);
    return ResponseUtils.handleControllerError(error, res, 'Update Role');
  }
};

export const deleteRole = async (req, res) => {
  try {
    const { id } = req.params;
    await RoleDB.deleteRole(parseInt(id));

    // Invalidate role-related caches
    await invalidatePattern('roles:*');

    return ResponseUtils.sendSuccess(res, {
      message: 'Role deleted successfully',
    });
  } catch (error) {
    console.error(' deleteRole: Error deleting role:', error);
    return ResponseUtils.handleControllerError(error, res, 'Delete Role');
  }
};

export const assignPermissionsToRole = async (req, res) => {
  try {
    const { id } = req.params;
    // Use validated data from middleware
    const { permissionIds } = req.validatedData;

    const updatedRole = await RoleDB.assignPermissionsToRole(parseInt(id), permissionIds);

    // Invalidate role-related caches
    await invalidatePattern('roles:*');

    return ResponseUtils.sendSuccess(res, {
      data: updatedRole,
      message: 'Permissions assigned successfully',
    });
  } catch (error) {
    console.error(' assignPermissionsToRole: Error assigning permissions:', error);
    return ResponseUtils.handleControllerError(error, res, 'Assign Permissions To Role');
  }
};

export const getAllRolesNames = async (req, res) => {
  try {
    // Cache role names (30 minutes TTL - very static)
    const cacheKey = generateCacheKey('roles:names');
    const result = await getOrSet(
      cacheKey,
      async () => {
        const roles = await UserDB.getAllRoles();
        return roles;
      },
      1800
    ); // Cache for 30 minutes

    return ResponseUtils.sendSuccess(res, {
      data: result,
      message: 'Roles retrieved successfully',
    });
  } catch (error) {
    console.error('getAllRoles: Error fetching roles:', error);
    return ResponseUtils.handleControllerError(error, res, 'Get All Roles Names');
  }
};

// export const getRoleUserCount = async (req, res) => {
//     try {
//         const { id } = req.params;
//         const result = await RoleDB.getRoleUserCount(parseInt(id));

//         res.json({
//             success: true,
//             data: result,
//             message: 'Role user count retrieved successfully'
//         });
//     } catch (error) {
//         console.error('getRoleUserCount: Error fetching role user count:', error);
//         res.status(500).json({
//             success: false,
//             message: 'Failed to fetch role user count',
//             error: error.message
//         });
//     }
// };
