import express from "express";
import {
  getAllConsumers,
  getConsumerByNumber,
  getConsumerByMeterNumber,
  getPowerWidgets,
  getConsumerHistory,
  addConsumer,
  getMeterStatus,
  getOccupancyConfirmation,
  getOccupancyUsageSummary,
  getOccupancyPayment,
  getOccupancyFreezeStatus,
  createOccupancyOrder,
  verifyOccupancyPayment,
  getConsumersByDate,
  exportConsumersToExcel,
} from "../controllers/consumerController.js";
import {
  validateConsumerData,
  addConsumerSchema,
} from "../validations/consumerValidation.js";

const router = express.Router();

router.get("/", getAllConsumers);
router.get("/export", exportConsumersToExcel);
router.get("/widgets", getPowerWidgets);
router.get("/by-date", getConsumersByDate);
router.get("/meter-status", getMeterStatus);
router.get("/meter/:meterNumber", getConsumerByMeterNumber);
router.get("/history/:consumerNumber", getConsumerHistory);
router.get("/:identifier", getConsumerByNumber);
router.post("/", validateConsumerData(addConsumerSchema), addConsumer);

// Occupancy Status Routes
router.get("/occupancy/confirmation", getOccupancyConfirmation);
router.get("/occupancy/usage-summary", getOccupancyUsageSummary);
router.get("/occupancy/payment", getOccupancyPayment);
router.get("/occupancy/freeze-status", getOccupancyFreezeStatus);

// Razorpay Payment Routes
router.post("/occupancy/create-order", createOccupancyOrder);
router.post("/occupancy/verify-payment", verifyOccupancyPayment);

export default router;
