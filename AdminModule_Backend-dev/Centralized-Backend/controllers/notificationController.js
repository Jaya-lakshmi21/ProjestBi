import { PrismaClient } from '@prisma/client';
import { getIO } from '../sockets/index.js';
import { generateCacheKey, getOrSet, invalidatePattern } from '../utils/redisCache.js';
import ResponseUtils from '../utils/ResponseUtils.js';

const prisma = new PrismaClient();

export const getUserNotifications = async (req, res) => {
  try {
    const { userId, appId, locationId } = req.user;
    const { page = 1, limit, read = null, uid = null, status = null, type = null } = req.query;

    console.log(`📬 Fetching notifications for appId: ${appId}, userId: ${userId}`);

    // Cache key for notifications (1 minute TTL - notifications change frequently)
    const cacheKey = generateCacheKey('notifications:user', {
      userId,
      appId,
      page,
      limit,
      read,
      uid,
      status,
      type,
    });
    const result = await getOrSet(
      cacheKey,
      async () => {
        // Check if this is a TGNPDCL project
        if (appId === 'TGNPDCL') {
          // Fetch from escalation_notifications table
          const where = {};

          // Filter by status only if explicitly provided
          if (status !== null && status !== undefined && status !== '') {
            where.status = status;
          }
          // Otherwise fetch ALL notifications (active + resolved)

          // Filter by type
          if (type) {
            where.type = type;
          }

          console.log(`🔍 TGNPDCL Query where:`, where);

          // Build query options
          const queryOptions = {
            where,
            orderBy: { createdat: 'desc' },
            include: {
              meters: {
                select: {
                  id: true,
                  meterNumber: true,
                  serialNumber: true,
                  dtrs: {
                    select: {
                      id: true,
                      dtrNumber: true,
                      serialNumber: true,
                      locations: {
                        select: {
                          id: true,
                          name: true,
                          address: true,
                        },
                      },
                    },
                  },
                },
              },
            },
          };

          // Only apply pagination if limit is provided
          if (limit) {
            const skip = (page - 1) * parseInt(limit);
            queryOptions.skip = skip;
            queryOptions.take = parseInt(limit);
          }

          // Fetch escalation notifications
          const notifications = await prisma.escalation_notifications.findMany(queryOptions);

          console.log(`✅ Found ${notifications.length} TGNPDCL notifications`);

          // Count total rows for pagination
          const total = await prisma.escalation_notifications.count({ where });

          // Map escalation notifications to unified notification format
          const mappedNotifications = notifications.map(notification => ({
            id: notification.id,
            type: notification.type,
            level: notification.level,
            title: notification.abnormalitytype || notification.type || 'System Alert',
            message: notification.message,
            status: notification.status,
            is_read: notification.status === 'resolved',
            created_at: notification.createdat,
            read_at: notification.resolvedat,
            scheduled_for: notification.scheduledfor,
            sent_at: notification.sentat,
            resolved_at: notification.resolvedat,
            dtr_number: notification.dtrnumber,
            meter_number: notification.meternumber,
            abnormality_type: notification.abnormalitytype,
            meter: notification.meters,
            redirect_url: null,
            meta: {
              dtrNumber: notification.dtrnumber,
              meterNumber: notification.meternumber,
              abnormalityType: notification.abnormalitytype,
              level: notification.level,
            },
          }));

          return {
            success: true,
            data: {
              notifications: mappedNotifications,
              pagination: {
                page: parseInt(page),
                limit: limit ? parseInt(limit) : null,
                total,
                pages: limit ? Math.ceil(total / parseInt(limit)) : 1,
              },
            },
          };
        } else {
          // GMR or other projects - fetch from notifications table
          const where = { user_id: userId };

          // Filter by read status only if explicitly provided
          if (read !== null && read !== undefined && read !== '') {
            where.is_read = read === 'true';
          }
          // Otherwise fetch ALL notifications (read + unread)

          if (uid) where.uid = uid;

          console.log(`🔍 GMR Query where:`, where);

          // Build query options
          const queryOptions = {
            where,
            orderBy: { created_at: 'desc' },
          };

          // Only apply pagination if limit is provided
          if (limit) {
            const skip = (page - 1) * parseInt(limit);
            queryOptions.skip = skip;
            queryOptions.take = parseInt(limit);
          }

          // Step 1: fetch notifications
          const notifications = await prisma.notifications.findMany(queryOptions);

          console.log(`✅ Found ${notifications.length} GMR notifications`);

          // Step 2: fetch related users
          const notificationsWithUser = await Promise.all(
            notifications.map(async n => {
              const user = await prisma.users.findUnique({
                where: { id: n.user_id },
                select: { id: true, firstName: true, lastName: true, email: true },
              });
              return { ...n, user };
            })
          );

          // Step 3: count total
          const total = await prisma.notifications.count({ where });

          // Step 4: format notifications
          const formattedNotifications = notificationsWithUser.map(n => ({
            ...n,
            id: n.id.toString(),
            user: n.user ? { ...n.user, id: n.user.id.toString() } : null,
          }));

          return {
            success: true,
            data: {
              notifications: formattedNotifications,
              pagination: {
                page: parseInt(page),
                limit: limit ? parseInt(limit) : null,
                total,
                pages: limit ? Math.ceil(total / parseInt(limit)) : 1,
              },
            },
          };
        }
      },
      60
    ); // Cache for 1 minute

    return ResponseUtils.sendSuccess(res, {
      data: result.data,
      meta: result.pagination ? { pagination: result.pagination } : undefined,
      message: 'User notifications retrieved successfully',
    });
  } catch (error) {
    console.error('❌ Error fetching user notifications:', error);
    return ResponseUtils.handleControllerError(error, res, 'Get User Notifications');
  }
};

