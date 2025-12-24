import fs from 'fs';
import path, { dirname } from 'path';
import { fileURLToPath } from 'url';
import {
  copyTemplateDirectory,
  loadAndProcessTemplate,
  processTemplate,
} from './utils/templateProcessor.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

function generateFrontend(baseDir, formData) {
  const {
    appName,
    companyName,
    adminFirstName,
    adminLastName,
    primaryColor,
    secondaryColor,
    textPrimaryColor,
    textSecondaryColor,
    backgroundColor,
    borderColor,
    shadowColor,
    iconColor,
    gradientColor,
    modules: modulesRaw,
    backendPort,
  } = formData;

  // Ensure modules is always an array
  let modules = modulesRaw || [];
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

  const frontendDir = path.join(baseDir, 'frontend');

  const variables = {
    appName: appName || 'Admin App',
    projectFolderName:
      appName
        ?.toLowerCase()
        .replace(/[^a-z0-9-]/g, '-')
        .replace(/-+/g, '-')
        .replace(/^-|-$/g, '') || 'my-admin-app',
    companyName: companyName || 'Company',
    adminFirstName: adminFirstName || 'Admin',
    adminLastName: adminLastName || 'User',
    colorPrimaryBg: formData.colorPrimaryBg || '#efefef',
    colorPrimaryBgLight: formData.colorPrimaryBgLight || '#dce7ec',
    colorPrimaryLightest: formData.colorPrimaryLightest || '#f5f8fc',
    colorSecondary: formData.colorSecondary || '#55b56c',
    colorSecondaryLight: formData.colorSecondaryLight || '#bbe1c4',
    colorSecondaryPositive: formData.colorSecondaryPositive || '#029447',
    colorSecondaryPositiveLight: formData.colorSecondaryPositiveLight || 'rgba(52, 199, 89, 0.15)',
    colorTextPrimary: formData.colorTextPrimary || '#262626',
    colorTextSecondary: formData.colorTextSecondary || '#7e7e7e',
    colorPrimaryBorder: formData.colorPrimaryBorder || '#e9efff',
    colorWarning: formData.colorWarning || '#ed8c22',
    colorWarningAlt: formData.colorWarningAlt || '#ffd108',
    colorWarningLight: formData.colorWarningLight || 'rgba(255, 180, 0, 0.15)',
    colorDanger: formData.colorDanger || '#dc272c',
    colorDangerAlt: formData.colorDangerAlt || '#ff7c5c',
    colorDangerLight: formData.colorDangerLight || 'rgba(231, 45, 63, 0.1)',
    colorInfo: formData.colorInfo || 'none',
    colorNeutralDark: formData.colorNeutralDark || '#3c3c3c',
    colorNeutralDarker: formData.colorNeutralDarker || '#262626',
    colorNeutralLightest: formData.colorNeutralLightest || '#ffffff',
    colorAccentLight: formData.colorAccentLight || 'rgba(0, 209, 178, 0.05)',
    colorShadowPrimary: formData.colorShadowPrimary || '#dce4ef',
    colorShadowSecondary: formData.colorShadowSecondary || '#dce4ef',
    colorPrimaryDark: formData.colorPrimaryDark || '#041328',
    colorPrimaryDarkLight: formData.colorPrimaryDarkLight || '#06152d',
    colorDarkPrimary: formData.colorDarkPrimary || '#476189',
    colorDarkSecondary: formData.colorDarkSecondary || '#476189',
    colorDarkBorder: formData.colorDarkBorder || '#091b3b',
    colorPrimaryGradient:
      formData.colorPrimaryGradient ||
      'linear-gradient(135deg, var(--colorSecondaryLight), var(--colorSecondaryLightestTransperent))',
    colorPrimaryDarkGradient:
      formData.colorPrimaryDarkGradient ||
      'linear-gradient(135deg, var(--colorPrimaryLight), var(--colorSecondaryLightestTransperent))',
    colorGradientSecondary:
      formData.colorGradientSecondary ||
      'linear-gradient(135deg, var(--color-secondary), var(--color-secondary-light))',
    colorStatIconGradient:
      formData.colorStatIconGradient ||
      'linear-gradient(0deg, rgb(187 225 196), rgba(22, 59, 124, 0))',
    modules: modules || [],
    modulesArray: JSON.stringify(modules || []),
    backendPort: backendPort || 4000,
  };

  const templateDir = path.join(__dirname, 'templates', 'frontend');
  copyTemplateDirectory(templateDir, frontendDir, variables, ['App.tsx.template']);

  generateAuthComponents(frontendDir, variables);

  generateAppComponent(frontendDir, variables);
  generateContextFiles(frontendDir, variables);
  generateHooksFiles(frontendDir, variables);
  generateComponentFiles(frontendDir, variables);
  generateTypeDefinitions(frontendDir, variables);
  generateThemeFile(frontendDir, variables);
  generateReadme(frontendDir, variables);
  generateEnvFile(frontendDir, variables);
  generateApiUtils(frontendDir, variables);
  copySuperAdminModuleFiles(frontendDir, variables);
  copyUtilsFiles(frontendDir, variables);
  copyConfigFiles(frontendDir, variables);

  console.log('Frontend generated successfully');
}

