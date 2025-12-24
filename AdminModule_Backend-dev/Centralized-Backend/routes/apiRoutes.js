import express from 'express';
import alerts from './alerts.js';
import assets from './assets.js';
import createBillingRouter from './billing.js';
import consumers from './consumers.js';
import dashboard from './dashboard.js';
import dtrs from './dtrs.js';
import frontendLogs from './frontendLogs.js';
import lsdata from './lsdata.js';
import meters from './meters.js';
import notifications from './notifications.js';
import prepaidBilling from './prepaidBilling.js';
import roles from './roles.js';
import subAppAuth from './subAppAuth.js';
import createTicketsRouter from './tickets.js';
import users from './users.js';
import archive from './archive.js';
import systemStats from './systemStats.js';

// Function to create router with middleware
const createApiRoutes = addLocationFilter => {
  const router = express.Router();

  // Register frontend logs endpoint (should be early to avoid rate limiting issues)
  router.use('/', frontendLogs);

  router.use('/dashboard', dashboard);
  router.use('/consumers', consumers);
  router.use('/assets', assets);
  router.use('/dtrs', dtrs);
  router.use('/users', users);
  router.use('/roles', roles);
  router.use('/meters', meters);
  router.use('/tickets', createTicketsRouter(addLocationFilter));
  router.use('/billing', createBillingRouter(addLocationFilter));
  router.use('/prepaid-billing', prepaidBilling);
  router.use('/notifications', notifications);
  router.use('/sub-app/auth', subAppAuth);
  router.use('/lsdata', lsdata);
  router.use('/alerts', alerts);
  router.use('/archive', archive);
  router.use('/system-stats', systemStats);

  // Health check endpoint removed - handled in server.js with rate limiting

  return router;
};

export default createApiRoutes;
