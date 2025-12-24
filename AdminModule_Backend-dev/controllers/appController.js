import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { createAppProjectOptimized as createAppProject } from '../generators/createAppOptimized.js';
import { toggleSubAppStatus } from '../utils/toggleSubAppStatus.js';
import { asyncHandler, AppError } from '../middleware/errorHandler.js';
import ResponseUtils from '../utils/ResponseUtils.js';
import PaginationService from '../utils/Pagination.js';
import AppDB from '../models/AppDB.js';
import SubAppDataService from '../services/SubAppDataService.js';
import ExternalMetricsService from '../services/ExternalMetricsService.js';
import prisma from '../config/prisma.js';
import fs from 'fs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Helper function to map frontend category names to enum values
function mapCategoryToEnum(category) {
  if (!category) return 'CUSTOM';

  const categoryMap = {
    'utility-management': 'UTILITY_MANAGEMENT',
    'billing-system': 'BILLING_SYSTEM',
    'customer-portal': 'CUSTOMER_PORTAL',
    'admin-panel': 'ADMIN_PANEL',
    'reporting-system': 'REPORTING_SYSTEM',
    'analytics-platform': 'ANALYTICS_PLATFORM',
    'integration-service': 'INTEGRATION_SERVICE',
    custom: 'CUSTOM',
  };

  return categoryMap[category.toLowerCase()] || 'CUSTOM';
}

// Helper function to map frontend project type names to enum values
function mapProjectTypeToEnum(projectType) {
  if (!projectType) return 'NEW_PROJECT';

  const projectTypeMap = {
    'new-project': 'NEW_PROJECT',
    migration: 'MIGRATION',
    upgrade: 'UPGRADE',
    customization: 'CUSTOMIZATION',
  };

  return projectTypeMap[projectType.toLowerCase()] || 'NEW_PROJECT';
}

// Helper function to map frontend ownership type names to enum values
function mapOwnershipTypeToEnum(ownershipType) {
  if (!ownershipType) return 'PRIVATE';

  const ownershipTypeMap = {
    private: 'PRIVATE',
    public: 'PUBLIC',
    government: 'GOVERNMENT',
    corporate: 'CORPORATE',
  };

  return ownershipTypeMap[ownershipType.toLowerCase()] || 'PRIVATE';
}

// Helper function to convert string/number booleans to actual boolean
function toBoolean(value, defaultValue = false) {
  // Handle null/undefined
  if (value === null || value === undefined) {
    return defaultValue;
  }

  // Handle actual booleans
  if (typeof value === 'boolean') {
    return value;
  }

  // Handle string booleans (case-insensitive)
  if (typeof value === 'string') {
    const lowerValue = value.toLowerCase().trim();
    if (lowerValue === 'true' || lowerValue === '1' || lowerValue === 'yes') {
      return true;
    }
    if (lowerValue === 'false' || lowerValue === '0' || lowerValue === 'no' || lowerValue === '') {
      return false;
    }
  }

  // Handle numbers
  if (typeof value === 'number') {
    return value !== 0;
  }

  return defaultValue;
}

// Helper function to map frontend metering types to valid enum values
function mapMeteringTypeToEnum(meteringType) {
  if (!meteringType) return 'ELECTRICITY';

  const meteringTypeMap = {
    'single-phase': 'ELECTRICITY',
    'three-phase': 'ELECTRICITY',
    electricity: 'ELECTRICITY',
    water: 'WATER',
    gas: 'GAS',
    solar: 'SOLAR',
    wind: 'WIND',
    hydro: 'HYDRO',
    thermal: 'THERMAL',
    'smart-meter': 'SMART_METER',
    smart_meter: 'SMART_METER',
  };

  return meteringTypeMap[meteringType.toLowerCase()] || 'ELECTRICITY';
}

// =====================================
// APP MANAGEMENT
// =====================================

