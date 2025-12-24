import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { dirname } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

/**
 * Generate a filtered backend based on selected modules
 * Returns the generated backend directory path
 * @param {string} baseDir
 * @param {{ appName?: string, modules?: string[] }} formData
 */
function generateBackend(baseDir, formData) {
  const { appName } = formData || {};
  // Ensure modules is always an array
  let modules = formData?.modules || [];
  if (!Array.isArray(modules)) {
    // If modules is a string, try to parse it, otherwise make it an empty array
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

  // baseDir is already the backend directory path, don't add another 'backend' subdirectory
  const backendDir = baseDir;

  const dynamicPort = Math.floor(Math.random() * 1000) + 4000;

  const variables = {
    projectFolderName:
      appName
        ?.toLowerCase()
        .replace(/[^a-z0-9-]/g, '-')
        .replace(/-+/g, '-')
        .replace(/^-|-$/g, '') || 'my-admin-app',
    dynamicPort: dynamicPort,
  };

  // Build a filtered backend folder using mapping
  copyFilteredApplicationBackend(backendDir, modules, variables);

  console.log('Backend generated successfully at', backendDir);
  return backendDir;
}

/**
 * Copy only the necessary backend files based on selected modules
 */
function copyFilteredApplicationBackend(backendDir, selectedModules, variables) {
  // Ensure selectedModules is always an array
  if (!Array.isArray(selectedModules)) {
    if (typeof selectedModules === 'string') {
      try {
        selectedModules = JSON.parse(selectedModules);
        if (!Array.isArray(selectedModules)) selectedModules = [];
      } catch {
        selectedModules = [];
      }
    } else {
      selectedModules = [];
    }
  }

  const sourceBackendDir = path.join(__dirname, '..', 'Centralized-Backend');
  if (!fs.existsSync(sourceBackendDir)) {
    console.error('Centralized-Backend directory not found');
    return;
  }

  if (fs.existsSync(backendDir)) {
    try {
      fs.rmSync(backendDir, { recursive: true, force: true });
    } catch (_) {}
  }
  fs.mkdirSync(backendDir, { recursive: true });

  const routesToInclude = resolveBackendRoutesFromModules(selectedModules);

  routesToInclude.add('subAppAuth');
  routesToInclude.add('archive'); // Always include archive route

  copyIfExists(path.join(sourceBackendDir, 'package.json'), path.join(backendDir, 'package.json'));

  copyDirectoryRecursive(path.join(sourceBackendDir, 'prisma'), path.join(backendDir, 'prisma'));
  copyDirectoryRecursive(path.join(sourceBackendDir, 'config'), path.join(backendDir, 'config'));
  copyDirectoryRecursive(path.join(sourceBackendDir, 'utils'), path.join(backendDir, 'utils'));
  copyDirectoryRecursive(
    path.join(sourceBackendDir, 'middleware'),
    path.join(backendDir, 'middleware')
  );
  copyFilteredCronJobs(
    path.join(sourceBackendDir, 'cron'),
    path.join(backendDir, 'cron'),
    routesToInclude
  );
  copyDirectoryRecursive(path.join(sourceBackendDir, 'sockets'), path.join(backendDir, 'sockets'));
  copyDirectoryRecursive(path.join(sourceBackendDir, 'scripts'), path.join(backendDir, 'scripts'));
  copyDirectoryRecursive(
    path.join(sourceBackendDir, 'services'),
    path.join(backendDir, 'services')
  );
  copyDirectoryRecursive(
    path.join(sourceBackendDir, 'templates'),
    path.join(backendDir, 'templates')
  );

  // Always include notification system components in every sub-app
  console.log('📢 Including notification system components...');

  // Copy notification test script
  const testScriptPath = path.join(sourceBackendDir, 'scripts', 'testNotifications.js');
  const destTestScriptPath = path.join(backendDir, 'scripts', 'testNotifications.js');

  if (fs.existsSync(testScriptPath)) {
    copyIfExists(testScriptPath, destTestScriptPath);
    console.log('🧪 Notification test script copied');
  }

  // Copy notification system documentation
  const readmePath = path.join(__dirname, 'templates', 'NOTIFICATION_SYSTEM_README.md');
  const destReadmePath = path.join(backendDir, 'NOTIFICATION_SYSTEM_README.md');

  if (fs.existsSync(readmePath)) {
    copyIfExists(readmePath, destReadmePath);
    console.log('📚 Notification system documentation copied');
  }

  // Always include archive system components in every sub-app
  console.log('📦 Including archive system components...');

  // Copy archive controller
  const archiveControllerPath = path.join(sourceBackendDir, 'controllers', 'archiveController.js');
  const destArchiveControllerPath = path.join(backendDir, 'controllers', 'archiveController.js');

  if (fs.existsSync(archiveControllerPath)) {
    copyIfExists(archiveControllerPath, destArchiveControllerPath);
    console.log('📦 Archive controller copied');
  }

  // Copy log cleanup cron file
  const logCleanupPath = path.join(sourceBackendDir, 'cron', 'logCleanup.js');
  const destLogCleanupPath = path.join(backendDir, 'cron', 'logCleanup.js');

  if (fs.existsSync(logCleanupPath)) {
    copyIfExists(logCleanupPath, destLogCleanupPath);
    console.log('🧹 Log cleanup cron file copied');
  }

  generateFilteredServer(backendDir, routesToInclude, variables.dynamicPort, variables.projectFolderName);

  const routesDir = path.join(backendDir, 'routes');
  const controllersDir = path.join(backendDir, 'controllers');
  const validationsDir = path.join(backendDir, 'validations');
  const modelsDir = path.join(backendDir, 'models');
  fs.mkdirSync(routesDir, { recursive: true });
  fs.mkdirSync(controllersDir, { recursive: true });
  fs.mkdirSync(validationsDir, { recursive: true });
  fs.mkdirSync(modelsDir, { recursive: true });

  const routeFileMap = {
    meters: 'meters.js',
    consumers: 'consumers.js',
    assets: 'assets.js',
    users: 'users.js',
    roles: 'roles.js',
    billing: 'billing.js',
    prepaidBilling: 'prepaidBilling.js',
    dashboard: 'dashboard.js',
    tickets: 'tickets.js',
    dtrs: 'dtrs.js',
    notifications: 'notifications.js',
    subAppAuth: 'subAppAuth.js',
    alerts: 'alerts.js',
    lsData: 'lsData.js',
    archive: 'archive.js',
  };

  routesToInclude.forEach(key => {
    const file = routeFileMap[key];
    if (file) {
      const sourceFile = path.join(sourceBackendDir, 'routes', file);
      const destFile = path.join(routesDir, file);

      if (fs.existsSync(sourceFile)) {
        copyIfExists(sourceFile, destFile);
      } else {
        console.warn(`Route file not found: ${sourceFile}`);
      }
    }
  });

  // Always include systemStats route in every sub-app
  const systemStatsRouteFile = 'systemStats.js';
  const sourceSystemStatsRoute = path.join(sourceBackendDir, 'routes', systemStatsRouteFile);
  const destSystemStatsRoute = path.join(routesDir, systemStatsRouteFile);

  if (fs.existsSync(sourceSystemStatsRoute)) {
    copyIfExists(sourceSystemStatsRoute, destSystemStatsRoute);
    console.log('📊 System stats route copied');
  }

  // Always include systemStats controller in every sub-app
  const systemStatsControllerFile = 'systemStatsController.js';
  const sourceSystemStatsController = path.join(sourceBackendDir, 'controllers', systemStatsControllerFile);
  const destSystemStatsController = path.join(controllersDir, systemStatsControllerFile);

  if (fs.existsSync(sourceSystemStatsController)) {
    copyIfExists(sourceSystemStatsController, destSystemStatsController);
    console.log('📊 System stats controller copied');
  }

  const dependencyMap = {
    meters: {
      controllers: ['meterController.js'],
      validations: ['meterValidation.js'],
      models: ['MeterDB.js', 'ConsumptionDB.js', 'tamperEventModel.js', 'ConsumerDB.js'],
      dependencies: ['MeterDB.js', 'ConsumptionDB.js', 'tamperEventModel.js', 'ConsumerDB.js'],
    },
    consumers: {
      controllers: ['consumerController.js'],
      validations: ['consumerValidation.js'],
      models: ['ConsumerDB.js', 'MeterDB.js', 'AssetDB.js', 'DashboardDB.js'],
      dependencies: ['ConsumerDB.js', 'MeterDB.js', 'AssetDB.js', 'DashboardDB.js'],
    },
    assets: {
      controllers: ['assetController.js'],
      validations: ['assetValidation.js'],
      models: ['AssetDB.js', 'MeterDB.js'],
      dependencies: ['AssetDB.js', 'MeterDB.js'],
    },
    users: {
      controllers: ['userController.js', 'roleController.js'], // users route imports getAllRolesNames from roleController
      validations: ['userValidation.js', 'roleValidation.js'], // roleController uses roleValidation
      models: ['UserDB.js', 'LocationDB.js', 'RoleDB.js'],
      dependencies: ['UserDB.js', 'LocationDB.js', 'RoleDB.js'],
    },
    roles: {
      controllers: ['roleController.js'],
      validations: ['roleValidation.js'],
      models: ['RoleDB.js', 'UserDB.js'],
      dependencies: ['RoleDB.js', 'UserDB.js'],
    },
    billing: {
      controllers: ['billingController.js'],
      validations: [],
      models: ['BillingDB.js', 'ConsumerDB.js'],
      dependencies: ['BillingDB.js', 'ConsumerDB.js'],
    },
    prepaidBilling: {
      controllers: ['prepaidBillingController.js'],
      validations: [],
      models: ['PrepaidBillingDB.js'],
      dependencies: ['PrepaidBillingDB.js'],
    },
    dashboard: {
      controllers: ['dashboardController.js', 'consumerController.js'], // dashboardController imports getAllConsumers from consumerController
      validations: ['consumerValidation.js'], // consumerController may use validation functions
      models: ['DashboardDB.js', 'ConsumptionDB.js', 'CommCountDB.js', 'ConsumerDB.js', 'MeterDB.js', 'AssetDB.js'], // consumerController dependencies
      dependencies: ['DashboardDB.js', 'ConsumptionDB.js', 'CommCountDB.js', 'ConsumerDB.js', 'MeterDB.js', 'AssetDB.js'],
    },
    tickets: {
      controllers: ['ticketController.js'],
      validations: ['ticketValidation.js'],
      models: ['TicketDB.js'],
      dependencies: ['TicketDB.js'],
    },
    dtrs: {
      controllers: ['dtrController.js'],
      validations: [],
      models: ['DTRDB.js', 'LocationDB.js', 'MeterDB.js', 'CommCountDB.js'],
      dependencies: ['DTRDB.js', 'LocationDB.js', 'MeterDB.js', 'CommCountDB.js'],
    },
    notifications: {
      controllers: ['notificationController.js'],
      validations: [],
      models: ['NotificationDB.js'],
      dependencies: ['NotificationDB.js'],
    },
    alerts: {
      controllers: ['alertsController.js'],
      validations: [],
      models: ['NotificationDB.js'],
      dependencies: ['NotificationDB.js'],
    },
    lsData: {
      controllers: ['lsDataController.js'],
      validations: [],
      models: ['LSDataDB.js', 'DashboardDB.js'],
      dependencies: ['LSDataDB.js', 'DashboardDB.js'],
    },
    subAppAuth: {
      controllers: ['subAppAuthController.js'],
      validations: [],
      models: [],
      dependencies: [],
    },
    overall: {
      controllers: ['overallController.js'],
      validations: [],
      models: [],
      dependencies: [],
    },
  };

  const uniq = arr => Array.from(new Set(arr));
  let controllersToCopy = [];
  let validationsToCopy = [];
  let modelsToCopy = [];
  routesToInclude.forEach(key => {
    const d = dependencyMap[key];
    if (!d) return;
    controllersToCopy.push(...(d.controllers || []));
    validationsToCopy.push(...(d.validations || []));
    modelsToCopy.push(...(d.models || []));
  });

  controllersToCopy = uniq(controllersToCopy);
  validationsToCopy = uniq(validationsToCopy.concat(['index.js']));
  modelsToCopy = uniq(modelsToCopy);

  // Always include CommCountDB for systemStats functionality
  if (!modelsToCopy.includes('CommCountDB.js')) {
    modelsToCopy.push('CommCountDB.js');
  }

  controllersToCopy.forEach(f =>
    copyIfExists(path.join(sourceBackendDir, 'controllers', f), path.join(controllersDir, f))
  );
  validationsToCopy.forEach(f =>
    copyIfExists(path.join(sourceBackendDir, 'validations', f), path.join(validationsDir, f))
  );
  modelsToCopy.forEach(f =>
    copyIfExists(path.join(sourceBackendDir, 'models', f), path.join(modelsDir, f))
  );

  ensureCrossModuleDependencies(sourceBackendDir, backendDir, routesToInclude, dependencyMap);
  generateFilteredApiRoutes(routesDir, routesToInclude);
  updatePackageJson(backendDir, variables);
}

function resolveBackendRoutesFromModules(selectedModules = []) {
  const modules = new Set(selectedModules || []);

  if (modules.has('meter_management')) {
    ['meter_list', 'meter_details', 'data_logger_master', 'add_meter'].forEach(m => modules.add(m));
  }
  if (modules.has('user_management_default')) {
    ['users', 'role_management'].forEach(m => modules.add(m));
  }
  if (modules.has('bills')) {
    ['prepaid', 'postpaid'].forEach(m => modules.add(m));
  }

  const map = {
    meter_list: 'meters',
    meter_details: 'meters',
    add_meter: 'meters',
    data_logger_master: 'meters',
    tickets: 'tickets',
    ticket_view: 'tickets',
    add_ticket: 'tickets',
    users: 'users',
    user_detail: 'users',
    add_user: 'users',
    role_management: 'roles',
    asset_management: 'assets',
    consumer: 'consumers',
    consumer_detail: 'consumers',
    add_consumer: 'consumers',
    consumer_dashboard: 'dashboard',
    dtr_dashboard: 'dtrs',
    prepaid: 'prepaidBilling',
    postpaid: 'billing',
    dashboard: 'dashboard',
    dtr_management: 'dtrs',
  };

  const routes = new Set();
  modules.forEach(module => {
    const route = map[module];
    if (route) routes.add(route);
  });

  // Always include notifications in every sub-app
  routes.add('notifications');

  return routes;
}

function generateFilteredApiRoutes(routesDir, routesToInclude) {
  const sourceBackendDir = path.join(__dirname, '..', 'Centralized-Backend');
  const sourceApiRoutesPath = path.join(sourceBackendDir, 'routes', 'apiRoutes.js');

  if (!fs.existsSync(sourceApiRoutesPath)) {
    console.warn('apiRoutes.js not found, skipping');
    return;
  }

  let imports = [];
  let routes = [];

  const routeConfig = {
    meters: { import: 'meters', path: '/meters', file: 'meters.js' },
    consumers: { import: 'consumers', path: '/consumers', file: 'consumers.js' },
    assets: { import: 'assets', path: '/assets', file: 'assets.js' },
    users: { import: 'users', path: '/users', file: 'users.js' },
    roles: { import: 'roles', path: '/roles', file: 'roles.js' },
    billing: { import: 'billing', path: '/billing', file: 'billing.js' },
    prepaidBilling: {
      import: 'prepaidBilling',
      path: '/prepaid-billing',
      file: 'prepaidBilling.js',
    },
    dashboard: { import: 'dashboard', path: '/dashboard', file: 'dashboard.js' },
    tickets: { import: 'tickets', path: '/tickets', file: 'tickets.js' },
    dtrs: { import: 'dtrs', path: '/dtrs', file: 'dtrs.js' },
    notifications: { import: 'notifications', path: '/notifications', file: 'notifications.js' },
    subAppAuth: { import: 'subAppAuth', path: '/sub-app/auth', file: 'subAppAuth.js' },
    alerts: { import: 'alerts', path: '/alerts', file: 'alerts.js' },
    lsData: { import: 'lsData', path: '/ls-data', file: 'lsData.js' },
    archive: { import: 'archive', path: '/archive', file: 'archive.js' },
    systemStats: { import: 'systemStats', path: '/system-stats', file: 'systemStats.js' },
  };

  routesToInclude.forEach(routeKey => {
    const config = routeConfig[routeKey];
    if (config) {
      imports.push(`import ${config.import} from './${config.file}';`);
      routes.push(`router.use('${config.path}', ${config.import});`);
    }
  });

  // Always include archive and systemStats routes in every sub-app
  const alwaysIncludeRoutes = ['archive', 'systemStats'];
  alwaysIncludeRoutes.forEach(routeKey => {
    const config = routeConfig[routeKey];
    if (config) {
      // Check if already added
      if (!imports.some(imp => imp.includes(config.import))) {
        imports.push(`import ${config.import} from './${config.file}';`);
      }
      if (!routes.some(route => route.includes(config.path))) {
        routes.push(`router.use('${config.path}', ${config.import});`);
      }
    }
  });
  const apiRoutesContent = `import express from 'express';
${imports.join('\n')}

const router = express.Router();

${routes.join('\n')}

// Health check endpoint
router.get('/health', (req, res) => res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    message: 'Application Backend API is running'
}));

export default router;`;

  fs.writeFileSync(path.join(routesDir, 'apiRoutes.js'), apiRoutesContent);
}

function generateFilteredServer(backendDir, routesToInclude, dynamicPort, projectFolderName) {
  const availableRoutes = {
    meters: 'meters',
    consumers: 'consumers',
    assets: 'assets',
    users: 'users',
    roles: 'roles',
    billing: 'billing',
    dashboard: 'dashboard',
    tickets: 'tickets',
    dtrs: 'dtrs',
    notifications: 'notifications',
  };

  let routeImports = [];
  routesToInclude.forEach(routeKey => {
    if (availableRoutes[routeKey]) {
      routeImports.push(
        `import ${availableRoutes[routeKey]} from './routes/${availableRoutes[routeKey]}.js';`
      );
    }
  });
  const serverContent = `import dotenv from 'dotenv';
import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import { createServer } from 'http';
import prisma from './config/prisma.js';
${routeImports.join('\n')}
import apiRoutes from './routes/apiRoutes.js';
import subAppAuthRoutes from './routes/subAppAuth.js';
import { initializeCronJobs } from './cron/jobs.js';
import { initializeSocketServer } from './sockets/index.js';

// Swagger
import swaggerUi from 'swagger-ui-express';
import swaggerSpec from './config/swagger.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || ${dynamicPort};

const corsOptions = {
    origin: function (origin, callback) {
        // Allow requests with no origin (like mobile apps or curl requests)
        if (!origin) return callback(null, true);

        const allowedOrigins = [
            'http://localhost:1700',
            'http://localhost:3000',
            'http://localhost:5173',
            'http://localhost:4221',
            'https://www.test35.bestinfra.app'
        ];

        if (allowedOrigins.indexOf(origin) !== -1 || process.env.CORS_ORIGIN === '*') {
            callback(null, true);
        } else {
            callback(new Error('Not allowed by CORS'));
        }
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With']
};

app.use(cors(corsOptions));
app.use(cookieParser()); // Add cookie parser middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Request logging middleware
app.use((req, res, next) => {
    console.log(\`\${new Date().toISOString()} - \${req.method} \${req.path}\`);
    next();
});

app.use('/api', apiRoutes);

// Notification routes
app.use('/api/notifications', notifications);

// Sub-app authentication routes
app.use('/api/sub-app/auth', subAppAuthRoutes);

app.get('/api/health', (req, res) => res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    message: 'Application Backend API is running'
}));

// Swagger API Documentation
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec, {
    customCss: '.swagger-ui .topbar { display: none }',
    customSiteTitle: '${projectFolderName} API Documentation',
}));

// Swagger JSON endpoint
app.get('/api-docs.json', (req, res) => {
    res.setHeader('Content-Type', 'application/json');
    res.send(swaggerSpec);
});

// 404 handler
app.use('*', (req, res) => {
    res.status(404).json({
        success: false,
        message: 'Route not found',
        error: \`Cannot \${req.method} \${req.originalUrl}\`
    });
});

async function startServer() {
    try {
        await prisma.$connect();
        console.log('Connected to database successfully');

        await initializeCronJobs();
        console.log('Cron jobs initialized successfully');

        // Create HTTP server and attach Socket.IO
        const httpServer = createServer(app);
        initializeSocketServer(httpServer);

        // Start the HTTP server (serves both Express and Socket.IO)
        httpServer.listen(PORT, () => {
            console.log(\`Backend running on port \${PORT}\`);
            console.log(\`📡 Socket.IO attached and ready\`);
            console.log(\`API Documentation: http://localhost:\${PORT}/api-docs\`);
            console.log(\`Swagger JSON: http://localhost:\${PORT}/api-docs.json\`);
        });
    } catch (error) {
        console.error('Server startup failed:', error);
        process.exit(1);
    }
}

process.on('SIGINT', async () => {
    console.log('\\nShutting down gracefully...');
    try {
        await prisma.$disconnect();
        console.log('Database connection closed');
        process.exit(0);
    } catch (error) {
        console.error('Error during shutdown:', error);
        process.exit(1);
    }
});

startServer();`;

  fs.writeFileSync(path.join(backendDir, 'server.js'), serverContent);
}

function copyIfExists(src, dest) {
  try {
    if (fs.existsSync(src)) {
      const dir = path.dirname(dest);
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
      fs.copyFileSync(src, dest);
    }
  } catch (e) {
    console.warn('Warning copying file', src, '->', dest, e.message);
  }
}

/**
 * Copy directory recursively
 */
function copyDirectoryRecursive(source, dest) {
  if (!fs.existsSync(source)) return;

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
      fs.copyFileSync(sourcePath, destPath);
    }
  });
}