export const markNotificationAsRead = async (req, res) => {
  try {
    const { notificationId } = req.params;
    const { userId, appId } = req.user;

    console.log(`📝 [SINGLE] Marking notification ${notificationId} as read for appId: ${appId}`);

    if (appId === 'TGNPDCL') {
      // For TGNPDCL, mark escalation notification as resolved
      const notification = await prisma.escalation_notifications.findFirst({
        where: {
          id: parseInt(notificationId),
        },
      });

      if (!notification) {
        console.log(`❌ Notification ${notificationId} not found`);
        return ResponseUtils.sendError(res, {
          statusCode: 404,
          code: 'NOT_FOUND',
          message: 'Notification not found',
          hint: 'Please verify the notification ID and try again',
        });
      }

      console.log(
        `🔄 Updating notification ${notificationId} from status '${notification.status}' to 'resolved'`
      );

      const updatedNotification = await prisma.escalation_notifications.update({
        where: { id: parseInt(notificationId) },
        data: {
          status: 'resolved',
          resolvedat: new Date(),
        },
      });

      console.log(`✅ Successfully marked notification ${notificationId} as resolved`);

      // Invalidate notification-related caches
      await invalidatePattern(`notifications:*`);

      return ResponseUtils.sendSuccess(res, {
        data: updatedNotification,
        message: 'Notification marked as resolved',
      });
    } else {
      // For GMR, mark notification as read
      const notification = await prisma.notifications.findFirst({
        where: {
          id: parseInt(notificationId),
          user_id: userId,
        },
      });

      if (!notification) {
        return ResponseUtils.sendError(res, {
          statusCode: 404,
          code: 'NOT_FOUND',
          message: 'Notification not found',
          hint: 'Please verify the notification ID and try again',
        });
      }

      const updatedNotification = await prisma.notifications.update({
        where: { id: parseInt(notificationId) },
        data: {
          is_read: true,
          read_at: new Date(),
        },
      });

      // Invalidate notification-related caches
      await invalidatePattern(`notifications:*`);

      return ResponseUtils.sendSuccess(res, {
        data: updatedNotification,
        message: 'Notification marked as read',
      });
    }
  } catch (error) {
    console.error('Error marking notification as read:', error);
    return ResponseUtils.handleControllerError(error, res, 'Mark Notification As Read');
  }
};

