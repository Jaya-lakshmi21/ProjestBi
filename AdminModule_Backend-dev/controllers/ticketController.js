import { PrismaClient } from '@prisma/client';
import { asyncHandler, AppError } from '../middleware/errorHandler.js';
import ResponseUtils from '../utils/ResponseUtils.js';
import PaginationService from '../utils/Pagination.js';

const prisma = new PrismaClient();

// =====================================
// TICKET MANAGEMENT
// =====================================

export const createTicket = asyncHandler(async (req, res) => {
  const {
    title,
    description,
    type,
    category,
    priority,
    appId,
    customerName,
    customerEmail,
    customerPhone,
    tags,
  } = req.body;

  // Validate required fields
  if (!title || !description || !type || !category) {
    throw new AppError('Title, description, type, and category are required', 400);
  }

  // Generate ticket number
  const ticketCount = await prisma.supportTickets.count();
  const ticketNumber = `TICK-${String(ticketCount + 1).padStart(6, '0')}`;

  // Create ticket
  const ticket = await prisma.supportTickets.create({
    data: {
      ticketNumber,
      title,
      description,
      type,
      category,
      priority: priority || 'MEDIUM',
      status: 'OPEN',
      appId: appId ? parseInt(appId) : null,
      createdById: req.user.id,
      customerName,
      customerEmail,
      customerPhone,
      tags: tags || [],
    },
    include: {
      createdBy: {
        select: {
          id: true,
          username: true,
          firstName: true,
          lastName: true,
        },
      },
      app: {
        select: {
          id: true,
          name: true,
          subdomain: true,
        },
      },
    },
  });

  // Log activity
  await prisma.appAuditLogs.create({
    data: {
      appId: appId ? parseInt(appId) : null,
      userId: req.user.id,
      action: 'CREATE',
      resource: 'tickets',
      resourceId: ticket.id,
      details: { ticketNumber, title },
      ipAddress: req.ip,
    },
  });

  const traceId = req.headers['x-trace-id'] || null;

  return ResponseUtils.sendSuccess(res, {
    statusCode: 201,
    data: ticket,
    message: 'Ticket created successfully',
    traceId,
  });
});

export const getAllTickets = asyncHandler(async (req, res) => {
  const {
    page = 1,
    limit = 10,
    search,
    status,
    priority,
    type,
    category,
    appId,
    assignedToId,
  } = req.query;
  const skip = (page - 1) * limit;

  const where = {};

  if (search) {
    where.OR = [
      { title: { contains: search, mode: 'insensitive' } },
      { description: { contains: search, mode: 'insensitive' } },
      { ticketNumber: { contains: search, mode: 'insensitive' } },
      { customerName: { contains: search, mode: 'insensitive' } },
      { customerEmail: { contains: search, mode: 'insensitive' } },
    ];
  }

  if (status) where.status = status;
  if (priority) where.priority = priority;
  if (type) where.type = type;
  if (category) where.category = category;
  if (appId) where.appId = parseInt(appId);
  if (assignedToId) where.assignedToId = parseInt(assignedToId);

  // Filter by user permissions
  if (req.user.role !== 'SUPER_ADMIN') {
    where.OR = [
      { createdById: req.user.id },
      { assignedToId: req.user.id },
      { appId: { in: await getUserAppIds(req.user.id) } },
    ];
  }

  const [tickets, total] = await Promise.all([
    prisma.supportTickets.findMany({
      where,
      include: {
        createdBy: {
          select: {
            id: true,
            username: true,
            firstName: true,
            lastName: true,
          },
        },
        assignedTo: {
          select: {
            id: true,
            username: true,
            firstName: true,
            lastName: true,
          },
        },
        app: {
          select: {
            id: true,
            name: true,
            subdomain: true,
          },
        },
        comments: {
          orderBy: { createdAt: 'desc' },
          take: 1,
          include: {
            user: {
              select: {
                username: true,
                firstName: true,
                lastName: true,
              },
            },
          },
        },
        _count: {
          select: {
            comments: true,
            attachments: true,
          },
        },
      },
      skip: parseInt(skip),
      take: parseInt(limit),
      orderBy: { createdAt: 'desc' },
    }),
    prisma.supportTickets.count({ where }),
  ]);

  const traceId = req.headers['x-trace-id'] || null;

  const paginationMeta = ResponseUtils.paginationMeta({
    currentPage: parseInt(page),
    pageSize: parseInt(limit),
    totalCount: total,
  });

  return ResponseUtils.sendSuccess(res, {
    data: tickets,
    meta: paginationMeta,
    message: 'Tickets retrieved successfully',
    traceId,
  });
});