export const createApp = async (req, res) => {
  const traceId = req.headers['x-trace-id'] || null;

  try {
    // Ensure there's a default user for app creation
    let defaultUserId = 1;
    const defaultUser = await prisma.adminUsers.findUnique({
      where: { id: 1 },
    });

    if (!defaultUser) {
      // Create a default user if none exists
      const newUser = await prisma.adminUsers.create({
        data: {
          username: 'system',
          email: 'system@admin.com',
          password: 'default-password-hash', // This should be hashed in production
          firstName: 'System',
          lastName: 'Admin',
          role: 'SUPER_ADMIN',
        },
      });
      defaultUserId = newUser.id;
    }
    const {
      // App basics
      appName,
      subdomain,
      description,

      // Project Details
      applicationCategory,
      projectType,
      ownershipType,

      // Location
      addressLine,
      country,
      state,
      city,

      // Configuration
      timezone,
      currency,
      enableDarkMode,
      enableMultiLanguage,

      // Billing & Metering
      billingMode,
      meteringType,
      tariffPlans,

      // Admin details
      adminFirstName,
      adminLastName,
      adminEmail,
      adminPhone,
      adminUsername,
      adminPassword,
      adminRole,
      adminDepartment,
      adminAddress,
      sendWelcomeEmail,

      // Branding
      companyName,
      companyWebsite,
      appDescription,
      contactEmail,
      contactPhone,
      appLogo,
      appFavicon,

      // Modules
      modules: modulesRaw,

      // New Accounts
      newAccounts,
    } = req.body;

    // Ensure modules is always an array
    let modules = modulesRaw || [];
    if (!Array.isArray(modules)) {
      if (typeof modules === 'string') {
        try {
          modules = JSON.parse(modules);
          if (!Array.isArray(modules)) modules = [];
        } catch {
          modules = [];
        }
      } else {
        modules = [];
      }
    }

    // Extract Excel file if uploaded
    const locationsExcelFile = req.file ? req.file.buffer : null;

    // Map frontend field names to backend expectations
    const name = appName; // Frontend sends appName, backend expects name

    // Validate required fields
    const missingFields = [];
    if (!name) missingFields.push('appName');
    if (!subdomain) missingFields.push('subdomain');
    if (!country) missingFields.push('country');
    if (!state) missingFields.push('state');
    if (!adminEmail) missingFields.push('adminEmail');
    if (!companyName) missingFields.push('companyName');

    if (missingFields.length > 0) {
      return ResponseUtils.sendError(res, {
        statusCode: 400,
        code: 'BAD_REQUEST',
        message: `Missing required fields: ${missingFields.join(', ')}`,
        hint: 'Please provide all required fields',
        fieldErrors: missingFields.map(field => ({ field, message: `${field} is required` })),
        traceId,
      });
    }

    // Check if app name or subdomain already exists
    const existingApp = await prisma.generatedApps.findFirst({
      where: {
        OR: [{ name }, { subdomain }],
      },
    });

    if (existingApp) {
      return ResponseUtils.sendError(res, {
        statusCode: 409,
        code: 'DUPLICATE_ENTRY',
        message:
          existingApp.name === name
            ? `An app with the name "${name}" already exists. Please choose a different name.`
            : `The subdomain "${subdomain}" is already taken. Please choose a different subdomain.`,
        hint: 'Please choose a unique name and subdomain',
        traceId,
      });
    }

    // Declare variables here so they're accessible in all blocks below
    let projectPath;
    let projectFolderName;

    try {
      // Create app files first (outside transaction to avoid timeout)
      try {
        // Pass Excel file buffer to createAppProject if provided
        const formDataWithFile = {
          ...req.body,
          locationsExcelFile: locationsExcelFile,
        };
        projectPath = createAppProject(formDataWithFile);
        projectFolderName = projectPath.split('/').pop();
      } catch (folderError) {
        console.error('Error creating app folder:', folderError);
        return ResponseUtils.sendError(res, {
          statusCode: 500,
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to create app folder structure',
          details: folderError.message,
          traceId,
        });
      }

      // Create app and related records in a transaction
      // Increased timeout because app creation involves multiple operations
      const app = await prisma.$transaction(
        async prisma => {
          // Create main app record
          const app = await prisma.generatedApps.create({
            data: {
              name,
              subdomain,
              description,
              category: mapCategoryToEnum(applicationCategory?.[0]) || 'CUSTOM',
              projectType: mapProjectTypeToEnum(projectType) || 'NEW_PROJECT',
              ownershipType: mapOwnershipTypeToEnum(ownershipType) || 'PRIVATE',
              addressLine,
              country,
              state,
              city,
              timezone: timezone || 'UTC',
              currency: currency || 'USD',
              enableDarkMode: toBoolean(enableDarkMode, false),
              enableMultiLanguage: toBoolean(enableMultiLanguage, false),
              billingMode: billingMode ? billingMode.toUpperCase() : null,
              meteringTypes: Array.isArray(meteringType)
                ? meteringType.map(type => mapMeteringTypeToEnum(type))
                : meteringType
                  ? [mapMeteringTypeToEnum(meteringType)]
                  : [],
              tariffPlans: Array.isArray(tariffPlans)
                ? tariffPlans
                : tariffPlans
                  ? [tariffPlans]
                  : [],
              createdById: req.user?.userId || defaultUserId, // Use default user if no auth
              organizationId: req.user?.organizationId || null,
            },
          });

          // Create branding settings
          await prisma.appBrandingSettings.create({
            data: {
              appId: app.id,
              companyName,
              companyWebsite,
              appDescription,
              contactEmail: contactEmail || adminEmail,
              contactPhone: contactPhone || adminPhone,
              appLogo,
              appFavicon,
            },
          });

          // Create custom colors
          const customColors = [];

          // Add all custom colors if they exist
          const colorMappings = {
            primaryColor: 'primary',
            secondaryColor: 'secondary',
            textPrimaryColor: 'textPrimary',
            textSecondaryColor: 'textSecondary',
            backgroundColor: 'background',
            borderColor: 'border',
            shadowColor: 'shadow',
            iconColor: 'icon',
            gradientColor: 'gradient',
          };

          // Add colors to customColors array
          Object.entries(colorMappings).forEach(([fieldName, colorKey]) => {
            if (req.body[fieldName]) {
              customColors.push({
                colorKey,
                colorValue: req.body[fieldName],
                colorName: `${colorKey.charAt(0).toUpperCase() + colorKey.slice(1)} Color`,
              });
            }
          });

          // Save custom colors to database
          if (customColors.length > 0) {
            await Promise.all(
              customColors.map(color =>
                prisma.appCustomColors.create({
                  data: {
                    appId: app.id,
                    colorKey: color.colorKey,
                    colorValue: color.colorValue,
                    colorName: color.colorName,
                    isActive: true,
                  },
                })
              )
            );
          }

          // Create admin settings
          // Convert sendWelcomeEmail to boolean explicitly
          const sendWelcomeEmailBool = toBoolean(sendWelcomeEmail, true);

          await prisma.appAdminSettings.create({
            data: {
              appId: app.id,
              firstName: adminFirstName || '',
              lastName: adminLastName || '',
              email: adminEmail,
              phone: adminPhone,
              username: adminUsername,
              password: adminPassword,
              role: adminRole || 'ADMIN',
              department: adminDepartment,
              address: adminAddress,
              sendWelcomeEmail: sendWelcomeEmailBool,
            },
          });

          // Create enabled modules
          if (modules && modules.length > 0) {
            let modulesToCreate = [...modules];
            if (
              modules.includes('user_management_default') &&
              !modules.includes('role_management')
            ) {
              modulesToCreate.push('role_management');
            }

            // Remove duplicates to prevent unique constraint violations
            const uniqueModules = [...new Set(modulesToCreate)];

            // Use createMany with skipDuplicates to handle any race conditions
            await prisma.appEnabledModules.createMany({
              data: uniqueModules.map(moduleName => ({
                appId: app.id,
                moduleKey: moduleName,
                moduleName: moduleName,
                isEnabled: true,
                config: {},
              })),
              skipDuplicates: true, // Skip if (appId, moduleKey) already exists
            });
          }

          // Log activity
          await prisma.appAuditLogs.create({
            data: {
              appId: app.id,
              userId: req.user?.userId || defaultUserId, // Use default user if no auth
              action: 'CREATE',
              resource: 'apps',
              resourceId: app.id,
              details: { appName: name, subdomain },
              ipAddress: req.ip,
            },
          });

          return app;
        },
        {
          maxWait: 20000, // Wait up to 20 seconds to start transaction
          timeout: 30000, // Allow transaction to run for up to 30 seconds
        }
      );

      return ResponseUtils.sendSuccess(res, {
        statusCode: 201,
        data: {
          app,
          credentials: {
            appName: app.name,
            subdomain: subdomain,
            username: adminUsername || adminEmail,
            password: adminPassword,
            email: adminEmail,
          },
          projectPath: projectPath,
          projectFolderName: projectFolderName,
          newAccountsCount: newAccounts ? newAccounts.length : 0,
          modulesCount: modules ? modules.length : 0,
          nextSteps: [`cd generated-apps/${projectFolderName}`, 'npm install', 'npm run dev'],
        },
        message: `App "${app.name}" created successfully!`,
        traceId,
      });
    } catch (innerError) {
      // If database creation fails, clean up the generated files
      if (projectPath && fs.existsSync(projectPath)) {
        try {
          fs.rmSync(projectPath, { recursive: true, force: true });
          console.log(`Cleaned up folder: ${projectPath}`);
        } catch (cleanupError) {
          console.error('Error cleaning up folder:', cleanupError);
        }
      }
      console.error('Detailed error:', innerError);
      throw new Error(`Failed to create app: ${innerError.message}`);
    }
  } catch (error) {
    console.error('Error creating app:', error);
    return ResponseUtils.handleControllerError(error, res, 'createApp', traceId);
  }
};

