#!/usr/bin/env node

import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// ===========================================
// ENVIRONMENT SWITCHER SCRIPT
// ===========================================
class EnvironmentSwitcher {
  constructor() {
    this.projectRoot = path.join(__dirname, "..");
    this.envFiles = {
      development: ".env.development",
      staging: ".env.staging",
      production: ".env.production",
    };
  }

  // ===========================================
  // MAIN METHODS
  // ===========================================
  switchEnvironment(targetEnv) {
    console.log(`🔄 Switching to ${targetEnv} environment...`);

    if (!this.envFiles[targetEnv]) {
      console.error(`❌ Invalid environment: ${targetEnv}`);
      console.log("Available environments: development, staging, production");
      process.exit(1);
    }

    const sourceFile = path.join(this.projectRoot, this.envFiles[targetEnv]);
    const targetFile = path.join(this.projectRoot, ".env");

    if (!fs.existsSync(sourceFile)) {
      console.error(
        `❌ Environment file not found: ${this.envFiles[targetEnv]}`,
      );
      console.log("Please create the environment file first using:");
      console.log(`  cp .env.example ${this.envFiles[targetEnv]}`);
      process.exit(1);
    }

    try {
      // Copy environment file
      fs.copyFileSync(sourceFile, targetFile);
      console.log(`✅ Switched to ${targetEnv} environment`);
      console.log(`📁 Copied ${this.envFiles[targetEnv]} to .env`);

      // Update NODE_ENV in .env if needed
      this.updateNodeEnv(targetFile, targetEnv);

      // Show current configuration
      this.showCurrentConfig(targetEnv);
    } catch (error) {
      console.error(`❌ Failed to switch environment:`, error.message);
      process.exit(1);
    }
  }

  updateNodeEnv(envFile, targetEnv) {
    try {
      let content = fs.readFileSync(envFile, "utf8");

      // Update NODE_ENV if it exists
      if (content.includes("NODE_ENV=")) {
        content = content.replace(/NODE_ENV=.*/, `NODE_ENV=${targetEnv}`);
      } else {
        // Add NODE_ENV if it doesn't exist
        content = `NODE_ENV=${targetEnv}\n${content}`;
      }

      fs.writeFileSync(envFile, content);
      console.log(`✅ Updated NODE_ENV to ${targetEnv}`);
    } catch (error) {
      console.warn(`⚠️  Could not update NODE_ENV:`, error.message);
    }
  }

  showCurrentConfig(env) {
    console.log("\n📋 Current Configuration:");
    console.log("=".repeat(50));

    const configs = {
      development: {
        Environment: "Development",
        Port: "3000",
        Database: "admin_module_dev",
        "Log Level": "debug",
        Security: "Relaxed",
        "Mock Services": "Enabled",
      },
      staging: {
        Environment: "Staging",
        Port: "3000",
        Database: "admin_module_staging",
        "Log Level": "info",
        Security: "Production-like",
        "Mock Services": "Disabled",
      },
      production: {
        Environment: "Production",
        Port: "3000",
        Database: "admin_module_prod",
        "Log Level": "warn",
        Security: "Maximum",
        "Mock Services": "Disabled",
      },
    };

    const config = configs[env];
    Object.entries(config).forEach(([key, value]) => {
      console.log(`${key.padEnd(15)}: ${value}`);
    });

    console.log("=".repeat(50));
  }

  // ===========================================
  // UTILITY METHODS
  // ===========================================
  createEnvironmentFile(env) {
    const sourceFile = path.join(this.projectRoot, ".env.example");
    const targetFile = path.join(this.projectRoot, this.envFiles[env]);

    if (!fs.existsSync(sourceFile)) {
      console.error("❌ .env.example file not found");
      process.exit(1);
    }

    if (fs.existsSync(targetFile)) {
      console.log(`⚠️  ${this.envFiles[env]} already exists`);
      return;
    }

    try {
      fs.copyFileSync(sourceFile, targetFile);
      console.log(`✅ Created ${this.envFiles[env]} from .env.example`);
      console.log(
        `📝 Please edit ${this.envFiles[env]} with your ${env} configuration`,
      );
    } catch (error) {
      console.error(
        `❌ Failed to create ${this.envFiles[env]}:`,
        error.message,
      );
      process.exit(1);
    }
  }

