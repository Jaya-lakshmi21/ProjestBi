// ===========================================
// UTILS CONFIG - UPDATED TO USE NEW FRAMEWORK
// ===========================================
// This file now uses the centralized config framework

import config from "../../config/environment.js";

// Get configuration from the centralized config
const appConfig = config.getAll();

export const config = {
  SOCKET_PORT: appConfig.app.socketPort,
  PORT: appConfig.app.port,
  CORS_ORIGIN: appConfig.cors.origin,
};

export default config;
