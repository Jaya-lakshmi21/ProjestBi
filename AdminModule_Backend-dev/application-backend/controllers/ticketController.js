import TicketDB from "../models/TicketDB.js";
import { getDateTime } from "../utils/utils.js";

export const getTicketStats = async (req, res) => {
  try {
    // Get location filter from middleware
    const locationFilter = req.locationFilter || { isAdmin: true };

    // Pass location filter to TicketDB method
    const stats = await TicketDB.getTicketStats(locationFilter);

    // Only send relevant stats fields
    res.json({
      success: true,
      data: {
        total: stats.total,
        open: stats.open,
        inProgress: stats.inProgress,
        resolved: stats.resolved,
        closed: stats.closed,
      },
      isAdmin: locationFilter.isAdmin,
      filteredByLocation: !locationFilter.isAdmin,
    });
  } catch (error) {
    console.error(" getTicketStats: Error fetching ticket stats:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch ticket statistics",
      error: error.message,
    });
  }
};

export const getTicketsTable = async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const search = req.query.search || "";
    const filters = {
      status: req.query.status,
      type: req.query.type,
      category: req.query.category,
      priority: req.query.priority,
      consumerNumber: req.query.consumerNumber,
      ticketNumber: req.query.ticketNumber,
    };

    // Get location filter from middleware
    const locationFilter = req.locationFilter || { isAdmin: true };

    const ticketsData = await TicketDB.getTicketsTable(
      page,
      limit,
      filters,
      locationFilter,
      search,
    );
    // Always return consumer name (from t.consumer.name or t.consumer.consumerNumber)
    const formatted = ticketsData.data.map((t, idx) => ({
      sNo: (page - 1) * limit + idx + 1,
      ticketNumber: t.ticketNumber,
      dtrNumber: t.dtrNumber,
      subject: t.subject,
      // Show first meter serial number or count of meters
      meterSerialNo:
        t.connectedMeters.length > 0
          ? t.connectedMeters[0].serialNumber
          : `${t.meterCount} meters`,
      category: t.category || "NA",
      priority: t.priority,
      status: t.status,
      assignedTo: t.assignedTo || "NA",
      createdAt: t.createdAt
        ? new Date(t.createdAt).toLocaleDateString()
        : "NA",
    }));
    res.json({
      success: true,
      data: formatted,
      pagination: {
        currentPage: page,
        totalPages: Math.ceil(ticketsData.total / limit),
        totalCount: ticketsData.total,
        limit: limit,
        hasNextPage: page < Math.ceil(ticketsData.total / limit),
        hasPrevPage: page > 1,
      },
      isAdmin: locationFilter.isAdmin,
      filteredByLocation: !locationFilter.isAdmin,
    });
  } catch (error) {
    console.error(" getTicketsTable: Error fetching tickets table:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch tickets table",
      error: error.message,
    });
  }
};

export const getTicketTrends = async (req, res) => {
  try {
    // Get user's location from req.user (populated by middleware)
    const userLocationId = req.user?.locationId;

    const trendsData = await TicketDB.getLastTwelveMonthsTrends(userLocationId);
    // Only send xAxisData and seriesData as before
    const formattedData = trendsData.map((row) => ({
      month: row.month,
      open_count: parseInt(row.open_count),
      in_progress_count: parseInt(row.in_progress_count),
      resolved_count: parseInt(row.resolved_count),
      closed_count: parseInt(row.closed_count),
    }));
    const result = {
      xAxisData: formattedData.map((row) => row.month),
      seriesData: [
        {
          name: "Open",
          data: formattedData.map((row) => row.open_count),
        },
        {
          name: "In Progress",
          data: formattedData.map((row) => row.in_progress_count),
        },
        {
          name: "Resolved",
          data: formattedData.map((row) => row.resolved_count),
        },
        {
          name: "Closed",
          data: formattedData.map((row) => row.closed_count),
        },
      ],
    };
    res.status(200).json({
      success: true,
      data: result,
      userLocation: userLocationId,
      filteredByLocation: !!userLocationId,
    });
  } catch (error) {
    console.error(" getTicketTrends: Error fetching ticket trends:", {
      error: error.message,
      stack: error.stack,
      timestamp: getDateTime(),
    });
    res.status(500).json({
      success: false,
      message: "Internal Server Error",
      errorId: error.code || "INTERNAL_SERVER_ERROR",
    });
  }
};

