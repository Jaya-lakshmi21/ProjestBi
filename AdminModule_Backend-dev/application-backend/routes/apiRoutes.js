import express from "express";
import dashboard from "./dashboard.js";
import consumers from "./consumers.js";
import assets from "./assets.js";
import users from "./users.js";
import roles from "./roles.js";
import meters from "./meters.js";
import createTicketsRouter from "./tickets.js";
import createBillingRouter from "./billing.js";
import prepaidBilling from "./prepaidBilling.js";
import notifications from "./notifications.js";
import subAppAuth from "./subAppAuth.js";

// Function to create router with middleware
const createApiRoutes = (addLocationFilter) => {
  const router = express.Router();

  router.use("/dashboard", dashboard);
  router.use("/consumers", consumers);
  router.use("/assets", assets);
  router.use("/users", users);
  router.use("/roles", roles);
  router.use("/meters", meters);
  router.use("/tickets", createTicketsRouter(addLocationFilter));
  router.use("/billing", createBillingRouter(addLocationFilter));
  router.use("/prepaid-billing", prepaidBilling);
  router.use("/notifications", notifications);
  router.use("/sub-app/auth", subAppAuth);

  // Health check endpoint
  router.get("/health", (req, res) =>
    res.json({
      status: "ok",
      timestamp: new Date().toISOString(),
      message: "Application Backend API is running",
    }),
  );

  return router;
};

export default createApiRoutes;
