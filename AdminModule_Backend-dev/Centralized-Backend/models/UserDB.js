import { PrismaClient } from '@prisma/client';
import PaginationService from '../utils/Pagination.js';
import {
  isPasswordHashed,
  hashPassword as secureHashPassword,
  validatePassword,
} from '../utils/passwordUtils.js';
import LocationDB from './LocationDB.js';
import RoleDB from './RoleDB.js';

const prisma = new PrismaClient();

class UserDB {
  /**
   * Hash password securely using bcrypt
   * @param {string} password - Plain text password
   * @returns {Promise<string>} - Hashed password
   */
  static async hashPassword(password) {
    // Use centralized password hashing utility
    return await secureHashPassword(password);
  }

  static async getAllUsers(page = 1, limit = 10, locationId = null, search = '') {
    try {
      const skip = PaginationService.calculateSkip(page, limit);

      const whereClause = {};

      // If locationId is provided, filter users by location
      if (locationId) {
        whereClause.locationId = locationId;
      }

      // Apply search filter (by username, email, first/last name, phone)
      if (search && typeof search === 'string' && search.trim() !== '') {
        const q = search.trim();
        whereClause.OR = [
          { username: { contains: q, mode: 'insensitive' } },
          { email: { contains: q, mode: 'insensitive' } },
          { firstName: { contains: q, mode: 'insensitive' } },
          { lastName: { contains: q, mode: 'insensitive' } },
          { phone: { contains: q, mode: 'insensitive' } },
        ];
      }

      const totalCount = await prisma.users.count({ where: whereClause });

      const users = await prisma.users.findMany({
        where: whereClause,
        include: {
          roles: true,
          departments: true,
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      });

      return PaginationService.formatPaginationResponse(users, page, limit, totalCount);
    } catch (error) {
      console.error('Error getting all users:', error);
      throw error;
    }
  }

  static async getUserStats(locationId = null) {
    try {
      const whereClause = {};

      // If locationId is provided, filter users by location
      if (locationId) {
        whereClause.locationId = locationId;
      }

      const users = await prisma.users.findMany({
        where: whereClause,
        include: {
          roles: true,
        },
      });

      const totalUsers = users.length;
      const activeUsers = users.filter(user => user.isActive).length;
      const inactiveUsers = users.filter(user => !user.isActive).length;

      // Fetch all roles dynamically from the database
      const allRoles = await prisma.roles.findMany({
        select: {
          id: true,
          name: true,
        },
        orderBy: {
          name: 'asc',
        },
      });

      // Count users per role dynamically
      const roleBreakdown = {};
      const roleDetails = [];

      for (const role of allRoles) {
        const roleUserCount = users.filter(user => user.roleId === role.id).length;
        roleBreakdown[role.name] = roleUserCount;

        roleDetails.push({
          roleId: role.id,
          roleName: role.name,
          userCount: roleUserCount,
        });
      }

      const totalRoles = allRoles.length;

      const stats = {
        totalUsers,
        activeUsers,
        inactiveUsers,
        totalRoles,
        roleBreakdown,
        roleDetails,
      };

      return stats;
    } catch (error) {
      console.error('UserDB.getUserStats: Database error:', error);
      throw error;
    }
  }

  static async addUser(userData) {
    try {
      console.log(userData.locationId);
      const requiredFields = ['username', 'email', 'password', 'firstName'];
      for (const field of requiredFields) {
        if (!userData[field]) {
          throw new Error(`${field} is required`);
        }
      }

      // Validate password strength before hashing
      const passwordValidation = validatePassword(userData.password, true);
      if (!passwordValidation.valid) {
        throw new Error(`Password validation failed: ${passwordValidation.errors.join(', ')}`);
      }

      // Ensure password is not already hashed (security check)
      if (isPasswordHashed(userData.password)) {
        throw new Error('Password cannot be a hash. Provide plain text password.');
      }

      const existingUsername = await prisma.users.findUnique({
        where: { username: userData.username },
      });
      if (existingUsername) {
        throw new Error('Username already exists');
      }

      const existingEmail = await prisma.users.findFirst({
        where: { email: userData.email },
      });
      if (existingEmail) {
        console.warn(`Duplicate email detected: ${userData.email}`);
      }

      // Hash password securely
      const hashedPassword = await this.hashPassword(userData.password);

      let roleId = userData.roleId;
      if (userData.roleName && !roleId) {
        roleId = await RoleDB.getRoleIdByName(userData.roleName);
      }

      let locationId = userData.locationId;
      if (userData.locationName && !locationId) {
        locationId = await LocationDB.getLocationIdByName(userData.locationName);
      }

      const userCreateData = {
        username: userData.username,
        email: userData.email,
        password: hashedPassword,
        firstName: userData.firstName,
        lastName: userData.lastName || '',
        phone: userData.phone || null,
        profileImage: userData.profileImage || null,
        isActive: userData.isActive !== undefined ? userData.isActive : true,
        isLocked: userData.isLocked !== undefined ? userData.isLocked : false,
        accessLevel: userData.accessLevel || 'NORMAL',
        departmentId: userData.departmentId || null,
        locationId: locationId || null,
        updatedAt: new Date(),
      };

      let newUser;
      if (roleId) {
        newUser = await prisma.users.create({
          data: {
            ...userCreateData,
            roleId: parseInt(roleId),
          },
          include: {
            roles: true,
            departments: true,
          },
        });
      } else {
        newUser = await prisma.users.create({
          data: userCreateData,
          include: {
            roles: true,
            departments: true,
          },
        });
      }

      return newUser;
    } catch (error) {
      console.error('UserDB.addUser: Database error:', error);

      if (error.code === 'P2002') {
        if (error.message.includes('username')) {
          throw new Error('Username already exists');
        } else {
          throw new Error('A record with this information already exists');
        }
      } else if (error.code === 'P2003') {
        throw new Error('Invalid reference data provided');
      }

      throw error;
    }
  }

  static async getUserById(userId) {
    try {
      return await prisma.users.findUnique({
        where: { id: userId },
        include: {
          roles: true,
          departments: true,
          user_permissions: {
            include: {
              permissions: true,
            },
          },
        },
      });
    } catch (error) {
      console.error('UserDB.getUserById: Database error:', error);
      throw error;
    }
  }

  static async updateUserPassword(userId, userData) {
    try {
      // If password is being updated, validate and hash it
      if (userData.password) {
        // Check if password is already hashed (should not be)
        if (isPasswordHashed(userData.password)) {
          throw new Error('Password cannot be a hash. Provide plain text password.');
        }

        // Validate password strength (strict validation)
        const passwordValidation = validatePassword(userData.password, true);
        if (!passwordValidation.valid) {
          throw new Error(`Password validation failed: ${passwordValidation.errors.join(', ')}`);
        }

        // Hash password securely
        userData.password = await this.hashPassword(userData.password);
        userData.passwordChangedAt = new Date();
      }

      return await prisma.users.update({
        where: { id: userId },
        data: userData,
        include: {
          roles: true,
          departments: true,
        },
      });
    } catch (error) {
      console.error('UserDB.updateUserPassword: Database error:', error);
      throw error;
    }
  }

  static async deleteUser(userId) {
    try {
      return await prisma.users.delete({
        where: { id: userId },
      });
    } catch (error) {
      console.error('UserDB.deleteUser: Database error:', error);
      throw error;
    }
  }

  static async getAllRoles() {
    try {
      const roles = await prisma.roles.findMany({
        select: {
          id: true,
          name: true,
        },
        orderBy: {
          name: 'asc',
        },
      });
      return roles;
    } catch (error) {
      console.error('UserDB.getAllRoles: Database error:', error);
      throw error;
    }
  }

  static async getUsersByRoleId(roleId) {
    try {
      const users = await prisma.users.findMany({
        where: { roleId: roleId },
        select: {
          id: true,
          username: true,
          firstName: true,
          lastName: true,
          email: true,
          phone: true,
          isActive: true,
          createdAt: true,
          updatedAt: true,
        },
        orderBy: {
          createdAt: 'desc',
        },
      });

      return {
        roleId: roleId,
        count: users.length,
        users: users,
      };
    } catch (error) {
      console.error('UserDB.getUsersByRoleId: Database error:', error);
      throw error;
    }
  }

  static async getAllLocations() {
    try {
      const locations = await prisma.locations.findMany({
        select: {
          id: true,
          name: true,
        },
        orderBy: {
          name: 'asc',
        },
      });
      return locations;
    } catch (error) {
      console.error('UserDB.getAllLocations: Database error:', error);
      throw error;
    }
  }
}

export default UserDB;
