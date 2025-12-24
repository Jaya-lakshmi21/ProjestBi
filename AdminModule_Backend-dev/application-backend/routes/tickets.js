import express from "express";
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
} from "../controllers/ticketController.js";
import {
  validateTicketData,
  createTicketSchema,
} from "../validations/ticketValidation.js";
import { populateUserFromCookies } from "../utils/cookieUtils.js";
// Function to create router with middleware
const createTicketsRouter = (addLocationFilter) => {
  const router = express.Router();

  router.use(populateUserFromCookies);

  router.get("/test-auth", testAuth);
  router.get("/stats", addLocationFilter, getTicketStats);
  router.get("/table", addLocationFilter, getTicketsTable);
  router.get("/trends", getTicketTrends);
  router.get("/consumer/:consumerNumber", getConsumerDetails);
  router.get("/:id/activity-log", getTicketActivityLog);
  router.get("/:id", getTicketById);
  router.post("/", validateTicketData(createTicketSchema), createTicket);
  router.put("/:id", updateTicket);
  router.put("/:id/status", updateTicketStatus);
  router.put("/:id/assign", assignTicket);
  router.delete("/:id", deleteTicket);

  return router;
};

export default createTicketsRouter;
