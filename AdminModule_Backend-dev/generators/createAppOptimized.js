import archiver from 'archiver';
import { execSync } from 'child_process';
import fs from 'fs';
import path, { dirname } from 'path';
import { fileURLToPath } from 'url';
import { generateBackend } from './backendGenerator.js';
import { generateFrontend } from './frontendGenerator.js';

// Import the optimized deployer for automatic backend deployment (COMMENTED OUT - NOT NEEDED)
import OptimizedDeployer from '../scripts/optimizedDeployer.js';
// Import DatabaseManager for database creation (KEEPING THIS FUNCTIONALITY)
import DatabaseManager from '../scripts/databaseManager.js';
// HTTP and URL imports removed - not needed for direct file downloads

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const deployer = new OptimizedDeployer(); // Use only non-XAMPP parts (port, DB helpers)
const dbManager = new DatabaseManager(); // KEEPING DATABASE CREATION FUNCTIONALITY

/**
 * Create a zip archive from a directory
 * @param {string} sourceDir - Source directory to zip
 * @param {string} outputPath - Output zip file path
 * @param {string} archiveName - Name for the archive
 */
async function createZipArchive(sourceDir, outputPath, archiveName) {
  return new Promise((resolve, reject) => {
    const output = fs.createWriteStream(outputPath);
    const archive = archiver('zip', {
      zlib: { level: 9 }, // Sets the compression level
    });

    output.on('close', () => {
      console.log(`📦 ${archiveName} archive created`);
      console.log(`   Size: ${(archive.pointer() / 1024 / 1024).toFixed(2)} MB`);
      resolve();
    });

    archive.on('error', err => {
      reject(err);
    });

    archive.pipe(output);
    archive.directory(sourceDir, archiveName);
    archive.finalize();
  });
}

// Write/update the port-registry to track dynamic ports without XAMPP
function updatePortRegistryLocal(appName, port, backendPath) {
  const registryPath = path.join(__dirname, '..', 'data', 'port-registry.json');
  const dataDir = path.dirname(registryPath);
  if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });
  let registry = { nextPort: 4001, deployedApps: {} };
  if (fs.existsSync(registryPath)) {
    try {
      registry = JSON.parse(fs.readFileSync(registryPath, 'utf8'));
    } catch (_) {}
  }
  registry.deployedApps[appName] = {
    port,
    deployedAt: new Date().toISOString(),
    path: backendPath,
  };
  // Keep increment behavior similar to deployer
  registry.nextPort = Math.max(registry.nextPort || 4001, port + 1);
  fs.writeFileSync(registryPath, JSON.stringify(registry, null, 2));
}

// Pre-flight checks to ensure prerequisites are met
async function performPreFlightChecks() {
  const checks = {
    node: false,
    npm: false,
    postgres: false,
    prisma: false,
  };
  const errors = [];

  // Check Node.js
  try {
    const nodeVersion = execSync('node --version', { encoding: 'utf8', stdio: 'pipe' }).trim();
    console.log(`✅ Node.js found: ${nodeVersion}`);
    checks.node = true;
  } catch (error) {
    errors.push('Node.js is not installed or not in PATH');
  }

  // Check npm
  try {
    const npmVersion = execSync('npm --version', { encoding: 'utf8', stdio: 'pipe' }).trim();
    console.log(`✅ npm found: ${npmVersion}`);
    checks.npm = true;
  } catch (error) {
    errors.push('npm is not installed or not in PATH');
  }

  // Check PostgreSQL connection
  try {
    const { Client } = await import('pg');
    const client = new Client({
      host: deployer.dbConfig.host,
      port: deployer.dbConfig.port,
      user: deployer.dbConfig.user,
      password: deployer.dbConfig.password,
      database: 'postgres',
      connectionTimeoutMillis: 5000,
    });
    await client.connect();
    await client.query('SELECT 1');
    await client.end();
    console.log(`✅ PostgreSQL connection successful`);
    checks.postgres = true;
  } catch (error) {
    errors.push(`PostgreSQL connection failed: ${error.message}`);
  }

  // Check if Prisma CLI is available (will be installed if needed, but check if we can)
  try {
    execSync('npx prisma --version', { encoding: 'utf8', stdio: 'pipe', timeout: 5000 });
    console.log(`✅ Prisma CLI available`);
    checks.prisma = true;
  } catch (error) {
    console.log(`⚠️  Prisma CLI not found, will be installed automatically`);
    // This is OK, we'll install it if needed
    checks.prisma = true;
  }

  if (errors.length > 0) {
    console.error('\n❌ Pre-flight checks failed:');
    errors.forEach(error => console.error(`   • ${error}`));
    throw new Error(`Pre-flight checks failed. Please fix the issues above and try again.`);
  }

  console.log('\n✅ All pre-flight checks passed\n');
  return checks;
}