function generateAppComponent(frontendDir, variables) {
  const modules = variables.modules || [];
  const imports = [];

  const moduleConfig = [
    {
      name: 'dashboard',
      title: 'Dashboard',
      icon: '/icons/dashboard.svg',
      subModules: [
        {
          name: 'consumer_dashboard',
          component: 'ConsumerDashboard',
          route: '/consumer-dashboard',
          title: 'Consumer Dashboard',
          dependencies: ['IndividualDetailPage'],
        },
        {
          name: 'dtr_dashboard',
          component: 'DTRDashboard',
          route: '/dtr-dashboard',
          title: 'DTR Dashboard',
          dependencies: ['DTRDetailPage', 'Feeders'],
        },
      ],
    },
    {
      name: 'bills',
      title: 'Billing',
      icon: '/icons/bills.svg',
      subModules: [
        {
          name: 'prepaid',
          component: 'Prepaid',
          route: '/bills/prepaid',
          title: 'Prepaid Bills',
        },
        {
          name: 'postpaid',
          component: 'Postpaid',
          route: '/bills/postpaid',
          title: 'Postpaid Bills',
        },
      ],
    },
    {
      name: 'user_management_default',
      title: 'User Management',
      icon: '/icons/user.svg',
      subModules: [
        { name: 'users', component: 'Users', route: '/users', title: 'Users' },
        {
          name: 'user_detail',
          component: 'UserDetail',
          route: '/users/:userId',
          title: 'User Detail',
        },
        {
          name: 'add_user',
          component: 'AddUser',
          route: '/add-user',
          title: 'Add User',
        },
        {
          name: 'role_management',
          component: 'RoleManagement',
          route: '/role-management',
          title: 'Role Management',
        },
        {
          name: 'roles_permissions',
          component: 'RolesPermissions',
          route: '/roles-permissions',
          title: 'Roles Permissions',
        },
      ],
    },
    {
      name: 'asset_management',
      title: 'Asset Management',
      icon: '/icons/workflow-setting-alt.svg',
      subModules: [
        {
          name: 'asset_management',
          component: 'AssetManagement',
          route: '/asset-management',
          title: 'Assets',
        },
      ],
    },
    {
      name: 'meter_management',
      title: 'Meter Management',
      icon: '/icons/meter-bolt.svg',
      subModules: [
        {
          name: 'data_logger_master',
          component: 'DataLogger',
          route: '/data-logger',
          title: 'Data Logger',
        },
        {
          name: 'meter_list',
          component: 'MetersList',
          route: '/meters',
          title: 'Meter List',
        },
        {
          name: 'meter_details',
          component: 'MeterDetails',
          route: '/meter-details/:meterId',
          title: 'Meter Details',
        },
        {
          name: 'add_meter',
          component: 'AddMeter',
          route: '/add-meter',
          title: 'Add Meter',
        },
      ],
    },
    {
      name: 'tickets',
      title: 'Tickets',
      icon: '/icons/customer-service.svg',
      subModules: [
        {
          name: 'tickets',
          component: 'Tickets',
          route: '/tickets',
          title: 'All Tickets',
        },
        {
          name: 'ticket_view',
          component: 'TicketView',
          route: '/tickets/:ticketId',
          title: 'Ticket Details',
        },
        {
          name: 'add_ticket',
          component: 'AddTicket',
          route: '/add-ticket',
          title: 'Add Ticket',
        },
      ],
    },
    {
      name: 'consumer',
      title: 'Consumer Management',
      icon: '/icons/customer-service.svg',
      subModules: [
        {
          name: 'consumer',
          component: 'Consumers',
          route: '/consumers',
          title: 'Consumer Management',
        },
        {
          name: 'consumer_view',
          component: 'ConsumerDetailView',
          route: '/consumers/:consumerId',
          title: 'Consumer Detail View',
        },
      ],
    },
    {
      name: 'my_gate',
      title: 'My-Gate',
      icon: '/icons/security.svg',
      subModules: [
        // Commercial sub-modules
        {
          name: 'commercial_dashboard',
          component: 'CommercialDashboard',
          route: '/commercial/dashboard',
          title: 'Commercial Dashboard',
        },
        {
          name: 'commercial_tenants',
          component: 'Tenants',
          route: '/commercial/tenants',
          title: 'Tenants',
        },
        {
          name: 'commercial_units',
          component: 'Units',
          route: '/commercial/units',
          title: 'Units',
        },
        {
          name: 'commercial_contacts',
          component: 'Contacts',
          route: '/commercial/contacts',
          title: 'Contacts',
        },
        {
          name: 'commercial_gates',
          component: 'Gates',
          route: '/commercial/gates',
          title: 'Gates',
        },
        {
          name: 'commercial_notification',
          component: 'Notification',
          route: '/commercial/notification',
          title: 'Notification',
        },
        {
          name: 'commercial_notification_templates',
          component: 'NotificationTemplates',
          route: '/commercial/notification-templates',
          title: 'Notification Templates',
        },
        {
          name: 'commercial_billing_electricity',
          component: 'Electricity',
          route: '/commercial/billing/electricity',
          title: 'Billing - Electricity',
        },
        {
          name: 'commercial_billing_gas',
          component: 'Gas',
          route: '/commercial/billing/gas',
          title: 'Billing - Gas',
        },
        {
          name: 'commercial_billing_water',
          component: 'Water',
          route: '/commercial/billing/water',
          title: 'Billing - Water',
        },
        {
          name: 'commercial_billing_internet',
          component: 'Internet',
          route: '/commercial/billing/internet',
          title: 'Billing - Internet',
        },
        {
          name: 'commercial_billing_maintenance',
          component: 'Maintenance',
          route: '/commercial/billing/maintenance',
          title: 'Billing - Maintenance',
        },
        {
          name: 'commercial_billing_other',
          component: 'Other',
          route: '/commercial/billing/other',
          title: 'Billing - Other',
        },
        // Residential sub-modules
        {
          name: 'residential_dashboard',
          component: 'ResidentialDashboard',
          route: '/residential/dashboard',
          title: 'Residential Dashboard',
        },
        {
          name: 'residential_flats',
          component: 'Flats',
          route: '/residential/flats',
          title: 'Flats',
        },
        {
          name: 'residential_residents',
          component: 'Residents',
          route: '/residential/residents',
          title: 'Residents',
        },
        {
          name: 'residential_billing',
          component: 'Billing',
          route: '/residential/billing',
          title: 'Billing',
        },
        // Common pages (shared between Commercial and Residential)
        {
          name: 'common_amenities',
          component: 'Amenities',
          route: '/amenities',
          title: 'Amenities',
        },
        {
          name: 'common_blocks_management',
          component: 'BlocksManagement',
          route: '/blocks-management',
          title: 'Blocks Management',
        },
        {
          name: 'common_staff',
          component: 'Staff',
          route: '/staff',
          title: 'Staff',
        },
        {
          name: 'common_tickets',
          component: 'Tickets',
          route: '/tickets',
          title: 'Tickets',
        },
        {
          name: 'common_visitors',
          component: 'Visitors',
          route: '/visitors',
          title: 'Visitors',
        },
        // Security sub-modules
        {
          name: 'security_dashboard',
          component: 'SecurityDashboard',
          route: '/security/dashboard',
          title: 'Security Dashboard',
        },
        {
          name: 'emergency',
          component: 'Emergency',
          route: '/security/emergency',
          title: 'Emergency',
        },
        {
          name: 'gate_logs',
          component: 'GateLogs',
          route: '/security/gate-logs',
          title: 'Gate Logs',
        },
        {
          name: 'security_emergency',
          component: 'SecurityEmergency',
          route: '/security/security-emergency',
          title: 'Security Emergency',
        },
      ],
    },
  ];

  const processedComponents = new Set();

  const allSubModules = [];
  moduleConfig.forEach(parentModule => {
    parentModule.subModules.forEach(subModule => {
      allSubModules.push(subModule);
    });
  });

  // Handle dashboard parent module - if selected, add both child dashboards
  if (modules.includes('dashboard')) {
    if (!modules.includes('consumer_dashboard')) {
      modules.push('consumer_dashboard');
    }
    if (!modules.includes('dtr_dashboard')) {
      modules.push('dtr_dashboard');
    }
  }

  // Handle My-Gate parent modules - if commercial or residential is selected, ensure all sub-modules are included
  if (modules.includes('commercial')) {
    const commercialSubModules = [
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
    ];
    commercialSubModules.forEach(subModule => {
      if (!modules.includes(subModule)) {
        modules.push(subModule);
      }
    });
  }

  if (modules.includes('residential')) {
    const residentialSubModules = [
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
    ];
    residentialSubModules.forEach(subModule => {
      if (!modules.includes(subModule)) {
        modules.push(subModule);
      }
    });
  }

  modules.forEach(selectedModule => {
    const subModule = allSubModules.find(sub => sub.name === selectedModule);
    if (subModule && !processedComponents.has(subModule.component)) {
      // All My-Gate files are copied to pages directory (flattened), so use standard import path
      imports.push(`import ${subModule.component} from '@/pages/${subModule.component}';`);
      processedComponents.add(subModule.component);
    }

    // Add dependency components for consumer_dashboard
    if (selectedModule === 'consumer_dashboard') {
      if (!processedComponents.has('IndividualDetailPage')) {
        imports.push(`import IndividualDetailPage from '@/pages/IndividualDetailPage';`);
        processedComponents.add('IndividualDetailPage');
      }
    }

    // Add dependency components for dtr_dashboard
    if (selectedModule === 'dtr_dashboard') {
      if (!processedComponents.has('DTRDetailPage')) {
        imports.push(`import DTRDetailPage from '@/pages/DTRDetailPage';`);
        processedComponents.add('DTRDetailPage');
      }
      if (!processedComponents.has('Feeders')) {
        imports.push(`import Feeders from '@/pages/Feeders';`);
        processedComponents.add('Feeders');
      }
    }

    if (selectedModule === 'meter_list') {
      const meterDetailsSubModule = allSubModules.find(sub => sub.name === 'meter_details');
      if (meterDetailsSubModule && !processedComponents.has(meterDetailsSubModule.component)) {
        imports.push(
          `import ${meterDetailsSubModule.component} from '@/pages/${meterDetailsSubModule.component}';`
        );
        processedComponents.add(meterDetailsSubModule.component);
      }
    }

    if (selectedModule === 'consumer') {
      const consumerViewSubModule = allSubModules.find(sub => sub.name === 'consumer_view');
      if (consumerViewSubModule && !processedComponents.has(consumerViewSubModule.component)) {
        imports.push(
          `import ${consumerViewSubModule.component} from '@/pages/${consumerViewSubModule.component}';`
        );
        processedComponents.add(consumerViewSubModule.component);
      }
    }

    if (selectedModule === 'users' || selectedModule === 'user_management_default') {
      const userDetailSubModule = allSubModules.find(sub => sub.name === 'user_detail');
      if (userDetailSubModule && !processedComponents.has(userDetailSubModule.component)) {
        imports.push(
          `import ${userDetailSubModule.component} from '@/pages/${userDetailSubModule.component}';`
        );
        processedComponents.add(userDetailSubModule.component);
      }

      const addUserSubModule = allSubModules.find(sub => sub.name === 'add_user');
      if (addUserSubModule && !processedComponents.has(addUserSubModule.component)) {
        imports.push(
          `import ${addUserSubModule.component} from '@/pages/${addUserSubModule.component}';`
        );
        processedComponents.add(addUserSubModule.component);
      }
    }

    // Add RolesPermissions for user_management_default
    if (selectedModule === 'user_management_default') {
      const rolesPermissionsSubModule = allSubModules.find(sub => sub.name === 'roles_permissions');
      if (
        rolesPermissionsSubModule &&
        !processedComponents.has(rolesPermissionsSubModule.component)
      ) {
        imports.push(
          `import ${rolesPermissionsSubModule.component} from '@/pages/${rolesPermissionsSubModule.component}';`
        );
        processedComponents.add(rolesPermissionsSubModule.component);
      }
    }

    if (selectedModule === 'tickets') {
      const ticketViewSubModule = allSubModules.find(sub => sub.name === 'ticket_view');
      if (ticketViewSubModule && !processedComponents.has(ticketViewSubModule.component)) {
        imports.push(
          `import ${ticketViewSubModule.component} from '@/pages/${ticketViewSubModule.component}';`
        );
        processedComponents.add(ticketViewSubModule.component);
      }

      const addTicketSubModule = allSubModules.find(sub => sub.name === 'add_ticket');
      if (addTicketSubModule && !processedComponents.has(addTicketSubModule.component)) {
        imports.push(
          `import ${addTicketSubModule.component} from '@/pages/${addTicketSubModule.component}';`
        );
        processedComponents.add(addTicketSubModule.component);
      }
    }
  });

  if (!modules.includes('dashboard') && modules.length > 0) {
    imports.push("import { Navigate } from 'react-router-dom';");
  }

  variables.imports = imports.join('\n');

  const routes = [];
  const processedRoutes = new Set();

  const dashboardSubModules = ['consumer_dashboard', 'dtr_dashboard'];
  const selectedDashboardModules = modules.filter(module => dashboardSubModules.includes(module));
  let mainDashboard = null;

  if (selectedDashboardModules.length === 1) {
    const selectedModule = selectedDashboardModules[0];
    const subModule = allSubModules.find(sub => sub.name === selectedModule);
    if (subModule) {
      mainDashboard = subModule.component;
      routes.push(`<Route path="/" element={<${mainDashboard} />} />`);
    }
  } else if (selectedDashboardModules.length > 1) {
    const firstSelectedModule = selectedDashboardModules[0];
    const subModule = allSubModules.find(sub => sub.name === firstSelectedModule);
    if (subModule) {
      mainDashboard = subModule.component;
      routes.push(`<Route path="/" element={<${mainDashboard} />} />`);
      routes.push(`<Route path="/dashboard" element={<${mainDashboard} />} />`);
    }
  }

  // Add routes for dashboard dependencies
  if (modules.includes('consumer_dashboard')) {
    const individualDetailRouteKey = '/individual-detail-IndividualDetailPage';
    if (!processedRoutes.has(individualDetailRouteKey)) {
      routes.push(`<Route path="/individual-detail" element={<IndividualDetailPage />} />`);
      processedRoutes.add(individualDetailRouteKey);
    }
  }

  if (modules.includes('dtr_dashboard')) {
    const dtrDetailRouteKey = '/dtr-detail/:dtrId-DTRDetailPage';
    if (!processedRoutes.has(dtrDetailRouteKey)) {
      routes.push(`<Route path="/dtr-detail/:dtrId" element={<DTRDetailPage />} />`);
      processedRoutes.add(dtrDetailRouteKey);
    }
    const feedersRouteKey = '/dtr/:dtrId-Feeders';
    if (!processedRoutes.has(feedersRouteKey)) {
      routes.push(`<Route path="/dtr/:dtrId" element={<Feeders />} />`);
      processedRoutes.add(feedersRouteKey);
    }
    const feedersRouteKey2 = '/feeder/:feederId-Feeders';
    if (!processedRoutes.has(feedersRouteKey2)) {
      routes.push(`<Route path="/feeder/:feederId" element={<Feeders />} />`);
      processedRoutes.add(feedersRouteKey2);
    }
  }

  modules.forEach(selectedModule => {
    if (dashboardSubModules.includes(selectedModule)) {
      return;
    }

    const subModule = allSubModules.find(sub => sub.name === selectedModule);
    if (subModule) {
      const routeKey = `${subModule.route}-${subModule.component}`;
      if (!processedRoutes.has(routeKey)) {
        routes.push(`<Route path="${subModule.route}" element={<${subModule.component} />} />`);
        processedRoutes.add(routeKey);
      }

      if (selectedModule === 'meter_list') {
        const meterDetailsSubModule = allSubModules.find(sub => sub.name === 'meter_details');
        if (meterDetailsSubModule) {
          const detailsRouteKey = `${meterDetailsSubModule.route}-${meterDetailsSubModule.component}`;
          if (!processedRoutes.has(detailsRouteKey)) {
            routes.push(
              `<Route path="${meterDetailsSubModule.route}" element={<${meterDetailsSubModule.component} />} />`
            );
            processedRoutes.add(detailsRouteKey);
          }
        }
      }

      if (selectedModule === 'consumer') {
        const consumerViewSubModule = allSubModules.find(sub => sub.name === 'consumer_view');
        if (consumerViewSubModule) {
          const viewRouteKey = `${consumerViewSubModule.route}-${consumerViewSubModule.component}`;
          if (!processedRoutes.has(viewRouteKey)) {
            routes.push(
              `<Route path="${consumerViewSubModule.route}" element={<${consumerViewSubModule.component} />} />`
            );
            processedRoutes.add(viewRouteKey);
          }
        }
      }

      if (selectedModule === 'users' || selectedModule === 'user_management_default') {
        const userDetailSubModule = allSubModules.find(sub => sub.name === 'user_detail');
        if (userDetailSubModule) {
          const detailRouteKey = `${userDetailSubModule.route}-${userDetailSubModule.component}`;
          if (!processedRoutes.has(detailRouteKey)) {
            routes.push(
              `<Route path="${userDetailSubModule.route}" element={<${userDetailSubModule.component} />} />`
            );
            processedRoutes.add(detailRouteKey);
          }
        }

        const addUserSubModule = allSubModules.find(sub => sub.name === 'add_user');
        if (addUserSubModule) {
          const addUserRouteKey = `${addUserSubModule.route}-${addUserSubModule.component}`;
          if (!processedRoutes.has(addUserRouteKey)) {
            routes.push(
              `<Route path="${addUserSubModule.route}" element={<${addUserSubModule.component} />} />`
            );
            processedRoutes.add(addUserRouteKey);
          }
        }
      }

      // Add RolesPermissions route for user_management_default
      if (selectedModule === 'user_management_default') {
        const rolesPermissionsSubModule = allSubModules.find(
          sub => sub.name === 'roles_permissions'
        );
        if (rolesPermissionsSubModule) {
          const rolesPermRouteKey = `${rolesPermissionsSubModule.route}-${rolesPermissionsSubModule.component}`;
          if (!processedRoutes.has(rolesPermRouteKey)) {
            routes.push(
              `<Route path="${rolesPermissionsSubModule.route}" element={<${rolesPermissionsSubModule.component} />} />`
            );
            processedRoutes.add(rolesPermRouteKey);
          }
        }
      }

      if (selectedModule === 'tickets') {
        const ticketViewSubModule = allSubModules.find(sub => sub.name === 'ticket_view');
        if (ticketViewSubModule) {
          const viewRouteKey = `${ticketViewSubModule.route}-${ticketViewSubModule.component}`;
          if (!processedRoutes.has(viewRouteKey)) {
            routes.push(
              `<Route path="${ticketViewSubModule.route}" element={<${ticketViewSubModule.component} />} />`
            );
            processedRoutes.add(viewRouteKey);
          }
        }

        const addTicketSubModule = allSubModules.find(sub => sub.name === 'add_ticket');
        if (addTicketSubModule) {
          const addTicketRouteKey = `${addTicketSubModule.route}-${addTicketSubModule.component}`;
          if (!processedRoutes.has(addTicketRouteKey)) {
            routes.push(
              `<Route path="${addTicketSubModule.route}" element={<${addTicketSubModule.component} />} />`
            );
            processedRoutes.add(addTicketRouteKey);
          }
        }
      }
    }
  });

  // Add routes for all selected dashboard modules (even if multiple)
  selectedDashboardModules.forEach(selectedModule => {
    const subModule = allSubModules.find(sub => sub.name === selectedModule);
    if (subModule) {
      const routeKey = `${subModule.route}-${subModule.component}`;
      if (!processedRoutes.has(routeKey)) {
        routes.push(`<Route path="${subModule.route}" element={<${subModule.component} />} />`);
        processedRoutes.add(routeKey);
      }
    }

    // Add dependency routes for dashboards
    if (selectedModule === 'consumer_dashboard') {
      const individualDetailRouteKey = '/individual-detail-IndividualDetailPage';
      if (!processedRoutes.has(individualDetailRouteKey)) {
        routes.push(`<Route path="/individual-detail" element={<IndividualDetailPage />} />`);
        processedRoutes.add(individualDetailRouteKey);
      }
    }

    if (selectedModule === 'dtr_dashboard') {
      const dtrDetailRouteKey = '/dtr-detail/:dtrId-DTRDetailPage';
      if (!processedRoutes.has(dtrDetailRouteKey)) {
        routes.push(`<Route path="/dtr-detail/:dtrId" element={<DTRDetailPage />} />`);
        processedRoutes.add(dtrDetailRouteKey);
      }
      const feedersRouteKey = '/dtr/:dtrId-Feeders';
      if (!processedRoutes.has(feedersRouteKey)) {
        routes.push(`<Route path="/dtr/:dtrId" element={<Feeders />} />`);
        processedRoutes.add(feedersRouteKey);
      }
      const feedersRouteKey2 = '/feeder/:feederId-Feeders';
      if (!processedRoutes.has(feedersRouteKey2)) {
        routes.push(`<Route path="/feeder/:feederId" element={<Feeders />} />`);
        processedRoutes.add(feedersRouteKey2);
      }
    }
  });

  if (modules.length === 0) {
    routes.push(
      '<Route path="/" element={<div className="flex items-center justify-center min-h-screen"><h1 className="text-2xl font-bold">Welcome to ' +
        variables.appName +
        '</h1></div>} />'
    );
  }

  variables.routes = routes.join('\n              ');

  variables.appName = variables.appName || 'Admin App';
  variables.companyName = variables.companyName || 'Company';

  const modulePageTitles = {
    dtr_dashboard: [
      { path: '/dtr-dashboard', title: 'DTR Dashboard' },
      { path: '/dtr-detail/:dtrId', title: 'DTR Detail' },
      { path: '/dtr/:dtrId', title: 'Feeders' },
      { path: '/feeder/:feederId', title: 'Feeders' },
    ],
    consumer_dashboard: [
      { path: '/consumer-dashboard', title: 'Consumer Dashboard' },
      { path: '/individual-detail', title: 'Individual Detail' },
    ],
    super_admin_dashboard: [{ path: '/super-admin', title: 'Super Admin Dashboard' }],
    users: [
      { path: '/users', title: 'Users' },
      { path: '/users/:userId', title: 'User Detail' },
      { path: '/add-user', title: 'Add User' },
    ],
    user_management_default: [
      { path: '/users', title: 'Users' },
      { path: '/users/:userId', title: 'User Detail' },
      { path: '/add-user', title: 'Add User' },
      { path: '/role-management', title: 'Role Management' },
      { path: '/roles-permissions', title: 'Roles Permissions' },
    ],
    role_management: [{ path: '/role-management', title: 'Role Management' }],
    prepaid: [{ path: '/bills/prepaid', title: 'Prepaid Bills' }],
    postpaid: [{ path: '/bills/postpaid', title: 'Postpaid Bills' }],
    bills: [
      { path: '/bills/prepaid', title: 'Prepaid Bills' },
      { path: '/bills/postpaid', title: 'Postpaid Bills' },
    ],
    tickets: [
      { path: '/tickets', title: 'Tickets' },
      { path: '/tickets/:ticketId', title: 'Ticket View' },
      { path: '/add-ticket', title: 'Add Ticket' },
    ],
    asset_management: [{ path: '/asset-management', title: 'Asset Management' }],
    data_logger_master: [{ path: '/data-logger', title: 'Data Logger' }],
    meter_list: [
      { path: '/meters', title: 'Meter List' },
      { path: '/meter-details/:meterId', title: 'Meter Details' },
    ],
    meter_details: [{ path: '/meter-details/:meterId', title: 'Meter Details' }],
    add_meter: [{ path: '/add-meter', title: 'Add Meter' }],
    consumer: [
      { path: '/consumers', title: 'Consumer Management' },
      { path: '/consumers/:consumerId', title: 'Consumer Detail View' },
    ],
    // My-Gate Commercial modules
    commercial_dashboard: [{ path: '/commercial/dashboard', title: 'Commercial Dashboard' }],
    commercial_tenants: [{ path: '/commercial/tenants', title: 'Tenants' }],
    commercial_units: [{ path: '/commercial/units', title: 'Units' }],
    commercial_contacts: [{ path: '/commercial/contacts', title: 'Contacts' }],
    commercial_gates: [{ path: '/commercial/gates', title: 'Gates' }],
    commercial_notification: [{ path: '/commercial/notification', title: 'Notification' }],
    commercial_notification_templates: [
      { path: '/commercial/notification-templates', title: 'Notification Templates' },
    ],
    commercial_billing_electricity: [
      { path: '/commercial/billing/electricity', title: 'Billing - Electricity' },
    ],
    commercial_billing_gas: [{ path: '/commercial/billing/gas', title: 'Billing - Gas' }],
    commercial_billing_water: [{ path: '/commercial/billing/water', title: 'Billing - Water' }],
    commercial_billing_internet: [
      { path: '/commercial/billing/internet', title: 'Billing - Internet' },
    ],
    commercial_billing_maintenance: [
      { path: '/commercial/billing/maintenance', title: 'Billing - Maintenance' },
    ],
    commercial_billing_other: [{ path: '/commercial/billing/other', title: 'Billing - Other' }],
    // My-Gate Residential modules
    residential_dashboard: [{ path: '/residential/dashboard', title: 'Residential Dashboard' }],
    residential_flats: [{ path: '/residential/flats', title: 'Flats' }],
    residential_residents: [{ path: '/residential/residents', title: 'Residents' }],
    residential_billing: [{ path: '/residential/billing', title: 'Billing' }],
    // My-Gate Common pages
    common_amenities: [{ path: '/amenities', title: 'Amenities' }],
    common_blocks_management: [{ path: '/blocks-management', title: 'Blocks Management' }],
    common_staff: [{ path: '/staff', title: 'Staff' }],
    common_visitors: [{ path: '/visitors', title: 'Visitors' }],
    // My-Gate Security modules
    security_dashboard: [{ path: '/security/dashboard', title: 'Security Dashboard' }],
    emergency: [{ path: '/security/emergency', title: 'Emergency' }],
    gate_logs: [{ path: '/security/gate-logs', title: 'Gate Logs' }],
    security_emergency: [{ path: '/security/security-emergency', title: 'Security Emergency' }],
  };

  const pageTitles = [];
  const addedPaths = new Set();

  modules.forEach(module => {
    if (modulePageTitles[module]) {
      modulePageTitles[module].forEach(pageTitle => {
        if (!addedPaths.has(pageTitle.path)) {
          pageTitles.push(`    '${pageTitle.path}': '${pageTitle.title}'`);
          addedPaths.add(pageTitle.path);
        }
      });
    }
  });

  if (mainDashboard) {
    if (selectedDashboardModules.length === 1) {
      const selectedModule = selectedDashboardModules[0];
      const subModule = allSubModules.find(sub => sub.name === selectedModule);
      if (subModule) {
        pageTitles.push(`    '/': '${subModule.title}'`);
      }
    } else if (selectedDashboardModules.length > 1) {
      const firstSelectedModule = selectedDashboardModules[0];
      const subModule = allSubModules.find(sub => sub.name === firstSelectedModule);
      if (subModule) {
        pageTitles.push(`    '/': '${subModule.title}'`);
        pageTitles.push(`    '/dashboard': '${subModule.title}'`);
      }
    }
  }

  variables.pageTitles = pageTitles.join(',\n');

  variables.menuItems = '';

  const menuItems = [];

  if (selectedDashboardModules.length === 1) {
    const selectedModule = selectedDashboardModules[0];
    const subModule = allSubModules.find(sub => sub.name === selectedModule);
    if (subModule) {
      menuItems.push(
        `    { title: '${subModule.title}', icon: '/icons/dashboard.svg', link: '/' }`
      );
    }
  } else if (selectedDashboardModules.length > 1) {
    const firstSelectedModule = selectedDashboardModules[0];
    const subModule = allSubModules.find(sub => sub.name === firstSelectedModule);
    if (subModule) {
      menuItems.push(
        `    { title: '${subModule.title}', icon: '/icons/dashboard.svg', link: '/dashboard' }`
      );
    }
  }

  modules.forEach(selectedModule => {
    if (dashboardSubModules.includes(selectedModule)) {
      return;
    }

    const subModule = allSubModules.find(sub => sub.name === selectedModule);
    if (subModule) {
      const icon = getModuleIcon(selectedModule);
      menuItems.push(
        `    { title: '${subModule.title}', icon: '${icon}', link: '${subModule.route}' }`
      );
    } else {
      const parentModule = moduleConfig.find(m => m.name === selectedModule);
      if (parentModule && parentModule.subModules) {
        if (parentModule.subModules.length === 1) {
          const sub = parentModule.subModules[0];
          menuItems.push(
            `    { title: '${sub.title}', icon: '${parentModule.icon}', link: '${sub.route}' }`
          );
        } else {
          menuItems.push(
            `    {\n      title: '${parentModule.title}',\n      icon: '${parentModule.icon}',\n      hasSubmenu: true,\n      submenu: [\n`
          );
          parentModule.subModules.forEach(sub => {
            menuItems.push(
              `        {\n          title: '${sub.title}',\n          link: '${sub.route}',\n        },\n`
            );
          });
          menuItems.push(`      ],\n    },\n`);
        }
      }
    }
  });

  variables.menuItems = menuItems.join(',\n');

  const templatePath = path.join(__dirname, 'templates', 'frontend', 'src', 'App.tsx.template');
  const outputPath = path.join(frontendDir, 'src', 'App.tsx');

  try {
    const templateContent = fs.readFileSync(templatePath, 'utf8');
    const processedContent = processTemplate(templateContent, variables);
    fs.writeFileSync(outputPath, processedContent);
    console.log('✅ App.tsx generated successfully');
  } catch (error) {
    console.error('❌ Error generating App.tsx:', error);
    throw error;
  }
}

