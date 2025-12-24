import express from "express";
import {
  getPostpaidBillingStats,
  getPostpaidBillingTable,
  generateMonthlyBills,
  createPaymentLink,
  verifyPayment,
  getPaymentStatus,
  getBillsByConsumerId,
  getBillForPDF,
} from "../controllers/billingController.js";
// Function to create router with middleware
const createBillingRouter = (addLocationFilter) => {
  const router = express.Router();

  router.get("/postpaid/stats", addLocationFilter, getPostpaidBillingStats);
  router.get("/postpaid/table", addLocationFilter, getPostpaidBillingTable);
  router.post("/generate-monthly", generateMonthlyBills);
  router.get("/consumer/:consumerId", addLocationFilter, getBillsByConsumerId);

  // Payment routes
  router.post("/payment/create-link", createPaymentLink);
  router.post("/payment/verify", verifyPayment);
  router.get("/payment/status/:billId", getPaymentStatus);

  // PDF routes
  router.get("/invoice", getBillForPDF);

  return router;
};

export default createBillingRouter;