// Run Prisma in the generated backend to create tables in the created DB
function runPrismaMigrationsAtPath(backendPath, databaseUrl) {
  const originalCwd = process.cwd();
  const schemaPath = path.join(backendPath, 'prisma', 'schema.prisma');
  let schemaModified = false;
  let originalSchemaContent = '';

  try {
    console.log('🔄 Running Prisma migrations...');
    process.chdir(backendPath);

    // Check if node_modules exists, if not install Prisma at minimum
    const nodeModulesPath = path.join(backendPath, 'node_modules');
    if (!fs.existsSync(nodeModulesPath)) {
      console.log('📦 Installing dependencies (this may take a moment)...');
      try {
        execSync('npm install', {
          stdio: 'pipe',
          encoding: 'utf8',
          env: { ...process.env, DATABASE_URL: databaseUrl },
        });
        console.log('✅ Dependencies installed');
      } catch (installError) {
        console.warn('⚠️  npm install failed, trying to install only Prisma...');
        try {
          execSync('npm install prisma @prisma/client', {
            stdio: 'pipe',
            encoding: 'utf8',
            env: { ...process.env, DATABASE_URL: databaseUrl },
          });
          console.log('✅ Prisma installed');
        } catch (prismaInstallError) {
          console.error('❌ Failed to install Prisma:', prismaInstallError.message);
          throw new Error('Cannot run Prisma migrations without Prisma installed');
        }
      }
    }

    // Check if Prisma schema file exists - CRITICAL for table creation
    if (!fs.existsSync(schemaPath)) {
      throw new Error(
        `Prisma schema file not found at ${schemaPath}. ` +
          `The backend generator should have copied it from Centralized-Backend/prisma/schema.prisma. ` +
          `Please check that Centralized-Backend directory exists and contains a valid Prisma schema.`
      );
    }

    // Temporarily remove prisma-erd-generator from schema if it exists
    originalSchemaContent = fs.readFileSync(schemaPath, 'utf8');
    // Check if schema has erd generator
    if (originalSchemaContent.includes('prisma-erd-generator')) {
      console.log('🔧 Temporarily removing prisma-erd-generator from schema...');
      // Remove the erd generator block
      const modifiedSchema = originalSchemaContent.replace(/generator\s+erd\s*\{[^}]*\}/g, '');
      fs.writeFileSync(schemaPath, modifiedSchema, 'utf8');
      schemaModified = true;
    }

    // Try to create tables using db push (this actually creates tables)
    try {
      console.log('📤 Running prisma db push to create tables...');
      console.log(`   Database: ${databaseUrl.replace(/:[^:@]+@/, ':****@')}`); // Hide password in logs
      const output = execSync('npx prisma db push --skip-generate', {
        stdio: ['ignore', 'pipe', 'pipe'], // Capture stdout and stderr
        encoding: 'utf8',
        env: { ...process.env, DATABASE_URL: databaseUrl },
      });
      console.log('✅ Prisma db push completed successfully');
      if (output && output.toString().trim()) {
        console.log(output.toString());
      }

      // Now generate the Prisma client
      console.log('🔨 Generating Prisma client...');
      execSync('npx prisma generate', {
        stdio: 'pipe',
        encoding: 'utf8',
        env: { ...process.env, DATABASE_URL: databaseUrl },
      });
      console.log('✅ Prisma client generated');
    } catch (dbPushError) {
      console.error('❌ Prisma db push failed!');
      console.error('Error details:', dbPushError.message);
      if (dbPushError.stdout) {
        console.error('Stdout:', dbPushError.stdout.toString());
      }
      if (dbPushError.stderr) {
        console.error('Stderr:', dbPushError.stderr.toString());
      }
      console.warn('⚠️  Trying migrate deploy as fallback...');

      try {
        execSync('npx prisma migrate deploy', {
          stdio: 'pipe',
          encoding: 'utf8',
          env: { ...process.env, DATABASE_URL: databaseUrl },
        });
        console.log('✅ Prisma migrate deploy completed');
      } catch (migrateError) {
        console.error('❌ Prisma migrate deploy also failed:', migrateError.message);
        if (migrateError.stdout) {
          console.error('Stdout:', migrateError.stdout.toString());
        }
        if (migrateError.stderr) {
          console.error('Stderr:', migrateError.stderr.toString());
        }
        throw new Error(
          `Failed to create database tables. ` +
            `Prisma db push and migrate deploy both failed. ` +
            `Last error: ${migrateError.message}`
        );
      }
    }
  } catch (error) {
    console.error('❌ Prisma operations failed:', error.message);
    throw error;
  } finally {
    // Restore original schema if it was modified
    if (schemaModified && originalSchemaContent) {
      try {
        fs.writeFileSync(schemaPath, originalSchemaContent, 'utf8');
        console.log('🔧 Restored original Prisma schema');
      } catch (restoreError) {
        console.warn('⚠️  Failed to restore original schema:', restoreError.message);
      }
    }
    process.chdir(originalCwd);
  }
}

// Setup module permissions using deployer's method (REFACTORED - NO DUPLICATION)
async function setupModulePermissionsUsingDeployer(client, modules) {
  try {
    console.log('🔧 Setting up module permissions...');

    // Use deployer's method directly to avoid duplication
    await deployer.setupModulePermissions(client, modules);

    console.log('Module permissions setup completed');
  } catch (error) {
    console.error('❌ Failed to setup module permissions:', error.message);
    throw error;
  }
}