/**
 * Update package.json with app name and module type
 */
function updatePackageJson(backendDir, variables) {
  const packagePath = path.join(backendDir, 'package.json');

  if (fs.existsSync(packagePath)) {
    let packageContent = fs.readFileSync(packagePath, 'utf8');
    const packageJson = JSON.parse(packageContent);

    // Update package name
    packageJson.name = `${variables.projectFolderName}-backend`;

    // Ensure type is set to module for ES6 imports
    packageJson.type = 'module';

    // Ensure socket.io dependency is included for notifications
    if (!packageJson.dependencies['socket.io']) {
      packageJson.dependencies['socket.io'] = '^4.7.0';
    }

    fs.writeFileSync(packagePath, JSON.stringify(packageJson, null, 2));
  }
}

/**
 * Ensure cross-module dependencies are satisfied
 */
function ensureCrossModuleDependencies(
  sourceBackendDir,
  backendDir,
  routesToInclude,
  dependencyMap
) {
  const criticalDependencies = {
    'BillingDB.js': ['billing', 'prepaidBilling'],
    'ConsumerDB.js': ['billing', 'dashboard', 'meters'], // BillingDB imports ConsumerDB, dashboard uses ConsumerDB
    'TicketDB.js': ['tickets'],
    'UserDB.js': ['users', 'roles', 'subAppAuth'],
    'RoleDB.js': ['users', 'roles', 'subAppAuth'],
    'NotificationDB.js': ['notifications'],
    'MeterDB.js': ['dtrs', 'consumers', 'assets'], // DTRDB imports MeterDB, consumerController uses MeterDB, assets uses MeterDB
    'LocationDB.js': ['users', 'dtrs'], // UserDB imports LocationDB, dtrController uses LocationDB
    'DashboardDB.js': ['consumers', 'dashboard', 'lsData'], // consumerController imports DashboardDB, dashboard uses DashboardDB, LSDataDB imports DashboardDB
    'AssetDB.js': ['consumers', 'dashboard'], // consumerController imports AssetDB, dashboard includes consumerController
    'CommCountDB.js': ['dtrs', 'dashboard'], // dtrController imports CommCountDB, dashboard uses CommCountDB
  };

  Object.entries(criticalDependencies).forEach(([modelFile, requiredModules]) => {
    const isAnyRequiredModuleSelected = requiredModules.some(module => routesToInclude.has(module));

    if (isAnyRequiredModuleSelected) {
      const sourceModelPath = path.join(sourceBackendDir, 'models', modelFile);
      const destModelPath = path.join(backendDir, 'models', modelFile);

      if (fs.existsSync(sourceModelPath) && !fs.existsSync(destModelPath)) {
        copyIfExists(sourceModelPath, destModelPath);
      }
    }
  });
}

