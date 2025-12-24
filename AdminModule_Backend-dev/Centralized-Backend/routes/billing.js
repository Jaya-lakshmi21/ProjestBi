import express from 'express';
import {
  createPaymentLink,
  generateMonthlyBills,
  getBillForPDF,
  getBillsByConsumerId,
  getPaymentStatus,
  getPostpaidBillingStats,
  getPostpaidBillingTable,
  getUserBill,
  updateBillStatus,
  updateBillStatusByMonth,
  verifyPayment,
} from '../controllers/billingController.js';
import { authenticateToken, authorizeRole } from '../middleware/auth.js';

// Function to create router with middleware
const createBillingRouter = addLocationFilter => {
  const router = express.Router();

  /**
   * @swagger
   * /api/billing/postpaid/stats:
   *   get:
   *     summary: Get postpaid billing statistics
   *     description: Retrieve postpaid billing statistics and analytics
   *     tags: [Billing]
   *     security:
   *       - bearerAuth: []
   *       - cookieAuth: []
   *     responses:
   *       200:
   *         description: Billing statistics retrieved successfully
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/CanonicalSuccess'
   */
  router.get('/postpaid/stats', authenticateToken, addLocationFilter, getPostpaidBillingStats);
  /**
   * @swagger
   * /api/billing/postpaid/table:
   *   get:
   *     summary: Get postpaid billing table
   *     description: Retrieve postpaid billing table data with pagination
   *     tags: [Billing]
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
   *         description: Billing table data retrieved successfully
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/CanonicalSuccess'
   */
  router.get('/postpaid/table', authenticateToken, addLocationFilter, getPostpaidBillingTable);
  /**
   * @swagger
   * /api/billing/consumer/{consumerId}:
   *   get:
   *     summary: Get bills by consumer ID
   *     description: Retrieve all bills for a specific consumer
   *     tags: [Billing]
   *     security:
   *       - bearerAuth: []
   *       - cookieAuth: []
   *     parameters:
   *       - in: path
   *         name: consumerId
   *         required: true
   *         schema:
   *           type: string
   *         description: Consumer ID
   *     responses:
   *       200:
   *         description: Bills retrieved successfully
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/CanonicalSuccess'
   */
  router.get('/consumer/:consumerId', authenticateToken, addLocationFilter, getBillsByConsumerId);
  /**
   * @swagger
   * /api/billing:
   *   get:
   *     summary: Get user bill
   *     description: Retrieve the current user's bill
   *     tags: [Billing]
   *     security:
   *       - bearerAuth: []
   *       - cookieAuth: []
   *     responses:
   *       200:
   *         description: User bill retrieved successfully
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/CanonicalSuccess'
   */
  router.get('/', authenticateToken, getUserBill);
  /**
   * @swagger
   * /api/billing/payment/status/{billId}:
   *   get:
   *     summary: Get payment status
   *     description: Retrieve payment status for a specific bill
   *     tags: [Billing]
   *     security:
   *       - bearerAuth: []
   *       - cookieAuth: []
   *     parameters:
   *       - in: path
   *         name: billId
   *         required: true
   *         schema:
   *           type: string
   *         description: Bill ID
   *     responses:
   *       200:
   *         description: Payment status retrieved successfully
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/CanonicalSuccess'
   */
  router.get('/payment/status/:billId', authenticateToken, getPaymentStatus);
  /**
   * @swagger
   * /api/billing/invoice:
   *   get:
   *     summary: Get bill PDF
   *     description: Generate and retrieve bill as PDF
   *     tags: [Billing]
   *     security:
   *       - bearerAuth: []
   *       - cookieAuth: []
   *     parameters:
   *       - in: query
   *         name: billId
   *         schema:
   *           type: string
   *         description: Bill ID
   *     responses:
   *       200:
   *         description: PDF generated successfully
   *         content:
   *           application/pdf:
   *             schema:
   *               type: string
   *               format: binary
   */
  router.get('/invoice', authenticateToken, getBillForPDF);

  /**
   * @swagger
   * /api/billing/generate-monthly:
   *   post:
   *     summary: Generate monthly bills
   *     description: Generate monthly bills for all consumers. Requires ADMIN or SUPER_ADMIN role.
   *     tags: [Billing]
   *     security:
   *       - bearerAuth: []
   *       - cookieAuth: []
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             type: object
   *             properties:
   *               month:
   *                 type: string
   *                 example: "2024-01"
   *               year:
   *                 type: integer
   *                 example: 2024
   *     responses:
   *       200:
   *         description: Bills generated successfully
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
  // Role-based: Only ADMIN or SUPER_ADMIN can generate bills and update status
  router.post(
    '/generate-monthly',
    authenticateToken,
    authorizeRole(['ADMIN', 'SUPER_ADMIN']),
    generateMonthlyBills
  );
  /**
   * @swagger
   * /api/billing/update-status:
   *   post:
   *     summary: Update bill status
   *     description: Update the status of a bill. Requires ADMIN or SUPER_ADMIN role.
   *     tags: [Billing]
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
   *               - billId
   *               - status
   *             properties:
   *               billId:
   *                 type: string
   *                 example: "bill-123"
   *               status:
   *                 type: string
   *                 enum: [pending, paid, overdue, cancelled]
   *                 example: "paid"
   *     responses:
   *       200:
   *         description: Bill status updated successfully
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
  router.post(
    '/update-status',
    authenticateToken,
    authorizeRole(['ADMIN', 'SUPER_ADMIN']),
    updateBillStatus
  );
  /**
   * @swagger
   * /api/billing/update-status-by-month:
   *   post:
   *     summary: Update bill status by month
   *     description: Update bill status for all bills in a specific month. Requires ADMIN or SUPER_ADMIN role.
   *     tags: [Billing]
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
   *               - month
   *               - status
   *             properties:
   *               month:
   *                 type: string
   *                 example: "2024-01"
   *               status:
   *                 type: string
   *                 enum: [pending, paid, overdue, cancelled]
   *                 example: "paid"
   *     responses:
   *       200:
   *         description: Bill statuses updated successfully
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
  router.post(
    '/update-status-by-month',
    authenticateToken,
    authorizeRole(['ADMIN', 'SUPER_ADMIN']),
    addLocationFilter,
    updateBillStatusByMonth
  );
  /**
   * @swagger
   * /api/billing/payment/create-link:
   *   post:
   *     summary: Create payment link
   *     description: Create a payment link for bill payment
   *     tags: [Billing]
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
   *               - billId
   *               - amount
   *             properties:
   *               billId:
   *                 type: string
   *                 example: "bill-123"
   *               amount:
   *                 type: number
   *                 example: 1000.00
   *     responses:
   *       200:
   *         description: Payment link created successfully
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               properties:
   *                 success:
   *                   type: boolean
 *                   example: true
 *                 data:
 *                   type: object
 *                   properties:
 *                     paymentLink:
 *                       type: string
 *                       example: "https://payment.link/xyz"
 */
  router.post('/payment/create-link', authenticateToken, createPaymentLink);
  /**
   * @swagger
   * /api/billing/payment/verify:
   *   post:
   *     summary: Verify payment
   *     description: Verify a payment transaction
   *     tags: [Billing]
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
   *               - paymentId
   *               - orderId
   *             properties:
   *               paymentId:
   *                 type: string
   *                 example: "payment-123"
   *               orderId:
   *                 type: string
   *                 example: "order-123"
   *     responses:
   *       200:
   *         description: Payment verified successfully
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/CanonicalSuccess'
   */
  router.post('/payment/verify', authenticateToken, verifyPayment);

  return router;
};

export default createBillingRouter;