export const getAllApps = async (req, res) => {
  const traceId = req.headers['x-trace-id'] || null;

  try {
    const { page = 1, limit = 10, search, status, category, organizationId } = req.query;
    const skip = (page - 1) * limit;

    const where = {};

    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { subdomain: { contains: search, mode: 'insensitive' } },
        { description: { contains: search, mode: 'insensitive' } },
      ];
    }

    if (status) {
      where.status = status;
    }
    if (status) {
      where.status = status;
    }

    if (category) {
      where.category = category;
    }
    if (category) {
      where.category = category;
    }

    if (organizationId) {
      where.organizationId = parseInt(organizationId);
    }
    if (organizationId) {
      where.organizationId = parseInt(organizationId);
    }

    // Filter by user permissions
    if (req.user?.role !== 'SUPER_ADMIN') {
      where.OR = [
        { createdById: req.user?.userId || 1 },
        { managedById: req.user?.userId || 1 },
        { organizationId: req.user?.organizationId || null },
      ];
    }

    const [apps, total] = await Promise.all([
      prisma.generatedApps.findMany({
        where,
        include: {
          createdBy: {
            select: {
              id: true,
              username: true,
              firstName: true,
              lastName: true,
            },
          },
          managedBy: {
            select: {
              id: true,
              username: true,
              firstName: true,
              lastName: true,
            },
          },
          organization: {
            select: {
              id: true,
              name: true,
            },
          },
          appBranding: {
            select: {
              companyName: true,
              appLogo: true,
            },
          },
          appModules: {
            where: { isEnabled: true },
            select: {
              moduleKey: true,
              moduleName: true,
            },
          },
        },
        skip: parseInt(skip),
        take: parseInt(limit),
        orderBy: { createdAt: 'desc' },
      }),
      prisma.generatedApps.count({ where }),
    ]);

    const paginationMeta = ResponseUtils.paginationMeta({
      currentPage: parseInt(page),
      pageSize: parseInt(limit),
      totalCount: total,
    });

    return ResponseUtils.sendSuccess(res, {
      data: apps,
      meta: paginationMeta,
      message: 'Apps retrieved successfully',
      traceId,
    });
  } catch (error) {
    console.error('Get apps error:', error);
    return ResponseUtils.handleControllerError(error, res, 'getAllApps', traceId);
  }
};