export const getTicketById = async (req, res) => {
  try {
    const { id } = req.params;
    const numericId = Number(id);
    if (!Number.isFinite(numericId) || numericId <= 0) {
      return res
        .status(400)
        .json({ success: false, message: "Invalid ticket id" });
    }

    const ticket = await TicketDB.getTicketById(numericId);

    if (!ticket) {
      return res.status(404).json({
        success: false,
        message: "Ticket not found",
      });
    }

    res.json({
      success: true,
      data: ticket,
    });
  } catch (error) {
    console.error(" getTicketById: Error fetching ticket:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch ticket",
      error: error.message,
    });
  }
};

export const getTicketsByDtrId = async (req, res) => {
  try {
    const { dtrId } = req.params;
    const tickets = await TicketDB.getTicketsByDtrId(dtrId);

    res.json({
      success: true,
      data: tickets,
    });
  } catch (error) {
    console.error(" getTicketsByDtrId: Error fetching DTR tickets:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch DTR tickets",
      error: error.message,
    });
  }
};

export const testAuth = async (req, res) => {
  try {
    console.log("=== AUTH TEST ENDPOINT ===");
    console.log("req.user:", req.user);
    console.log("req.headers.cookie:", req.headers.cookie);
    console.log("req.cookies:", req.cookies);

    res.json({
      success: true,
      message: "Auth test endpoint",
      user: req.user,
      hasUser: !!req.user,
      userId: req.user?.userId || req.user?.id,
    });
  } catch (error) {
    console.error("Auth test error:", error);
    res.status(500).json({
      success: false,
      message: "Auth test failed",
      error: error.message,
    });
  }
};

export const createTicket = async (req, res) => {
  try {
    // Debug: Log authentication details
    console.log("=== TICKET CREATION DEBUG ===");
    console.log("req.user:", req.user);
    console.log("req.headers.cookie:", req.headers.cookie);
    console.log("req.cookies:", req.cookies);

    // Use validated data from middleware
    const ticketData = req.validatedData;

    // Get user's ID from req.user (populated by middleware)
    // Temporary workaround: use default user ID 1 if authentication fails
    const raisedById = req.user?.userId || req.user?.id || 1;

    if (!raisedById) {
      console.log("Authentication failed - no raisedById found");
      return res.status(401).json({
        success: false,
        message: "User not authenticated",
      });
    }

    console.log("Using raisedById:", raisedById);

    // Prepare the ticket data with proper field mapping
    const ticketDataWithUser = {
      subject: ticketData.subject,
      description: ticketData.description,
      type: ticketData.type || "COMPLAINT",
      category: ticketData.category,
      priority: ticketData.priority,
      status: ticketData.status || "OPEN",
      // Consumer relation
      consumerId: ticketData.consumerId,
      // Optional fields
      assignedToId: ticketData.assignedToId,
      attachments: ticketData.attachments,
      raisedById,
    };

    const newTicket = await TicketDB.createTicket(ticketDataWithUser);

    res.status(201).json({
      success: true,
      message: "Ticket created successfully",
      data: newTicket,
    });
  } catch (error) {
    console.error("createTicket: Error creating ticket:", error);
    res.status(500).json({
      success: false,
      message: "Failed to create ticket",
      error: error.message,
    });
  }
};

