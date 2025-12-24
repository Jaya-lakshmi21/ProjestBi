import swaggerJsdoc from 'swagger-jsdoc';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Get the project root directory (one level up from config)
const projectRoot = join(__dirname, '..');

// Get the server port dynamically (matches server.js configuration)
// This function ensures we read PORT after dotenv.config() has been called
function getServerPort() {
  return parseInt(process.env.PORT) || 3000;
}

// Get NODE_ENV dynamically (read after dotenv loads)
function getNodeEnv() {
  return process.env.NODE_ENV || 'development';
}

// Build server URL based on NODE_ENV
// Production: uses production URL, otherwise uses localhost with PORT
// This function is called when generating the spec, ensuring PORT and NODE_ENV are read after dotenv loads
function getServerUrl() {
  const nodeEnv = getNodeEnv();
  const port = getServerPort();
  
  if (nodeEnv === 'production') {
    // Production URL - you can customize this if needed
    return 'https://api.bestinfra.app';
  }
  
  // Development/Staging: use localhost with the configured PORT
  return `http://localhost:${port}`;
}

// Build servers array with environment-appropriate default
// The first server in the array becomes the default in Swagger UI
// This function is called when generating the spec, ensuring PORT is read after dotenv loads
function getServers() {
  const serverUrl = getServerUrl();
  const nodeEnv = getNodeEnv();
  
  return [
    {
      url: serverUrl,
      description: nodeEnv === 'production' 
        ? 'Production server' 
        : `${nodeEnv.charAt(0).toUpperCase() + nodeEnv.slice(1)} server (localhost)`,
    },
  ];
}

// Create options function that generates spec with current PORT value
function getSwaggerOptions() {
  return {
    definition: {
      openapi: '3.0.0',
      info: {
        title: 'Admin Module Backend API',
        version: '1.0.0',
        description: 'API documentation for Admin Module Backend - Main admin management system for app generation and user management',
        contact: {
          name: 'API Support',
          email: 'support@bestinfra.app',
        },
        license: {
          name: 'MIT',
          url: 'https://opensource.org/licenses/MIT',
        },
      },
      servers: getServers(),
    components: {
      securitySchemes: {
        bearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
          description: 'JWT token obtained from authentication endpoint',
        },
      },
      schemas: {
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
      },
      responses: {
        BadRequest: {
          description: 'Bad request - Invalid input data',
          content: {
            'application/json': {
              schema: {
                $ref: '#/components/schemas/Error',
              },
            },
          },
        },
        UnauthorizedError: {
          description: 'Unauthorized - Invalid or missing authentication token',
          content: {
            'application/json': {
              schema: {
                $ref: '#/components/schemas/Error',
              },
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
        description: 'User authentication and authorization endpoints',
      },
      {
        name: 'Apps',
        description: 'Application management and generation endpoints',
      },
      {
        name: 'Email',
        description: 'Email service endpoints',
      },
    ],
  },
    apis: [
      join(projectRoot, 'routes/*.js'),
      join(projectRoot, 'server.js'),
    ],
  };
}

// Export a function that generates the spec when called
// This ensures PORT is read after dotenv.config() has been called
export function getSwaggerSpec() {
  return swaggerJsdoc(getSwaggerOptions());
}

// For backward compatibility, also export a default that generates on first access
// But this will use the PORT value at the time of first access
let cachedSpec = null;
export default function getCachedSwaggerSpec() {
  if (!cachedSpec) {
    cachedSpec = swaggerJsdoc(getSwaggerOptions());
  }
  return cachedSpec;
}