function getModuleIcon(moduleName) {
  const iconMap = {
    users: '/icons/user.svg',
    user_detail: '/icons/user.svg',
    add_user: '/icons/user.svg',
    role_management: '/icons/roles.svg',
    prepaid: '/icons/bills.svg',
    postpaid: '/icons/bills.svg',
    tickets: '/icons/customer-service.svg',
    ticket_view: '/icons/customer-service.svg',
    asset_management: '/icons/workflow-setting-alt.svg',
    data_logger_master: '/icons/meter-bolt.svg',
    meter_list: '/icons/meter-bolt.svg',
    meter_details: [
      { path: '/meters', title: 'Meter List' },
      { path: '/meter-details/:meterId', title: 'Meter Details' },
    ],
    add_meter: '/icons/meter-bolt.svg',
    consumer: '/icons/customer-service.svg',
    consumer_view: '/icons/customer-service.svg',
    consumer_dashboard: '/icons/dashboard.svg',
    dtr_dashboard: '/icons/dashboard.svg',
  };

  return iconMap[moduleName] || '/icons/apps-icon.svg';
}

function generateContextFiles(frontendDir, variables) {
  const contextDir = path.join(frontendDir, 'src', 'context');
  fs.mkdirSync(contextDir, { recursive: true });

  const appContextTemplate = path.join(
    __dirname,
    'templates',
    'frontend',
    'src',
    'context',
    'AppContext.tsx.template'
  );
  const appContextContent = loadAndProcessTemplate(appContextTemplate, variables);
  const appContextPath = path.join(contextDir, 'AppContext.tsx');
  fs.writeFileSync(appContextPath, appContextContent);

  const contextsDir = path.join(frontendDir, 'src', 'contexts');
  fs.mkdirSync(contextsDir, { recursive: true });

  const sourceFilterStyleContext = path.join(
    process.env.PAGES_DIR || path.join(__dirname, '..', '..', 'AdminModule_Pages'),
    'src',
    'contexts',
    'FilterStyleContext.tsx'
  );
  const targetFilterStyleContext = path.join(contextsDir, 'FilterStyleContext.tsx');

  if (fs.existsSync(sourceFilterStyleContext)) {
    fs.copyFileSync(sourceFilterStyleContext, targetFilterStyleContext);
    console.log('✅ Copied FilterStyleContext.tsx to sub-app');
  } else {
    console.warn('⚠️  FilterStyleContext.tsx not found in main frontend, skipping...');
  }
}

