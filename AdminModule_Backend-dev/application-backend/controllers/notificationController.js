import { PrismaClient } from "@prisma/client";
import { getIO } from "../sockets/index.js";
import NotificationDB from "../models/NotificationDB.js";

const prisma = new PrismaClient();

/**
 * Get all notifications for a user
 */
export const getUserNotifications = async (req, res) => {
  try {
    const { userId } = req.user;
    const { page = 1, limit = 20, read = null } = req.query;

    const skip = (page - 1) * limit;

    // Build where clause
    const where = { user_id: userId };
    if (read !== null) {
      where.is_read = read === "true";
    }

    const notifications = await prisma.notifications.findMany({
      where,
      orderBy: { created_at: "desc" },
      skip: parseInt(skip),
      take: parseInt(limit),
      include: {
        users: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
          },
        },
      },
    });

    const total = await prisma.notifications.count({ where });

    res.json({
      success: true,
      data: {
        notifications,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total,
          pages: Math.ceil(total / limit),
        },
      },
    });
  } catch (error) {
    console.error("Error fetching user notifications:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch notifications",
      error: error.message,
    });
  }
};

/**
 * Mark notification as read
 */
export const markNotificationAsRead = async (req, res) => {
  try {
    const { notificationId } = req.params;
    const { userId } = req.user;

    const notification = await prisma.notifications.findFirst({
      where: {
        id: parseInt(notificationId),
        user_id: userId,
      },
    });

    if (!notification) {
      return res.status(404).json({
        success: false,
        message: "Notification not found",
      });
    }

    const updatedNotification = await prisma.notifications.update({
      where: { id: parseInt(notificationId) },
      data: {
        is_read: true,
        read_at: new Date(),
      },
    });

    res.json({
      success: true,
      data: updatedNotification,
      message: "Notification marked as read",
    });
  } catch (error) {
    console.error("Error marking notification as read:", error);
    res.status(500).json({
      success: false,
      message: "Failed to mark notification as read",
      error: error.message,
    });
  }
};

/**
 * Mark all notifications as read for a user
 */
export const markAllNotificationsAsRead = async (req, res) => {
  try {
    const { userId } = req.user;

    await prisma.notifications.updateMany({
      where: {
        user_id: userId,
        is_read: false,
      },
      data: {
        is_read: true,
        read_at: new Date(),
      },
    });

    res.json({
      success: true,
      message: "All notifications marked as read",
    });
  } catch (error) {
    console.error("Error marking all notifications as read:", error);
    res.status(500).json({
      success: false,
      message: "Failed to mark notifications as read",
      error: error.message,
    });
  }
};

/**
 * Delete a notification
 */
export const deleteNotification = async (req, res) => {
  try {
    const { notificationId } = req.params;
    const { userId } = req.user;

    const notification = await prisma.notifications.findFirst({
      where: {
        id: parseInt(notificationId),
        user_id: userId,
      },
    });

    if (!notification) {
      return res.status(404).json({
        success: false,
        message: "Notification not found",
      });
    }

    await prisma.notifications.delete({
      where: { id: parseInt(notificationId) },
    });

    res.json({
      success: true,
      message: "Notification deleted successfully",
    });
  } catch (error) {
    console.error("Error deleting notification:", error);
    res.status(500).json({
      success: false,
      message: "Failed to delete notification",
      error: error.message,
    });
  }
};

/**
 * Get notification statistics for a user
 */
export const getNotificationStats = async (req, res) => {
  try {
    const { userId } = req.user;

    const [total, unread, read] = await Promise.all([
      prisma.notifications.count({ where: { user_id: userId } }),
      prisma.notifications.count({
        where: { user_id: userId, is_read: false },
      }),
      prisma.notifications.count({ where: { user_id: userId, is_read: true } }),
    ]);

    // Get notifications by type
    const byType = await prisma.notifications.groupBy({
      by: ["type"],
      where: { user_id: userId },
      _count: { type: true },
    });

    // Get notifications by priority (if priority field exists)
    const byPriority = await prisma.notifications.groupBy({
      by: ["type"], // Using type as priority since priority field doesn't exist in schema
      where: { user_id: userId },
      _count: { type: true },
    });

    res.json({
      success: true,
      data: {
        total,
        unread,
        read,
        byType: byType.reduce((acc, item) => {
          acc[item.type] = item._count.type;
          return acc;
        }, {}),
        byPriority: byPriority.reduce((acc, item) => {
          acc[item.priority] = item._count.priority;
          return acc;
        }, {}),
      },
    });
  } catch (error) {
    console.error("Error fetching notification stats:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch notification statistics",
      error: error.message,
    });
  }
};

/**
 * Create a new notification (for testing/admin purposes)
 */
export const createNotification = async (req, res) => {
  try {
    const { user_id, type, title, message, redirect_url, meta } = req.body;

    // Validate required fields
    if (!user_id || !type || !title || !message) {
      return res.status(400).json({
        success: false,
        message: "Missing required fields: user_id, type, title, message",
      });
    }

    // Create notification directly using Prisma
    const notification = await prisma.notifications.create({
      data: {
        user_id: parseInt(user_id),
        title,
        message,
        type,
        is_read: false,
        redirect_url: redirect_url || null,
        meta: meta || null,
        created_at: new Date(),
        read_at: null,
        expires_at: null,
      },
    });

    // Send real-time notification if socket is available
    try {
      const io = getIO();
      io.to(`user_${user_id}`).emit("notification", {
        id: notification.id,
        type: notification.type,
        title: notification.title,
        message: notification.message,
        timestamp: notification.created_at,
      });
      console.log(
        `📢 [SOCKET] Notification sent to user ${user_id}: ${notification.title}`,
      );
    } catch (socketError) {
      console.warn(
        "Socket notification failed, but notification was created:",
        socketError.message,
      );
    }

    res.status(201).json({
      success: true,
      data: notification,
      message: "Notification created successfully",
    });
  } catch (error) {
    console.error("Error creating notification:", error);
    res.status(500).json({
      success: false,
      message: "Failed to create notification",
      error: error.message,
    });
  }
};

/**
 * Send announcement to all users or specific roles
 */
export const sendAnnouncement = async (req, res) => {
  try {
    const { title, message, priority = "MEDIUM", targetRoles = [] } = req.body;

    if (!title || !message) {
      return res.status(400).json({
        success: false,
        message: "Title and message are required",
      });
    }

    const announcement = {
      id: Date.now(),
      title,
      message,
      priority,
      timestamp: new Date(),
      targetRoles,
    };

    // Send via socket if available
    try {
      const io = getIO();
      if (targetRoles.length > 0) {
        for (const role of targetRoles) {
          io.to(`role_${role}`).emit("announcement", announcement);
          console.log(
            `📢 [SOCKET] Announcement sent to role ${role}: ${announcement.title}`,
          );
        }
      } else {
        io.emit("announcement", announcement);
        console.log(
          `📢 [SOCKET] Announcement broadcasted to all users: ${announcement.title}`,
        );
      }
    } catch (socketError) {
      console.warn("Socket announcement failed:", socketError.message);
    }

    res.json({
      success: true,
      data: announcement,
      message: "Announcement sent successfully",
    });
  } catch (error) {
    console.error("Error sending announcement:", error);
    res.status(500).json({
      success: false,
      message: "Failed to send announcement",
      error: error.message,
    });
  }
};

export default {
  getUserNotifications,
  markNotificationAsRead,
  markAllNotificationsAsRead,
  deleteNotification,
  getNotificationStats,
  createNotification,
  sendAnnouncement,
};
