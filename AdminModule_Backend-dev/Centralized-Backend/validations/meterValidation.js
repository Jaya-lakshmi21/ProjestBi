import { z } from 'zod';
import { sanitizeInput, sanitizeText } from '../utils/sanitize.js';

// Meter validation schema
export const createMeterSchema = z.object({
  meterNumber: z
    .string()
    .min(1, 'Meter number is required')
    .transform(val => sanitizeText(val)),
  serialNumber: z
    .string()
    .min(1, 'Serial number is required')
    .transform(val => sanitizeText(val)),
  manufacturer: z
    .string()
    .min(1, 'Manufacturer is required')
    .transform(val => sanitizeText(val)),
  model: z
    .string()
    .min(1, 'Model is required')
    .transform(val => sanitizeText(val)),
  type: z
    .string()
    .min(1, 'Type is required')
    .transform(val => sanitizeText(val)),
  phase: z
    .string()
    .min(1, 'Phase is required')
    .transform(val => sanitizeText(val)),
  locationId: z.number().positive('Location ID must be a positive number'),
  installationDate: z
    .string()
    .min(1, 'Installation date is required')
    .refine(val => !isNaN(new Date(val).getTime()), 'Invalid installation date'),
  dtrId: z.number().positive('DTR ID must be a positive number').optional(),
});

// Update meter schema (all fields optional)
export const updateMeterSchema = z.object({
  meterNumber: z
    .string()
    .min(1, 'Meter number is required')
    .transform(val => sanitizeText(val))
    .optional(),
  serialNumber: z
    .string()
    .min(1, 'Serial number is required')
    .transform(val => sanitizeText(val))
    .optional(),
  manufacturer: z
    .string()
    .min(1, 'Manufacturer is required')
    .transform(val => sanitizeText(val))
    .optional(),
  model: z
    .string()
    .min(1, 'Model is required')
    .transform(val => sanitizeText(val))
    .optional(),
  type: z
    .string()
    .min(1, 'Type is required')
    .transform(val => sanitizeText(val))
    .optional(),
  phase: z
    .string()
    .min(1, 'Phase is required')
    .transform(val => sanitizeText(val))
    .optional(),
  locationId: z.number().positive('Location ID must be a positive number').optional(),
  installationDate: z
    .string()
    .min(1, 'Installation date is required')
    .refine(val => !isNaN(new Date(val).getTime()), 'Invalid installation date')
    .optional(),
  dtrId: z.number().positive('DTR ID must be a positive number').optional(),
});

// Validation middleware with sanitization
export const validateMeterData = schema => {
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
