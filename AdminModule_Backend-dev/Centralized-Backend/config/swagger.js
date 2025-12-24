import swaggerJsdoc from 'swagger-jsdoc';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { readdirSync } from 'fs';
import prisma from './prisma.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Get all route files dynamically
const routesDir = join(__dirname, '../routes');
const routeFiles = readdirSync(routesDir)
  .filter(file => file.endsWith('.js'))
  .map(file => join(routesDir, file));

/**
 * Get Swagger server configuration based on environment
 * Only uses PORT and NODE_ENV from .env file
 * @returns {Array} Array of server objects for Swagger
 */
const getSwaggerServers = () => {
  const isProduction = process.env.NODE_ENV === 'production';
  const port = process.env.PORT || 1326;
  const protocol = isProduction ? 'https' : 'http';
  
  if (isProduction) {
    // Production: Use production domain (you can hardcode or use a default)
    // Since you can't add PRODUCTION_API_URL, we'll use a default production URL
    return [{
      url: 'https://api.bestinfra.app',
      description: 'Production server',
    }];
  }
  
  // Development: Use localhost with PORT from .env
  const portStr = String(port);
  const devUrl = portStr === '80' || portStr === '443' 
    ? `${protocol}://localhost`
    : `${protocol}://localhost:${portStr}`;
  
  return [{
    url: devUrl,
    description: 'Development server (localhost)',
  }];
};

const options = {
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'Centralized Backend API',
      version: '1.0.0',
      description: 'API documentation for Centralized Backend - Multi-tenant infrastructure management system',
      contact: {
        name: 'API Support',
        email: 'support@bestinfra.app',
      },
      license: {
        name: 'MIT',
        url: 'https://opensource.org/licenses/MIT',
      },
    },
    servers: getSwaggerServers(),
    components: {
      securitySchemes: {
        bearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
          description: 'JWT token obtained from authentication endpoint',
        },
        cookieAuth: {
          type: 'apiKey',
          in: 'cookie',
          name: 'userDetails',
          description: 'User details stored in cookie after authentication',
        },
      },
      schemas: {
        // Canonical Success Response (ResponseUtils format)
        CanonicalSuccess: {
          type: 'object',
          properties: {
            status: {
              type: 'string',
              enum: ['success'],
              example: 'success',
            },
            timestamp: {
              type: 'string',
              format: 'date-time',
              example: '2024-01-17T10:30:00.000Z',
            },
            traceId: {
              type: 'string',
              format: 'uuid',
              example: '123e4567-e89b-12d3-a456-426614174000',
            },
            message: {
              type: 'string',
              example: 'Operation successful',
            },
            meta: {
              type: 'object',
              description: 'Metadata (pagination, filters, etc.)',
              additionalProperties: true,
            },
            data: {
              type: 'object',
              description: 'Response data',
              additionalProperties: true,
            },
          },
          required: ['status', 'timestamp', 'traceId', 'message', 'data'],
        },
        // Canonical Error Response (ResponseUtils format)
        CanonicalError: {
          type: 'object',
          properties: {
            status: {
              type: 'string',
              enum: ['error'],
              example: 'error',
            },
            timestamp: {
              type: 'string',
              format: 'date-time',
              example: '2024-01-17T10:30:00.000Z',
            },
            traceId: {
              type: 'string',
              format: 'uuid',
              example: '123e4567-e89b-12d3-a456-426614174000',
            },
            error: {
              type: 'object',
              properties: {
                code: {
                  type: 'string',
                  example: 'INTERNAL_SERVER_ERROR',
                  description: 'Error code (e.g., NOT_FOUND, VALIDATION_ERROR, UNAUTHORIZED)',
                },
                message: {
                  type: 'string',
                  example: 'An error occurred',
                },
                details: {
              type: 'string',
                  nullable: true,
              example: 'Detailed error information',
            },
                docsUrl: {
                  type: 'string',
                  nullable: true,
                  format: 'uri',
                  example: 'https://docs.example.com/errors/INTERNAL_SERVER_ERROR',
                },
                hint: {
                  type: 'string',
                  nullable: true,
                  example: 'Please try again later or contact support',
                },
                fieldErrors: {
                  type: 'array',
                  items: {
                    type: 'object',
                  },
                  description: 'Field-specific validation errors',
                },
                meta: {
                  type: 'object',
                  additionalProperties: true,
                  description: 'Error metadata (rate limits, retry info, etc.)',
                },
              },
              required: ['code', 'message'],
            },
          },
          required: ['status', 'timestamp', 'traceId', 'error'],
        },
        // Legacy Success Response (for backward compatibility - old format)
        Success: {
          type: 'object',
          properties: {
            success: {
              type: 'boolean',
              example: true,
            },
            message: {
              type: 'string',
              example: 'Operation successful',
            },
            data: {
              type: 'object',
            },
          },
        },
        // Legacy Error Response (for backward compatibility - old format)
        Error: {
          type: 'object',
          properties: {
            success: {
              type: 'boolean',
              example: false,
            },
            message: {
              type: 'string',
              example: 'Error message',
            },
            error: {
              type: 'string',
              example: 'Detailed error information',
            },
          },
        },
      },
    },
    tags: [
      {
        name: 'Health',
        description: 'Health check endpoints',
      },
      {
        name: 'Authentication',
        description: 'Sub-app authentication endpoints',
      },
      {
        name: 'Dashboard',
        description: 'Dashboard and analytics endpoints',
      },
      {
        name: 'Consumers',
        description: 'Consumer management endpoints',
      },
      {
        name: 'Assets',
        description: 'Asset management endpoints',
      },
      {
        name: 'DTRs',
        description: 'Distribution Transformer management endpoints',
      },
      {
        name: 'Users',
        description: 'User management endpoints',
      },
      {
        name: 'Roles',
        description: 'Role and permission management endpoints',
      },
      {
        name: 'Meters',
        description: 'Meter management endpoints',
      },
      {
        name: 'Billing',
        description: 'Billing and payment endpoints',
      },
      {
        name: 'Prepaid Billing',
        description: 'Prepaid billing endpoints',
      },
      {
        name: 'Tickets',
        description: 'Support ticket management endpoints',
      },
      {
        name: 'Notifications',
        description: 'Notification endpoints',
      },
      {
        name: 'Config',
        description: 'Configuration management endpoints',
      },
      {
        name: 'Tenants',
        description: 'Tenant management endpoints',
      },
      {
        name: 'LS Data',
        description: 'Line Section data endpoints',
      },
      {
        name: 'Alerts',
        description: 'Alert management endpoints',
      },
      {
        name: 'Audit Logs',
        description: 'Audit log endpoints',
      },
      {
        name: 'Redis',
        description: 'Redis cache management endpoints',
      },
      {
        name: 'Logging',
        description: 'Logging and monitoring endpoints',
      },
      {
        name: 'System',
        description: 'System statistics and monitoring endpoints',
      },
      {
        name: 'Archive',
        description: 'Data archiving and cleanup endpoints',
      },
    ],
  },
  apis: [
    ...routeFiles,
    join(__dirname, '../server.js'),
  ],
};