export const getAppById = async (req, res) => {
  const traceId = req.headers['x-trace-id'] || null;

  try {
    const { id } = req.params;
    console.log('getAppById called with id:', id);

    const app = await prisma.generatedApps.findUnique({
      where: { id: parseInt(id) },
      include: {
        createdBy: {
          select: {
            id: true,
            username: true,
            firstName: true,
            lastName: true,
          },
        },
        managedBy: {
          select: {
            id: true,
            username: true,
            firstName: true,
            lastName: true,
          },
        },
        organization: true,
        appBranding: true,
        appAdminSettings: true,
        appModules: true,
        appFiles: true,
        customColors: {
          where: { isActive: true },
          orderBy: { colorKey: 'asc' },
        },
        appNotifications: {
          where: { isRead: false },
          orderBy: { createdAt: 'desc' },
          take: 5,
        },
        appDeployments: {
          orderBy: { createdAt: 'desc' },
          take: 5,
        },
      },
    });

    if (!app) {
      return ResponseUtils.sendError(res, {
        statusCode: 404,
        code: 'NOT_FOUND',
        message: 'App not found',
        hint: 'Please verify the app ID and try again',
        traceId,
      });
    }

    return ResponseUtils.sendSuccess(res, {
      data: app,
      message: 'App retrieved successfully',
      traceId,
    });
  } catch (error) {
    console.error('Get app error:', error);
    return ResponseUtils.handleControllerError(error, res, 'getAppById', traceId);
  }
};

export const updateApp = async (req, res) => {
  try {
    const { id } = req.params;
    const updateData = req.body;

    // Check if app exists
    const existingApp = await prisma.generatedApps.findUnique({
      where: { id: parseInt(id) },
    });

    if (!existingApp) {
      return res.status(404).json({
        success: false,
        message: 'App not found',
      });
    }

    // Check permissions
    if (
      req.user?.role !== 'SUPER_ADMIN' &&
      existingApp.createdById !== (req.user?.userId || 1) &&
      existingApp.managedById !== (req.user?.userId || 1)
    ) {
      return res.status(403).json({
        success: false,
        message: 'You do not have permission to update this app',
      });
    }

    // Update app
    const updatedApp = await prisma.generatedApps.update({
      where: { id: parseInt(id) },
      data: updateData,
    });

    // Log activity
    await prisma.appAuditLogs.create({
      data: {
        appId: updatedApp.id,
        userId: req.user?.userId || 1,
        action: 'UPDATE',
        resource: 'apps',
        resourceId: updatedApp.id,
        details: { updatedFields: Object.keys(updateData) },
        ipAddress: req.ip,
      },
    });

    res.json({
      success: true,
      message: 'App updated successfully',
      data: updatedApp,
    });
  } catch (error) {
    console.error('Update app error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error',
    });
  }
};

export const deleteApp = async (req, res) => {
  try {
    const { id } = req.params;

    // Check if app exists
    const app = await prisma.generatedApps.findUnique({
      where: { id: parseInt(id) },
    });

    if (!app) {
      return res.status(404).json({
        success: false,
        message: 'App not found',
      });
    }

    // Check permissions
    if (req.user?.role !== 'SUPER_ADMIN' && app.createdById !== (req.user?.userId || 1)) {
      return res.status(403).json({
        success: false,
        message: 'You do not have permission to delete this app',
      });
    }

    // Soft delete app
    await prisma.generatedApps.update({
      where: { id: parseInt(id) },
      data: {
        deletedAt: new Date(),
        status: 'ARCHIVED',
      },
    });

    // Log activity
    await prisma.appAuditLogs.create({
      data: {
        appId: app.id,
        userId: req.user?.userId || 1,
        action: 'DELETE',
        resource: 'apps',
        resourceId: app.id,
        details: { appName: app.name },
        ipAddress: req.ip,
      },
    });

    res.json({
      success: true,
      message: 'App deleted successfully',
    });
  } catch (error) {
    console.error('Delete app error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error',
    });
  }
};

export const publishApp = async (req, res) => {
  try {
    const { id } = req.params;

    const app = await prisma.generatedApps.findUnique({
      where: { id: parseInt(id) },
    });

    if (!app) {
      return res.status(404).json({
        success: false,
        message: 'App not found',
      });
    }

    // Update app status
    await prisma.generatedApps.update({
      where: { id: parseInt(id) },
      data: {
        status: 'ACTIVE',
        isPublished: true,
        publishedAt: new Date(),
      },
    });

    // Log activity
    await prisma.appAuditLogs.create({
      data: {
        appId: app.id,
        userId: req.user?.userId || 1,
        action: 'PUBLISH',
        resource: 'apps',
        resourceId: app.id,
        details: { appName: app.name },
        ipAddress: req.ip,
      },
    });

    res.json({
      success: true,
      message: 'App published successfully',
    });
  } catch (error) {
    console.error('Publish app error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error',
    });
  }
};

export const unpublishApp = async (req, res) => {
  try {
    const { id } = req.params;

    const app = await prisma.generatedApps.findUnique({
      where: { id: parseInt(id) },
    });

    if (!app) {
      return res.status(404).json({
        success: false,
        message: 'App not found',
      });
    }

    // Update app status
    await prisma.generatedApps.update({
      where: { id: parseInt(id) },
      data: {
        status: 'INACTIVE',
        isPublished: false,
        publishedAt: null,
      },
    });

    // Log activity
    await prisma.appAuditLogs.create({
      data: {
        appId: app.id,
        userId: req.user?.userId || 1,
        action: 'UNPUBLISH',
        resource: 'apps',
        resourceId: app.id,
        details: { appName: app.name },
        ipAddress: req.ip,
      },
    });

    res.json({
      success: true,
      message: 'App unpublished successfully',
    });
  } catch (error) {
    console.error('Unpublish app error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error',
    });
  }
};

