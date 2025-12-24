import prisma from '../config/prisma.js';

class AppDB {
  /**
   * Get all apps with their related data for sub-apps dashboard
   */
  static async getAllSubAppsData() {
    try {
      const apps = await prisma.generatedApps.findMany({
        where: {
          deletedAt: null, // Exclude soft-deleted apps
        },
        select: {
          id: true,
          name: true,
          subdomain: true,
          status: true,
          metrics_api_url: true,
          metrics_api_key: true,
          appBranding: {
            select: {
              appLogo: true,
              companyName: true,
            },
          },
          appModules: {
            where: { isEnabled: true },
            select: {
              moduleName: true,
              moduleKey: true,
            },
          },
          appAuditLogs: {
            select: {
              id: true,
              action: true,
              details: true,
              createdAt: true,
            },
            orderBy: {
              createdAt: 'desc',
            },
            take: 100, // Limit to recent logs for performance
          },
          appDeployments: {
            select: {
              id: true,
              status: true,
              createdAt: true,
            },
            orderBy: {
              createdAt: 'desc',
            },
            take: 1,
          },
        },
        orderBy: {
          createdAt: 'desc',
        },
      });

      return apps;
    } catch (error) {
      console.error('Error getting all sub-apps data:', error);
      throw error;
    }
  }

  /**
   * Get a specific app with its related data by ID
   */
  static async getSubAppDataById(id) {
    try {
      const app = await prisma.generatedApps.findUnique({
        where: {
          id: parseInt(id),
          deletedAt: null, // Exclude soft-deleted apps
        },
        select: {
          id: true,
          name: true,
          subdomain: true,
          status: true,
          metrics_api_url: true,
          metrics_api_key: true,
          appBranding: {
            select: {
              appLogo: true,
              companyName: true,
            },
          },
          appModules: {
            where: { isEnabled: true },
            select: {
              moduleName: true,
              moduleKey: true,
            },
          },
          appAuditLogs: {
            select: {
              id: true,
              action: true,
              details: true,
              createdAt: true,
            },
            orderBy: {
              createdAt: 'desc',
            },
            take: 100, // Limit to recent logs for performance
          },
          appDeployments: {
            select: {
              id: true,
              status: true,
              createdAt: true,
            },
            orderBy: {
              createdAt: 'desc',
            },
            take: 1,
          },
        },
      });

      return app;
    } catch (error) {
      console.error('Error getting sub-app data by ID:', error);
      throw error;
    }
  }

  /**
   * Check database connection
   */
  static async checkConnection() {
    try {
      await prisma.$connect();
      return true;
    } catch (error) {
      console.error('Database connection failed:', error);
      return false;
    }
  }

  /**
   * Disconnect from database
   */
  static async disconnect() {
    try {
      await prisma.$disconnect();
    } catch (error) {
      console.error('Error disconnecting from database:', error);
    }
  }
}

export default AppDB;

