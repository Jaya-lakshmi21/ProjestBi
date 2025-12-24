// ===========================================
// EMAIL CONFIG - UPDATED TO USE NEW FRAMEWORK
// ===========================================
// This file now uses the centralized config framework

import config from "../../config/environment.js";

// Get email configuration from the centralized config
const emailConfig = config.getEmailConfig();

export { emailConfig };
export default emailConfig;
