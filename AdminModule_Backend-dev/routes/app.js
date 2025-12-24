import express from "express";
import multer from "multer";
import {
  createApp,
  getAllApps,
  getAppById,
  updateApp,
  deleteApp,
  publishApp,
  unpublishApp,
  getAppCustomColors,
  updateAppCustomColors,
  getSuperAdminDashboardStats,
  getProjectConfiguration,
  toggleAppStatus,
  getSubAppsData,
  getAppUsage,
} from '../controllers/appController.js';

const router = express.Router();

// Configure multer for memory storage (to handle Excel file uploads)
const upload = multer({ 
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB limit
  },
  fileFilter: (req, file, cb) => {
    // Accept only Excel files
    if (file.mimetype === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' ||
        file.mimetype === 'application/vnd.ms-excel' ||
        file.originalname.match(/\.(xlsx|xls)$/)) {
      cb(null, true);
    } else {
      cb(new Error('Only Excel files (.xlsx, .xls) are allowed'));
    }
  }
});

/**
 * @swagger
 * /api/apps:
 *   post:
 *     summary: Create a new app
 *     description: Create a new application with all configuration details
 *     tags: [Apps]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - appName
 *               - subdomain
 *             properties:
 *               appName:
 *                 type: string
 *                 example: My Utility App
 *               subdomain:
 *                 type: string
 *                 example: myapp
 *               description:
 *                 type: string
 *               applicationCategory:
 *                 type: string
 *               projectType:
 *                 type: string
 *               ownershipType:
 *                 type: string
 *               addressLine:
 *                 type: string
 *               country:
 *                 type: string
 *               state:
 *                 type: string
 *               city:
 *                 type: string
 *               timezone:
 *                 type: string
 *               currency:
 *                 type: string
 *               billingMode:
 *                 type: string
 *               meteringType:
 *                 type: string
 *               adminFirstName:
 *                 type: string
 *               adminLastName:
 *                 type: string
 *               adminEmail:
 *                 type: string
 *               adminUsername:
 *                 type: string
 *               adminPassword:
 *                 type: string
 *     responses:
 *       201:
 *         description: App created successfully
 *       400:
 *         $ref: '#/components/responses/BadRequest'
 */
router.post("/", upload.single('locationsExcelFile'), createApp);

/**
 * @swagger
 * /api/apps:
 *   get:
 *     summary: Get all apps
 *     description: Retrieve a list of all applications
 *     tags: [Apps]
 *     responses:
 *       200:
 *         description: Apps retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 data:
 *                   type: array
 *                   items:
 *                     type: object
 */
router.get("/", getAllApps);

/**
 * @swagger
 * /api/apps/project-config/all:
 *   get:
 *     summary: Get project configuration
 *     description: Get all project configuration options for dropdowns
 *     tags: [Apps]
 *     responses:
 *       200:
 *         description: Configuration retrieved successfully
 */
router.get("/project-config/all", getProjectConfiguration);

/**
 * @swagger
 * /api/apps/dashboard/stats:
 *   get:
 *     summary: Get SuperAdmin dashboard statistics
 *     description: Get dashboard statistics for SuperAdmin
 *     tags: [Apps]
 *     responses:
 *       200:
 *         description: Statistics retrieved successfully
 */
router.get("/dashboard/stats", getSuperAdminDashboardStats);

/**
 * @swagger
 * /api/apps/usage:
 *   get:
 *     summary: Get app usage statistics
 *     description: Get device usage statistics (Mobile, Tablet, App) for all apps
 *     tags: [Apps]
 *     responses:
 *       200:
 *         description: App usage data retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 data:
 *                   type: object
 *                   properties:
 *                     xAxisData:
 *                       type: array
 *                       items:
 *                         type: string
 *                       description: Array of app names for x-axis
 *                     seriesData:
 *                       type: array
 *                       items:
 *                         type: object
 *                         properties:
 *                           name:
 *                             type: string
 *                             enum: [Mobile, Tablet, App]
 *                           data:
 *                             type: array
 *                             items:
 *                               type: number
 *                             description: Usage counts for each app
 */
router.get("/usage", getAppUsage);

/**
 * @swagger
 * /api/apps/sub-apps/data:
 *   get:
 *     summary: Get all sub-apps data
 *     description: |
 *       Retrieve data for all sub-apps including project info, meters, server details, performance, and modules.
 *       Returns an array with one entry per sub-app.
 *       
 *       **Metrics Data Source:**
 *       - Metrics data (meters, server_details, performance) can be fetched from an external API if configured.
 *       - If `metrics_api_url` is set for an app, the system will fetch real-time metrics from the external API.
 *       - If no external API is configured or the request fails, the system falls back to mock/placeholder data.
 *     tags: [Apps]
 *     responses:
 *       200:
 *         description: Sub-apps data retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 data:
 *                   type: array
 *                   items:
 *                     type: object
 *                     properties:
 *                       id:
 *                         type: integer
 *                         description: The unique identifier of the sub-app
 *                       project:
 *                         type: object
 *                         properties:
 *                           project_code:
 *                             type: string
 *                           project_name:
 *                             type: string
 *                           logo:
 *                             type: string
 *                             nullable: true
 *                       meters:
 *                         type: object
 *                         properties:
 *                           total_meters:
 *                             type: integer
 *                           non_communicating:
 *                             type: integer
 *                           meter_health_score:
 *                             type: number
 *                           meter_health_status_text:
 *                             type: string
 *                       server_details:
 *                         type: object
 *                         properties:
 *                           total_uptime_hours:
 *                             type: integer
 *                           total_downtime_hours:
 *                             type: integer
 *                           error_logs:
 *                             type: integer
 *                           warnings:
 *                             type: integer
 *                       performance:
 *                         type: object
 *                         properties:
 *                           loading_time_sec:
 *                             type: number
 *                           database_size_gb:
 *                             type: number
 *                           total_requests:
 *                             type: integer
 *                           external_api_count:
 *                             type: integer
 *                       modules:
 *                         type: object
 *                         properties:
 *                           count:
 *                             type: integer
 *                           list:
 *                             type: array
 *                             items:
 *                               type: string
 */