// =====================================
// APP MODULES MANAGEMENT
// =====================================

export const updateAppModules = async (req, res) => {
  try {
    const { id } = req.params;
    const { modules } = req.body;

    // Check if app exists
    const app = await prisma.generatedApps.findUnique({
      where: { id: parseInt(id) },
    });

    if (!app) {
      return res.status(404).json({
        success: false,
        message: 'App not found',
      });
    }

    // Update modules
    await prisma.$transaction(async prisma => {
      // Delete existing modules
      await prisma.appEnabledModules.deleteMany({
        where: { appId: parseInt(id) },
      });

      // Create new modules
      if (modules && modules.length > 0) {
        // Remove duplicates based on moduleKey to prevent unique constraint violations
        const uniqueModules = modules.filter(
          (module, index, self) => index === self.findIndex(m => m.key === module.key)
        );

        // Use createMany with skipDuplicates for safety
        await prisma.appEnabledModules.createMany({
          data: uniqueModules.map(module => ({
            appId: parseInt(id),
            moduleKey: module.key,
            moduleName: module.name,
            isEnabled: module.isEnabled !== undefined ? module.isEnabled : true,
            config: module.config || {},
          })),
          skipDuplicates: true, // Skip if (appId, moduleKey) already exists
        });
      }
    });

    // Log activity
    await prisma.appAuditLogs.create({
      data: {
        appId: app.id,
        userId: req.user?.userId || 1,
        action: 'UPDATE',
        resource: 'app_modules',
        resourceId: app.id,
        details: { modulesCount: modules?.length || 0 },
        ipAddress: req.ip,
      },
    });

    res.json({
      success: true,
      message: 'App modules updated successfully',
    });
  } catch (error) {
    console.error('Update app modules error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error',
    });
  }
};

// =====================================
// APP BRANDING MANAGEMENT
// =====================================

// =====================================
// CUSTOM COLORS MANAGEMENT
// =====================================

export const getAppCustomColors = async (req, res) => {
  try {
    const { id } = req.params;

    // Check if app exists
    const app = await prisma.generatedApps.findUnique({
      where: { id: parseInt(id) },
    });

    if (!app) {
      return res.status(404).json({
        success: false,
        message: 'App not found',
      });
    }

    // Get custom colors
    const customColors = await prisma.appCustomColors.findMany({
      where: {
        appId: parseInt(id),
        isActive: true,
      },
      orderBy: { colorKey: 'asc' },
    });

    res.json({
      success: true,
      data: customColors,
    });
  } catch (error) {
    console.error('Get app custom colors error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error',
    });
  }
};

export const updateAppCustomColors = async (req, res) => {
  try {
    const { id } = req.params;
    const { colors } = req.body; // Array of { colorKey, colorValue, colorName }

    // Check if app exists
    const app = await prisma.generatedApps.findUnique({
      where: { id: parseInt(id) },
    });

    if (!app) {
      return res.status(404).json({
        success: false,
        message: 'App not found',
      });
    }

    // Update colors in transaction
    await prisma.$transaction(async prisma => {
      // Delete existing colors
      await prisma.appCustomColors.deleteMany({
        where: { appId: parseInt(id) },
      });

      // Create new colors
      if (colors && colors.length > 0) {
        await Promise.all(
          colors.map(color =>
            prisma.appCustomColors.create({
              data: {
                appId: parseInt(id),
                colorKey: color.colorKey,
                colorValue: color.colorValue,
                colorName: color.colorName || `${color.colorKey} Color`,
                isActive: true,
              },
            })
          )
        );
      }
    });

    // Log activity
    await prisma.appAuditLogs.create({
      data: {
        appId: app.id,
        userId: req.user?.userId || 1,
        action: 'UPDATE',
        resource: 'app_custom_colors',
        resourceId: app.id,
        details: { colorsCount: colors?.length || 0 },
        ipAddress: req.ip,
      },
    });

    res.json({
      success: true,
      message: 'Custom colors updated successfully',
    });
  } catch (error) {
    console.error('Update app custom colors error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error',
    });
  }
};

