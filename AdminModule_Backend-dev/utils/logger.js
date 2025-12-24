import winston from 'winston';
import path from 'path';
import { fileURLToPath } from 'url';
import { dirname } from 'path';
import fs from 'fs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Create logs directory if it doesn't exist
const logsDir = path.join(__dirname, '..', 'logs');

try {
  if (!fs.existsSync(logsDir)) {
    fs.mkdirSync(logsDir, { recursive: true });
  }
} catch (err) {
  // Silently fail - can't log to console if logger fails
}

// Define log format
const logFormat = winston.format.combine(
    winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
    winston.format.errors({ stack: true }),
    winston.format.splat(),
    winston.format.json()
);

// Determine log level based on environment
const isProduction = process.env.NODE_ENV === 'production';
const logLevel = process.env.LOG_LEVEL || (isProduction ? 'warn' : 'info');

// Create the logger - NO Console transport (files only)
const logger = winston.createLogger({
    level: logLevel,
    format: logFormat,
    defaultMeta: { 
        service: 'admin-module-backend',
        environment: process.env.NODE_ENV || 'development'
    },
    transports: [
        // Write all errors to error.log
        new winston.transports.File({
            filename: path.join(logsDir, 'error.log'),
            level: 'error',
            maxsize: 5242880, // 5MB
            maxFiles: 10,
            tailable: true
        }),
        // Write all warnings to warning.log
        new winston.transports.File({
            filename: path.join(logsDir, 'warning.log'),
            level: 'warn',
            maxsize: 5242880, // 5MB
            maxFiles: 5,
            tailable: true
        })
    ],
    // Handle exceptions
    exceptionHandlers: [
        new winston.transports.File({
            filename: path.join(logsDir, 'exceptions.log'),
            maxsize: 5242880, // 5MB
            maxFiles: 10,
            handleExceptions: true,
            handleRejections: false
        })
    ],
    // Handle rejections
    rejectionHandlers: [
        new winston.transports.File({
            filename: path.join(logsDir, 'rejections.log'),
            maxsize: 5242880, // 5MB
            maxFiles: 10,
            handleRejections: true
        })
    ],
    exitOnError: false
});

// Sensitive fields that should be redacted
const SENSITIVE_FIELDS = ['password', 'token', 'accessToken', 'refreshToken', 'apiKey', 'secret', 'authorization', 'cookie', 'creditCard', 'ssn', 'pin'];

// Sanitize object to remove sensitive data
const sanitizeObject = (obj, depth = 0) => {
    if (depth > 5) return '[Max Depth Reached]';
    if (!obj || typeof obj !== 'object') return obj;
    if (Array.isArray(obj)) return obj.map(item => sanitizeObject(item, depth + 1));
    
    const sanitized = {};
    for (const [key, value] of Object.entries(obj)) {
        const lowerKey = key.toLowerCase();
        if (SENSITIVE_FIELDS.some(field => lowerKey.includes(field))) {
            sanitized[key] = '[REDACTED]';
        } else if (typeof value === 'object' && value !== null) {
            sanitized[key] = sanitizeObject(value, depth + 1);
        } else {
            sanitized[key] = value;
        }
    }
    return sanitized;
};

// Helper methods
logger.logError = (error, context = {}) => {
    const sanitizedContext = sanitizeObject(context);
    logger.error('Application Error', {
        message: error.message,
        stack: error.stack,
        name: error.name,
        code: error.code,
        ...sanitizedContext,
        timestamp: new Date().toISOString()
    });
};

logger.logWarning = (message, context = {}) => {
    const sanitizedContext = sanitizeObject(context);
    logger.warn(message, sanitizedContext);
};

logger.logInfo = (message, context = {}) => {
    const sanitizedContext = sanitizeObject(context);
    logger.info(message, sanitizedContext);
};

logger.logDatabaseError = (error, query = '', params = {}) => {
    const sanitizedParams = sanitizeObject(params);
    logger.error('Database Error', {
        message: error.message,
        stack: error.stack,
        query: query.substring(0, 500),
        params: sanitizedParams,
        code: error.code,
        errno: error.errno
    });
};

logger.logValidationError = (errors, context = {}) => {
    const sanitizedContext = sanitizeObject(context);
    logger.warn('Validation Error', {
        errors,
        ...sanitizedContext
    });
};

export default logger;

