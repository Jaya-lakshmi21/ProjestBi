import { z } from 'zod';
import { sanitizeInput, sanitizeText } from '../utils/sanitize.js';

// Role validation schema
export const addRoleSchema = z.object({
  name: z
    .string()
    .min(2, 'Role name must be at least 2 characters')
    .max(50, 'Role name must be less than 50 characters')
    .regex(/^[a-zA-Z0-9\s]+$/, 'Role name can only contain letters, numbers, and spaces')
    .transform(val => sanitizeText(val)),
  description: z
    .string()
    .optional()
    .transform(val => (val ? sanitizeText(val) : val)),
  isActive: z.boolean().optional().default(true),
  permissionIds: z.array(z.number()).optional(),
});

// Update role schema (all fields optional)
export const updateRoleSchema = z.object({
  name: z
    .string()
    .min(2, 'Role name must be at least 2 characters')
    .max(50, 'Role name must be less than 50 characters')
    .regex(/^[a-zA-Z0-9\s]+$/, 'Role name can only contain letters, numbers, and spaces')
    .transform(val => sanitizeText(val))
    .optional(),
  description: z
    .string()
    .optional()
    .transform(val => (val ? sanitizeText(val) : val)),
  isActive: z.boolean().optional(),
  permissionIds: z.array(z.number()).optional(),
});

// Assign permissions validation schema
export const assignPermissionsSchema = z.object({
  permissionIds: z.array(z.number()).min(1, 'At least one permission ID is required'),
});

// Validation middleware with sanitization
export const validateRoleData = schema => {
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