export const updateAppBranding = async (req, res) => {
  try {
    const { id } = req.params;
    const brandingData = req.body;

    // Check if app exists
    const app = await prisma.generatedApps.findUnique({
      where: { id: parseInt(id) },
    });

    if (!app) {
      return res.status(404).json({
        success: false,
        message: 'App not found',
      });
    }

    // Update or create branding settings
    await prisma.appBrandingSettings.upsert({
      where: { appId: parseInt(id) },
      update: brandingData,
      create: {
        appId: parseInt(id),
        ...brandingData,
      },
    });

    // Handle custom colors update
    const customColors = [];

    // Map custom color fields to color keys
    const colorMappings = {
      customPrimaryColor: 'customPrimary',
      customSecondaryColor: 'customSecondary',
      customTextPrimaryColor: 'customTextPrimary',
      customTextSecondaryColor: 'customTextSecondary',
      customBackgroundColor: 'customBackground',
      customBorderColor: 'customBorder',
      customShadowColor: 'customShadow',
      customIconColor: 'customIcon',
      customGradientColor: 'customGradient',
    };

    // Extract custom colors from request body
    Object.entries(colorMappings).forEach(([fieldName, colorKey]) => {
      if (req.body[fieldName]) {
        customColors.push({
          colorKey,
          colorValue: req.body[fieldName],
          colorName: `${colorKey.charAt(0).toUpperCase() + colorKey.slice(1)} Color`,
        });
      }
    });

    // Update custom colors in database
    if (customColors.length > 0) {
      await Promise.all(
        customColors.map(async color => {
          await prisma.appCustomColors.upsert({
            where: {
              appId_colorKey: {
                appId: parseInt(id),
                colorKey: color.colorKey,
              },
            },
            update: {
              colorValue: color.colorValue,
              colorName: color.colorName,
              isActive: true,
              updatedAt: new Date(),
            },
            create: {
              appId: parseInt(id),
              colorKey: color.colorKey,
              colorValue: color.colorValue,
              colorName: color.colorName,
              isActive: true,
            },
          });
        })
      );
    }

    // Log activity
    await prisma.appAuditLogs.create({
      data: {
        appId: app.id,
        userId: req.user?.userId || 1,
        action: 'UPDATE',
        resource: 'app_branding',
        resourceId: app.id,
        details: {
          updatedFields: Object.keys(brandingData),
          customColorsCount: customColors.length,
        },
        ipAddress: req.ip,
      },
    });

    res.json({
      success: true,
      message: 'App branding updated successfully',
    });
  } catch (error) {
    console.error('Update app branding error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error',
    });
  }
};

// =====================================
// SUPER ADMIN DASHBOARD ENDPOINTS
// =====================================