/**
 * Copy cron jobs with dependency filtering
 */
function copyFilteredCronJobs(sourceCronDir, destCronDir, routesToInclude) {
  if (!fs.existsSync(sourceCronDir)) return;

  if (!fs.existsSync(destCronDir)) {
    fs.mkdirSync(destCronDir, { recursive: true });
  }

  const cronUtilsDir = path.join(sourceCronDir, 'utils');
  if (fs.existsSync(cronUtilsDir)) {
    copyDirectoryRecursive(cronUtilsDir, path.join(destCronDir, 'utils'));
  }

  // Generate filtered jobs.js based on selected modules instead of copying the original
  generateFilteredJobsFile(sourceCronDir, destCronDir, routesToInclude);

  const moduleCronFiles = {
    billing: ['billing.js'],
    prepaidBilling: ['billing.js'],
    tickets: ['escalation.js'],
    meters: [
      'meterAbnormalityCheck.js',
      'tamperEventNotification.js',
      'htFuseBlownMonitor.js',
      'commCount.js',
    ],
    consumers: [],
    users: [],
    roles: [],
    assets: [],
    dashboard: [],
    dtrs: ['escalation.js', 'htFuseBlownMonitor.js'],
    notifications: ['meterAbnormalityCheck.js', 'escalation.js', 'tamperEventNotification.js'],
    alerts: ['meterAbnormalityCheck.js', 'tamperEventNotification.js'],
  };

  Object.entries(moduleCronFiles).forEach(([module, files]) => {
    if (routesToInclude.has(module)) {
      files.forEach(file => {
        if (file) {
          const sourceFile = path.join(sourceCronDir, file);
          if (fs.existsSync(sourceFile)) {
            copyIfExists(sourceFile, path.join(destCronDir, file));
            console.log(`Copied cron file: ${file} for module: ${module}`);
          } else {
            console.warn(`Cron file not found: ${sourceFile} for module: ${module}`);
          }
        }
      });
    }
  });

  console.log('Cron job files copied based on selected modules');
}
/**
 * Generate a filtered jobs.js file based on selected modules
 */