export const getTicketById = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const ticket = await prisma.supportTickets.findUnique({
    where: { id: parseInt(id) },
    include: {
      createdBy: {
        select: {
          id: true,
          username: true,
          firstName: true,
          lastName: true,
        },
      },
      assignedTo: {
        select: {
          id: true,
          username: true,
          firstName: true,
          lastName: true,
        },
      },
      app: {
        select: {
          id: true,
          name: true,
          subdomain: true,
        },
      },
      comments: {
        orderBy: { createdAt: 'asc' },
        include: {
          user: {
            select: {
              id: true,
              username: true,
              firstName: true,
              lastName: true,
            },
          },
        },
      },
      attachments: {
        orderBy: { uploadedAt: 'desc' },
      },
      history: {
        orderBy: { createdAt: 'desc' },
        include: {
          user: {
            select: {
              username: true,
              firstName: true,
              lastName: true,
            },
          },
        },
      },
    },
  });

  if (!ticket) {
    throw new AppError('Ticket not found', 404);
  }

  const traceId = req.headers['x-trace-id'] || null;

  return ResponseUtils.sendSuccess(res, {
    data: ticket,
    message: 'Ticket retrieved successfully',
    traceId,
  });
});

export const updateTicket = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const updateData = req.body;

  // Check if ticket exists
  const existingTicket = await prisma.supportTickets.findUnique({
    where: { id: parseInt(id) },
  });

  if (!existingTicket) {
    throw new AppError('Ticket not found', 404);
  }

  // Check permissions
  if (
    req.user.role !== 'SUPER_ADMIN' &&
    existingTicket.createdById !== req.user.id &&
    existingTicket.assignedToId !== req.user.id
  ) {
    throw new AppError('You do not have permission to update this ticket', 403);
  }

  // Track changes for history
  const changes = {};
  Object.keys(updateData).forEach(key => {
    if (existingTicket[key] !== updateData[key]) {
      changes[key] = {
        old: existingTicket[key],
        new: updateData[key],
      };
    }
  });

  // Update ticket
  const updatedTicket = await prisma.supportTickets.update({
    where: { id: parseInt(id) },
    data: updateData,
  });

  // Log changes in history
  if (Object.keys(changes).length > 0) {
    await prisma.ticketHistory.create({
      data: {
        ticketId: parseInt(id),
        userId: req.user.id,
        action: 'UPDATE',
        details: changes,
        ipAddress: req.ip,
      },
    });
  }

  const traceId = req.headers['x-trace-id'] || null;

  return ResponseUtils.sendSuccess(res, {
    data: updatedTicket,
    message: 'Ticket updated successfully',
    traceId,
  });
});

export const assignTicket = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { assignedToId } = req.body;

  if (!assignedToId) {
    throw new AppError('Assigned user ID is required', 400);
  }

  // Check if ticket exists
  const ticket = await prisma.supportTickets.findUnique({
    where: { id: parseInt(id) },
  });

  if (!ticket) {
    throw new AppError('Ticket not found', 404);
  }

  // Check if user exists
  const user = await prisma.adminUsers.findUnique({
    where: { id: parseInt(assignedToId) },
  });

  if (!user) {
    throw new AppError('Assigned user not found', 404);
  }

  // Update ticket assignment
  const updatedTicket = await prisma.supportTickets.update({
    where: { id: parseInt(id) },
    data: {
      assignedToId: parseInt(assignedToId),
      assignedAt: new Date(),
      status: 'ASSIGNED',
    },
  });

  // Log assignment in history
  await prisma.ticketHistory.create({
    data: {
      ticketId: parseInt(id),
      userId: req.user.id,
      action: 'ASSIGN',
      details: {
        assignedTo: user.username,
        assignedToId: parseInt(assignedToId),
      },
      ipAddress: req.ip,
    },
  });

  const traceId = req.headers['x-trace-id'] || null;

  return ResponseUtils.sendSuccess(res, {
    data: updatedTicket,
    message: 'Ticket assigned successfully',
    traceId,
  });
});

export const changeTicketStatus = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { status } = req.body;

  if (!status) {
    throw new AppError('Status is required', 400);
  }

  // Check if ticket exists
  const ticket = await prisma.supportTickets.findUnique({
    where: { id: parseInt(id) },
  });

  if (!ticket) {
    throw new AppError('Ticket not found', 404);
  }

  // Update ticket status
  const updateData = { status };

  if (status === 'RESOLVED') {
    updateData.resolvedAt = new Date();
  } else if (status === 'CLOSED') {
    updateData.closedAt = new Date();
  }

  const updatedTicket = await prisma.supportTickets.update({
    where: { id: parseInt(id) },
    data: updateData,
  });

  // Log status change in history
  await prisma.ticketHistory.create({
    data: {
      ticketId: parseInt(id),
      userId: req.user.id,
      action: 'STATUS_CHANGE',
      oldValue: ticket.status,
      newValue: status,
      ipAddress: req.ip,
    },
  });

  const traceId = req.headers['x-trace-id'] || null;

  return ResponseUtils.sendSuccess(res, {
    data: updatedTicket,
    message: 'Ticket status updated successfully',
    traceId,
  });
});

// =====================================
// TICKET COMMENTS
// =====================================