// Generate initial spec
const swaggerSpec = swaggerJsdoc(options);

// Extract tags that are actually used in paths
const usedTags = new Set();
Object.values(swaggerSpec.paths || {}).forEach(pathMethods => {
  Object.values(pathMethods).forEach(operation => {
    if (operation.tags && Array.isArray(operation.tags)) {
      operation.tags.forEach(tag => usedTags.add(tag));
    }
  });
});

// Filter tags to only include those with endpoints, preserving descriptions
const tagDescriptions = {};
options.definition.tags.forEach(tag => {
  tagDescriptions[tag.name] = tag.description;
});

swaggerSpec.tags = Array.from(usedTags)
  .sort()
  .map(tagName => ({
    name: tagName,
    description: tagDescriptions[tagName] || `${tagName} endpoints`,
  }));

/**
 * Generate Swagger spec dynamically based on request context
 * @param {Object} req - Express request object (optional)
 * @returns {Promise<Object>} Swagger specification
 */
export const generateSwaggerSpec = async (req = null) => {
  // Get app name from request if available
  let appName = 'Centralized Backend';
  let appDescription = 'API documentation for Centralized Backend - Multi-tenant infrastructure management system';
  
  if (req) {
    try {
      // Try to get appId from request (from JWT token or tenant context)
      const appId = req.user?.appId || req.tenant?.appId || req.tenant?.id;
      
      if (appId) {
        // Fetch app name from database
        const appIdNum = typeof appId === 'string' ? parseInt(appId, 10) : appId;
        if (!isNaN(appIdNum) && appIdNum > 0) {
          const app = await prisma.generatedApps.findUnique({
            where: { id: appIdNum },
            select: { name: true, description: true },
          });
        
          if (app) {
            appName = app.name;
            appDescription = app.description 
              ? `API documentation for ${app.name} - ${app.description}`
              : `API documentation for ${app.name} - Multi-tenant infrastructure management system`;
          }
        }
      }
    } catch (error) {
      // If error fetching app, use default name
      console.warn('Could not fetch app name for Swagger:', error.message);
    }
  }
  
  // Create dynamic options with app-specific title
  const dynamicOptions = {
    ...options,
    definition: {
      ...options.definition,
      info: {
        ...options.definition.info,
        title: `${appName} API`,
        description: appDescription,
      },
    },
  };
  
  // Generate spec with dynamic title
  const spec = swaggerJsdoc(dynamicOptions);
  
  // Apply dynamic tags filtering
  const usedTags = new Set();
  Object.values(spec.paths || {}).forEach(pathMethods => {
    Object.values(pathMethods).forEach(operation => {
      if (operation.tags && Array.isArray(operation.tags)) {
        operation.tags.forEach(tag => usedTags.add(tag));
      }
    });
  });
  
  const tagDescriptions = {};
  options.definition.tags.forEach(tag => {
    tagDescriptions[tag.name] = tag.description;
  });
  
  spec.tags = Array.from(usedTags)
    .sort()
    .map(tagName => ({
      name: tagName,
      description: tagDescriptions[tagName] || `${tagName} endpoints`,
    }));
  
  return spec;
};

// Export default spec (for backward compatibility - uses default title)
export default swaggerSpec;