router.get("/sub-apps/data", getSubAppsData);

/**
 * @swagger
 * /api/apps/sub-apps/data/{id}:
 *   get:
 *     summary: Get specific sub-app data by ID
 *     description: |
 *       Retrieve data for a specific sub-app by its ID including project info, meters, server details, performance, and modules.
 *       
 *       **Metrics Data Source:**
 *       - Metrics data (meters, server_details, performance) can be fetched from an external API if configured.
 *       - If `metrics_api_url` is set for the app, the system will fetch real-time metrics from the external API.
 *       - If no external API is configured or the request fails, the system falls back to mock/placeholder data.
 *     tags: [Apps]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         description: The unique identifier of the sub-app
 *     responses:
 *       200:
 *         description: Sub-app data retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 data:
 *                   type: object
 *                   properties:
 *                     id:
 *                       type: integer
 *                       description: The unique identifier of the sub-app
 *                     project:
 *                       type: object
 *                       properties:
 *                         project_code:
 *                           type: string
 *                         project_name:
 *                           type: string
 *                         logo:
 *                           type: string
 *                           nullable: true
 *                     meters:
 *                       type: object
 *                       properties:
 *                         total_meters:
 *                           type: integer
 *                         non_communicating:
 *                           type: integer
 *                         meter_health_score:
 *                           type: number
 *                         meter_health_status_text:
 *                           type: string
 *                     server_details:
 *                       type: object
 *                       properties:
 *                         total_uptime_hours:
 *                           type: integer
 *                         total_downtime_hours:
 *                           type: integer
 *                         error_logs:
 *                           type: integer
 *                         warnings:
 *                           type: integer
 *                     performance:
 *                       type: object
 *                       properties:
 *                         loading_time_sec:
 *                           type: number
 *                         database_size_gb:
 *                           type: number
 *                         total_requests:
 *                           type: integer
 *                         external_api_count:
 *                           type: integer
 *                     modules:
 *                       type: object
 *                       properties:
 *                         count:
 *                           type: integer
 *                         list:
 *                           type: array
 *                           items:
 *                             type: string
 *       404:
 *         description: Sub-app not found
 */
// Note: Route order matters - more specific route (with :id) must come after general route
router.get("/sub-apps/data/:id", getSubAppsData);

/**
 * @swagger
 * /api/apps/{id}:
 *   get:
 *     summary: Get app by ID
 *     description: Retrieve a specific application by its ID
 *     tags: [Apps]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         description: App ID
 *     responses:
 *       200:
 *         description: App retrieved successfully
 *       404:
 *         description: App not found
 */
router.get("/:id", getAppById);

/**
 * @swagger
 * /api/apps/{id}:
 *   put:
 *     summary: Update app
 *     description: Update an existing application
 *     tags: [Apps]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         description: App ID
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *     responses:
 *       200:
 *         description: App updated successfully
 *       404:
 *         description: App not found
 */
router.put("/:id", updateApp);

/**
 * @swagger
 * /api/apps/{id}:
 *   delete:
 *     summary: Delete app
 *     description: Delete an application
 *     tags: [Apps]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         description: App ID
 *     responses:
 *       200:
 *         description: App deleted successfully
 *       404:
 *         description: App not found
 */
router.delete("/:id", deleteApp);

/**
 * @swagger
 * /api/apps/{id}/publish:
 *   post:
 *     summary: Publish app
 *     description: Publish an application
 *     tags: [Apps]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         description: App ID
 *     responses:
 *       200:
 *         description: App published successfully
 */
router.post("/:id/publish", publishApp);

/**
 * @swagger
 * /api/apps/{id}/unpublish:
 *   post:
 *     summary: Unpublish app
 *     description: Unpublish an application
 *     tags: [Apps]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         description: App ID
 *     responses:
 *       200:
 *         description: App unpublished successfully
 */
router.post("/:id/unpublish", unpublishApp);

/**
 * @swagger
 * /api/apps/{id}/colors:
 *   get:
 *     summary: Get app custom colors
 *     description: Retrieve custom color configuration for an app
 *     tags: [Apps]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         description: App ID
 *     responses:
 *       200:
 *         description: Colors retrieved successfully
 */
router.get("/:id/colors", getAppCustomColors);

/**
 * @swagger
 * /api/apps/{id}/colors:
 *   put:
 *     summary: Update app custom colors
 *     description: Update custom color configuration for an app
 *     tags: [Apps]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         description: App ID
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               primaryColor:
 *                 type: string
 *               secondaryColor:
 *                 type: string
 *     responses:
 *       200:
 *         description: Colors updated successfully
 */
router.put("/:id/colors", updateAppCustomColors);

/**
 * @swagger
 * /api/apps/{id}/toggle-status:
 *   put:
 *     summary: Toggle app status
 *     description: Activate or deactivate an application
 *     tags: [Apps]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         description: App ID
 *     responses:
 *       200:
 *         description: App status toggled successfully
 */
router.put('/:id/toggle-status', toggleAppStatus);

export default router;
