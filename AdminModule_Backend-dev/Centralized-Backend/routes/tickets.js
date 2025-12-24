import express from 'express';
import {
  getTicketStats,
  getTicketsTable,
  getTicketTrends,
  getTicketById,
  createTicket,
  getConsumerDetails,
  getTicketActivityLog,
  updateTicket,
  updateTicketStatus,
  assignTicket,
  deleteTicket,
  testAuth,
} from '../controllers/ticketController.js';
import {
  validateTicketData,
  createTicketSchema,
  updateTicketSchema,
  updateTicketStatusSchema,
  assignTicketSchema,
} from '../validations/ticketValidation.js';
import { populateUserFromCookies } from '../utils/cookieUtils.js';
import { authenticateToken, authorizeRole } from '../middleware/auth.js';

// Function to create router with middleware
const createTicketsRouter = addLocationFilter => {
  const router = express.Router();

  router.use(populateUserFromCookies);

  /**
   * @swagger
   * /api/tickets/test-auth:
   *   get:
   *     summary: Test authentication
   *     description: Test endpoint to verify authentication
   *     tags: [Tickets]
   *     security:
   *       - bearerAuth: []
   *       - cookieAuth: []
   *     responses:
   *       200:
   *         description: Authentication test successful
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/CanonicalSuccess'
   */
  router.get('/test-auth', authenticateToken, testAuth);
  /**
   * @swagger
   * /api/tickets/stats:
   *   get:
   *     summary: Get ticket statistics
   *     description: Retrieve ticket statistics and analytics
   *     tags: [Tickets]
   *     security:
   *       - bearerAuth: []
   *       - cookieAuth: []
   *     responses:
   *       200:
   *         description: Ticket statistics retrieved successfully
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/CanonicalSuccess'
   */
  router.get('/stats', authenticateToken, addLocationFilter, getTicketStats);
  /**
   * @swagger
   * /api/tickets/table:
   *   get:
   *     summary: Get tickets table
   *     description: Retrieve tickets table data with pagination
   *     tags: [Tickets]
   *     security:
   *       - bearerAuth: []
   *       - cookieAuth: []
   *     parameters:
   *       - in: query
   *         name: page
   *         schema:
   *           type: integer
   *           default: 1
   *         description: Page number
   *       - in: query
   *         name: limit
   *         schema:
   *           type: integer
   *           default: 10
   *         description: Items per page
   *     responses:
   *       200:
   *         description: Tickets table retrieved successfully
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/CanonicalSuccess'
   */
  router.get('/table', authenticateToken, addLocationFilter, getTicketsTable);
  /**
   * @swagger
   * /api/tickets/trends:
   *   get:
   *     summary: Get ticket trends
   *     description: Retrieve ticket trends and analytics
   *     tags: [Tickets]
   *     security:
   *       - bearerAuth: []
   *       - cookieAuth: []
   *     responses:
   *       200:
   *         description: Ticket trends retrieved successfully
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/CanonicalSuccess'
   */
  router.get('/trends', authenticateToken, getTicketTrends);
  /**
   * @swagger
   * /api/tickets/consumer/{consumerNumber}:
   *   get:
   *     summary: Get consumer details for ticket
   *     description: Retrieve consumer details for ticket creation
   *     tags: [Tickets]
   *     security:
   *       - bearerAuth: []
   *       - cookieAuth: []
   *     parameters:
   *       - in: path
   *         name: consumerNumber
   *         required: true
   *         schema:
   *           type: string
   *         description: Consumer number
   *     responses:
   *       200:
   *         description: Consumer details retrieved successfully
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/CanonicalSuccess'
   */
  router.get('/consumer/:consumerNumber', authenticateToken, getConsumerDetails);
  /**
   * @swagger
   * /api/tickets/{id}/activity-log:
   *   get:
   *     summary: Get ticket activity log
   *     description: Retrieve activity log for a specific ticket
   *     tags: [Tickets]
   *     security:
   *       - bearerAuth: []
   *       - cookieAuth: []
   *     parameters:
   *       - in: path
   *         name: id
   *         required: true
   *         schema:
   *           type: string
   *         description: Ticket ID
   *     responses:
   *       200:
   *         description: Activity log retrieved successfully
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/CanonicalSuccess'
   */
  router.get('/:id/activity-log', authenticateToken, getTicketActivityLog);
  /**
   * @swagger
   * /api/tickets/{id}:
   *   get:
   *     summary: Get ticket by ID
   *     description: Retrieve a specific ticket by its ID
   *     tags: [Tickets]
   *     security:
   *       - bearerAuth: []
   *       - cookieAuth: []
   *     parameters:
   *       - in: path
   *         name: id
   *         required: true
   *         schema:
   *           type: string
   *         description: Ticket ID
   *     responses:
   *       200:
   *         description: Ticket retrieved successfully
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/CanonicalSuccess'
   *       404:
   *         description: Ticket not found
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/CanonicalError'
   */
  router.get('/:id', authenticateToken, getTicketById);
  /**
   * @swagger
   * /api/tickets:
   *   post:
   *     summary: Create a new ticket
   *     description: Create a new support ticket
   *     tags: [Tickets]
   *     security:
   *       - bearerAuth: []
   *       - cookieAuth: []
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             type: object
   *             required:
   *               - title
   *               - description
   *               - consumerNumber
   *             properties:
   *               title:
   *                 type: string
   *                 example: "Meter reading issue"
   *               description:
   *                 type: string
   *                 example: "Meter reading is not updating correctly"
   *               consumerNumber:
   *                 type: string
   *                 example: "CONS-123"
   *               priority:
   *                 type: string
   *                 enum: [low, medium, high, urgent]
   *                 example: "medium"
   *     responses:
   *       201:
   *         description: Ticket created successfully
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/CanonicalSuccess'
   *       400:
   *         description: Bad request - Validation error
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/CanonicalError'
   */
  router.post('/', authenticateToken, validateTicketData(createTicketSchema), createTicket);

  /**
   * @swagger
   * /api/tickets/{id}:
   *   put:
   *     summary: Update ticket
   *     description: Update an existing ticket. Requires ADMIN or SUPER_ADMIN role.
   *     tags: [Tickets]
   *     security:
   *       - bearerAuth: []
   *       - cookieAuth: []
   *     parameters:
   *       - in: path
   *         name: id
   *         required: true
   *         schema:
   *           type: string
   *         description: Ticket ID
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             type: object
   *             properties:
   *               title:
   *                 type: string
   *                 example: "Updated title"
   *               description:
   *                 type: string
   *                 example: "Updated description"
   *     responses:
   *       200:
   *         description: Ticket updated successfully
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/CanonicalSuccess'
   *       403:
   *         description: Forbidden - Insufficient permissions
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/CanonicalError'
   */
  // Role-based: Only ADMIN or SUPER_ADMIN can update, assign, or delete tickets
  router.put(
    '/:id',
    authenticateToken,
    authorizeRole(['ADMIN', 'SUPER_ADMIN']),
    validateTicketData(updateTicketSchema),
    updateTicket
  );
  /**
   * @swagger
   * /api/tickets/{id}/status:
   *   put:
   *     summary: Update ticket status
   *     description: Update the status of a ticket. Requires ADMIN or SUPER_ADMIN role.
   *     tags: [Tickets]
   *     security:
   *       - bearerAuth: []
   *       - cookieAuth: []
   *     parameters:
   *       - in: path
   *         name: id
   *         required: true
   *         schema:
   *           type: string
   *         description: Ticket ID
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             type: object
   *             required:
   *               - status
   *             properties:
   *               status:
   *                 type: string
   *                 enum: [open, in_progress, resolved, closed]
   *                 example: "resolved"
   *     responses:
   *       200:
   *         description: Ticket status updated successfully
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/CanonicalSuccess'
   */
  router.put(
    '/:id/status',
    authenticateToken,
    authorizeRole(['ADMIN', 'SUPER_ADMIN']),
    validateTicketData(updateTicketStatusSchema),
    updateTicketStatus
  );
  /**
   * @swagger
   * /api/tickets/{id}/assign:
   *   put:
   *     summary: Assign ticket
   *     description: Assign a ticket to a user. Requires ADMIN or SUPER_ADMIN role.
   *     tags: [Tickets]
   *     security:
   *       - bearerAuth: []
   *       - cookieAuth: []
   *     parameters:
   *       - in: path
   *         name: id
   *         required: true
   *         schema:
   *           type: string
   *         description: Ticket ID
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             type: object
   *             required:
   *               - assignedTo
   *             properties:
   *               assignedTo:
   *                 type: string
   *                 example: "user-123"
   *     responses:
   *       200:
   *         description: Ticket assigned successfully
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/CanonicalSuccess'
   */
  router.put(
    '/:id/assign',
    authenticateToken,
    authorizeRole(['ADMIN', 'SUPER_ADMIN']),
    validateTicketData(assignTicketSchema),
    assignTicket
  );
  /**
   * @swagger
   * /api/tickets/{id}:
   *   delete:
   *     summary: Delete ticket
   *     description: Delete a ticket. Requires ADMIN or SUPER_ADMIN role.
   *     tags: [Tickets]
   *     security:
   *       - bearerAuth: []
   *       - cookieAuth: []
   *     parameters:
   *       - in: path
   *         name: id
   *         required: true
   *         schema:
   *           type: string
   *         description: Ticket ID
   *     responses:
   *       200:
   *         description: Ticket deleted successfully
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/CanonicalSuccess'
   *       404:
   *         description: Ticket not found
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/CanonicalError'
   */
  router.delete('/:id', authenticateToken, authorizeRole(['ADMIN', 'SUPER_ADMIN']), deleteTicket);

  return router;
};

export default createTicketsRouter;
