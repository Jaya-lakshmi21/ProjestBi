import { z } from 'zod';
import { sanitizeInput, sanitizeEmail, sanitizePhone, sanitizeText } from '../utils/sanitize.js';

// Meter validation schema
const meterSchema = z.object({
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
  installationDate: z.string().min(1, 'Installation date is required'),
  locationId: z.string().min(1, 'Location ID is required'),
});

// Document validation schema
const documentSchema = z.object({
  type: z.string().min(1, 'Document type is required'),
  url: z.string().url('Document URL must be a valid URL'),
});

// Main consumer validation schema - Updated to match AddConsumer form fields
export const addConsumerSchema = z.object({
  // Personal Information
  first_name: z
    .string()
    .min(1, 'First name is required')
    .transform(val => sanitizeText(val)),
  last_name: z
    .string()
    .min(1, 'Last name is required')
    .transform(val => sanitizeText(val)),
  email: z
    .string()
    .email('Invalid email format')
    .transform(val => sanitizeEmail(val)),
  phone: z
    .string()
    .min(10, 'Phone number must be at least 10 digits')
    .transform(val => sanitizePhone(val)),
  id_type: z
    .string()
    .min(1, 'ID type is required')
    .transform(val => sanitizeText(val)),
  id_number: z
    .string()
    .min(1, 'ID number is required')
    .transform(val => sanitizeText(val)),

  // Property Information
  building_name: z
    .string()
    .min(1, 'Building name is required')
    .transform(val => sanitizeText(val)),
  property_type: z
    .string()
    .min(1, 'Property type is required')
    .transform(val => sanitizeText(val)),
  move_in_date: z.string().min(1, 'Move-in date is required'),
  account_type: z
    .string()
    .min(1, 'Account type is required')
    .transform(val => sanitizeText(val)),

  // Generated fields
  uid: z
    .string()
    .optional()
    .transform(val => (val ? sanitizeText(val) : val)),

  // Additional fields for backend processing
  selectedUtilities: z.array(z.string()).optional(),
  sharedMeter: z.boolean().optional(),
  sharedConsumers: z
    .array(
      z.object({
        first_name: z.string().transform(val => sanitizeText(val)),
        last_name: z.string().transform(val => sanitizeText(val)),
        email: z
          .string()
          .email()
          .transform(val => sanitizeEmail(val)),
        phone: z.string().transform(val => sanitizePhone(val)),
        id_type: z.string().transform(val => sanitizeText(val)),
        id_number: z.string().transform(val => sanitizeText(val)),
      })
    )
    .optional(),
  gps_coordinates: z
    .string()
    .optional()
    .transform(val => (val ? sanitizeText(val) : val)),

  // Backend required fields (will be generated/mapped)
  consumerNumber: z
    .string()
    .optional()
    .transform(val => (val ? sanitizeText(val) : val)),
  name: z
    .string()
    .optional()
    .transform(val => (val ? sanitizeText(val) : val)),
  primaryPhone: z
    .string()
    .optional()
    .transform(val => (val ? sanitizePhone(val) : val)),
  connectionType: z
    .string()
    .optional()
    .transform(val => (val ? sanitizeText(val) : val)),
  category: z
    .string()
    .optional()
    .transform(val => (val ? sanitizeText(val) : val)),
  sanctionedLoad: z
    .string()
    .optional()
    .transform(val => (val ? sanitizeText(val) : val)),
  connectionDate: z.string().optional(),
  billingCycle: z
    .string()
    .optional()
    .transform(val => (val ? sanitizeText(val) : val)),
  locationId: z.string().optional(),
  meters: z.array(meterSchema).optional(),
  documents: z.array(documentSchema).optional(),
});

// Update consumer schema (all fields optional)
export const updateConsumerSchema = z.object({
  first_name: z
    .string()
    .min(1, 'First name is required')
    .transform(val => sanitizeText(val))
    .optional(),
  last_name: z
    .string()
    .min(1, 'Last name is required')
    .transform(val => sanitizeText(val))
    .optional(),
  email: z
    .string()
    .email('Invalid email format')
    .transform(val => sanitizeEmail(val))
    .optional(),
  phone: z
    .string()
    .min(10, 'Phone number must be at least 10 digits')
    .transform(val => sanitizePhone(val))
    .optional(),
  id_type: z
    .string()
    .min(1, 'ID type is required')
    .transform(val => sanitizeText(val))
    .optional(),
  id_number: z
    .string()
    .min(1, 'ID number is required')
    .transform(val => sanitizeText(val))
    .optional(),
  building_name: z
    .string()
    .min(1, 'Building name is required')
    .transform(val => sanitizeText(val))
    .optional(),
  property_type: z
    .string()
    .min(1, 'Property type is required')
    .transform(val => sanitizeText(val))
    .optional(),
  move_in_date: z.string().min(1, 'Move-in date is required').optional(),
  account_type: z
    .string()
    .min(1, 'Account type is required')
    .transform(val => sanitizeText(val))
    .optional(),
  uid: z
    .string()
    .optional()
    .transform(val => (val ? sanitizeText(val) : val)),
  sanctionedLoad: z
    .string()
    .optional()
    .transform(val => (val ? sanitizeText(val) : val)),
  connectionDate: z.string().optional(),
  billingCycle: z
    .string()
    .optional()
    .transform(val => (val ? sanitizeText(val) : val)),
  locationId: z.string().optional(),
});

// Validation middleware with sanitization
export const validateConsumerData = schema => {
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
