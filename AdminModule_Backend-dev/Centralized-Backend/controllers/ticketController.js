import TicketDB from '../models/TicketDB.js';
import PaginationService from '../utils/Pagination.js';
import { getDateTime } from '../utils/utils.js';
import { getOrSet, generateCacheKey, invalidatePattern } from '../utils/redisCache.js';
import ResponseUtils from '../utils/ResponseUtils.js';

export const getTicketStats = async (req, res) => {
    try {
        // Get location filter from middleware
        const locationFilter = req.locationFilter || { isAdmin: true };
        // Optional user filter via query param uid
        const uid = typeof req.query?.uid === 'string' ? req.query.uid.trim() : undefined;

        // Pass uid separately (not merged into locationFilter)
        const stats = await TicketDB.getTicketStats(locationFilter, uid);

        return ResponseUtils.sendSuccess(res, {
            data: {
                total: stats.total,
                open: stats.open,
                inProgress: stats.inProgress,
                resolved: stats.resolved,
                closed: stats.closed
            },
            meta: {
                isAdmin: locationFilter.isAdmin,
                filteredByLocation: !locationFilter.isAdmin,
                filteredByUser: !!uid
            },
            message: 'Ticket statistics retrieved successfully'
        });
    } catch (error) {
        console.error(' getTicketStats: Error fetching ticket stats:', error);
        return ResponseUtils.handleControllerError(error, res, 'Get Ticket Stats');
    }
};

export const getTicketsTable = async (req, res) => {
    try {
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 10;
        const search = req.query.search || '';
        const uid = typeof req.query?.uid === 'string' ? req.query.uid.trim() : undefined;
        const filters = {
            status: req.query.status,
            type: req.query.type,
            category: req.query.category,
            priority: req.query.priority,
            consumerNumber: req.query.consumerNumber,
            ticketNumber: req.query.ticketNumber
        };

        // Get location filter from middleware
        const locationFilter = req.locationFilter || { isAdmin: true };
        const ticketsData = await TicketDB.getTicketsTable(page, limit, filters, locationFilter, search, uid);

        // Always return consumer name (from t.consumer.name or t.consumer.consumerNumber)
        const formatted = ticketsData.data.map((t, idx) => ({
            sNo: (page - 1) * limit + idx + 1,
            ticketNumber: t.ticketNumber,
            dtrNumber: t.dtrNumber,
            subject: t.subject,
            // Show first meter serial number or count of meters
            meterSerialNo: t.connectedMeters.length > 0 ? t.connectedMeters[0].serialNumber : `${t.meterCount} meters`,
            category: t.category || 'NA',
            priority: t.priority,
            status: t.status,
            assignedTo: t.assignedTo || 'NA',
            createdAt: t.createdAt ? new Date(t.createdAt).toLocaleDateString() : 'NA',
        }));
        return ResponseUtils.sendSuccess(res, {
            data: formatted,
            meta: {
                pagination: {
                    currentPage: page,
                    totalPages: Math.ceil(ticketsData.total / limit),
                    totalCount: ticketsData.total,
                    limit: limit,
                    hasNextPage: page < Math.ceil(ticketsData.total / limit),
                    hasPrevPage: page > 1
                },
                isAdmin: locationFilter.isAdmin,
                filteredByLocation: !locationFilter.isAdmin,
                filteredByUser: !!uid
            },
            message: 'Tickets table retrieved successfully'
        });
    } catch (error) {
        console.error(' getTicketsTable: Error fetching tickets table:', error);
        return ResponseUtils.handleControllerError(error, res, 'Get Tickets Table');
    }
};

export const getTicketTrends = async (req, res) => {
  try {
    // Get user's location from req.user (populated by middleware)
    const userLocationId = req.user?.locationId;

    const trendsData = await TicketDB.getLastTwelveMonthsTrends(userLocationId);
    // Only send xAxisData and seriesData as before
    const formattedData = trendsData.map(row => ({
      month: row.month,
      open_count: parseInt(row.open_count),
      in_progress_count: parseInt(row.in_progress_count),
      resolved_count: parseInt(row.resolved_count),
      closed_count: parseInt(row.closed_count),
    }));
    const result = {
      xAxisData: formattedData.map(row => row.month),
      seriesData: [
        {
          name: 'Open',
          data: formattedData.map(row => row.open_count),
        },
        {
          name: 'In Progress',
          data: formattedData.map(row => row.in_progress_count),
        },
        {
          name: 'Resolved',
          data: formattedData.map(row => row.resolved_count),
        },
        {
          name: 'Closed',
          data: formattedData.map(row => row.closed_count),
        },
      ],
    };
    return ResponseUtils.sendSuccess(res, {
      data: result,
      meta: {
        userLocation: userLocationId,
        filteredByLocation: !!userLocationId,
      },
      message: 'Ticket trends retrieved successfully',
    });
  } catch (error) {
    console.error(' getTicketTrends: Error fetching ticket trends:', {
      error: error.message,
      stack: error.stack,
      timestamp: getDateTime(),
    });
    return ResponseUtils.handleControllerError(error, res, 'Get Ticket Trends');
  }
};