function generateHooksFiles(frontendDir, variables) {
  const hooksDir = path.join(frontendDir, 'src', 'hooks');
  fs.mkdirSync(hooksDir, { recursive: true });

  const sourceIconFilterHook = path.join(
    process.env.PAGES_DIR || path.join(__dirname, '..', '..', 'AdminModule_Pages'),
    'src',
    'hooks',
    'useIconFilterStyle.ts'
  );
  const targetIconFilterHook = path.join(hooksDir, 'useIconFilterStyle.ts');

  if (fs.existsSync(sourceIconFilterHook)) {
    fs.copyFileSync(sourceIconFilterHook, targetIconFilterHook);
    console.log('✅ Copied useIconFilterStyle.ts to sub-app');
  } else {
    console.warn('⚠️  useIconFilterStyle.ts not found in main frontend, skipping...');
  }
}

function generateComponentFiles(frontendDir, variables) {
  const componentsDir = path.join(frontendDir, 'src', 'components');
  fs.mkdirSync(componentsDir, { recursive: true });

  const componentTemplates = [
    'Input.tsx.template',
    'FederatedWrapper.tsx.template',
    'CSSLoader.tsx.template',
    'AppLayout.tsx.template',
  ];

  componentTemplates.forEach(templateName => {
    const templatePath = path.join(
      __dirname,
      'templates',
      'frontend',
      'src',
      'components',
      templateName
    );
    if (fs.existsSync(templatePath)) {
      const content = loadAndProcessTemplate(templatePath, variables);
      const outputPath = path.join(componentsDir, templateName.replace('.template', ''));
      fs.writeFileSync(outputPath, content);
    }
  });
}

