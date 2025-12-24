import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// ===========================================
// ENVIRONMENT LOADING
// ===========================================
class EnvironmentLoader {
  constructor() {
    this.env = process.env.NODE_ENV || "development";
    this.loadEnvironmentFiles();
  }

  loadEnvironmentFiles() {
    const envFiles = [
      ".env",
      `.env.${this.env}`,
      ".env.local",
      `.env.${this.env}.local`,
    ];

    // Load meter-specific env file
    if (this.env === "development") {
      envFiles.push(".env.meter");
    }

    envFiles.forEach((file) => {
      const envPath = path.join(process.cwd(), file);
      try {
        dotenv.config({ path: envPath });
        console.log(`✅ Loaded environment file: ${file}`);
      } catch (error) {
        // Silent fail for optional files
      }
    });
  }

  getEnvironment() {
    return this.env;
  }

  isDevelopment() {
    return this.env === "development";
  }

  isStaging() {
    return this.env === "staging";
  }

  isProduction() {
    return this.env === "production";
  }
}

// ===========================================
// CONFIGURATION VALIDATION
// ===========================================
class ConfigValidator {
  static validateRequired(envVar, name) {
    if (!envVar) {
      throw new Error(`❌ Required environment variable missing: ${name}`);
    }
    return envVar;
  }

  static validateJWTSecret(secret, name) {
    if (!secret || secret.length < 32) {
      throw new Error(
        `❌ ${name} must be at least 32 characters long for security`,
      );
    }
    return secret;
  }

  static validateDatabaseUrl(url, name) {
    if (!url || !url.startsWith("postgresql://")) {
      throw new Error(
        `❌ ${name} must be a valid PostgreSQL connection string`,
      );
    }
    return url;
  }

  static validateEmail(email, name) {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!email || !emailRegex.test(email)) {
      throw new Error(`❌ ${name} must be a valid email address`);
    }
    return email;
  }
}

// ===========================================
// MAIN CONFIGURATION CLASS
// ===========================================
class Config {
  constructor() {
    this.envLoader = new EnvironmentLoader();
    this.env = this.envLoader.getEnvironment();
    this.config = this.buildConfig();
    this.validateConfig();
  }