export const markAllNotificationsAsRead = async (req, res) => {
  try {
    const { userId, appId } = req.user;

    console.log(`📝 [MARK-ALL] Request to mark all notifications as read for appId: ${appId}`);

    let updatedCount = 0;

    if (appId === 'TGNPDCL') {
      console.log(`🔍 [MARK-ALL] Searching for unresolved TGNPDCL notifications...`);

      // For TGNPDCL, mark ALL unresolved escalation notifications as resolved
      // This includes 'active', 'sent', 'pending', etc. - any status that is NOT 'resolved'
      const result = await prisma.escalation_notifications.updateMany({
        where: {
          status: { not: 'resolved' },
        },
        data: {
          status: 'resolved',
          resolvedat: new Date(),
        },
      });

      updatedCount = result.count;
      console.log(
        `✅ Marked ${updatedCount} TGNPDCL escalation notifications as resolved (including 'sent' status)`
      );
    } else {
      // For GMR, mark all notifications as read
      const result = await prisma.notifications.updateMany({
        where: {
          user_id: userId,
          is_read: false,
        },
        data: {
          is_read: true,
          read_at: new Date(),
        },
      });

      updatedCount = result.count;
      console.log(`✅ Marked ${updatedCount} GMR notifications as read for user ${userId}`);
    }

    // Invalidate notification-related caches
    await invalidatePattern(`notifications:*`);

    return ResponseUtils.sendSuccess(res, {
      data: { count: updatedCount },
      message: `All notifications marked as read (${updatedCount} updated)`,
    });
  } catch (error) {
    console.error('❌ Error marking all notifications as read:', error);
    return ResponseUtils.handleControllerError(error, res, 'Mark All Notifications As Read');
  }
};

export const deleteNotification = async (req, res) => {
  try {
    const { notificationId } = req.params;
    const { userId, appId } = req.user;

    if (appId === 'TGNPDCL') {
      // For TGNPDCL, delete escalation notification
      const notification = await prisma.escalation_notifications.findFirst({
        where: {
          id: parseInt(notificationId),
        },
      });

      if (!notification) {
        return ResponseUtils.sendError(res, {
          statusCode: 404,
          code: 'NOT_FOUND',
          message: 'Notification not found',
          hint: 'Please verify the notification ID and try again',
        });
      }

      await prisma.escalation_notifications.delete({
        where: { id: parseInt(notificationId) },
      });
    } else {
      // For GMR, delete notification
      const notification = await prisma.notifications.findFirst({
        where: {
          id: parseInt(notificationId),
          user_id: userId,
        },
      });

      if (!notification) {
        return ResponseUtils.sendError(res, {
          statusCode: 404,
          code: 'NOT_FOUND',
          message: 'Notification not found',
          hint: 'Please verify the notification ID and try again',
        });
      }

      await prisma.notifications.delete({
        where: { id: parseInt(notificationId) },
      });
    }

    // Invalidate notification-related caches
    await invalidatePattern(`notifications:*`);

    return ResponseUtils.sendSuccess(res, {
      message: 'Notification deleted successfully',
    });
  } catch (error) {
    console.error('Error deleting notification:', error);
    return ResponseUtils.handleControllerError(error, res, 'Delete Notification');
  }
};