export const getSuperAdminDashboardStats = async (req, res) => {
  try {
    // Get total sub-apps count from generated_apps table
    const totalSubApps = await prisma.generatedApps.count({
      where: {
        deletedAt: null, // Exclude soft-deleted apps
      },
    });

    // Get sub-apps created this month
    const currentDate = new Date();
    const firstDayOfMonth = new Date(currentDate.getFullYear(), currentDate.getMonth(), 1);
    const subAppsThisMonth = await prisma.generatedApps.count({
      where: {
        createdAt: {
          gte: firstDayOfMonth,
        },
        deletedAt: null, // Exclude soft-deleted apps
      },
    });

    // Get sub-apps created last month for comparison
    const firstDayLastMonth = new Date(currentDate.getFullYear(), currentDate.getMonth() - 1, 1);
    const lastDayLastMonth = new Date(currentDate.getFullYear(), currentDate.getMonth(), 0);
    const subAppsLastMonth = await prisma.generatedApps.count({
      where: {
        createdAt: {
          gte: firstDayLastMonth,
          lte: lastDayLastMonth,
        },
        deletedAt: null, // Exclude soft-deleted apps
      },
    });

    // Calculate percentage change
    const percentageChange =
      subAppsLastMonth > 0 ? ((subAppsThisMonth - subAppsLastMonth) / subAppsLastMonth) * 100 : 0;

    // Get all apps with metrics_api_url configured
    const appsWithMetrics = await prisma.generatedApps.findMany({
      where: {
        metrics_api_url: {
          not: null,
        },
        deletedAt: null,
      },
      select: {
        id: true,
        name: true,
        subdomain: true,
        metrics_api_url: true,
        metrics_api_key: true,
      },
    });

    // Aggregate metrics from all sub-apps
    let aggregatedActiveUsers = {
      current: 0,
      last_month: 0,
      difference: 0,
      percentage_change: 0,
    };
    let aggregatedDailyLoginCount = {
      current: 0,
      last_month: 0,
      difference: 0,
      percentage_change: 0,
    };
    let aggregatedActiveTickets = {
      current: 0,
      last_month: 0,
      difference: 0,
      percentage_change: 0,
    };

    if (appsWithMetrics.length > 0) {
      // Fetch metrics from all sub-apps in parallel
      const metricsPromises = appsWithMetrics.map(async app => {
        try {
          const metrics = await ExternalMetricsService.fetchMetricsData(app);
          return metrics;
        } catch (error) {
          console.error(`Error fetching metrics for app ${app.id} (${app.name}):`, error.message);
          return null;
        }
      });

      const metricsResults = await Promise.allSettled(metricsPromises);

      // Aggregate the metrics
      metricsResults.forEach(result => {
        if (result.status === 'fulfilled' && result.value) {
          const metrics = result.value;

          // Aggregate active_users
          if (metrics.active_users) {
            aggregatedActiveUsers.current += metrics.active_users.current || 0;
            aggregatedActiveUsers.last_month += metrics.active_users.last_month || 0;
          }

          // Aggregate daily_login_count
          if (metrics.daily_login_count) {
            aggregatedDailyLoginCount.current += metrics.daily_login_count.current || 0;
            aggregatedDailyLoginCount.last_month += metrics.daily_login_count.last_month || 0;
          }

          // Aggregate active_tickets
          if (metrics.active_tickets) {
            aggregatedActiveTickets.current += metrics.active_tickets.current || 0;
            aggregatedActiveTickets.last_month += metrics.active_tickets.last_month || 0;
          }
        }
      });

      // Calculate differences and percentage changes for aggregated data
      aggregatedActiveUsers.difference =
        aggregatedActiveUsers.current - aggregatedActiveUsers.last_month;
      aggregatedActiveUsers.percentage_change =
        aggregatedActiveUsers.last_month > 0
          ? parseFloat(
              ((aggregatedActiveUsers.difference / aggregatedActiveUsers.last_month) * 100).toFixed(
                1
              )
            )
          : aggregatedActiveUsers.current > 0
            ? 100
            : 0;

      aggregatedDailyLoginCount.difference =
        aggregatedDailyLoginCount.current - aggregatedDailyLoginCount.last_month;
      aggregatedDailyLoginCount.percentage_change =
        aggregatedDailyLoginCount.last_month > 0
          ? parseFloat(
              (
                (aggregatedDailyLoginCount.difference / aggregatedDailyLoginCount.last_month) *
                100
              ).toFixed(1)
            )
          : aggregatedDailyLoginCount.current > 0
            ? 100
            : 0;

      aggregatedActiveTickets.difference =
        aggregatedActiveTickets.current - aggregatedActiveTickets.last_month;
      aggregatedActiveTickets.percentage_change =
        aggregatedActiveTickets.last_month > 0
          ? parseFloat(
              (
                (aggregatedActiveTickets.difference / aggregatedActiveTickets.last_month) *
                100
              ).toFixed(1)
            )
          : aggregatedActiveTickets.current > 0
            ? 100
            : 0;
    }

    // Get issues count (apps with inactive or suspended status)
    const issuesCount = await prisma.generatedApps.count({
      where: {
        OR: [{ status: 'INACTIVE' }, { status: 'SUSPENDED' }],
      },
    });

    // Get recent apps for the dashboard with pagination support
    const { page = 1, limit = 6 } = req.query;
    const skip = (parseInt(page) - 1) * parseInt(limit);

    // Get total count for pagination
    const totalApps = await prisma.generatedApps.count();

    const recentApps = await prisma.generatedApps.findMany({
      take: parseInt(limit),
      skip: skip,
      include: {
        createdBy: {
          select: {
            firstName: true,
            lastName: true,
          },
        },
        appBranding: {
          select: {
            companyName: true,
            appLogo: true,
          },
        },
        appModules: {
          where: { isEnabled: true },
          select: {
            moduleKey: true,
            moduleName: true,
          },
        },
      },
      orderBy: {
        createdAt: 'desc',
      },
    });

    // Get daily login trends data (grouped by app)
    const dailyLoginTrends = await prisma.generatedApps.groupBy({
      by: ['name'],
      _count: {
        id: true,
      },
      orderBy: {
        _count: {
          id: 'desc',
        },
      },
      take: 5,
    });

    // Transform daily login trends for pie chart
    const dailyLoginTrendsData = dailyLoginTrends.map(app => ({
      name: app.name,
      value: app._count.id * 10, // Multiply by 10 for better visualization
    }));

    // Transform app usage data for bar chart
    const appUsageData = {
      xAxisData: dailyLoginTrends.map(app => app.name),
      seriesData: [
        {
          name: 'Active Users',
          data: dailyLoginTrends.map(app => app._count.id * 25), // Estimate active users
        },
        {
          name: 'Sessions',
          data: dailyLoginTrends.map(app => app._count.id * 35), // Estimate sessions
        },
      ],
    };

    res.json({
      success: true,
      data: {
        kpiCards: {
          totalSubApps: {
            value: totalSubApps.toString(),
            thisMonth: subAppsThisMonth,
            percentageChange: percentageChange.toFixed(1),
          },
          activeUsers: aggregatedActiveUsers,
          dailyLogins: aggregatedDailyLoginCount,
          issues: aggregatedActiveTickets,
        },
        charts: {
          dailyLoginTrends: dailyLoginTrendsData,
          appUsageDistribution: appUsageData,
        },
        recentApps: recentApps.map(app => ({
          appIcon: app.appBranding?.appLogo || '/images/default-app-icon.png',
          appName: app.name,
          appId: app.id.toString(),
          subdomain: app.subdomain,
          health: app.status === 'ACTIVE' ? 'Live' : 'Offline',
          status: app.status,
          created: app.createdAt.toLocaleDateString(),
          updated: app.updatedAt.toLocaleDateString(),
          company: app.appBranding?.companyName || 'Unknown Company',
          website: app.appBranding?.companyWebsite || 'N/A',
          category: app.category,
          modules: app.appModules.map(module => ({
            name: module.moduleName,
            icon: `/icons/${module.moduleKey}.svg`,
          })),
          connectedApis: [
            { name: 'Payment Gateway', status: 'connected' },
            {
              name: 'Inventory System',
              status: app.status === 'ACTIVE' ? 'connected' : 'error',
            },
            { name: 'Analytics API', status: 'connected' },
          ],
          meters: {
            total: Math.floor(Math.random() * 2000) + 500,
            active: Math.floor(Math.random() * 1800) + 400,
            inactive: Math.floor(Math.random() * 200) + 50,
          },
          tickets: {
            count: Math.floor(Math.random() * 20) + 1,
            icon: '/icons/tickets.svg',
          },
        })),
        pagination: {
          currentPage: parseInt(page),
          totalPages: Math.ceil(totalApps / parseInt(limit)),
          totalApps: totalApps,
          appsPerPage: parseInt(limit),
        },
      },
    });
  } catch (error) {
    console.error('Get SuperAdmin dashboard stats error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error',
    });
  }
};
// =====================================
// PROJECT CONFIGURATION MANAGEMENT
// =====================================

export const getProjectConfiguration = async (req, res) => {
  try {
    // Get project configuration data from project_config table
    const projectConfigs = await prisma.projectConfig.findMany({
      select: {
        id: true,
        values: true,
      },
      orderBy: {
        id: 'asc',
      },
    });

    // Transform the data to return dropdown options directly
    const dropdownOptions = {};

    projectConfigs.forEach(config => {
      const values = config.values;
      if (values.dropdownType && values.options) {
        dropdownOptions[values.dropdownType] = values.options;
      }
    });

    res.json({
      success: true,
      data: dropdownOptions,
    });
  } catch (error) {
    console.error('Error fetching project configuration:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch project configuration',
    });
  }
};

