import { z } from 'zod';
import { sanitizeInput, sanitizeEmail, sanitizePhone, sanitizeText } from '../utils/sanitize.js';

// User validation schema with enhanced password validation
export const addUserSchema = z.object({
  username: z
    .string()
    .min(3, 'Username must be at least 3 characters')
    .max(50, 'Username must be less than 50 characters')
    .transform(val => sanitizeText(val)),
  email: z
    .string()
    .email('Invalid email format')
    .transform(val => sanitizeEmail(val)),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters long')
    .max(72, 'Password must be less than 72 characters')
    .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
    .regex(/[a-z]/, 'Password must contain at least one lowercase letter')
    .regex(/[0-9]/, 'Password must contain at least one number')
    .regex(
      /[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/,
      'Password must contain at least one special character'
    ),
  firstName: z
    .string()
    .min(1, 'First name is required')
    .max(100, 'First name must be less than 100 characters')
    .transform(val => sanitizeText(val)),
  lastName: z
    .string()
    .min(0, 'Last name can be empty')
    .max(100, 'Last name must be less than 100 characters')
    .optional()
    .transform(val => (val ? sanitizeText(val) : val)),
  phone: z
    .string()
    .optional()
    .transform(val => (val ? sanitizePhone(val) : val)),
  isActive: z.boolean().optional().default(true),
  roleId: z.number().min(1, 'Role is required'),
  locationId: z.number().min(1, 'Location is required'),
});

// Update user schema (all fields optional except id)
export const updateUserSchema = z.object({
  username: z
    .string()
    .min(3, 'Username must be at least 3 characters')
    .max(50, 'Username must be less than 50 characters')
    .transform(val => sanitizeText(val))
    .optional(),
  email: z
    .string()
    .email('Invalid email format')
    .transform(val => sanitizeEmail(val))
    .optional(),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters long')
    .max(72, 'Password must be less than 72 characters')
    .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
    .regex(/[a-z]/, 'Password must contain at least one lowercase letter')
    .regex(/[0-9]/, 'Password must contain at least one number')
    .regex(
      /[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/,
      'Password must contain at least one special character'
    )
    .optional(),
  firstName: z
    .string()
    .min(1, 'First name is required')
    .max(100, 'First name must be less than 100 characters')
    .transform(val => sanitizeText(val))
    .optional(),
  lastName: z
    .string()
    .max(100, 'Last name must be less than 100 characters')
    .transform(val => (val ? sanitizeText(val) : val))
    .optional(),
  phone: z
    .string()
    .optional()
    .transform(val => (val ? sanitizePhone(val) : val)),
  isActive: z.boolean().optional(),
  roleId: z.number().min(1, 'Role is required').optional(),
  locationId: z.number().min(1, 'Location is required').optional(),
});

// Assign roles validation schema
export const assignRolesSchema = z.object({
  roleId: z.number().min(1, 'Role ID is required'),
});

// Validation middleware with sanitization
export const validateUserData = schema => {
  return (req, res, next) => {
    try {
      // Sanitize entire request body first
      req.body = sanitizeInput(req.body);

      // Validate with Zod (which also applies transforms for additional sanitization)
      const validatedData = schema.parse(req.body);

      // Attach sanitized and validated data
      req.validatedData = validatedData;

      next();
    } catch (error) {
      if (error instanceof z.ZodError) {
        const errors = error.errors.map(err => ({
          field: err.path.join('.'),
          message: err.message,
        }));

        return res.status(400).json({
          success: false,
          message: 'Validation failed',
          errors,
        });
      }

      return res.status(500).json({
        success: false,
        message: 'Validation error',
        error: error.message,
      });
    }
  };
};
