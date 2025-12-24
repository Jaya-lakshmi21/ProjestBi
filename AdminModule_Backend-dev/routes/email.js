import express from "express";
import { sendLoginCredentialsEmail } from "../controllers/emailController.js";

const router = express.Router();

/**
 * @swagger
 * /api/send-credentials:
 *   post:
 *     summary: Send login credentials email
 *     description: Send login credentials to a user via email
 *     tags: [Email]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - to
 *               - username
 *               - password
 *             properties:
 *               to:
 *                 type: string
 *                 format: email
 *                 example: user@example.com
 *               username:
 *                 type: string
 *                 example: johndoe
 *               password:
 *                 type: string
 *                 format: password
 *                 example: password123
 *     responses:
 *       200:
 *         description: Email sent successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 message:
 *                   type: string
 *                   example: Login credentials email sent successfully
 *       400:
 *         description: Missing required fields
 *       500:
 *         description: Failed to send email
 */
router.post("/send-credentials", sendLoginCredentialsEmail);

export default router;