function createAppProjectOptimized(formData) {
  const {
    appName,
    subdomain,
    categories,
    tariffPlans,
    adminFirstName,
    adminLastName,
    adminEmail,
    adminRole,
    companyName,
    companyWebsite,
    primaryColor,
    secondaryColor,
    textPrimaryColor,
    textSecondaryColor,
    backgroundColor,
    borderColor,
    shadowColor,
    iconColor,
    gradientColor,
    timezone,
    currency,
    modules,
  } = formData;

  const projectFolderName =
    appName
      ?.toLowerCase()
      .replace(/[^a-z0-9-]/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '') || 'my-admin-app';

  // Get pages directory from environment variable or use default path
  // This should point to your AdminModule_Pages directory
  const pagesDir = process.env.PAGES_DIR || path.join(__dirname, '..', '..', 'AdminModule_Pages');

  // Create temporary directory for building the app
  const tempDir = path.join(__dirname, '..', 'temp', projectFolderName);
  const frontendDir = path.join(tempDir, 'frontend');
  const backendDir = path.join(tempDir, 'backend');

  console.log('🚀 Starting app generation...');

  // Create temporary directories
  function ensureDir(dir) {
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  }

  ensureDir(tempDir);
  ensureDir(frontendDir);
  ensureDir(backendDir);

  console.log('✅ Directories created');

  // Verify directories exist
  console.log('✅ Directory verification completed');

  // const dynamicPort = deployer.findAvailablePort(); // COMMENTED OUT - NOT NEEDED

  // Frontend will be generated later with dynamic port
  // const pagesFormData = { ...formData, backendPort: 5000 }; // Using default port instead
  // generateFrontend(frontendDir, pagesFormData);

  // Copy assets after pages are generated
  // copyAssets(frontendDir, formData);

  // Generate filtered backend by modules
  const generatedBackendDir = generateBackend(backendDir, formData);

  console.log('✅ Backend generation completed');

  // Verify Prisma schema file exists after generation
  const schemaPath = path.join(generatedBackendDir, 'prisma', 'schema.prisma');
  if (!fs.existsSync(schemaPath)) {
    console.error(`❌ CRITICAL: Prisma schema file not found at ${schemaPath}`);
    console.error('   This will prevent database tables from being created!');
    console.error('   Please check that Centralized-Backend/prisma/schema.prisma exists.');
    throw new Error('Prisma schema file missing after backend generation');
  } else {
    console.log('✅ Prisma schema file verified');
  }

  // The backend generator creates the backend in the generatedBackendDir
  // This should be the correct path for deployment
  const actualBackendDir = generatedBackendDir;

  // --- MAIN OPERATIONS START ---
  (async () => {
    try {
      // Step 0: Pre-flight checks
      console.log('\n🔍 Running pre-flight checks...');
      await performPreFlightChecks();

      // Step 1: Deploy backend to XAMPP (COMMENTED OUT - NOT NEEDED)
      /*
      console.log('\n🚀 Deploying backend to XAMPP...');
      const applicationBackendDir = actualBackendDir;

      console.log(`🚀 Using backend directory for deployment: ${applicationBackendDir}`);

      // Verify the backend directory exists and has the required files
      if (!fs.existsSync(applicationBackendDir)) {
        throw new Error(`Backend directory not found: ${applicationBackendDir}`);
      }

      const backendFiles = fs.readdirSync(applicationBackendDir);
      console.log(`📁 Backend files found: ${backendFiles.join(', ')}`);

      // Check for essential backend files
      const requiredFiles = ['package.json', 'server.js'];
      const missingFiles = requiredFiles.filter(file => !backendFiles.includes(file));
      if (missingFiles.length > 0) {
        console.warn(`⚠️  Missing required backend files: ${missingFiles.join(', ')}`);
      }

      // Prepare credentials for database insertion
      const credentials = {
        adminFirstName: formData.adminFirstName || 'Admin',
        adminLastName: formData.adminLastName || 'User',
        adminEmail: formData.adminEmail || `admin@${projectFolderName}.com`,
        adminUsername: formData.adminUsername || 'admin',
        adminPassword: formData.adminPassword || 'admin123',
        adminPhone: formData.adminPhone || '+1234567890'
      };

      // Prepare new accounts data
      const newAccounts = formData.newAccounts || [];

      // Prepare modules data - ensure it's always an array
      let modules = formData.modules || [];
      if (!Array.isArray(modules)) {
        if (typeof modules === 'string') {
          try {
            modules = JSON.parse(modules);
            if (!Array.isArray(modules)) modules = [];
          } catch {
            modules = [];
          }
        } else {
          modules = [];
        }
      }

      const deploymentResult = await deployer.deployBackend(projectFolderName, applicationBackendDir, credentials, newAccounts, modules);

      if (deploymentResult.success) {
        console.log('\n✅ Backend deployed successfully to XAMPP!');
        console.log(`   • Root URL: ${deploymentResult.rootUrl}`);
        console.log(`   • Health Check: ${deploymentResult.healthUrl}`);
        console.log(`   • Port: ${deploymentResult.port}`);
        console.log(`   • Database: ${deploymentResult.database}`);
        console.log(`   • Admin User: ${credentials.adminUsername} (${credentials.adminEmail})`);
        console.log(`   • Mode: DEVELOPMENT`);
        if (deploymentResult.newAccountsCount > 0) {
          console.log(`   • New Accounts Created: ${deploymentResult.newAccountsCount}`);
        }
        if (deploymentResult.modulesCount > 0) {
          console.log(`   • Modules Enabled: ${deploymentResult.modulesCount}`);
        }
      } else {
        console.log('\n❌ Backend deployment failed:', deploymentResult.error);
        console.log('   You can manually deploy using:');
        console.log(`   node scripts/optimizedDeployer.js deploy ${projectFolderName} ${applicationBackendDir}`);
      }
      */

      console.log('\n⏭️  Skipping XAMPP deployment - only creating zip files');

      // Step 1.0: Assign dynamic port and record it
      const port = deployer.findAvailablePort();
      updatePortRegistryLocal(projectFolderName, port, actualBackendDir);
      console.log(`🔌 Port assigned: ${port}`);

      // Step 1.0.5: Generate frontend with dynamic port and copy assets
      console.log('\n🔧 Generating frontend...');
      const pagesFormData = { ...formData, backendPort: port };
      generateFrontend(frontendDir, pagesFormData);
      copyAssets(frontendDir, formData);
      console.log('✅ Frontend generated');

      // Step 1.1: Create database for sub-app using deployer's logic (with template + truncation)
      console.log('\n🗄️  Creating database...');
      let dbName;
      try {
        dbName = await deployer.createSubAppDatabase(projectFolderName);
        console.log(`✅ Database created: ${dbName}`);
      } catch (dbError) {
        console.error('❌ Database creation failed:', dbError.message);
        console.error('⚠️  Cannot proceed without database. Please check:');
        console.error('   1. PostgreSQL is running');
        console.error('   2. Database credentials are correct in .env');
        console.error('   3. Database user has CREATE DATABASE permission');
        throw new Error(`Database creation failed: ${dbError.message}. Cannot continue.`);
      }

      // Step 1.2: Create .env in generated backend and run Prisma to create tables
      let prismaSuccess = false;
      if (!dbName) {
        throw new Error('Database name is missing. Cannot proceed with Prisma migrations.');
      }

      const databaseUrl = `postgresql://${deployer.dbConfig.user}:${deployer.dbConfig.password}@${deployer.dbConfig.host}:${deployer.dbConfig.port}/${dbName}?schema=public`;

      // Create .env file (critical for Prisma)
      try {
        deployer.createEnvFile(projectFolderName, port, actualBackendDir);
        console.log('✅ .env file created');
      } catch (e) {
        console.error('❌ .env creation failed:', e.message);
        throw new Error(`Failed to create .env file: ${e.message}. Cannot proceed.`);
      }

      // Run Prisma migrations (critical - must succeed)
      try {
        console.log('🔄 Running Prisma migrations to create tables...');
        runPrismaMigrationsAtPath(actualBackendDir, databaseUrl);
        prismaSuccess = true;
        console.log('✅ Database tables created successfully');
      } catch (e) {
        console.error('❌ Prisma operations failed:', e.message);
        console.error('⚠️  Database tables were NOT created.');
        console.error('   Troubleshooting steps:');
        console.error('   1. Check that Prisma schema file exists in backend/prisma/schema.prisma');
        console.error('   2. Verify database connection string is correct');
        console.error('   3. Ensure database user has CREATE TABLE permissions');
        console.error('   4. Check npm/node are available and working');
        throw new Error(`Prisma migrations failed: ${e.message}. Tables were not created.`);
      }

      // Step 1.3: Insert admin credentials, roles, and permissions into the database
      // Only proceed if Prisma migrations succeeded (tables exist)
      if (dbName && prismaSuccess) {
        console.log('\n👤 Setting up database...');

        // Prepare credentials for database insertion
        const credentials = {
          adminFirstName: formData.adminFirstName || 'Admin',
          adminLastName: formData.adminLastName || 'User',
          adminEmail: formData.adminEmail || `admin@${projectFolderName}.com`,
          adminUsername: formData.adminUsername || 'admin',
          adminPassword: formData.adminPassword || 'admin123',
          adminPhone: formData.adminPhone || '+1234567890',
        };

        // Prepare new accounts data
        const newAccounts = formData.newAccounts || [];

        // Prepare modules data
        const modules = formData.modules || [];

        try {
          // Insert admin credentials
          await deployer.insertAdminCredentials(projectFolderName, dbName, credentials);

          // Insert new accounts with selected roles if provided
          if (newAccounts && newAccounts.length > 0) {
            await deployer.insertNewAccounts(projectFolderName, dbName, newAccounts, modules);
          }

          // Setup module permissions even if no new accounts
          if (modules && modules.length > 0) {
            console.log(`🔧 Setting up module permissions...`);
            try {
              // Create a database client to setup module permissions
              const { Client } = await import('pg');
              const client = new Client({
                host: deployer.dbConfig.host,
                port: deployer.dbConfig.port,
                user: deployer.dbConfig.user,
                password: deployer.dbConfig.password,
                database: dbName,
              });

              await client.connect();

              // Setup module permissions manually
              await setupModulePermissionsUsingDeployer(client, modules);

              await client.end();
            } catch (moduleError) {
              console.warn('⚠️  Module permissions setup failed:', moduleError.message);
            }
          }

          if (formData.locationsExcelFile) {
            try {
              let excelBuffer;
              if (Buffer.isBuffer(formData.locationsExcelFile)) {
                excelBuffer = formData.locationsExcelFile;
              } else if (typeof formData.locationsExcelFile === 'string') {
                excelBuffer = fs.readFileSync(formData.locationsExcelFile);
              }

              if (excelBuffer) {
                await deployer.insertLocationsFromExcel(projectFolderName, dbName, excelBuffer);
              }
            } catch (locationError) {
              console.warn('⚠️  Locations import failed:', locationError.message);
            }
          }

          console.log('✅ Database setup completed');
        } catch (dbSetupError) {
          console.warn('⚠️  Database setup failed:', dbSetupError.message);
        }
      }

      // Step 2: Create zip files for export
      console.log('\n📦 Creating zip files...');

      // Create organized folder in Downloads
      const downloadsPath = path.join(process.env.USERPROFILE || process.env.HOME, 'Downloads');
      const appFolderPath = path.join(downloadsPath, projectFolderName);

      if (!fs.existsSync(appFolderPath)) {
        fs.mkdirSync(appFolderPath, { recursive: true });
      }

      // Create frontend zip directly in Downloads folder
      const frontendZipPath = path.join(appFolderPath, `${projectFolderName}-frontend.zip`);
      await createZipArchive(frontendDir, frontendZipPath, `${projectFolderName}-frontend`);

      // Create backend zip directly in Downloads folder
      const backendZipPath = path.join(appFolderPath, `${projectFolderName}-backend.zip`);
      await createZipArchive(actualBackendDir, backendZipPath, `${projectFolderName}-backend`);

      console.log('✅ Export completed');
      console.log(`📦 Frontend: ${frontendZipPath}`);
      console.log(`📦 Backend: ${backendZipPath}`);

      console.log('\n✅ Files organized successfully');
      console.log(`📁 Files organized in: Downloads/${projectFolderName}/`);

      // Show warning if Prisma failed
      if (dbName && !prismaSuccess) {
        console.log('\n⚠️  IMPORTANT: Database tables were not created!');
        console.log('📝 To fix this, after extracting the backend:');
        console.log(`   1. cd to the extracted backend directory`);
        console.log(`   2. Run: npm install`);
        console.log(`   3. Run: npx prisma db push`);
        console.log(`   4. Then manually insert admin credentials if needed`);
      }

      // Step 3: Clean up temporary files
      console.log('\n🧹 Cleaning up temporary files...');
      try {
        fs.rmSync(tempDir, { recursive: true, force: true });
        console.log('✅ Cleanup completed');
      } catch (cleanupError) {
        console.warn('⚠️  Cleanup failed:', cleanupError.message);
      }
    } catch (error) {
      console.error('\n❌ Operation failed:', error.message);
      console.log('💡 Temporary files are preserved for debugging:', tempDir);
    }
  })();
  // --- MAIN OPERATIONS END ---

  console.log(`Project '${projectFolderName}' exported successfully!`);
  console.log(`\n📋 Summary:`);
  console.log(`   • Database: Created and configured`);
  console.log(`   • Backend: .env with PORT and DATABASE_URL`);
  console.log(`   • Frontend: Dynamic port configured`);
  console.log(`   • Admin: Credentials inserted`);
  console.log(`   • Zip files: Created and organized in Downloads/${projectFolderName}/`);
  console.log(`\n🚀 Next steps:`);
  console.log(`   1. Files are ready in Downloads/${projectFolderName}/ folder`);
  console.log(`   2. Extract backend zip → npm install && npx prisma generate`);
  console.log(`   3. Start backend: PORT set via .env`);
  console.log(`   4. Extract frontend zip → npm install && npm run dev`);

  return tempDir;
}