function generateTypeDefinitions(frontendDir, variables) {
  const typesDir = path.join(frontendDir, 'src', 'types');
  fs.mkdirSync(typesDir, { recursive: true });

  const federationTemplate = path.join(
    __dirname,
    'templates',
    'frontend',
    'src',
    'types',
    'federation.d.ts.template'
  );
  const federationContent = loadAndProcessTemplate(federationTemplate, variables);
  const federationPath = path.join(typesDir, 'federation.d.ts');
  fs.writeFileSync(federationPath, federationContent);
}

function generateThemeFile(frontendDir, variables) {
  const themeTemplate = path.join(__dirname, 'templates', 'frontend', 'src', 'Theme.jsx.template');
  const themeContent = loadAndProcessTemplate(themeTemplate, variables);
  const themePath = path.join(frontendDir, 'src', 'Theme.jsx');
  fs.writeFileSync(themePath, themeContent);
}

function generateReadme(frontendDir, variables) {
  const readmeTemplate = path.join(__dirname, 'templates', 'frontend', 'README.md.template');
  const readmeContent = loadAndProcessTemplate(readmeTemplate, variables);
  const readmePath = path.join(frontendDir, 'README.md');
  fs.writeFileSync(readmePath, readmeContent);
}

function generateEnvFile(frontendDir, variables) {
  const envContent = `# Frontend Environment Configuration
# Backend API Configuration
VITE_API_BASE_URL=http://localhost:${variables.backendPort}
VITE_API_TIMEOUT=10000

# App Configuration
VITE_APP_NAME=${variables.appName}
VITE_COMPANY_NAME=${variables.companyName}

# Development Configuration
VITE_DEV_MODE=true
VITE_ENABLE_LOGGING=true

# Feature Flags
VITE_ENABLE_DARK_MODE=true
VITE_ENABLE_MULTI_LANGUAGE=false

# Backend Health Check
VITE_BACKEND_HEALTH_URL=http://localhost:${variables.backendPort}/api/health
VITE_BACKEND_ENV_URL=http://localhost:${variables.backendPort}/api/env
`;

  const envPath = path.join(frontendDir, '.env');
  fs.writeFileSync(envPath, envContent);
  console.log('✅ Created frontend .env file with backend connection');
}