  buildConfig() {
    return {
      // ===========================================
      // APPLICATION CONFIGURATION
      // ===========================================
      app: {
        name: process.env.APP_NAME || "Admin Module",
        version: process.env.APP_VERSION || "1.0.0",
        env: this.env,
        port: parseInt(process.env.PORT || "3000"),
        meterPort: parseInt(process.env.METER_APP_PORT || "3001"),
        socketPort: parseInt(process.env.SOCKET_PORT || "3002"),
        apiPrefix: process.env.API_PREFIX || "/api",
        frontendUrl: this.getFrontendUrl(),
        cookieDomain: process.env.COOKIE_DOMAIN,
      },

      // ===========================================
      // DATABASE CONFIGURATION
      // ===========================================
      database: {
        admin: {
          url: this.getDatabaseUrl("admin"),
          pool: {
            max: parseInt(process.env.DB_POOL_SIZE || "10"),
            timeout: parseInt(process.env.DB_CONNECT_TIMEOUT || "30"),
          },
        },
        meter: {
          url: this.getDatabaseUrl("meter"),
          pool: {
            max: parseInt(process.env.METER_DB_POOL_SIZE || "10"),
            timeout: parseInt(process.env.METER_DB_CONNECT_TIMEOUT || "30"),
          },
        },
        template: process.env.DB_TEMPLATE || "subapp_db",
      },

      // ===========================================
      // JWT AUTHENTICATION
      // ===========================================
      jwt: {
        admin: {
          secret: this.getJWTSecret("admin"),
          expiresIn: process.env.JWT_EXPIRES_IN || "24h",
          refreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || "7d",
        },
        meter: {
          secret: this.getJWTSecret("meter"),
          expiresIn: process.env.METER_JWT_EXPIRES_IN || "24h",
        },
      },

      // ===========================================
      // EMAIL CONFIGURATION
      // ===========================================
      email: {
        smtp: {
          host: process.env.SMTP_HOST || "smtp.gmail.com",
          port: parseInt(process.env.SMTP_PORT || "587"),
          secure: process.env.SMTP_SECURE === "true",
          user: process.env.SMTP_USER,
          pass: process.env.SMTP_PASS,
        },
        from: process.env.EMAIL_FROM || process.env.SMTP_USER,
        fromName: process.env.EMAIL_FROM_NAME || "Admin Module",
        recipients: {
          admin: this.parseEmailList(process.env.ADMIN_EMAILS),
          support: this.parseEmailList(process.env.SUPPORT_EMAILS),
        },
      },

      // ===========================================
      // SMS CONFIGURATION
      // ===========================================
      sms: {
        authToken: process.env.MSG_AUTH_TOKEN,
        senderId: process.env.MSG_SENDER_ID,
        templateId: process.env.MSG_TEMPLATE_ID,
        dltTeId: process.env.DLT_TE_ID,
      },

      // ===========================================
      // PAYMENT GATEWAY
      // ===========================================
      payment: {
        razorpay: {
          keyId: process.env.RAZORPAY_KEY_ID,
          keySecret: process.env.RAZORPAY_KEY_SECRET,
        },
      },

      // ===========================================
      // CORS CONFIGURATION
      // ===========================================
      cors: {
        origin: this.getCorsOrigin(),
        methods: ["GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS"],
        credentials: true,
      },

      // ===========================================
      // LOGGING CONFIGURATION
      // ===========================================
      logging: {
        level: process.env.LOG_LEVEL || this.getDefaultLogLevel(),
        meterLogLevel: process.env.METER_LOG_LEVEL || this.getDefaultLogLevel(),
        file: process.env.LOG_FILE || "logs/app.log",
        meterLogFile: process.env.METER_LOG_FILE || "logs/meter.log",
        enableDebug: process.env.ENABLE_DEBUG_LOGGING === "true",
      },

      // ===========================================
      // RATE LIMITING
      // ===========================================
      rateLimit: {
        windowMs: parseInt(process.env.RATE_LIMIT_WINDOW || "900000"), // 15 minutes
        max: parseInt(process.env.RATE_LIMIT_MAX || "100"),
      },

      // ===========================================
      // FEATURE FLAGS
      // ===========================================
      features: {
        realTimeMonitoring: process.env.ENABLE_REAL_TIME_MONITORING === "true",
        automatedReadings: process.env.ENABLE_AUTOMATED_READINGS === "true",
        alerts: process.env.ENABLE_ALERTS === "true",
        mockExternalServices: process.env.MOCK_EXTERNAL_SERVICES === "true",
      },

      // ===========================================
      // MQTT CONFIGURATION
      // ===========================================
      mqtt: {
        enabled: process.env.MQTT_ENABLED === "true",
        url: process.env.MQTT_BROKER_URL,
        username: process.env.MQTT_USERNAME,
        password: process.env.MQTT_PASSWORD,
      },

      // ===========================================
      // BACKUP CONFIGURATION
      // ===========================================
      backup: {
        enabled: process.env.BACKUP_ENABLED === "true",
        path: process.env.BACKUP_PATH || "./backups",
        retentionDays: parseInt(process.env.BACKUP_RETENTION_DAYS || "30"),
      },

      // ===========================================
      // SECURITY CONFIGURATION
      // ===========================================
      security: {
        enableSecurityHeaders: process.env.ENABLE_SECURITY_HEADERS === "true",
        enableCompression: process.env.ENABLE_COMPRESSION === "true",
        enableCaching: process.env.ENABLE_CACHING === "true",
      },
    };
  }

  // ===========================================
  // HELPER METHODS
  // ===========================================
  getDatabaseUrl(type) {
    if (type === "admin") {
      return process.env.DATABASE_URL;
    } else if (type === "meter") {
      return process.env.METER_DATABASE_URL;
    }
    throw new Error(`Unknown database type: ${type}`);
  }

  getJWTSecret(type) {
    if (type === "admin") {
      return process.env.JWT_SECRET;
    } else if (type === "meter") {
      return process.env.METER_JWT_SECRET;
    }
    throw new Error(`Unknown JWT type: ${type}`);
  }

