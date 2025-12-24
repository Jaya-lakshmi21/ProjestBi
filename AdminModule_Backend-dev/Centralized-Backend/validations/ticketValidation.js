import { z } from 'zod';
import { sanitizeInput, sanitizeText } from '../utils/sanitize.js';

// Ticket validation schema
export const createTicketSchema = z.object({
  subject: z
    .string()
    .min(1, 'Subject is required')
    .max(255, 'Subject must be less than 255 characters')
    .transform(val => sanitizeText(val)),
  description: z
    .string()
    .min(1, 'Description is required')
    .transform(val => sanitizeText(val)),
  type: z
    .enum(['COMPLAINT', 'SERVICE_REQUEST', 'INQUIRY'], {
      errorMap: () => ({ message: 'Type must be one of: COMPLAINT, SERVICE_REQUEST, INQUIRY' }),
    })
    .optional()
    .default('COMPLAINT'),
  category: z.enum(['BILLING', 'METER', 'CONNECTION', 'TECHNICAL', 'OTHER'], {
    errorMap: () => ({
      message: 'Category must be one of: BILLING, METER, CONNECTION, TECHNICAL, OTHER',
    }),
  }),
  priority: z.enum(['LOW', 'MEDIUM', 'HIGH', 'URGENT'], {
    errorMap: () => ({ message: 'Priority must be one of: LOW, MEDIUM, HIGH, URGENT' }),
  }),
  // Consumer relation
  consumerId: z.number().positive('Consumer ID must be a positive number').optional(),
  // Optional fields
  assignedToId: z.number().positive('Assigned to ID must be a positive number').optional(),
  status: z
    .enum(['OPEN', 'ASSIGNED', 'IN_PROGRESS', 'RESOLVED', 'CLOSED'], {
      errorMap: () => ({
        message: 'Status must be one of: OPEN, ASSIGNED, IN_PROGRESS, RESOLVED, CLOSED',
      }),
    })
    .optional()
    .default('OPEN'),
  attachments: z.any().optional(), // Accept any type for attachments
});

// Update ticket schema (all fields optional)
export const updateTicketSchema = z.object({
  subject: z
    .string()
    .min(1, 'Subject is required')
    .max(255, 'Subject must be less than 255 characters')
    .transform(val => sanitizeText(val))
    .optional(),
  description: z
    .string()
    .min(1, 'Description is required')
    .transform(val => sanitizeText(val))
    .optional(),
  type: z
    .enum(['COMPLAINT', 'SERVICE_REQUEST', 'INQUIRY'], {
      errorMap: () => ({ message: 'Type must be one of: COMPLAINT, SERVICE_REQUEST, INQUIRY' }),
    })
    .optional(),
  category: z
    .enum(['BILLING', 'METER', 'CONNECTION', 'TECHNICAL', 'OTHER'], {
      errorMap: () => ({
        message: 'Category must be one of: BILLING, METER, CONNECTION, TECHNICAL, OTHER',
      }),
    })
    .optional(),
  priority: z
    .enum(['LOW', 'MEDIUM', 'HIGH', 'URGENT'], {
      errorMap: () => ({ message: 'Priority must be one of: LOW, MEDIUM, HIGH, URGENT' }),
    })
    .optional(),
  consumerId: z.number().positive('Consumer ID must be a positive number').optional(),
  assignedToId: z.number().positive('Assigned to ID must be a positive number').optional(),
  status: z
    .enum(['OPEN', 'ASSIGNED', 'IN_PROGRESS', 'RESOLVED', 'CLOSED'], {
      errorMap: () => ({
        message: 'Status must be one of: OPEN, ASSIGNED, IN_PROGRESS, RESOLVED, CLOSED',
      }),
    })
    .optional(),
  attachments: z.any().optional(),
});

// Update ticket status schema
export const updateTicketStatusSchema = z.object({
  status: z.enum(['OPEN', 'ASSIGNED', 'IN_PROGRESS', 'RESOLVED', 'CLOSED'], {
    errorMap: () => ({
      message: 'Status must be one of: OPEN, ASSIGNED, IN_PROGRESS, RESOLVED, CLOSED',
    }),
  }),
});

// Assign ticket schema
export const assignTicketSchema = z.object({
  assignedToId: z.number().positive('Assigned to ID must be a positive number'),
});

// Validation middleware with sanitization
export const validateTicketData = schema => {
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
