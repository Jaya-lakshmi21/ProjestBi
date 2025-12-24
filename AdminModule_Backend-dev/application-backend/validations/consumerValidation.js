import { z } from "zod";

// Meter validation schema
const meterSchema = z.object({
  meterNumber: z.string().min(1, "Meter number is required"),
  serialNumber: z.string().min(1, "Serial number is required"),
  manufacturer: z.string().min(1, "Manufacturer is required"),
  model: z.string().min(1, "Model is required"),
  type: z.string().min(1, "Type is required"),
  phase: z.string().min(1, "Phase is required"),
  installationDate: z.string().min(1, "Installation date is required"),
  locationId: z.string().min(1, "Location ID is required"),
});

// Document validation schema
const documentSchema = z.object({
  type: z.string().min(1, "Document type is required"),
  url: z.string().url("Document URL must be a valid URL"),
});

// Main consumer validation schema - Updated to match AddConsumer form fields
export const addConsumerSchema = z.object({
  // Personal Information
  first_name: z.string().min(1, "First name is required"),
  last_name: z.string().min(1, "Last name is required"),
  email: z.string().email("Invalid email format"),
  phone: z.string().min(10, "Phone number must be at least 10 digits"),
  id_type: z.string().min(1, "ID type is required"),
  id_number: z.string().min(1, "ID number is required"),

  // Property Information
  building_name: z.string().min(1, "Building name is required"),
  property_type: z.string().min(1, "Property type is required"),
  move_in_date: z.string().min(1, "Move-in date is required"),
  account_type: z.string().min(1, "Account type is required"),

  // Generated fields
  uid: z.string().optional(),

  // Additional fields for backend processing
  selectedUtilities: z.array(z.string()).optional(),
  sharedMeter: z.boolean().optional(),
  sharedConsumers: z
    .array(
      z.object({
        first_name: z.string(),
        last_name: z.string(),
        email: z.string().email(),
        phone: z.string(),
        id_type: z.string(),
        id_number: z.string(),
      }),
    )
    .optional(),
  gps_coordinates: z.string().optional(),

  // Backend required fields (will be generated/mapped)
  consumerNumber: z.string().optional(),
  name: z.string().optional(),
  primaryPhone: z.string().optional(),
  connectionType: z.string().optional(),
  category: z.string().optional(),
  sanctionedLoad: z.string().optional(),
  connectionDate: z.string().optional(),
  billingCycle: z.string().optional(),
  locationId: z.string().optional(),
  meters: z.array(meterSchema).optional(),
  documents: z.array(documentSchema).optional(),
});

// Validation middleware
export const validateConsumerData = (schema) => {
  return (req, res, next) => {
    try {
      const validatedData = schema.parse(req.body);
      req.validatedData = validatedData;
      next();
    } catch (error) {
      if (error instanceof z.ZodError) {
        const errors = error.errors.map((err) => ({
          field: err.path.join("."),
          message: err.message,
        }));

        return res.status(400).json({
          success: false,
          message: "Validation failed",
          errors,
        });
      }

      return res.status(500).json({
        success: false,
        message: "Validation error",
        error: error.message,
      });
    }
  };
};