  getFrontendUrl() {
    if (this.envLoader.isProduction()) {
      return process.env.FRONTEND_URL || "https://yourdomain.com";
    } else if (this.envLoader.isStaging()) {
      return (
        process.env.STAGING_FRONTEND_URL || "https://staging.yourdomain.com"
      );
    } else {
      return process.env.FRONTEND_URL || "http://localhost:1700";
    }
  }

  getCorsOrigin() {
    const corsOrigin = process.env.CORS_ORIGIN;
    if (corsOrigin) {
      return corsOrigin.split(",").map((origin) => origin.trim());
    }

    if (this.envLoader.isDevelopment()) {
      return ["http://localhost:1700", "http://localhost:3000"];
    } else if (this.envLoader.isStaging()) {
      return ["https://staging.yourdomain.com"];
    } else {
      return ["https://yourdomain.com"];
    }
  }

  getDefaultLogLevel() {
    if (this.envLoader.isDevelopment()) {
      return "debug";
    } else if (this.envLoader.isStaging()) {
      return "info";
    } else {
      return "warn";
    }
  }

  parseEmailList(emailString) {
    if (!emailString) {
      return ["admin@example.com"];
    }
    return emailString.split(",").map((email) => email.trim());
  }

  validateConfig() {
    try {
      // Validate required fields based on environment
      if (this.envLoader.isProduction()) {
        ConfigValidator.validateRequired(
          this.config.database.admin.url,
          "DATABASE_URL",
        );
        ConfigValidator.validateJWTSecret(
          this.config.jwt.admin.secret,
          "JWT_SECRET",
        );
        ConfigValidator.validateEmail(this.config.email.smtp.user, "SMTP_USER");
      }

      // Validate database URLs if provided
      if (this.config.database.admin.url) {
        ConfigValidator.validateDatabaseUrl(
          this.config.database.admin.url,
          "DATABASE_URL",
        );
      }

      if (this.config.database.meter.url) {
        ConfigValidator.validateDatabaseUrl(
          this.config.database.meter.url,
          "METER_DATABASE_URL",
        );
      }

      console.log(`✅ Configuration validated for ${this.env} environment`);
    } catch (error) {
      console.error(`❌ Configuration validation failed:`, error.message);
      if (this.envLoader.isProduction()) {
        process.exit(1);
      } else {
        console.warn(
          "⚠️  Continuing with invalid configuration in development",
        );
      }
    }
  }

  // ===========================================
  // PUBLIC API
  // ===========================================
  get(key) {
    return key.split(".").reduce((obj, k) => obj?.[k], this.config);
  }

  getAll() {
    return this.config;
  }

  getEnvironment() {
    return this.env;
  }

  isDevelopment() {
    return this.envLoader.isDevelopment();
  }

  isStaging() {
    return this.envLoader.isStaging();
  }

  isProduction() {
    return this.envLoader.isProduction();
  }

  // ===========================================
  // ENVIRONMENT-SPECIFIC HELPERS
  // ===========================================
  getDatabaseConfig(type = "admin") {
    return this.config.database[type];
  }

  getJWTConfig(type = "admin") {
    return this.config.jwt[type];
  }

  getEmailConfig() {
    return this.config.email;
  }

  getCorsConfig() {
    return this.config.cors;
  }

  getLoggingConfig() {
    return this.config.logging;
  }

  getFeatureFlags() {
    return this.config.features;
  }
}

// ===========================================
// EXPORT SINGLETON INSTANCE
// ===========================================
const config = new Config();

export default config;

// ===========================================
// NAMED EXPORTS FOR CONVENIENCE
// ===========================================
export const {
  app: appConfig,
  database: databaseConfig,
  jwt: jwtConfig,
  email: emailConfig,
  cors: corsConfig,
  logging: loggingConfig,
  features: featureFlags,
} = config.getAll();

export const {
  isDevelopment: isDevelopmentEnv,
  isStaging: isStagingEnv,
  isProduction: isProductionEnv,
  getEnvironment: getEnvironmentType,
} = config;