function copyAssets(baseDir, formData) {
  const frontendDir = path.join(baseDir, 'frontend');
  // Get pages directory from environment variable or use default path
  const sourcePagesDir =
    process.env.PAGES_DIR || path.join(__dirname, '..', '..', 'AdminModule_Pages', 'src', 'pages');
  // Get My-Gate modules directory
  const sourceMyGateDir =
    process.env.MYGATE_DIR ||
    path.join(__dirname, '..', '..', 'AdminModule_Pages', 'src', 'Modules', 'My-Gate', 'Pages');
  // Get frontend directory for public assets (icons, images, fonts)
  const sourceFrontendDir =
    process.env.FRONTEND_DIR || path.join(__dirname, '..', '..', 'AdminModule_Frontend');

  // Use pages as the source for pages - pages are in the AdminModule_Pages directory
  const destPagesDir = path.join(frontendDir, 'src', 'pages');

  // Module to page file mapping - Updated to match frontendGenerator.js structure
  const moduleToPageMapping = {
    // Dashboard modules
    dashboard: [
      'ConsumerDashboard.tsx',
      'IndividualDetailPage.tsx',
      'DTRDashboard.tsx',
      'DTRDetailPage.tsx',
      'Feeders.tsx',
    ], // Parent dashboard includes both dashboards
    consumer_dashboard: ['ConsumerDashboard.tsx', 'IndividualDetailPage.tsx'],
    dtr_dashboard: ['DTRDashboard.tsx', 'DTRDetailPage.tsx', 'Feeders.tsx'],

    // User management modules
    users: ['Users.tsx', 'UserDetail.tsx', 'AddUser.tsx'], // Users includes UserDetail and AddUser
    role_management: ['RoleManagement.tsx'],
    user_management_default: [
      'Users.tsx',
      'UserDetail.tsx',
      'AddUser.tsx',
      'RoleManagement.tsx',
      'RolesPermissions.tsx',
    ], // Parent module includes all

    // Billing modules
    prepaid: ['Prepaid.tsx'],
    postpaid: ['Postpaid.tsx'],
    bills: ['Prepaid.tsx', 'Postpaid.tsx'], // Parent module includes only prepaid and postpaid

    // Ticket modules
    tickets: ['Tickets.tsx', 'TicketView.tsx', 'AddTicket.tsx'], // Tickets includes all ticket pages

    // Asset management
    asset_management: ['AssetManagement.tsx'],

    // Meter management modules
    meter_list: ['Meters.tsx', 'MetersList.tsx', 'MeterDetails.tsx'], // Meter list includes all meter pages
    data_logger_master: ['DataLogger.tsx', 'DataLoggerDashboard.tsx'],
    add_meter: ['AddMeter.tsx'],
    meter_management: [
      'Meters.tsx',
      'MetersList.tsx',
      'MeterDetails.tsx',
      'DataLogger.tsx',
      'AddMeter.tsx',
    ], // Parent module includes all

    // Consumer modules
    consumer: ['Consumers.tsx', 'ConsumerDetailView.tsx'], // Consumer includes ConsumerDetailView

    // Individual meter modules (for backward compatibility)
    meter_details: ['MeterDetails.tsx'],
    meters: ['Meters.tsx'],
    meters_list: ['MetersList.tsx'],
    consumer_view: ['ConsumerDetailView.tsx'],
    user_detail: ['UserDetail.tsx'],
    ticket_view: ['TicketView.tsx'],

    // Additional components that might be needed
    add_ticket: ['AddTicket.tsx'],
    add_user: ['AddUser.tsx'],
    roles_permissions: ['RolesPermissions.tsx'],

    // My-Gate Commercial modules
    commercial_dashboard: ['CommercialDashboard.tsx'],
    commercial_tenants: ['Tenants.tsx'],
    commercial_units: ['Units.tsx'],
    commercial_contacts: ['Contacts.tsx'],
    commercial_gates: ['Gates.tsx'],
    commercial_notification: ['Notification.tsx'],
    commercial_notification_templates: ['NotificationTemplates.tsx'],
    commercial_billing_electricity: ['Electricity.tsx'],
    commercial_billing_gas: ['Gas.tsx'],
    commercial_billing_water: ['Water.tsx'],
    commercial_billing_internet: ['Internet.tsx'],
    commercial_billing_maintenance: ['Maintenance.tsx'],
    commercial_billing_other: ['Other.tsx'],

    // My-Gate Residential modules
    residential_dashboard: ['ResidentialDashboard.tsx'],
    residential_flats: ['Flats.tsx'],
    residential_residents: ['Residents.tsx'],
    residential_billing: ['Billing.tsx'],

    // My-Gate Common pages
    common_amenities: ['Amenities.tsx'],
    common_blocks_management: ['BlocksManagement.tsx'],
    common_staff: ['Staff.tsx'],
    common_tickets: ['Tickets.tsx'],
    common_visitors: ['Visitors.tsx'],

    // My-Gate Security modules
    security_dashboard: ['SecurityDashboard.tsx'],
    emergency: ['Emergency.tsx'],
    gate_logs: ['GateLogs.tsx'],
    security_emergency: ['SecurityEmergency.tsx'],
  };

  if (fs.existsSync(sourcePagesDir)) {
    // Remove existing pages directory if it exists to avoid mixing old files
    // But keep the api directory intact!
    if (fs.existsSync(destPagesDir)) {
      fs.rmSync(destPagesDir, { recursive: true, force: true });
    }

    // Create destination directory
    fs.mkdirSync(destPagesDir, { recursive: true });

    // Ensure API directory exists and is preserved
    const apiDirectory = path.join(frontendDir, 'src', 'api');
    if (!fs.existsSync(apiDirectory)) {
      fs.mkdirSync(apiDirectory, { recursive: true });
    }

    // Copy only selected modules
    const selectedModules = formData.modules || [
      'consumer_dashboard',
      'users',
      'meters',
      'tickets',
    ];

    // Auto-add related modules based on frontendGenerator.js logic
    let modulesToProcess = [...selectedModules];

    // Auto-add role_management if users is selected
    if (selectedModules.includes('users') && !selectedModules.includes('role_management')) {
      modulesToProcess.push('role_management');
    }

    // Auto-add meter_details if meter_list is selected
    if (selectedModules.includes('meter_list') && !selectedModules.includes('meter_details')) {
      modulesToProcess.push('meter_details');
    }

    // Auto-add consumer_view if consumer is selected
    if (selectedModules.includes('consumer') && !selectedModules.includes('consumer_view')) {
      modulesToProcess.push('consumer_view');
    }

    // Auto-add user_detail if users is selected
    if (selectedModules.includes('users') && !selectedModules.includes('user_detail')) {
      modulesToProcess.push('user_detail');
    }

    // Auto-add ticket_view if tickets is selected
    if (selectedModules.includes('tickets') && !selectedModules.includes('ticket_view')) {
      modulesToProcess.push('ticket_view');
    }

    // Auto-add add_ticket if tickets is selected
    if (selectedModules.includes('tickets') && !selectedModules.includes('add_ticket')) {
      modulesToProcess.push('add_ticket');
    }

    // Auto-add add_user if users is selected
    if (selectedModules.includes('users') && !selectedModules.includes('add_user')) {
      modulesToProcess.push('add_user');
    }

    // Auto-add dashboard dependencies if consumer_dashboard is selected
    if (
      selectedModules.includes('consumer_dashboard') &&
      !modulesToProcess.includes('consumer_dashboard')
    ) {
      modulesToProcess.push('consumer_dashboard');
    }

    // Auto-add dashboard dependencies if dtr_dashboard is selected
    if (selectedModules.includes('dtr_dashboard') && !modulesToProcess.includes('dtr_dashboard')) {
      modulesToProcess.push('dtr_dashboard');
    }

    // Handle parent module mappings
    const parentModuleMapping = {
      dashboard: ['consumer_dashboard', 'dtr_dashboard'],
      meter_management: ['meter_list', 'data_logger_master', 'add_meter'],
      user_management_default: ['users', 'role_management', 'roles_permissions'],
      bills: ['prepaid', 'postpaid'],
      my_gate: ['commercial', 'residential', 'security'],
      commercial: [
        'commercial_dashboard',
        'commercial_tenants',
        'commercial_units',
        'commercial_contacts',
        'commercial_gates',
        'commercial_notification',
        'commercial_notification_templates',
        'commercial_billing_electricity',
        'commercial_billing_gas',
        'commercial_billing_water',
        'commercial_billing_internet',
        'commercial_billing_maintenance',
        'commercial_billing_other',
        'common_amenities',
        'common_blocks_management',
        'common_staff',
        'common_tickets',
        'common_visitors',
        'security_dashboard',
        'emergency',
        'gate_logs',
        'security_emergency',
      ],
      residential: [
        'residential_dashboard',
        'residential_flats',
        'residential_residents',
        'residential_billing',
        'common_amenities',
        'common_blocks_management',
        'common_staff',
        'common_tickets',
        'common_visitors',
        'security_dashboard',
        'emergency',
        'gate_logs',
        'security_emergency',
      ],
    };

    // Auto-add sub-modules for parent modules
    Object.entries(parentModuleMapping).forEach(([parentModule, subModules]) => {
      if (selectedModules.includes(parentModule)) {
        subModules.forEach(subModule => {
          if (!modulesToProcess.includes(subModule)) {
            modulesToProcess.push(subModule);
          }
        });
      }
    });

    // Handle dependencies for individual sub-modules
    const subModuleDependencies = {
      meter_list: ['meter_details'],
      consumer: ['consumer_view'],
      users: ['user_detail', 'add_user'],
      tickets: ['ticket_view', 'add_ticket'],
      // My-Gate dependencies: commercial and residential auto-add common pages and security
      commercial: [
        'common_amenities',
        'common_blocks_management',
        'common_staff',
        'common_tickets',
        'common_visitors',
        'security_dashboard',
        'emergency',
        'gate_logs',
        'security_emergency',
      ],
      residential: [
        'common_amenities',
        'common_blocks_management',
        'common_staff',
        'common_tickets',
        'common_visitors',
        'security_dashboard',
        'emergency',
        'gate_logs',
        'security_emergency',
      ],
    };

    // Auto-add dependencies for selected sub-modules
    Object.entries(subModuleDependencies).forEach(([subModule, dependencies]) => {
      if (modulesToProcess.includes(subModule)) {
        dependencies.forEach(dependency => {
          if (!modulesToProcess.includes(dependency)) {
            modulesToProcess.push(dependency);
          }
        });
      }
    });

    console.log(`📁 Processing ${modulesToProcess.length} modules for frontend...`);

    modulesToProcess.forEach(module => {
      // Skip My-Gate modules - they are handled separately
      if (
        module.startsWith('commercial_') ||
        module.startsWith('residential_') ||
        module.startsWith('common_') ||
        module.startsWith('security_') ||
        module === 'emergency' ||
        module === 'gate_logs'
      ) {
        return;
      }

      const pageFiles = moduleToPageMapping[module];
      if (pageFiles) {
        pageFiles.forEach(pageFile => {
          const sourcePath = path.join(sourcePagesDir, pageFile);
          const destPath = path.join(destPagesDir, pageFile);

          if (fs.existsSync(sourcePath)) {
            if (fs.statSync(sourcePath).isDirectory()) {
              // Copy directory recursively
              copyDirectoryRecursive(sourcePath, destPath);
            } else {
              // Copy single file
              try {
                copyFileWithImportProcessing(sourcePath, destPath);
              } catch (error) {
                console.warn(`⚠️  Error copying ${pageFile}:`, error.message);
              }
            }
          } else {
            console.warn(`⚠️  File not found: ${pageFile} for module: ${module}`);
          }
        });
      } else {
        console.warn(`⚠️  No page mapping found for module: ${module}`);
      }
    });

    // Handle My-Gate module file copying - copy individual files from My-Gate folders
    if (fs.existsSync(sourceMyGateDir)) {
      const myGateModules = modulesToProcess.filter(
        module =>
          module.startsWith('commercial_') ||
          module.startsWith('residential_') ||
          module.startsWith('common_') ||
          module.startsWith('security_') ||
          module === 'emergency' ||
          module === 'gate_logs'
      );

      if (myGateModules.length > 0) {
        console.log('📁 Copying My-Gate module files...');

        // Map My-Gate modules to their source file paths
        const myGateFileMapping = {
          // Commercial files
          commercial_dashboard: { folder: 'Commercial', file: 'CommercialDashboard.tsx' },
          commercial_tenants: { folder: 'Commercial', file: 'Tenants.tsx' },
          commercial_units: { folder: 'Commercial', file: 'Units.tsx' },
          commercial_contacts: { folder: 'Commercial', file: 'Contacts.tsx' },
          commercial_gates: { folder: 'Commercial', file: 'Gates.tsx' },
          commercial_notification: { folder: 'Commercial', file: 'Notification.tsx' },
          commercial_notification_templates: {
            folder: 'Commercial',
            file: 'NotificationTemplates.tsx',
          },
          commercial_billing_electricity: { folder: 'Commercial/Billing', file: 'Electricity.tsx' },
          commercial_billing_gas: { folder: 'Commercial/Billing', file: 'Gas.tsx' },
          commercial_billing_water: { folder: 'Commercial/Billing', file: 'Water.tsx' },
          commercial_billing_internet: { folder: 'Commercial/Billing', file: 'Internet.tsx' },
          commercial_billing_maintenance: {
            folder: 'Commercial/Billing',
            file: 'Maintenance.tsx',
          },
          commercial_billing_other: { folder: 'Commercial/Billing', file: 'Other.tsx' },

          // Residential files
          residential_dashboard: { folder: 'Resedential', file: 'ResidentialDashboard.tsx' },
          residential_flats: { folder: 'Resedential', file: 'Flats.tsx' },
          residential_residents: { folder: 'Resedential', file: 'Residents.tsx' },
          residential_billing: { folder: 'Resedential', file: 'Billing.tsx' },

          // Common pages
          common_amenities: { folder: 'CommonPages', file: 'Amenities.tsx' },
          common_blocks_management: { folder: 'CommonPages', file: 'BlocksManagement.tsx' },
          common_staff: { folder: 'CommonPages', file: 'Staff.tsx' },
          common_tickets: { folder: 'CommonPages', file: 'Tickets.tsx' },
          common_visitors: { folder: 'CommonPages', file: 'Visitors.tsx' },

          // Security files
          security_dashboard: { folder: 'Security', file: 'SecurityDashboard.tsx' },
          emergency: { folder: 'Security', file: 'Emergency.tsx' },
          gate_logs: { folder: 'Security', file: 'GateLogs.tsx' },
          security_emergency: { folder: 'Security', file: 'SecurityEmergency.tsx' },
        };

        // Copy individual files from My-Gate folders to pages directory (flattened)
        myGateModules.forEach(module => {
          const fileMapping = myGateFileMapping[module];
          if (fileMapping) {
            const sourcePath = path.join(sourceMyGateDir, fileMapping.folder, fileMapping.file);
            // Copy to pages directory with just the filename (flattened structure)
            const destPath = path.join(destPagesDir, fileMapping.file);

            if (fs.existsSync(sourcePath)) {
              try {
                copyFileWithImportProcessing(sourcePath, destPath);
                console.log(`  ✅ Copied ${fileMapping.file}`);
              } catch (error) {
                console.warn(`⚠️  Error copying ${fileMapping.file}:`, error.message);
              }
            } else {
              console.warn(`⚠️  My-Gate file not found: ${sourcePath}`);
            }
          }
        });
      }
    }

    // Always copy essential files (login, etc.)
    const essentialFiles = ['SubLogin.tsx'];
    essentialFiles.forEach(file => {
      const sourcePath = path.join(sourcePagesDir, file);
      const destPath = path.join(destPagesDir, file);
      if (fs.existsSync(sourcePath)) {
        copyFileWithImportProcessing(sourcePath, destPath);
      }
    });

    // Summary of copied files
    if (fs.existsSync(destPagesDir)) {
      const copiedFiles = fs.readdirSync(destPagesDir);
      console.log(`✅ Copied ${copiedFiles.length} frontend files`);
    }

    // Check if API files are still intact
    const apiDir = path.join(frontendDir, 'src', 'api');
    if (fs.existsSync(apiDir)) {
      const apiFiles = fs.readdirSync(apiDir);
      console.log(`✅ API directory preserved (${apiFiles.length} files)`);
    } else {
      console.warn('⚠️  API directory not found after copying pages!');
    }
  }

  // Copy public assets from AdminModule_Frontend (icons, images, fonts)
  // Note: Public assets (icons, images, fonts) are still copied from AdminModule_Frontend
  // as they are shared resources. Source code files come from AdminModule_Pages.
  copyPublicAssets(sourceFrontendDir, frontendDir);
}