function generateAuthComponents(frontendDir, variables) {
  const authDir = path.join(frontendDir, 'src', 'components', 'auth');
  fs.mkdirSync(authDir, { recursive: true });

  const authWrapperTemplate = path.join(
    __dirname,
    'templates',
    'frontend',
    'src',
    'components',
    'auth',
    'LocalAuthWrapper.tsx.template'
  );
  if (fs.existsSync(authWrapperTemplate)) {
    const authWrapperContent = loadAndProcessTemplate(authWrapperTemplate, variables);
    const authWrapperPath = path.join(authDir, 'LocalAuthWrapper.tsx');
    fs.writeFileSync(authWrapperPath, authWrapperContent);
  }

  const protectedRouteTemplate = path.join(
    __dirname,
    'templates',
    'frontend',
    'src',
    'components',
    'auth',
    'LocalProtectedRoute.tsx.template'
  );
  if (fs.existsSync(protectedRouteTemplate)) {
    const protectedRouteContent = loadAndProcessTemplate(protectedRouteTemplate, variables);
    const protectedRoutePath = path.join(authDir, 'LocalProtectedRoute.tsx');
    fs.writeFileSync(protectedRoutePath, protectedRouteContent);
  }

  const authWrapperPath = path.join(authDir, 'LocalAuthWrapper.tsx');
  const protectedRoutePath = path.join(authDir, 'LocalProtectedRoute.tsx');

  if (!fs.existsSync(authWrapperPath)) {
    console.error('❌ Failed to create LocalAuthWrapper.tsx');
  }
  if (!fs.existsSync(protectedRoutePath)) {
    console.error('❌ Failed to create LocalProtectedRoute.tsx');
  }

  console.log('✅ Generated authentication components');
}

