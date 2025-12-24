# Environment Variables Framework

This document explains the environment variables framework implemented in the Admin Module Backend.

## 📁 File Structure

```
├── .env.example              # Template with all possible variables
├── .env.development         # Development environment overrides
├── .env.staging             # Staging environment overrides
├── .env.production          # Production environment overrides
├── .env                     # Current active environment (auto-generated)
├── config/
│   ├── environment.js       # Main configuration framework
│   └── index.js            # Legacy config (deprecated)
└── scripts/
    └── env-switcher.js      # Environment switching utility
```

## 🚀 Quick Start

### 1. Create Environment Files

```bash
# Copy the template to create environment-specific files
cp .env.example .env.development
cp .env.example .env.staging
cp .env.production .env.production

# Edit each file with appropriate values
```

### 2. Switch Environments

```bash
# Switch to development
node scripts/env-switcher.js switch development

# Switch to staging
node scripts/env-switcher.js switch staging

# Switch to production
node scripts/env-switcher.js switch production
```

### 3. Use in Code

```javascript
import config from "./config/environment.js";

// Get specific configuration
const dbConfig = config.getDatabaseConfig("admin");
const jwtConfig = config.getJWTConfig("admin");
const emailConfig = config.getEmailConfig();

// Check environment
if (config.isDevelopment()) {
  console.log("Running in development mode");
}

// Get nested configuration
const port = config.get("app.port");
const corsOrigin = config.get("cors.origin");
```

## 🔧 Configuration Framework

### Environment Loading Order

The framework loads environment files in this order:

1. `.env` (base configuration)
2. `.env.${NODE_ENV}` (environment-specific overrides)
3. `.env.local` (local overrides - not committed)
4. `.env.${NODE_ENV}.local` (environment-specific local overrides)

### Environment-Specific Behavior

| Environment     | Log Level | Security        | Mock Services | Database    |
| --------------- | --------- | --------------- | ------------- | ----------- |
| **Development** | `debug`   | Relaxed         | Enabled       | `*_dev`     |
| **Staging**     | `info`    | Production-like | Disabled      | `*_staging` |
| **Production**  | `warn`    | Maximum         | Disabled      | `*_prod`    |

## 📋 Environment Variables

### Required Variables

These variables are **required** in production:

```bash
# Application
NODE_ENV=production
PORT=3000

# Database
DATABASE_URL=postgresql://user:pass@host:port/db?schema=public
METER_DATABASE_URL=postgresql://user:pass@host:port/db?schema=public

# Security
JWT_SECRET=minimum-32-characters-long-secret-key
METER_JWT_SECRET=minimum-32-characters-long-secret-key

# Email
SMTP_USER=your-email@domain.com
SMTP_PASS=your-app-password
```

### Optional Variables

```bash
# Feature Flags
ENABLE_REAL_TIME_MONITORING=true
ENABLE_AUTOMATED_READINGS=true
ENABLE_ALERTS=true

# External Services
MSG_AUTH_TOKEN=your-msg91-token
RAZORPAY_KEY_ID=your-razorpay-key
RAZORPAY_KEY_SECRET=your-razorpay-secret

# Monitoring
LOG_LEVEL=info
BACKUP_ENABLED=true
```

## 🛠️ Environment Switcher Script

The `env-switcher.js` script provides utilities for managing environments:

### Commands

```bash
# Switch to an environment
node scripts/env-switcher.js switch development
node scripts/env-switcher.js switch staging
node scripts/env-switcher.js switch production

# Create environment files
node scripts/env-switcher.js create development
node scripts/env-switcher.js create staging
node scripts/env-switcher.js create production

# List available environments
node scripts/env-switcher.js list

# Validate environment configuration
node scripts/env-switcher.js validate production

# Show help
node scripts/env-switcher.js help
```

### Features

- ✅ **Safe Switching**: Backs up current `.env` before switching
- ✅ **Validation**: Checks required variables are present
- ✅ **Auto-Configuration**: Updates `NODE_ENV` automatically
- ✅ **Status Display**: Shows current configuration after switching

## 🔒 Security Best Practices

### 1. Sensitive Data Protection

```bash
# ❌ NEVER commit these files
.env
.env.local
.env.*.local

# ✅ DO commit these files
.env.example
.env.development
.env.staging
.env.production
```

### 2. JWT Secret Requirements

```bash
# ❌ Weak secret
JWT_SECRET=secret

# ✅ Strong secret (minimum 32 characters)
JWT_SECRET=your-super-secret-jwt-key-minimum-32-characters-long-for-security
```

### 3. Database URL Format

```bash
# ✅ Correct format
DATABASE_URL=postgresql://username:password@host:port/database?schema=public

# ❌ Incorrect format
DATABASE_URL=postgres://user:pass@localhost/db
```

## 🧪 Testing Environments

### Development Testing

```bash
# Switch to development
node scripts/env-switcher.js switch development

# Run with debug logging
npm run dev
```

### Staging Testing

```bash
# Switch to staging
node scripts/env-switcher.js switch staging

# Validate configuration
node scripts/env-switcher.js validate staging

# Run staging build
npm run build
```

### Production Deployment

```bash
# Switch to production
node scripts/env-switcher.js switch production

# Validate all required variables
node scripts/env-switcher.js validate production

# Deploy
npm run start
```

## 🔍 Troubleshooting

### Common Issues

1. **Missing Environment File**

   ```bash
   # Error: Environment file not found
   # Solution: Create the file
   node scripts/env-switcher.js create development
   ```

2. **Invalid JWT Secret**

   ```bash
   # Error: JWT_SECRET must be at least 32 characters
   # Solution: Use a longer secret
   JWT_SECRET=your-super-secret-jwt-key-minimum-32-characters-long-for-security
   ```

3. **Database Connection Issues**
   ```bash
   # Error: Invalid PostgreSQL connection string
   # Solution: Check DATABASE_URL format
   DATABASE_URL=postgresql://user:pass@host:port/db?schema=public
   ```

### Debug Mode

```bash
# Enable debug logging
ENABLE_DEBUG_LOGGING=true
LOG_LEVEL=debug

# Check current configuration
node -e "import('./config/environment.js').then(c => console.log(c.getAll()))"
```

## 📚 Migration Guide

### From Old Config System

If you're migrating from the old config system:

1. **Update Imports**

   ```javascript
   // Old way
   import config from "./config/index.js";

   // New way
   import config from "./config/environment.js";
   ```

2. **Update Configuration Access**

   ```javascript
   // Old way
   const port = config.app.port;

   // New way
   const port = config.get("app.port");
   // or
   const port = config.getAll().app.port;
   ```

3. **Environment Checks**

   ```javascript
   // Old way
   if (process.env.NODE_ENV === 'development') { ... }

   // New way
   if (config.isDevelopment()) { ... }
   ```

## 🎯 Best Practices

1. **Environment Isolation**: Use separate databases for each environment
2. **Secret Rotation**: Regularly rotate JWT secrets and API keys
3. **Validation**: Always validate configuration before deployment
4. **Documentation**: Keep `.env.example` updated with all variables
5. **Backup**: Always backup `.env` before switching environments

## 📞 Support

For issues with the environment framework:

1. Check the troubleshooting section above
2. Validate your environment configuration
3. Check the console logs for configuration errors
4. Ensure all required variables are set for your environment