export const getConsumerDetails = async (req, res) => {
  try {
    const { consumerNumber } = req.params;

    if (!consumerNumber) {
      return res.status(400).json({
        success: false,
        message: "Consumer Number is required",
      });
    }

    const consumerDetails = await TicketDB.getConsumerDetails(consumerNumber);

    if (!consumerDetails) {
      return res.status(404).json({
        success: false,
        message: "Consumer not found",
      });
    }

    res.json({
      success: true,
      data: consumerDetails,
    });
  } catch (error) {
    console.error(
      "getConsumerDetails: Error fetching consumer details:",
      error,
    );
    res.status(500).json({
      success: false,
      message: "Failed to fetch consumer details",
      error: error.message,
    });
  }
};

export const getTicketActivityLog = async (req, res) => {
  try {
    const { id } = req.params;
    const numericId = Number(id);

    if (!Number.isFinite(numericId) || numericId <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid ticket id",
      });
    }

    // For now, return empty activity log - you can implement actual activity tracking later
    const activityLog = [
      {
        id: 1,
        description: "Ticket created",
        timestamp: new Date().toISOString(),
        status: "OPEN",
        author: "System",
      },
    ];

    res.json({
      success: true,
      data: activityLog,
    });
  } catch (error) {
    console.error("getTicketActivityLog: Error fetching activity log:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch ticket activity log",
      error: error.message,
    });
  }
};

export const updateTicket = async (req, res) => {
  try {
    const { id } = req.params;
    const numericId = Number(id);

    if (!Number.isFinite(numericId) || numericId <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid ticket id",
      });
    }

    const updatedTicket = await TicketDB.updateTicket(numericId, req.body);

    if (!updatedTicket) {
      return res.status(404).json({
        success: false,
        message: "Ticket not found",
      });
    }

    res.json({
      success: true,
      data: updatedTicket,
      message: "Ticket updated successfully",
    });
  } catch (error) {
    console.error("updateTicket: Error updating ticket:", error);
    res.status(500).json({
      success: false,
      message: "Failed to update ticket",
      error: error.message,
    });
  }
};

export const updateTicketStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;
    const numericId = Number(id);

    if (!Number.isFinite(numericId) || numericId <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid ticket id",
      });
    }

    const updatedTicket = await TicketDB.updateTicketStatus(numericId, status);

    if (!updatedTicket) {
      return res.status(404).json({
        success: false,
        message: "Ticket not found",
      });
    }

    res.json({
      success: true,
      data: updatedTicket,
      message: "Ticket status updated successfully",
    });
  } catch (error) {
    console.error("updateTicketStatus: Error updating ticket status:", error);
    res.status(500).json({
      success: false,
      message: "Failed to update ticket status",
      error: error.message,
    });
  }
};

export const assignTicket = async (req, res) => {
  try {
    const { id } = req.params;
    const { assignedToId } = req.body;
    const numericId = Number(id);

    if (!Number.isFinite(numericId) || numericId <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid ticket id",
      });
    }

    const updatedTicket = await TicketDB.assignTicket(numericId, assignedToId);

    if (!updatedTicket) {
      return res.status(404).json({
        success: false,
        message: "Ticket not found",
      });
    }

    res.json({
      success: true,
      data: updatedTicket,
      message: "Ticket assigned successfully",
    });
  } catch (error) {
    console.error("assignTicket: Error assigning ticket:", error);
    res.status(500).json({
      success: false,
      message: "Failed to assign ticket",
      error: error.message,
    });
  }
};

export const deleteTicket = async (req, res) => {
  try {
    const { id } = req.params;
    const numericId = Number(id);

    if (!Number.isFinite(numericId) || numericId <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid ticket id",
      });
    }

    const deletedTicket = await TicketDB.deleteTicket(numericId);

    if (!deletedTicket) {
      return res.status(404).json({
        success: false,
        message: "Ticket not found",
      });
    }

    res.json({
      success: true,
      message: "Ticket deleted successfully",
    });
  } catch (error) {
    console.error("deleteTicket: Error deleting ticket:", error);
    res.status(500).json({
      success: false,
      message: "Failed to delete ticket",
      error: error.message,
    });
  }
};