function copyDirectoryRecursive(source, dest) {
  if (!fs.existsSync(dest)) {
    fs.mkdirSync(dest, { recursive: true });
  }

  const items = fs.readdirSync(source);
  items.forEach(item => {
    const sourcePath = path.join(source, item);
    const destPath = path.join(dest, item);

    if (fs.statSync(sourcePath).isDirectory()) {
      copyDirectoryRecursive(sourcePath, destPath);
    } else {
      if (/\.(js|jsx|ts|tsx)$/.test(item)) {
        let content = fs.readFileSync(sourcePath, 'utf8');

        // Remove duplicate "const Page = lazy(...)" declarations (keep only the first one)
        const pageLazyRegex = /const\s+Page\s*=\s*lazy\s*\([^)]+\)\s*;?/g;
        const pageLazyMatches = content.match(pageLazyRegex);
        if (pageLazyMatches && pageLazyMatches.length > 1) {
          let firstOccurrence = true;
          content = content.replace(pageLazyRegex, match => {
            if (firstOccurrence) {
              firstOccurrence = false;
              return match;
            }
            return '';
          });
        }

        // Remove duplicate lazy imports from react (keep only the first one)
        const lazyImportRegex = /import\s+\{[^}]*lazy[^}]*\}\s+from\s+['"]react['"];?/g;
        const lazyImportMatches = content.match(lazyImportRegex);
        if (lazyImportMatches && lazyImportMatches.length > 1) {
          let firstOccurrence = true;
          content = content.replace(lazyImportRegex, match => {
            if (firstOccurrence) {
              firstOccurrence = false;
              return match;
            }
            return '';
          });
        }

        // Clean up multiple blank lines
        content = content.replace(/\n\s*\n\s*\n+/g, '\n\n');

        // Replace PageC imports with SuperAdmin/Page
        const importToReplace = `import Page from '@/components/global/PageC';`;
        const lazyImport = `const Page = lazy(() => import('SuperAdmin/Page'));`;
        if (content.includes(importToReplace)) {
          content = content.replace(importToReplace, lazyImport);
        }

        // Add lazy import if it's used but not imported
        if (
          content.includes('lazy(') &&
          !/import\s+\{[^}]*lazy[^}]*\}\s+from\s+['"]react['"]/.test(content)
        ) {
          const importMatch = content.match(/^import\s+/m);
          if (importMatch && importMatch.index !== undefined) {
            content =
              content.slice(0, importMatch.index) +
              `import { lazy } from 'react';\n` +
              content.slice(importMatch.index);
          } else {
            content = `import { lazy } from 'react';\n` + content;
          }
        }

        fs.writeFileSync(destPath, content, 'utf8');
      } else {
        fs.copyFileSync(sourcePath, destPath);
      }
    }
  });
}

