import express from "express";
import {
  getMainWidgets,
  getMainGraphAnalytics,
  getLatestTamperEvents,
  getMonthlyConsumption,
  getTariffStructure,
  getTariffSlabRate,
} from "../controllers/dashboardController.js";

const router = express.Router();

router.get("/", getMainWidgets);
router.get("/graph-analytics", getMainGraphAnalytics);
router.get("/monthly-consumption", getMonthlyConsumption);
router.get("/latest-tamper-events", getLatestTamperEvents);

// Tariff routes
router.get("/tariff", getTariffStructure);
router.get("/tariff/slab-rate", getTariffSlabRate);

export default router;
