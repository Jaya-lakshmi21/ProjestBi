import express from "express";
import { authenticateToken } from "../middleware/auth.js";
import {
  getUserNotifications,
  markNotificationAsRead,
  markAllNotificationsAsRead,
  deleteNotification,
  getNotificationStats,
  createNotification,
  sendAnnouncement,
} from "../controllers/notificationController.js";

const router = express.Router();

// Apply authentication middleware to all routes
router.use(authenticateToken);

// Get user notifications with pagination and filters
router.get("/", getUserNotifications);

// Get notification statistics
router.get("/stats", getNotificationStats);

// Mark notification as read
router.patch("/:notificationId/read", markNotificationAsRead);

// Mark all notifications as read
router.patch("/mark-all-read", markAllNotificationsAsRead);

// Delete a notification
router.delete("/:notificationId", deleteNotification);

// Create a new notification (for testing/admin purposes)
router.post("/", createNotification);

// Send announcement
router.post("/announcement", sendAnnouncement);

export default router;