function generateApiUtils(frontendDir, variables) {
  const apiDir = path.join(frontendDir, 'src', 'api');
  fs.mkdirSync(apiDir, { recursive: true });

  const apiUtilsContent = `// API Utilities for ${variables.appName || variables.projectFolderName || 'SubApp'}
// This file provides utilities to connect to the backend API with automatic token management

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:${variables.backendPort}';

/**
 * Get access token from localStorage
 */
const getAccessToken = (): string | null => {
  return localStorage.getItem('accessToken');
};

/**
 * Get refresh token from localStorage
 */
const getRefreshToken = (): string | null => {
  return localStorage.getItem('refreshToken');
};

/**
 * Refresh access token using refresh token
 */
const refreshAccessToken = async (): Promise<boolean> => {
  try {
    const currentRefreshToken = getRefreshToken();

    if (!currentRefreshToken) {
      return false;
    }

    const response = await fetch(\`\${API_BASE_URL}/api/sub-app/auth/refresh-token\`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      credentials: 'include',
      body: JSON.stringify({ refreshToken: currentRefreshToken }),
    });

    if (!response.ok) {
      return false;
    }

    const data = await response.json();

    if (data.success && data.data) {
      const { accessToken: newAccessToken, refreshToken: newRefreshToken } = data.data;

      localStorage.setItem('accessToken', newAccessToken);
      localStorage.setItem('refreshToken', newRefreshToken);

      return true;
    }

    return false;
  } catch (error) {
    console.error('Token refresh error:', error);
    return false;
  }
};

/**
 * Make an authenticated request with automatic token refresh
 */
const makeAuthenticatedRequest = async (
  url: string,
  options: RequestInit,
  retryCount = 0
): Promise<Response> => {
  const accessToken = getAccessToken();

  // Add Authorization header if token exists
  const headers = {
    'Content-Type': 'application/json',
    ...(accessToken && { Authorization: \`Bearer \${accessToken}\` }),
    ...options.headers,
  };

  const response = await fetch(url, {
    ...options,
    headers,
    credentials: 'include',
  });

  // Handle token expiry - refresh and retry once
  if (response.status === 401 && retryCount === 0) {
    const refreshed = await refreshAccessToken();
    if (refreshed) {
      // Retry the request with new token
      return makeAuthenticatedRequest(url, options, 1);
    } else {
      // Refresh failed, clear auth data
      localStorage.removeItem('accessToken');
      localStorage.removeItem('refreshToken');
      localStorage.removeItem('user');
      // Redirect to login (handled by ProtectedRoute)
    }
  }

  return response;
};

/**
 * Make API requests to the backend with automatic token management
 */
export class ApiClient {
  private baseUrl: string;

  constructor(baseUrl = API_BASE_URL) {
    this.baseUrl = baseUrl;
  }

  /**
   * Build URL from base URL and endpoint
   */
  private buildUrl(endpoint: string): string {
    return \`\${this.baseUrl}\${endpoint}\`;
  }

  /**
   * Make a GET request with automatic token handling
   */
  async get(endpoint: string, options: RequestInit = {}) {
    const url = this.buildUrl(endpoint);
    const response = await makeAuthenticatedRequest(url, {
      method: 'GET',
      ...options,
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.message || \`HTTP error! status: \${response.status}\`);
    }

    return response.json();
  }

  /**
   * Make a POST request with automatic token handling
   */
  async post(endpoint: string, data: any, options: RequestInit = {}) {
    const url = this.buildUrl(endpoint);
    const response = await makeAuthenticatedRequest(url, {
      method: 'POST',
      body: JSON.stringify(data),
      ...options,
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.message || \`HTTP error! status: \${response.status}\`);
    }

    return response.json();
  }

  /**
   * Make a PUT request with automatic token handling
   */
  async put(endpoint: string, data: any, options: RequestInit = {}) {
    const url = this.buildUrl(endpoint);
    const response = await makeAuthenticatedRequest(url, {
      method: 'PUT',
      body: JSON.stringify(data),
      ...options,
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.message || \`HTTP error! status: \${response.status}\`);
    }

    return response.json();
  }

  /**
   * Make a DELETE request with automatic token handling
   */
  async delete(endpoint: string, options: RequestInit = {}) {
    const url = this.buildUrl(endpoint);
    const response = await makeAuthenticatedRequest(url, {
      method: 'DELETE',
      ...options,
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.message || \`HTTP error! status: \${response.status}\`);
    }

    return response.json();
  }

  /**
   * Check backend health
   */
  async healthCheck() {
    try {
      const health = await this.get('/api/health');
      return { status: 'healthy', data: health };
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      return { status: 'unhealthy', error: errorMessage };
    }
  }

  /**
   * Get backend environment info
   */
  async getEnvironmentInfo() {
    try {
      const env = await this.get('/api/env');
      return { status: 'success', data: env };
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      return { status: 'error', error: errorMessage };
    }
  }
}

// Create a default API client instance
export const apiClient = new ApiClient();

// Export commonly used API functions
export const api = {
  // Health check
  health: () => apiClient.healthCheck(),

  // Environment info
  env: () => apiClient.getEnvironmentInfo(),

  // Example API endpoints (customize based on your backend)
  users: {
    getAll: () => apiClient.get('/api/users'),
    getById: (id: string) => apiClient.get(\`/api/users/\${id}\`),
    create: (data: any) => apiClient.post('/api/users', data),
    update: (id: string, data: any) => apiClient.put(\`/api/users/\${id}\`, data),
    delete: (id: string) => apiClient.delete(\`/api/users/\${id}\`),
  },

  // Add more API endpoints as needed
  // Example: posts, comments, etc.
};

export default apiClient;
`;

  const apiUtilsPath = path.join(apiDir, 'apiUtils.ts');
  fs.writeFileSync(apiUtilsPath, apiUtilsContent);
  console.log('✅ Created API utilities for frontend-backend connection');

  copyApiFiles(frontendDir, variables);
}

function copyApiFiles(frontendDir, variables) {
  const apiDir = path.join(frontendDir, 'src', 'api');
  // Get pages directory from environment variable or use default path for API files
  const pagesSourceDir =
    process.env.PAGES_DIR || path.join(__dirname, '..', '..', 'AdminModule_Pages');
  const sourceApiDir = path.join(pagesSourceDir, 'src', 'api'); // API files are in AdminModule_Pages/src/api

  const filesToCopy = ['subAppAuth.ts', 'meterConnection.ts'];

  filesToCopy.forEach(fileName => {
    const sourcePath = path.join(sourceApiDir, fileName);
    const destPath = path.join(apiDir, fileName);

    if (fs.existsSync(sourcePath)) {
      try {
        let content = fs.readFileSync(sourcePath, 'utf8');

        if (fileName === 'subAppAuth.ts') {
          content = content.replace(
            "import BACKEND_URL from '../config';",
            "const BACKEND_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:" +
              variables.backendPort +
              "';"
          );
        }

        fs.writeFileSync(destPath, content);
        console.log('✅ Copied ' + fileName + ' to sub-app API folder');
      } catch (error) {
        console.log('⚠️  Warning: Could not copy ' + fileName + ': ' + error.message);
      }
    } else {
      console.log('⚠️  Warning: Source file ' + fileName + ' not found');
    }
  });
}