export const getNotificationStats = async (req, res) => {
  try {
    const { userId, appId } = req.user;

    // Cache notification stats (1 minute TTL)
    const cacheKey = generateCacheKey('notifications:stats', { userId, appId });
    const result = await getOrSet(
      cacheKey,
      async () => {
        if (appId === 'TGNPDCL') {
          // For TGNPDCL, get stats from escalation_notifications
          const [total, active, resolved] = await Promise.all([
            prisma.escalation_notifications.count({}),
            prisma.escalation_notifications.count({ where: { status: 'active' } }),
            prisma.escalation_notifications.count({ where: { status: 'resolved' } }),
          ]);

          // Get notifications by type
          const byType = await prisma.escalation_notifications.groupBy({
            by: ['type'],
            _count: { type: true },
          });

          // Get notifications by level (escalation level)
          const byLevel = await prisma.escalation_notifications.groupBy({
            by: ['level'],
            _count: { level: true },
          });

          return {
            success: true,
            data: {
              total,
              unread: active,
              read: resolved,
              active,
              resolved,
              byType: byType.reduce((acc, item) => {
                acc[item.type] = item._count.type;
                return acc;
              }, {}),
              byLevel: byLevel.reduce((acc, item) => {
                acc[`level_${item.level}`] = item._count.level;
                return acc;
              }, {}),
            },
          };
        } else {
          // For GMR, get stats from notifications
          const [total, unread, read] = await Promise.all([
            prisma.notifications.count({ where: { user_id: userId } }),
            prisma.notifications.count({ where: { user_id: userId, is_read: false } }),
            prisma.notifications.count({ where: { user_id: userId, is_read: true } }),
          ]);

          // Get notifications by type
          const byType = await prisma.notifications.groupBy({
            by: ['type'],
            where: { user_id: userId },
            _count: { type: true },
          });

          return {
            success: true,
            data: {
              total,
              unread,
              read,
              byType: byType.reduce((acc, item) => {
                acc[item.type] = item._count.type;
                return acc;
              }, {}),
            },
          };
        }
      },
      60
    ); // Cache for 1 minute

    return ResponseUtils.sendSuccess(res, {
      data: result.data,
      message: 'Notification statistics retrieved successfully',
    });
  } catch (error) {
    console.error('Error fetching notification stats:', error);
    return ResponseUtils.handleControllerError(error, res, 'Get Notification Stats');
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
      return ResponseUtils.sendError(res, {
        statusCode: 400,
        code: 'BAD_REQUEST',
        message: 'Missing required fields: user_id, type, title, message',
        hint: 'Please provide all required fields in the request body',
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
      io.to(`user_${user_id}`).emit('notification', {
        id: notification.id,
        type: notification.type,
        title: notification.title,
        message: notification.message,
        timestamp: notification.created_at,
      });
      console.log(`📢 [SOCKET] Notification sent to user ${user_id}: ${notification.title}`);
    } catch (socketError) {
      console.warn(
        'Socket notification failed, but notification was created:',
        socketError.message
      );
    }

    return ResponseUtils.sendSuccess(res, {
      statusCode: 201,
      data: notification,
      message: 'Notification created successfully',
    });
  } catch (error) {
    console.error('Error creating notification:', error);
    return ResponseUtils.handleControllerError(error, res, 'Create Notification');
  }
};

/**
 * Send announcement to all users or specific roles
 */
export const sendAnnouncement = async (req, res) => {
  try {
    const { title, message, priority = 'MEDIUM', targetRoles = [] } = req.body;

    if (!title || !message) {
      return ResponseUtils.sendError(res, {
        statusCode: 400,
        code: 'BAD_REQUEST',
        message: 'Title and message are required',
        hint: 'Please provide both title and message in the request body',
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
          io.to(`role_${role}`).emit('announcement', announcement);
          console.log(`📢 [SOCKET] Announcement sent to role ${role}: ${announcement.title}`);
        }
      } else {
        io.emit('announcement', announcement);
        console.log(`📢 [SOCKET] Announcement broadcasted to all users: ${announcement.title}`);
      }
    } catch (socketError) {
      console.warn('Socket announcement failed:', socketError.message);
    }

    return ResponseUtils.sendSuccess(res, {
      data: announcement,
      message: 'Announcement sent successfully',
    });
  } catch (error) {
    console.error('Error sending announcement:', error);
    return ResponseUtils.handleControllerError(error, res, 'Send Announcement');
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