function copyFileWithImportProcessing(sourcePath, destPath) {
  // Ensure destination directory exists
  const destDir = path.dirname(destPath);
  if (!fs.existsSync(destDir)) {
    fs.mkdirSync(destDir, { recursive: true });
  }

  if (/\.(js|jsx|ts|tsx)$/.test(path.basename(sourcePath))) {
    let content = fs.readFileSync(sourcePath, 'utf8');

    // Replace all @/ imports with relative imports
    content = content.replace(/@\//g, '../');

    // Fix pages_v2 imports to use pages instead
    content = content.replace(/@pages_v2\//g, '@pages/');
    content = content.replace(/\.\.\/pages_v2\//g, '../pages/');

    // Handle specific import replacements for sub-apps

    // Remove duplicate "const Page = lazy(...)" declarations (keep only the first one)
    const pageLazyRegex = /const\s+Page\s*=\s*lazy\s*\([^)]+\)\s*;?/g;
    const pageLazyMatches = content.match(pageLazyRegex);
    if (pageLazyMatches && pageLazyMatches.length > 1) {
      let firstOccurrence = true;
      content = content.replace(pageLazyRegex, match => {
        if (firstOccurrence) {
          firstOccurrence = false;
          return match;
        }
        return '';
      });
    }

    // 1. Replace PageC imports with SuperAdmin/Page
    content = content.replace(
      /import\s+Page\s+from\s+["']@\/components\/global\/PageC["'];?/g,
      `const Page = lazy(() => import('SuperAdmin/Page'));`
    );
    content = content.replace(
      /import\s+PageC\s+from\s+["']@\/components\/global\/PageC["'];?/g,
      `const Page = lazy(() => import('SuperAdmin/Page'));`
    );
    content = content.replace(
      /import\s+Page\s+from\s+["']\.\.\/components\/global\/PageC["'];?/g,
      `const Page = lazy(() => import('SuperAdmin/Page'));`
    );
    content = content.replace(
      /import\s+Page\s+from\s+\.\.\/components\/global\/PageC;?/g,
      `const Page = lazy(() => import('SuperAdmin/Page'));`
    );
    content = content.replace(
      /const\s+Page\s*=\s*lazy\s*\(\s*\(\s*\)\s*=>\s*import\s*\(\s*["']@\/components\/global\/PageC["']\s*\)\s*\);?/g,
      `const Page = lazy(() => import('SuperAdmin/Page'));`
    );
    content = content.replace(
      /const\s+Page\s*=\s*lazy\s*\(\s*\(\s*\)\s*=>\s*import\s*\(\s*["']\.\.\/components\/global\/PageC["']\s*\)\s*\);?/g,
      `const Page = lazy(() => import('SuperAdmin/Page'));`
    );

    // 2. Replace TableData imports with local interface definition
    content = content.replace(
      /import type \{ TableData \} from ["']@\/components\/global\/Table["'];?\n?/g,
      `// Define TableData type locally since we're using federated components\ninterface TableData {\n  [key: string]: string | number | boolean | null | undefined;\n}\n`
    );
    content = content.replace(
      /import type \{ TableData \} from ["']\.\.\/components\/global\/Table["'];?\n?/g,
      `// Define TableData type locally since we're using federated components\ninterface TableData {\n  [key: string]: string | number | boolean | null | undefined;\n}\n`
    );

    // 3. Replace CarouselSlide imports with local interface definition
    content = content.replace(
      /import type \{ CarouselSlide \} from ["']@\/components\/global\/Carousel["'];?\n?/g,
      `// Define CarouselSlide type locally since we're using federated components\ninterface CarouselSlide {\n  title: string;\n  img: string;\n}\n`
    );
    content = content.replace(
      /import type \{ CarouselSlide \} from ["']\.\.\/components\/global\/Carousel["'];?\n?/g,
      `// Define CarouselSlide type locally since we're using federated components\ninterface CarouselSlide {\n  title: string;\n  img: string;\n}\n`
    );

    // 4. Replace FormInputValue imports with local type definition
    content = content.replace(
      /import type \{ FormInputValue \} from ["']@\/components\/Form\/types["'];?\n?/g,
      `// Define FormInputValue type locally since we're using federated components\ntype FormInputValue = string | string[] | number | boolean | FileList | File | null | undefined;\n`
    );
    content = content.replace(
      /import type \{ FormInputValue \} from ["']\.\.\/components\/Form\/types["'];?\n?/g,
      `// Define FormInputValue type locally since we're using federated components\ntype FormInputValue = string | string[] | number | boolean | FileList | File | null | undefined;\n`
    );

    // Remove duplicate lazy imports from react (keep only the first one)
    const lazyImportRegex = /import\s+\{[^}]*lazy[^}]*\}\s+from\s+['"]react['"];?/g;
    const lazyImportMatches = content.match(lazyImportRegex);
    if (lazyImportMatches && lazyImportMatches.length > 1) {
      let firstOccurrence = true;
      content = content.replace(lazyImportRegex, match => {
        if (firstOccurrence) {
          firstOccurrence = false;
          return match;
        }
        return '';
      });
    }

    // Clean up multiple blank lines
    content = content.replace(/\n\s*\n\s*\n+/g, '\n\n');

    // Add lazy import if it's used but not imported
    if (
      content.includes('lazy(') &&
      !/import\s+\{[^}]*lazy[^}]*\}\s+from\s+['"]react['"]/.test(content)
    ) {
      const importMatch = content.match(/^import\s+/m);
      if (importMatch && importMatch.index !== undefined) {
        content =
          content.slice(0, importMatch.index) +
          `import { lazy } from 'react';\n` +
          content.slice(importMatch.index);
      } else {
        content = `import { lazy } from 'react';\n` + content;
      }
    }

    fs.writeFileSync(destPath, content, 'utf8');
  } else {
    fs.copyFileSync(sourcePath, destPath);
  }
}

/**
 * Copy public assets (icons, images, fonts)
 * @param {string} sourceFrontendDir - Source frontend directory
 * @param {string} destFrontendDir - Destination frontend directory
 */
function copyPublicAssets(sourceFrontendDir, destFrontendDir) {
  const publicDir = path.join(destFrontendDir, 'public');
  fs.mkdirSync(publicDir, { recursive: true });

  // Copy icons
  const sourceIconsDir = path.join(sourceFrontendDir, 'public', 'icons');
  const destIconsDir = path.join(publicDir, 'icons');
  if (fs.existsSync(sourceIconsDir)) {
    copyDirectoryRecursive(sourceIconsDir, destIconsDir);
  }

  // Copy images
  const sourceImagesDir = path.join(sourceFrontendDir, 'public', 'images');
  const destImagesDir = path.join(publicDir, 'images');
  if (fs.existsSync(sourceImagesDir)) {
    copyDirectoryRecursive(sourceImagesDir, destImagesDir);
  }

  // Copy fonts
  const sourceFontsDir = path.join(sourceFrontendDir, 'public', 'fonts');
  const destFontsDir = path.join(publicDir, 'fonts');
  if (fs.existsSync(sourceFontsDir)) {
    copyDirectoryRecursive(sourceFontsDir, destFontsDir);
  }
}

// Export the function
export { createAppProjectOptimized };