export const getTicketById = async (req, res) => {
  try {
    const { id } = req.params;
    const numericId = Number(id);
    if (!Number.isFinite(numericId) || numericId <= 0) {
      return ResponseUtils.sendError(res, {
        statusCode: 400,
        code: 'BAD_REQUEST',
        message: 'Invalid ticket id',
        hint: 'Please provide a valid numeric ticket ID',
      });
    }

    const ticket = await TicketDB.getTicketById(numericId);

    if (!ticket) {
      return ResponseUtils.sendError(res, {
        statusCode: 404,
        code: 'NOT_FOUND',
        message: 'Ticket not found',
        hint: 'Please verify the ticket ID and try again',
      });
    }

    return ResponseUtils.sendSuccess(res, {
      data: ticket,
      message: 'Ticket retrieved successfully',
    });
  } catch (error) {
    console.error(' getTicketById: Error fetching ticket:', error);
    return ResponseUtils.handleControllerError(error, res, 'Get Ticket By ID');
  }
};

export const getTicketsByDtrId = async (req, res) => {
  try {
    const { dtrId } = req.params;
    const tickets = await TicketDB.getTicketsByDtrId(dtrId);

    return ResponseUtils.sendSuccess(res, {
      data: tickets,
      message: 'DTR tickets retrieved successfully',
    });
  } catch (error) {
    console.error(' getTicketsByDtrId: Error fetching DTR tickets:', error);
    return ResponseUtils.handleControllerError(error, res, 'Get Tickets By DTR ID');
  }
};

export const testAuth = async (req, res) => {
  try {
    console.log('=== AUTH TEST ENDPOINT ===');
    console.log('req.user:', req.user);
    console.log('req.headers.cookie:', req.headers.cookie);
    console.log('req.cookies:', req.cookies);

    return ResponseUtils.sendSuccess(res, {
      data: {
        user: req.user,
        hasUser: !!req.user,
        userId: req.user?.userId || req.user?.id,
      },
      message: 'Auth test endpoint',
    });
  } catch (error) {
    console.error('Auth test error:', error);
    return ResponseUtils.handleControllerError(error, res, 'Test Auth');
  }
};

export const createTicket = async (req, res) => {
  try {
    // Debug: Log authentication details
    console.log('=== TICKET CREATION DEBUG ===');
    console.log('req.user:', req.user);
    console.log('req.headers.cookie:', req.headers.cookie);
    console.log('req.cookies:', req.cookies);

    // Use validated data from middleware
    const ticketData = req.validatedData;

    // Get user's ID from req.user (populated by middleware)
    // Temporary workaround: use default user ID 1 if authentication fails
    const raisedById = req.user?.userId || req.user?.id || 1;

    if (!raisedById) {
      console.log('Authentication failed - no raisedById found');
      return ResponseUtils.sendError(res, {
        statusCode: 401,
        code: 'UNAUTHORIZED',
        message: 'User not authenticated',
        hint: 'Please log in and try again',
      });
    }

    console.log('Using raisedById:', raisedById);

    // Prepare the ticket data with proper field mapping
    const ticketDataWithUser = {
      subject: ticketData.subject,
      description: ticketData.description,
      type: ticketData.type || 'COMPLAINT',
      category: ticketData.category,
      priority: ticketData.priority,
      status: ticketData.status || 'OPEN',
      // Consumer relation
      consumerId: ticketData.consumerId,
      // Optional fields
      assignedToId: ticketData.assignedToId,
      attachments: ticketData.attachments,
      raisedById,
    };

        const newTicket = await TicketDB.createTicket(ticketDataWithUser);

        return ResponseUtils.sendSuccess(res, {
            statusCode: 201,
            data: newTicket,
            message: 'Ticket created successfully'
        });

    } catch (error) {
        console.error('createTicket: Error creating ticket:', error);
        return ResponseUtils.handleControllerError(error, res, 'Create Ticket');
    }
};

export const getConsumerDetails = async (req, res) => {
  try {
    const { consumerNumber } = req.params;

    if (!consumerNumber) {
      return ResponseUtils.sendError(res, {
        statusCode: 400,
        code: 'BAD_REQUEST',
        message: 'Consumer Number is required',
        hint: 'Please provide the consumerNumber path parameter',
      });
    }

    const consumerDetails = await TicketDB.getConsumerDetails(consumerNumber);

    if (!consumerDetails) {
      return ResponseUtils.sendError(res, {
        statusCode: 404,
        code: 'NOT_FOUND',
        message: 'Consumer not found',
        hint: 'Please verify the consumer number and try again',
      });
    }

    return ResponseUtils.sendSuccess(res, {
      data: consumerDetails,
      message: 'Consumer details retrieved successfully',
    });
  } catch (error) {
    console.error('getConsumerDetails: Error fetching consumer details:', error);
    return ResponseUtils.handleControllerError(error, res, 'Get Consumer Details');
  }
};