function generateFilteredJobsFile(sourceCronDir, destCronDir, routesToInclude) {
  let imports = ["import cronHandler from '../utils/cronHandler.js';"];
  let jobs = [];

  // Add ticket escalation if tickets module is selected
  if (routesToInclude.has('tickets')) {
    imports.push("import { escalateTickets } from './escalation.js';");
    jobs.push(`
            {
                name: 'ticket-escalation',
                schedule: '*/5 * * * *',
                task: escalateTickets,
                options: {
                    timezone: 'Asia/Kolkata',
                    onError: (error, jobName) => {
                        console.error(\`🚨 Critical error in \${jobName}:\`, error);
                    }
                }
            }`);
  }

  // Add billing generation if billing module is selected
  if (routesToInclude.has('billing')) {
    imports.push("import { generateMonthlyBillsTask } from './billing.js';");
    jobs.push(`
            {
                name: 'billing-generation',
                schedule: '* * * * *',
                task: generateMonthlyBillsTask,
                options: {
                    timezone: 'Asia/Kolkata',
                    onError: (error, jobName) => {
                        console.error(\`🚨 Critical error in \${jobName}:\`, error);
                    }
                }
            }`);
  }

  // Add prepaid billing generation if prepaidBilling module is selected
  if (routesToInclude.has('prepaidBilling')) {
    imports.push(
      "import { generateMonthlyBillsTask as generatePrepaidBillsTask } from './billing.js';"
    );
    jobs.push(`
            {
                name: 'prepaid-billing-generation',
                schedule: '* * * * *',
                task: generatePrepaidBillsTask,
                options: {
                    timezone: 'Asia/Kolkata',
                    onError: (error, jobName) => {
                        console.error(\`🚨 Critical error in \${jobName}:\`, error);
                    }
                }
            }`);
  }

  // Add meter abnormality check if meters or notifications module is selected
  if (
    routesToInclude.has('meters') ||
    routesToInclude.has('notifications') ||
    routesToInclude.has('alerts')
  ) {
    imports.push("import { checkMeterAbnormalities } from './meterAbnormalityCheck.js';");
    jobs.push(`
            {
                name: 'meter-abnormality-check',
                schedule: '* * * * *',
                task: checkMeterAbnormalities,
                options: {
                    timezone: 'Asia/Kolkata',
                    onError: (error, jobName) => {
                        console.error(\`🚨 Critical error in \${jobName}:\`, error);
                    }
                }
            }`);
  }

  // Add tamper event notification if meters, notifications or alerts module is selected
  if (
    routesToInclude.has('meters') ||
    routesToInclude.has('notifications') ||
    routesToInclude.has('alerts')
  ) {
    imports.push("import { checkTamperEvents } from './tamperEventNotification.js';");
    jobs.push(`
             {
                name: 'tamper-event-check',
                schedule: '* * * * *', // Every minute
                task: checkTamperEvents,
                options: {
                    timezone: 'Asia/Kolkata',
                    onError: (error, jobName) => {
                        console.error(\`🚨 Critical error in \${jobName}:\`, error);
                    }
                }
            }`);
  }

  // Add HT fuse blown monitor if meters or dtrs module is selected
  if (routesToInclude.has('meters') || routesToInclude.has('dtrs')) {
    imports.push("import { checkHtFuseBlownIncidents } from './htFuseBlownMonitor.js';");
    jobs.push(`
            {
                name: 'ht-fuse-blown-monitor',
                schedule: '*/10 * * * *',
                task: checkHtFuseBlownIncidents,
                options: {
                    timezone: 'Asia/Kolkata',
                    onError: (error, jobName) => {
                        console.error(\`🚨 Critical error in \${jobName}:\`, error);
                    }
                }
            }`);
  }

  // Add comm count if meters module is selected
  if (routesToInclude.has('meters')) {
    imports.push("import { updateCommCount } from './commCount.js';");
    jobs.push(`
            {
                name: 'comm-count-update',
                schedule: '0 0 * * *',
                task: updateCommCount,
                options: {
                    timezone: 'Asia/Kolkata',
                    onError: (error, jobName) => {
                        console.error(\`🚨 Critical error in \${jobName}:\`, error);
                    }
                }
            }`);
  }

  // Always include log cleanup job (required for all sub-apps)
  imports.push("import { cleanupOldLogs } from './logCleanup.js';");
  jobs.push(`
      {
        name: 'log-cleanup',
        schedule: '0 10 * * *', // At 10:00 every day (10 AM)
        task: cleanupOldLogs,
        options: {
          timezone: 'Asia/Kolkata',
          onError: (error, jobName) => {
            console.error(\`🚨 Critical error in \${jobName}:\`, error);
            console.error(\`   🔍 Error details:\`, error.message);
          },
        },
      }`);

  // Always include XML files cleanup job (required for all sub-apps)
  imports.push("import { cleanupXmlFilesCron } from '../controllers/archiveController.js';");
  jobs.push(`
      {
        name: 'xml-files-cleanup',
        schedule: '0 0 1,15 * *', // At 00:00 on the 1st and 15th of every month
        task: cleanupXmlFilesCron,
        options: {
          timezone: 'Asia/Kolkata',
          onError: (error, jobName) => {
            console.error(\`🚨 Critical error in \${jobName}:\`, error);
            console.error(\`   🔍 Error details:\`, error.message);
          },
        },
      }`);

  const jobsContent = `${imports.join('\n')}

export async function initializeCronJobs() {
    try {
        await cronHandler.initialize();

        const jobs = [${jobs.length > 0 ? jobs.join(',') : ''}
        ];

        jobs.forEach(job => {
            try {
                cronHandler.addJob(
                    job.name,
                    job.schedule,
                    job.task,
                    job.options
                );
            } catch (error) {
                console.error(\`❌ Failed to add job "\${job.name}":\`, error);
            }
        });

        cronHandler.startAllJobs();

        return cronHandler;
    } catch (error) {
        console.error('❌ Failed to initialize cron jobs:', error);
        throw error;
    }
}

export default cronHandler;`;

  fs.writeFileSync(path.join(destCronDir, 'jobs.js'), jobsContent);
}

export { generateBackend };
