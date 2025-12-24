import nodemailer from "nodemailer";
import { getLoginCredentialsEmailHtml } from "../utils/emailTemplates.js";
import { asyncHandler, AppError } from '../middleware/errorHandler.js';

// POST /api/send-credentials
export const sendLoginCredentialsEmail = asyncHandler(async (req, res) => {
  const { to, username, password } = req.body;

  if (!to || !username || !password) {
    throw new AppError("Missing required fields: to, username, password", 400);
  }

  // Create transporter
  const transporter = nodemailer.createTransport({
    service: process.env.EMAIL_SERVICE,
    host: process.env.EMAIL_HOST,
    port: Number(process.env.EMAIL_PORT),
    secure: process.env.EMAIL_SECURE === "true",
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_APP_PASSWORD,
    },
  });

  // Read and fill the HTML template
  let html;
  try {
    html = await getLoginCredentialsEmailHtml({ username, password });
  } catch (err) {
    console.error("Error reading email template:", err);
    throw new AppError("Failed to read email template", 500);
  }

  const mailOptions = {
    from: `${process.env.EMAIL_FROM_NAME} <${process.env.EMAIL_USER}>`,
    to,
    subject: "Your BestInfra Login Credentials",
    html,
  };

  try {
    await transporter.sendMail(mailOptions);
    res.status(200).json({
      success: true,
      message: "Login credentials email sent successfully"
    });
  } catch (error) {
    console.error("Error sending login credentials email:", error);
    throw new AppError("Failed to send login credentials email", 500);
  }
});