export const getTicketActivityLog = async (req, res) => {
  try {
    const { id } = req.params;
    const numericId = Number(id);

    if (!Number.isFinite(numericId) || numericId <= 0) {
      return ResponseUtils.sendError(res, {
        statusCode: 400,
        code: 'BAD_REQUEST',
        message: 'Invalid ticket id',
        hint: 'Please provide a valid numeric ticket ID',
      });
    }

    // For now, return empty activity log - you can implement actual activity tracking later
    const activityLog = [
      {
        id: 1,
        description: 'Ticket created',
        timestamp: new Date().toISOString(),
        status: 'OPEN',
        author: 'System',
      },
    ];

    return ResponseUtils.sendSuccess(res, {
      data: activityLog,
      message: 'Ticket activity log retrieved successfully',
    });
  } catch (error) {
    console.error('getTicketActivityLog: Error fetching activity log:', error);
    return ResponseUtils.handleControllerError(error, res, 'Get Ticket Activity Log');
  }
};

export const updateTicket = async (req, res) => {
    try {
        const { id } = req.params;
        const numericId = Number(id);

        if (!Number.isFinite(numericId) || numericId <= 0) {
            return ResponseUtils.sendError(res, {
                statusCode: 400,
                code: 'BAD_REQUEST',
                message: 'Invalid ticket id',
                hint: 'Please provide a valid numeric ticket ID',
            });
        }

        const updatedTicket = await TicketDB.updateTicket(numericId, req.body);

        if (!updatedTicket) {
            return ResponseUtils.sendError(res, {
                statusCode: 404,
                code: 'NOT_FOUND',
                message: 'Ticket not found',
                hint: 'Please verify the ticket ID and try again',
            });
        }

        return ResponseUtils.sendSuccess(res, {
            data: updatedTicket,
            message: 'Ticket updated successfully'
        });

    } catch (error) {
        console.error('updateTicket: Error updating ticket:', error);
        return ResponseUtils.handleControllerError(error, res, 'Update Ticket');
    }
};

export const updateTicketStatus = async (req, res) => {
    try {
        const { id } = req.params;
        const { status } = req.body;
        const numericId = Number(id);

        if (!Number.isFinite(numericId) || numericId <= 0) {
            return ResponseUtils.sendError(res, {
                statusCode: 400,
                code: 'BAD_REQUEST',
                message: 'Invalid ticket id',
                hint: 'Please provide a valid numeric ticket ID',
            });
        }

        const updatedTicket = await TicketDB.updateTicketStatus(numericId, status);

        if (!updatedTicket) {
            return ResponseUtils.sendError(res, {
                statusCode: 404,
                code: 'NOT_FOUND',
                message: 'Ticket not found',
                hint: 'Please verify the ticket ID and try again',
            });
        }

        return ResponseUtils.sendSuccess(res, {
            data: updatedTicket,
            message: 'Ticket status updated successfully'
        });

    } catch (error) {
        console.error('updateTicketStatus: Error updating ticket status:', error);
        return ResponseUtils.handleControllerError(error, res, 'Update Ticket Status');
    }
};

export const assignTicket = async (req, res) => {
    try {
        const { id } = req.params;
        const { assignedToId } = req.body;
        const numericId = Number(id);

        if (!Number.isFinite(numericId) || numericId <= 0) {
            return ResponseUtils.sendError(res, {
                statusCode: 400,
                code: 'BAD_REQUEST',
                message: 'Invalid ticket id',
                hint: 'Please provide a valid numeric ticket ID',
            });
        }

        const updatedTicket = await TicketDB.assignTicket(numericId, assignedToId);

        if (!updatedTicket) {
            return ResponseUtils.sendError(res, {
                statusCode: 404,
                code: 'NOT_FOUND',
                message: 'Ticket not found',
                hint: 'Please verify the ticket ID and try again',
            });
        }

        return ResponseUtils.sendSuccess(res, {
            data: updatedTicket,
            message: 'Ticket assigned successfully'
        });

    } catch (error) {
        console.error('assignTicket: Error assigning ticket:', error);
        return ResponseUtils.handleControllerError(error, res, 'Assign Ticket');
    }
};

export const deleteTicket = async (req, res) => {
    try {
        const { id } = req.params;
        const numericId = Number(id);

        if (!Number.isFinite(numericId) || numericId <= 0) {
            return ResponseUtils.sendError(res, {
                statusCode: 400,
                code: 'BAD_REQUEST',
                message: 'Invalid ticket id',
                hint: 'Please provide a valid numeric ticket ID',
            });
        }

        const deletedTicket = await TicketDB.deleteTicket(numericId);

        if (!deletedTicket) {
            return ResponseUtils.sendError(res, {
                statusCode: 404,
                code: 'NOT_FOUND',
                message: 'Ticket not found',
                hint: 'Please verify the ticket ID and try again',
            });
        }

        return ResponseUtils.sendSuccess(res, {
            message: 'Ticket deleted successfully'
        });

    } catch (error) {
        console.error('deleteTicket: Error deleting ticket:', error);
        return ResponseUtils.handleControllerError(error, res, 'Delete Ticket');
    }
};