  listEnvironments() {
    console.log("📁 Available Environment Files:");
    console.log("=".repeat(40));

    Object.entries(this.envFiles).forEach(([env, filename]) => {
      const filePath = path.join(this.projectRoot, filename);
      const exists = fs.existsSync(filePath);
      const status = exists ? "✅" : "❌";
      console.log(`${status} ${env.padEnd(12)}: ${filename}`);
    });

    const currentEnvFile = path.join(this.projectRoot, ".env");
    const currentExists = fs.existsSync(currentEnvFile);
    console.log(`${currentExists ? "✅" : "❌"} current      : .env`);
  }

  validateEnvironment(env) {
    const envFile = path.join(this.projectRoot, this.envFiles[env]);

    if (!fs.existsSync(envFile)) {
      console.log(`❌ Environment file not found: ${this.envFiles[env]}`);
      return false;
    }

    try {
      const content = fs.readFileSync(envFile, "utf8");
      const lines = content
        .split("\n")
        .filter((line) => line.trim() && !line.startsWith("#"));

      console.log(`🔍 Validating ${env} environment...`);

      const requiredVars = [
        "NODE_ENV",
        "DATABASE_URL",
        "JWT_SECRET",
        "SMTP_USER",
        "SMTP_PASS",
      ];

      const missing = [];
      lines.forEach((line) => {
        const [key] = line.split("=");
        if (requiredVars.includes(key)) {
          requiredVars.splice(requiredVars.indexOf(key), 1);
        }
      });

      if (requiredVars.length > 0) {
        console.log(
          `❌ Missing required variables: ${requiredVars.join(", ")}`,
        );
        return false;
      }

      console.log(`✅ ${env} environment validation passed`);
      return true;
    } catch (error) {
      console.error(`❌ Failed to validate ${env} environment:`, error.message);
      return false;
    }
  }

  // ===========================================
  // HELP METHODS
  // ===========================================
  showHelp() {
    console.log(`
🔄 Environment Switcher - Admin Module Backend

USAGE:
  node scripts/env-switcher.js <command> [environment]

COMMANDS:
  switch <env>     Switch to specified environment (dev/staging/prod)
  create <env>     Create environment file from .env.example
  list            List all available environment files
  validate <env>  Validate environment configuration
  help            Show this help message

EXAMPLES:
  node scripts/env-switcher.js switch development
  node scripts/env-switcher.js switch staging
  node scripts/env-switcher.js switch production
  node scripts/env-switcher.js create development
  node scripts/env-switcher.js list
  node scripts/env-switcher.js validate production

ENVIRONMENTS:
  development     - Local development environment
  staging         - Staging/testing environment
  production      - Production environment

NOTES:
  - Always backup your .env file before switching
  - Environment files are: .env.development, .env.staging, .env.production
  - The switcher copies the appropriate file to .env
  - Make sure to configure each environment file with correct values
`);
  }
}

// ===========================================
// CLI INTERFACE
// ===========================================
const switcher = new EnvironmentSwitcher();
const command = process.argv[2];
const environment = process.argv[3];

switch (command) {
  case "switch":
    if (!environment) {
      console.error("❌ Please specify an environment");
      console.log("Usage: node scripts/env-switcher.js switch <environment>");
      process.exit(1);
    }
    switcher.switchEnvironment(environment);
    break;

  case "create":
    if (!environment) {
      console.error("❌ Please specify an environment");
      console.log("Usage: node scripts/env-switcher.js create <environment>");
      process.exit(1);
    }
    switcher.createEnvironmentFile(environment);
    break;

  case "list":
    switcher.listEnvironments();
    break;

  case "validate":
    if (!environment) {
      console.error("❌ Please specify an environment");
      console.log("Usage: node scripts/env-switcher.js validate <environment>");
      process.exit(1);
    }
    switcher.validateEnvironment(environment);
    break;

  case "help":
  case "--help":
  case "-h":
    switcher.showHelp();
    break;

  default:
    console.error(`❌ Unknown command: ${command}`);
    switcher.showHelp();
    process.exit(1);
}