export const addTicketComment = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { comment, isInternal } = req.body;

  if (!comment) {
    throw new AppError('Comment is required', 400);
  }

  // Check if ticket exists
  const ticket = await prisma.supportTickets.findUnique({
    where: { id: parseInt(id) },
  });

  if (!ticket) {
    throw new AppError('Ticket not found', 404);
  }

  // Create comment
  const newComment = await prisma.ticketComments.create({
    data: {
      ticketId: parseInt(id),
      userId: req.user.id,
      comment,
      isInternal: isInternal || false,
    },
    include: {
      user: {
        select: {
          id: true,
          username: true,
          firstName: true,
          lastName: true,
        },
      },
    },
  });

  // Log comment in history
  await prisma.ticketHistory.create({
    data: {
      ticketId: parseInt(id),
      userId: req.user.id,
      action: 'ADD_COMMENT',
      details: {
        commentId: newComment.id,
        isInternal: isInternal || false,
      },
      ipAddress: req.ip,
    },
  });

  const traceId = req.headers['x-trace-id'] || null;

  return ResponseUtils.sendSuccess(res, {
    statusCode: 201,
    data: newComment,
    message: 'Comment added successfully',
    traceId,
  });
});

export const updateTicketComment = asyncHandler(async (req, res) => {
  const { id, commentId } = req.params;
  const { comment } = req.body;

  if (!comment) {
    throw new AppError('Comment is required', 400);
  }

  // Check if comment exists
  const existingComment = await prisma.ticketComments.findUnique({
    where: { id: parseInt(commentId) },
  });

  if (!existingComment) {
    throw new AppError('Comment not found', 404);
  }

  // Check permissions
  if (req.user.role !== 'SUPER_ADMIN' && existingComment.userId !== req.user.id) {
    throw new AppError('You do not have permission to update this comment', 403);
  }

  // Update comment
  const updatedComment = await prisma.ticketComments.update({
    where: { id: parseInt(commentId) },
    data: { comment },
    include: {
      user: {
        select: {
          id: true,
          username: true,
          firstName: true,
          lastName: true,
        },
      },
    },
  });

  const traceId = req.headers['x-trace-id'] || null;

  return ResponseUtils.sendSuccess(res, {
    data: updatedComment,
    message: 'Comment updated successfully',
    traceId,
  });
});

export const deleteTicketComment = asyncHandler(async (req, res) => {
  const { commentId } = req.params;

  // Check if comment exists
  const comment = await prisma.ticketComments.findUnique({
    where: { id: parseInt(commentId) },
  });

  if (!comment) {
    throw new AppError('Comment not found', 404);
  }

  // Check permissions
  if (req.user.role !== 'SUPER_ADMIN' && comment.userId !== req.user.id) {
    throw new AppError('You do not have permission to delete this comment', 403);
  }

  // Delete comment
  await prisma.ticketComments.delete({
    where: { id: parseInt(commentId) },
  });

  const traceId = req.headers['x-trace-id'] || null;

  return ResponseUtils.sendSuccess(res, {
    data: {},
    message: 'Comment deleted successfully',
    traceId,
  });
});

// =====================================
// TICKET ATTACHMENTS
// =====================================

export const uploadTicketAttachment = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { fileName, originalName, filePath, fileSize, mimeType } = req.body;

  if (!fileName || !originalName || !filePath || !fileSize || !mimeType) {
    throw new AppError('All file information is required', 400);
  }

  // Check if ticket exists
  const ticket = await prisma.supportTickets.findUnique({
    where: { id: parseInt(id) },
  });

  if (!ticket) {
    throw new AppError('Ticket not found', 404);
  }

  // Create attachment record
  const attachment = await prisma.ticketAttachments.create({
    data: {
      ticketId: parseInt(id),
      fileName,
      originalName,
      filePath,
      fileSize: parseInt(fileSize),
      mimeType,
    },
  });

  // Log attachment in history
  await prisma.ticketHistory.create({
    data: {
      ticketId: parseInt(id),
      userId: req.user.id,
      action: 'ADD_ATTACHMENT',
      details: {
        attachmentId: attachment.id,
        fileName: originalName,
      },
      ipAddress: req.ip,
    },
  });

  const traceId = req.headers['x-trace-id'] || null;

  return ResponseUtils.sendSuccess(res, {
    statusCode: 201,
    data: attachment,
    message: 'Attachment uploaded successfully',
    traceId,
  });
});

export const deleteTicketAttachment = asyncHandler(async (req, res) => {
  const { attachmentId } = req.params;

  // Check if attachment exists
  const attachment = await prisma.ticketAttachments.findUnique({
    where: { id: parseInt(attachmentId) },
  });

  if (!attachment) {
    throw new AppError('Attachment not found', 404);
  }

  // Delete attachment
  await prisma.ticketAttachments.delete({
    where: { id: parseInt(attachmentId) },
  });

  const traceId = req.headers['x-trace-id'] || null;

  return ResponseUtils.sendSuccess(res, {
    data: {},
    message: 'Attachment deleted successfully',
    traceId,
  });
});

// =====================================
// HELPER FUNCTIONS
// =====================================

async function getUserAppIds(userId) {
  const userApps = await prisma.generatedApps.findMany({
    where: {
      OR: [{ createdById: userId }, { managedById: userId }],
    },
    select: { id: true },
  });

  return userApps.map(app => app.id);
}