function copySuperAdminModuleFiles(frontendDir, variables) {
  // Get pages directory from environment variable or use default path for SuperAdmin Module files
  const pagesSourceDir =
    process.env.PAGES_DIR || path.join(__dirname, '..', '..', 'AdminModule_Pages');

  // Copy types
  const typesSourceDir = path.join(pagesSourceDir, 'src', 'types');
  const typesDestDir = path.join(frontendDir, 'src', 'types');

  if (fs.existsSync(typesSourceDir)) {
    fs.mkdirSync(typesDestDir, { recursive: true });

    const typesFiles = ['module.ts'];
    typesFiles.forEach(fileName => {
      const sourcePath = path.join(typesSourceDir, fileName);
      const destPath = path.join(typesDestDir, fileName);

      if (fs.existsSync(sourcePath)) {
        try {
          fs.copyFileSync(sourcePath, destPath);
          console.log('✅ Copied ' + fileName + ' to sub-app types folder');
        } catch (error) {
          console.log('⚠️  Warning: Could not copy ' + fileName + ': ' + error.message);
        }
      }
    });
  }

  // Copy only the essential Form types
  const formSourceDir = path.join(pagesSourceDir, 'src', 'components', 'Form');
  const formDestDir = path.join(frontendDir, 'src', 'components', 'Form');

  if (fs.existsSync(formSourceDir)) {
    fs.mkdirSync(formDestDir, { recursive: true });

    const formFiles = ['types.ts'];
    formFiles.forEach(fileName => {
      const sourcePath = path.join(formSourceDir, fileName);
      const destPath = path.join(formDestDir, fileName);

      if (fs.existsSync(sourcePath)) {
        try {
          let content = fs.readFileSync(sourcePath, 'utf8');

          // Fix import paths for Form types
          content = content
            .replace(/@components\//g, '@/components/')
            .replace(/@\/components\/Form\/FormTypes\//g, '@/components/Form/FormTypes/')
            .replace(/@components\/Form\//g, '@/components/Form/')
            .replace(/@components\/global\//g, '@/components/global/')
            .replace(/@components\/FormTypes\//g, '@/components/FormTypes/')
            .replace(/@\/components\/Form\/FormTypes\//g, '@/components/Form/FormTypes/')
            .replace(/@\/components\/Form\//g, '@/components/Form/')
            .replace(/@\/components\/global\//g, '@/components/global/')
            .replace(/@\/components\/FormTypes\//g, '@/components/FormTypes/');

          fs.writeFileSync(destPath, content);
          console.log('✅ Copied ' + fileName + ' to sub-app Form types folder');
        } catch (error) {
          console.log('⚠️  Warning: Could not copy ' + fileName + ': ' + error.message);
        }
      }
    });
  }

  console.log('✅ Copied essential SuperAdmin Module files to sub-app');
}

function copyUtilsFiles(frontendDir, variables) {
  // Get pages directory from environment variable or use default path
  const pagesSourceDir =
    process.env.PAGES_DIR || path.join(__dirname, '..', '..', 'AdminModule_Pages');
  const sourceUtilsDir = path.join(pagesSourceDir, '..', 'utils');
  const destUtilsDir = path.join(frontendDir, 'src', 'utils');

  if (!fs.existsSync(sourceUtilsDir)) {
    console.warn('⚠️  Utils directory not found in AdminModule_Pages, skipping...');
    return;
  }

  // Ensure destination directory exists
  fs.mkdirSync(destUtilsDir, { recursive: true });

  // Get all files in the utils directory
  const utilsFiles = fs.readdirSync(sourceUtilsDir);

  utilsFiles.forEach(fileName => {
    const sourcePath = path.join(sourceUtilsDir, fileName);
    const destPath = path.join(destUtilsDir, fileName);

    if (fs.statSync(sourcePath).isFile()) {
      try {
        // Read and process the file content
        let content = fs.readFileSync(sourcePath, 'utf8');

        // Fix import paths - convert @ imports to relative paths
        // Replace @/ imports with relative paths
        content = content.replace(/@\//g, '../');

        // Replace @components imports (handles both single and double quotes)
        content = content.replace(/from\s+['"]@components\//g, match => {
          const quote = match.includes("'") ? "'" : '"';
          return `from ${quote}../components/`;
        });
        content = content.replace(/import\s+['"]@components\//g, match => {
          const quote = match.includes("'") ? "'" : '"';
          return `import ${quote}../components/`;
        });

        // Replace @context imports
        content = content.replace(/from\s+['"]@context\//g, match => {
          const quote = match.includes("'") ? "'" : '"';
          return `from ${quote}../context/`;
        });
        content = content.replace(/import\s+['"]@context\//g, match => {
          const quote = match.includes("'") ? "'" : '"';
          return `import ${quote}../context/`;
        });

        // Replace @styles imports
        content = content.replace(/from\s+['"]@\/styles\//g, match => {
          const quote = match.includes("'") ? "'" : '"';
          return `from ${quote}../styles/`;
        });
        content = content.replace(/import\s+['"]@\/styles\//g, match => {
          const quote = match.includes("'") ? "'" : '"';
          return `import ${quote}../styles/`;
        });

        fs.writeFileSync(destPath, content);
        console.log(`✅ Copied utils file: ${fileName}`);
      } catch (error) {
        console.warn(`⚠️  Could not copy utils file ${fileName}:`, error.message);
      }
    }
  });

  console.log('✅ Copied utils files to sub-app');
}

function copyConfigFiles(frontendDir, variables) {
  // Get pages directory from environment variable or use default path
  const pagesSourceDir =
    process.env.PAGES_DIR || path.join(__dirname, '..', '..', 'AdminModule_Pages');
  const sourceConfigDir = path.join(pagesSourceDir, '..', 'config');
  const destConfigDir = path.join(frontendDir, 'src', 'config');

  // Ensure destination directory exists
  fs.mkdirSync(destConfigDir, { recursive: true });

  // Copy auth.ts file
  const authSourcePath = path.join(sourceConfigDir, 'auth.ts');
  const authDestPath = path.join(destConfigDir, 'auth.ts');

  if (fs.existsSync(authSourcePath)) {
    try {
      let content = fs.readFileSync(authSourcePath, 'utf8');

      // Generate unique token keys based on app name
      const appName = variables.projectFolderName || 'subapp';
      const tokenKey = `${appName}_auth_token`.replace(/[^a-z0-9_]/gi, '_').toLowerCase();
      const userKey = `${appName}_auth_user`.replace(/[^a-z0-9_]/gi, '_').toLowerCase();
      const appId = appName.toUpperCase().replace(/[^A-Z0-9]/gi, '_');

      // Replace hardcoded values with dynamic ones (handles both single and double quotes, with optional comma)
      content = content.replace(/TOKEN_KEY:\s*['"][^'"]+['"]/, `TOKEN_KEY: '${tokenKey}'`);
      content = content.replace(/USER_KEY:\s*['"][^'"]+['"]/, `USER_KEY: '${userKey}'`);
      content = content.replace(/APP_ID:\s*['"][^'"]+['"]/, `APP_ID: '${appId}'`);

      // Update the comment to reflect it's for the specific app
      content = content.replace(
        /\/\/ Authentication configuration for .+ project/,
        `// Authentication configuration for ${variables.appName || appName} project`
      );
      content = content.replace(
        /\/\/ This ensures unique token storage to avoid conflicts with other projects/,
        `// This ensures unique token storage to avoid conflicts with other projects`
      );

      fs.writeFileSync(authDestPath, content);
      console.log('✅ Copied and configured auth.ts for sub-app');
    } catch (error) {
      console.warn('⚠️  Could not copy auth.ts:', error.message);
    }
  } else {
    console.warn('⚠️  auth.ts not found in AdminModule_Pages/src/config, skipping...');
  }
}

export { generateFrontend };