// =====================================
// APP STATUS TOGGLE MANAGEMENT
// =====================================

export const toggleAppStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (!status) return res.status(400).json({ success: false, message: 'Status is required' });

    // Update only the status field to avoid category field issues
    const updatedApp = await prisma.generatedApps.update({
      where: { id: parseInt(id) },
      data: { status },
      select: {
        id: true,
        name: true,
        status: true,
        folderPath: true,
        processName: true,
      },
    });

    // Apply server-level toggle safely if fields exist
    if (updatedApp.folderPath && updatedApp.processName) {
      const isActive = status === 'ACTIVE';
      try {
        await toggleSubAppStatus(updatedApp.folderPath, updatedApp.processName, isActive);
      } catch (toggleError) {
        console.error('Warning: Failed to toggle sub-app process:', toggleError.message);
        // Don't fail the entire request if process toggle fails
      }
    } else {
      console.log('ℹ️ No folder path or process name available, skipping process management');
    }

    res.json({
      success: true,
      message: 'App status updated successfully',
      data: { id: updatedApp.id, name: updatedApp.name, status: updatedApp.status },
    });
  } catch (error) {
    console.error('Toggle app status error:', error);
    res.status(500).json({ success: false, message: 'Failed to update app status' });
  }
};

// =====================================
// GET SUB-APPS DATA (ALL OR BY ID)
// =====================================

export const getSubAppsData = async (req, res) => {
  const traceId = req.headers['x-trace-id'] || null;

  try {
    const { id } = req.params;

    // If ID is provided, get single app data
    if (id) {
      const app = await AppDB.getSubAppDataById(id);

      if (!app) {
        return ResponseUtils.sendError(res, {
          statusCode: 404,
          code: 'NOT_FOUND',
          message: 'Sub-app not found',
          hint: 'Please verify the sub-app ID and try again',
          traceId,
        });
      }

      // Transform app data using service (business logic layer)
      // Service will fetch external metrics if configured
      const appData = await SubAppDataService.transformAppToSubAppData(app);

      return ResponseUtils.sendSuccess(res, {
        data: appData,
        message: 'Sub-app data retrieved successfully',
        traceId,
      });
    }

    // Otherwise, get all apps data
    const apps = await AppDB.getAllSubAppsData();

    if (apps.length === 0) {
      return ResponseUtils.sendSuccess(res, {
        data: [],
        message: 'No sub-apps found',
        traceId,
      });
    }

    // Transform apps data using service (business logic layer)
    // Service will fetch external metrics for all apps in parallel
    const appsData = await SubAppDataService.transformAppsToSubAppsData(apps);

    return ResponseUtils.sendSuccess(res, {
      data: appsData,
      message: 'Sub-apps data retrieved successfully',
      traceId,
    });
  } catch (error) {
    console.error('Get sub-apps data error:', error);
    return ResponseUtils.handleControllerError(error, res, 'getSubAppsData', traceId);
  }
};

// =====================================
// APP USAGE ENDPOINT
// =====================================

export const getAppUsage = async (req, res) => {
  const traceId = req.headers['x-trace-id'] || null;

  try {
    // Get all apps
    const apps = await prisma.generatedApps.findMany({
      where: {
        deletedAt: null, // Only get non-deleted apps
      },
      select: {
        id: true,
        name: true,
        subdomain: true,
      },
      orderBy: {
        name: 'asc',
      },
    });

    if (apps.length === 0) {
      return ResponseUtils.sendSuccess(res, {
        data: {
          xAxisData: [],
          seriesData: [
            {
              name: 'Mobile',
              data: [],
            },
            {
              name: 'Tablet',
              data: [],
            },
            {
              name: 'App',
              data: [],
            },
          ],
        },
        message: 'No apps found',
        traceId,
      });
    }

    // Generate usage data for all apps in a single pass
    // Replace this with actual database queries if you have device tracking per app
    const { xAxisData, mobileData, tabletData, appData } = apps.reduce(
      (acc, app) => {
        const normalized = ((app.id * 9301 + 49297) % 10000) / 10000;
        const baseUsage = 50 + Math.floor(normalized * 200);

        acc.xAxisData.push(app.name);
        acc.mobileData.push(Math.floor(baseUsage * (0.5 + normalized * 0.3)));
        acc.tabletData.push(Math.floor(baseUsage * (0.1 + (1 - normalized) * 0.2)));
        acc.appData.push(Math.floor(baseUsage * (0.2 + normalized * 0.1)));

        return acc;
      },
      { xAxisData: [], mobileData: [], tabletData: [], appData: [] }
    );

    // Return data in the format expected by frontend
    return ResponseUtils.sendSuccess(res, {
      data: {
        xAxisData,
        seriesData: [
          {
            name: 'Mobile',
            data: mobileData,
          },
          {
            name: 'Tablet',
            data: tabletData,
          },
          {
            name: 'App',
            data: appData,
          },
        ],
      },
      message: 'App usage data retrieved successfully',
      traceId,
    });
  } catch (error) {
    console.error('Get app usage error:', error);
    return ResponseUtils.handleControllerError(error, res, 'getAppUsage', traceId);
  }
};
