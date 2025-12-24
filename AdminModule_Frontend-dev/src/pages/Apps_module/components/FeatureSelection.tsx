import React, { useState, useMemo } from 'react';
import Button from '@components/global/Button';
import { validateFeatureSelection } from '@pages/Apps_module/utils';
import RemarksPanel from '@pages/Apps_module/components/RemarksPanel';

interface FeatureSelectionProps {
  formData: any;
  errors: Record<string, string>;
  onModuleToggle: (moduleKey: string, newModules?: string[]) => void;
  onNext: (e: React.FormEvent<HTMLFormElement>) => void;
  currentStep?: number;
  onBack?: () => void;
}

// Module configuration with all modules
const moduleConfig = [
  {
    key: 'dashboard',
    label: 'Dashboard',
    description: 'Overview and analytics dashboard with DTR Dashboard',
    icon: 'icons/dashboard.svg',
    nested: [
      {
        key: 'consumer_dashboard',
        label: 'Consumer Dashboard',
        description: 'Overview and analytics dashboard',
      },
      { key: 'dtr_dashboard', label: 'DTR Dashboard', description: 'DTR Dashboard' },
    ],
  },
  {
    key: 'consumer',
    label: 'Consumer',
    description: 'Consumer management and profiles',
    icon: 'icons/customer-service.svg',
  },
  {
    key: 'asset_management',
    label: 'Meter Management',
    description: 'Manage physical assets and equipment',
    icon: 'icons/Asset_managment.svg',
  },
  {
    key: 'user_management_default',
    label: 'User Management',
    description: 'Core user management and permissions (includes Role Management)',
    icon: 'icons/user_managment.svg',
    nested: [
      { key: 'users', label: 'Users', description: 'User management' },
      {
        key: 'role_management',
        label: 'Role Management',
        description: 'Role and permission management',
      },
    ],
  },
  {
    key: 'meter_management',
    label: 'Meter Management',
    description: 'Smart meter monitoring and control',
    icon: 'icons/meter_managment.svg',
    nested: [
      {
        key: 'data_logger_master',
        label: 'Data Logger Master',
        description: 'Data logger management',
      },
      { key: 'meter_list', label: 'Meter List', description: 'Meter inventory and monitoring' },
    ],
  },
  {
    key: 'tickets',
    label: 'Tickets',
    description: 'Support ticketing system',
    icon: 'icons/customer-service.svg',
  },
  {
    key: 'bills',
    label: 'Bills',
    description: 'Billing and payment management',
    icon: 'icons/apps-icon.svg',
    nested: [
      { key: 'prepaid', label: 'Prepaid', description: 'Prepaid billing system' },
      { key: 'postpaid', label: 'Postpaid', description: 'Postpaid billing system' },
    ],
  },
  {
    key: 'my_gate',
    label: 'My-Gate',
    description: 'Gate management system with Commercial, Residential, and Security modules',
    icon: 'icons/security.svg',
    nested: [
      {
        key: 'commercial',
        label: 'Commercial',
        description: 'Commercial building management and operations',
        nested: [
          {
            key: 'commercial_dashboard',
            label: 'Commercial Dashboard',
            description: 'Overview and analytics for commercial buildings',
          },
          {
            key: 'commercial_tenants',
            label: 'Tenants',
            description: 'Manage commercial building tenants',
          },
          {
            key: 'commercial_units',
            label: 'Units',
            description: 'Manage commercial units and spaces',
          },
          {
            key: 'commercial_contacts',
            label: 'Contacts',
            description: 'Manage commercial building contacts',
          },
          {
            key: 'commercial_gates',
            label: 'Gates',
            description: 'Manage commercial building gates and access',
          },
          {
            key: 'commercial_notification',
            label: 'Notification',
            description: 'Send and manage notifications',
          },
          {
            key: 'commercial_notification_templates',
            label: 'Notification Templates',
            description: 'Manage notification templates',
          },
          {
            key: 'commercial_billing_electricity',
            label: 'Billing - Electricity',
            description: 'Manage electricity billing for commercial units',
          },
          {
            key: 'commercial_billing_gas',
            label: 'Billing - Gas',
            description: 'Manage gas billing for commercial units',
          },
          {
            key: 'commercial_billing_water',
            label: 'Billing - Water',
            description: 'Manage water billing for commercial units',
          },
          {
            key: 'commercial_billing_internet',
            label: 'Billing - Internet',
            description: 'Manage internet billing for commercial units',
          },
          {
            key: 'commercial_billing_maintenance',
            label: 'Billing - Maintenance',
            description: 'Manage maintenance billing for commercial units',
          },
          {
            key: 'commercial_billing_other',
            label: 'Billing - Other',
            description: 'Manage other billing for commercial units',
          },
          {
            key: 'common_amenities',
            label: 'Amenities',
            description: 'Manage building amenities and facilities',
          },
          {
            key: 'common_blocks_management',
            label: 'Blocks Management',
            description: 'Manage building blocks and structures',
          },
          {
            key: 'common_staff',
            label: 'Staff',
            description: 'Manage building staff and personnel',
          },
          {
            key: 'common_tickets',
            label: 'Tickets',
            description: 'Manage support tickets and requests',
          },
          {
            key: 'common_visitors',
            label: 'Visitors',
            description: 'Manage visitor access and records',
          },
        ],
      },
      {
        key: 'residential',
        label: 'Residential',
        description: 'Residential building management and operations',
        nested: [
          {
            key: 'residential_dashboard',
            label: 'Residential Dashboard',
            description: 'Overview and analytics for residential buildings',
          },
          {
            key: 'residential_flats',
            label: 'Flats',
            description: 'Manage residential flats and apartments',
          },
          {
            key: 'residential_residents',
            label: 'Residents',
            description: 'Manage residential building residents',
          },
          {
            key: 'residential_billing',
            label: 'Billing',
            description: 'Manage billing for residential units',
          },
          {
            key: 'common_amenities',
            label: 'Amenities',
            description: 'Manage building amenities and facilities',
          },
          {
            key: 'common_blocks_management',
            label: 'Blocks Management',
            description: 'Manage building blocks and structures',
          },
          {
            key: 'common_staff',
            label: 'Staff',
            description: 'Manage building staff and personnel',
          },
          {
            key: 'common_tickets',
            label: 'Tickets',
            description: 'Manage support tickets and requests',
          },
          {
            key: 'common_visitors',
            label: 'Visitors',
            description: 'Manage visitor access and records',
          },
        ],
      },
      {
        key: 'security',
        label: 'Security',
        description:
          'Security management and monitoring (common for both Commercial and Residential)',
        nested: [
          {
            key: 'security_dashboard',
            label: 'Security Dashboard',
            description: 'Monitor and manage commercial building security',
          },
          {
            key: 'emergency',
            label: 'Emergency',
            description: 'Emergency contacts and management',
          },
          {
            key: 'gate_logs',
            label: 'Gate Logs',
            description: 'Gate logs management and tracking',
          },
          {
            key: 'security_emergency',
            label: 'Security Emergency',
            description: 'Security emergency contacts and services',
          },
          {
            key: 'common_amenities',
            label: 'Amenities',
            description: 'Manage building amenities and facilities',
          },
          {
            key: 'Tenants',
            label: 'Tenants',
            description: 'Manage commercial building tenants',
          },
          {
            key: 'common_tickets',
            label: 'Tickets',
            description: 'Manage support tickets and requests',
          },
          {
            key: 'common_visitors',
            label: 'Visitors',
            description: 'Manage visitor access and records',
          },
        ],
      },
    ],
  },
];

const FeatureSelection: React.FC<FeatureSelectionProps> = ({
  formData,
  errors,
  onModuleToggle,
  onNext,
  currentStep = 1,
  onBack,
}) => {
  const [hasSubmitted, setHasSubmitted] = useState(false);
  const [expandedModules, setExpandedModules] = useState<string[]>([]);
  const enabledModules = formData.modules || [];

  // Validate form data and generate remarks
  const {
    isValid,
    errors: validationErrors,
    remarks,
  } = useMemo(() => {
    return validateFeatureSelection(formData);
  }, [formData]);

  // Only show validation errors if form has been submitted
  const allErrors = hasSubmitted ? { ...errors, ...validationErrors } : errors;

  const isModuleEnabled = (moduleKey: string) => enabledModules.includes(moduleKey);

  // Get all nested module keys recursively (including all levels)
  const getAllNestedKeys = (module: any): string[] => {
    if (!module.nested) return [];

    const keys: string[] = [];
    module.nested.forEach((nested: any) => {
      keys.push(nested.key);
      // Recursively get nested items of nested items
      if (nested.nested) {
        nested.nested.forEach((deepNested: any) => {
          keys.push(deepNested.key);
        });
      }
    });
    return keys;
  };

  // Check if all nested modules are selected (including 3-level nesting)
  const areAllNestedSelected = (module: any): boolean => {
    if (!module.nested || module.nested.length === 0) return false;

    // Check direct children first (2nd level)
    const directChildren = module.nested.map((nested: any) => nested.key);
    const allDirectSelected = directChildren.every((key: string) => isModuleEnabled(key));

    if (!allDirectSelected) return false;

    // Check nested items of each child (3rd level)
    for (const nested of module.nested) {
      if (nested.nested && nested.nested.length > 0) {
        const deepNestedKeys = nested.nested.map((deepNested: any) => deepNested.key);
        if (!deepNestedKeys.every((key: string) => isModuleEnabled(key))) {
          return false;
        }
      }
    }

    return true;
  };

  // Check if some nested modules are selected (for partial selection state)
  const areSomeNestedSelected = (module: any): boolean => {
    if (!module.nested) return false;

    const allKeys = getAllNestedKeys(module);
    const selectedKeys = allKeys.filter((key: string) => isModuleEnabled(key));

    return selectedKeys.length > 0 && selectedKeys.length < allKeys.length;
  };

  // Handle module toggle with parent-child logic (supports 3-level nesting)
  const handleModuleToggle = (moduleKey: string) => {
    const module = moduleConfig.find(m => m.key === moduleKey);
    const isCurrentlyEnabled = isModuleEnabled(moduleKey);

    if (module && module.nested) {
      // This is a parent module - get all nested keys (including 3-level)
      const allNestedKeys = getAllNestedKeys(module);

      if (isCurrentlyEnabled) {
        // Deselect parent and all children (including deep nested)
        const newModules = enabledModules.filter(
          (key: string) => key !== moduleKey && !allNestedKeys.includes(key)
        );
        onModuleToggle(moduleKey, newModules);
      } else {
        // Select parent and all children (including deep nested), and expand the module
        const newModules = [...enabledModules, moduleKey, ...allNestedKeys];
        onModuleToggle(moduleKey, newModules);
        setExpandedModules(prev => [...prev, moduleKey]);
      }
    } else {
      // This is a regular module
      onModuleToggle(moduleKey);
    }
  };

  // Handle nested module toggle (supports 3-level nesting)
  const handleNestedModuleToggle = (parentKey: string, nestedKey: string) => {
    const module = moduleConfig.find(m => m.key === parentKey);
    const isCurrentlyEnabled = isModuleEnabled(nestedKey);

    let newModules = [...enabledModules];

    if (isCurrentlyEnabled) {
      // Deselect nested module
      newModules = newModules.filter((key: string) => key !== nestedKey);

      // If this nested item has its own nested items, deselect those too
      const nestedItem = module?.nested?.find((n: any) => n.key === nestedKey) as any;
      if (nestedItem?.nested) {
        const deepNestedKeys = nestedItem.nested.map((dn: any) => dn.key);
        newModules = newModules.filter((key: string) => !deepNestedKeys.includes(key));
      }

      // If no nested modules are selected, deselect parent too
      const allNestedKeys = getAllNestedKeys(module);
      const remainingNested = allNestedKeys.filter((key: string) => key !== nestedKey);
      if (!remainingNested.some((key: string) => newModules.includes(key))) {
        newModules = newModules.filter((key: string) => key !== parentKey);
      }
    } else {
      // Select nested module
      newModules.push(nestedKey);

      // If this nested item has its own nested items, select those too
      const nestedItem = module?.nested?.find((n: any) => n.key === nestedKey) as any;
      if (nestedItem?.nested) {
        const deepNestedKeys = nestedItem.nested.map((dn: any) => dn.key);
        deepNestedKeys.forEach((key: string) => {
          if (!newModules.includes(key)) {
            newModules.push(key);
          }
        });
      }

      // If this is the first nested module being selected, also select parent
      if (!isModuleEnabled(parentKey)) {
        newModules.push(parentKey);
      }
    }

    onModuleToggle(nestedKey, newModules);
  };

  // Handle deep nested module toggle (3rd level)
  const handleDeepNestedModuleToggle = (
    grandParentKey: string,
    parentKey: string,
    nestedKey: string
  ) => {
    const grandParentModule = moduleConfig.find(m => m.key === grandParentKey);
    const parentModule = grandParentModule?.nested?.find((n: any) => n.key === parentKey) as any;
    const isCurrentlyEnabled = isModuleEnabled(nestedKey);

    let newModules = [...enabledModules];

    if (isCurrentlyEnabled) {
      // Deselect deep nested module
      newModules = newModules.filter((key: string) => key !== nestedKey);

      // Check if parent should be deselected
      const parentNestedKeys = parentModule?.nested?.map((dn: any) => dn.key) || [];
      const remainingParentNested = parentNestedKeys.filter((key: string) => key !== nestedKey);
      if (!remainingParentNested.some((key: string) => newModules.includes(key))) {
        newModules = newModules.filter((key: string) => key !== parentKey);
      }

      // Check if grandparent should be deselected
      const allGrandParentNested = getAllNestedKeys(grandParentModule);
      const remainingGrandParentNested = allGrandParentNested.filter(
        (key: string) => key !== nestedKey && key !== parentKey
      );
      if (!remainingGrandParentNested.some((key: string) => newModules.includes(key))) {
        newModules = newModules.filter((key: string) => key !== grandParentKey);
      }
    } else {
      // Select deep nested module
      newModules.push(nestedKey);

      // If parent is not selected, select it
      if (!isModuleEnabled(parentKey)) {
        newModules.push(parentKey);
      }

      // If grandparent is not selected, select it
      if (!isModuleEnabled(grandParentKey)) {
        newModules.push(grandParentKey);
      }
    }

    onModuleToggle(nestedKey, newModules);
  };

  const selectAllModules = () => {
    const allModuleKeys = moduleConfig.flatMap(module => {
      const keys = [module.key];
      if (module.nested) {
        module.nested.forEach((nested: any) => {
          keys.push(nested.key);
          // Include 3rd level nested items
          if (nested.nested) {
            nested.nested.forEach((deepNested: any) => {
              keys.push(deepNested.key);
            });
          }
        });
      }
      return keys;
    });
    onModuleToggle('select-all', allModuleKeys);
    // Expand all modules with nested items (including nested items that have nested items)
    const modulesWithNested = moduleConfig.filter(m => m.nested).map(m => m.key);
    const nestedWithNested = moduleConfig.flatMap(
      m => m.nested?.filter((n: any) => n.nested).map((n: any) => n.key) || []
    );
    setExpandedModules([...modulesWithNested, ...nestedWithNested]);
  };

  // Deselect all modules
  const deselectAllModules = () => {
    onModuleToggle('deselect-all', []);
    setExpandedModules([]);
  };

  const toggleExpanded = (moduleKey: string) => {
    setExpandedModules(prev =>
      prev.includes(moduleKey) ? prev.filter(key => key !== moduleKey) : [...prev, moduleKey]
    );
  };

  const isExpanded = (moduleKey: string) => expandedModules.includes(moduleKey);

  // Render module item with dropdown-like interface
  const renderModuleItem = (module: any) => {
    const hasNested = module.nested && module.nested.length > 0;
    const expanded = isExpanded(module.key);
    const enabled = isModuleEnabled(module.key);
    const allNestedSelected = areAllNestedSelected(module);
    const someNestedSelected = areSomeNestedSelected(module);

    // Determine checkbox state for parent modules
    let checkboxState = 'unchecked';
    if (hasNested) {
      if (allNestedSelected) {
        checkboxState = 'checked';
      } else if (someNestedSelected) {
        checkboxState = 'partial';
      }
    } else {
      checkboxState = enabled ? 'checked' : 'unchecked';
    }

    return (
      <div key={module.key} className='w-full'>
        {/* Main module item */}
        <div className='flex items-center gap-3 p-4 bg-white dark:bg-primary-dark border border-gray-200 dark:border-dark-border rounded-lg transition-all hover:border-primary hover:shadow-sm'>
          {/* Checkbox */}
          <label className='flex items-center select-none cursor-pointer flex-shrink-0'>
            <input
              type='checkbox'
              checked={checkboxState === 'checked'}
              ref={input => {
                if (input) {
                  input.indeterminate = checkboxState === 'partial';
                }
              }}
              onChange={() => handleModuleToggle(module.key)}
              className='peer sr-only'
            />
            <span
              className={`w-5 h-5 border-2 rounded flex items-center justify-center transition-all ${
                checkboxState === 'checked'
                  ? 'border-primary bg-primary'
                  : checkboxState === 'partial'
                    ? 'border-primary bg-primary'
                    : 'border-gray-300 dark:border-dark-border bg-white dark:bg-primary-dark hover:border-primary'
              }`}
            >
              {checkboxState === 'checked' && (
                <svg
                  className='w-3 h-3 text-white'
                  fill='none'
                  stroke='currentColor'
                  strokeWidth='2'
                  viewBox='0 0 24 24'
                >
                  <path strokeLinecap='round' strokeLinejoin='round' d='M5 13l4 4L19 7' />
                </svg>
              )}
              {checkboxState === 'partial' && (
                <svg className='w-3 h-3 text-white' fill='currentColor' viewBox='0 0 24 24'>
                  <path d='M19 13H5v-2h14v2z' />
                </svg>
              )}
            </span>
          </label>

          {/* Icon */}
          <div className='w-6 h-6 flex items-center justify-center'>
            <img
              src={module.icon}
              alt=''
              className='w-6 h-6 icon-dark-filter transition-all duration-200'
              aria-hidden='true'
            />
          </div>

          {/* Content */}
          <div className='flex-1 min-w-0'>
            <div className='text-sm font-semibold text-main dark:text-white'>{module.label}</div>
            <div className='text-xs text-gray-500 dark:text-gray-400'>{module.description}</div>
          </div>

          {/* Expand/Collapse button */}
          {hasNested && (
            <button
              type='button'
              onClick={() => toggleExpanded(module.key)}
              className='flex items-center justify-center w-6 h-6 text-gray-400 hover:text-primary transition-colors'
            >
              <img
                src='icons/arrow-down.svg'
                alt=''
                className={`w-3 h-3 transition-transform ${expanded ? 'rotate-180' : ''}`}
                aria-hidden='true'
              />
            </button>
          )}
        </div>

        {/* Nested modules */}
        {hasNested && expanded && (
          <div className='mt-2 ml-8 relative'>
            {/* Vertical line */}
            <div className='absolute left-3 top-0 bottom-0 w-0.5 bg-gray-300 dark:bg-gray-600'></div>

            <div className='space-y-2'>
              {module.nested
                .filter((nested: any) => nested.key !== 'security') // Hide Security from UI but keep in data
                .map((nested: any, _index: number) => {
                  const hasDeepNested = nested.nested && nested.nested.length > 0;
                  const nestedExpanded = isExpanded(nested.key);
                  const allDeepNestedSelected = hasDeepNested
                    ? nested.nested.every((dn: any) => isModuleEnabled(dn.key))
                    : false;
                  const someDeepNestedSelected = hasDeepNested
                    ? nested.nested.some((dn: any) => isModuleEnabled(dn.key)) &&
                      !allDeepNestedSelected
                    : false;

                  let nestedCheckboxState = 'unchecked';
                  if (hasDeepNested) {
                    if (allDeepNestedSelected && isModuleEnabled(nested.key)) {
                      nestedCheckboxState = 'checked';
                    } else if (someDeepNestedSelected || isModuleEnabled(nested.key)) {
                      nestedCheckboxState = 'partial';
                    }
                  } else {
                    nestedCheckboxState = isModuleEnabled(nested.key) ? 'checked' : 'unchecked';
                  }

                  return (
                    <div key={nested.key} className='relative'>
                      {/* Horizontal line */}
                      <div className='absolute left-3 top-4 w-4 h-0.5 bg-gray-300 dark:bg-gray-600'></div>

                      <div className='flex items-center gap-3 p-3 bg-blue-50 dark:bg-blue-900/10 border border-gray-200 dark:border-dark-border rounded-lg transition-all ml-8'>
                        <label className='flex items-center select-none cursor-pointer flex-shrink-0'>
                          <input
                            type='checkbox'
                            checked={nestedCheckboxState === 'checked'}
                            ref={input => {
                              if (input) {
                                input.indeterminate = nestedCheckboxState === 'partial';
                              }
                            }}
                            onChange={() => handleNestedModuleToggle(module.key, nested.key)}
                            className='peer sr-only'
                          />
                          <span
                            className={`w-4 h-4 border-2 rounded flex items-center justify-center transition-all ${
                              nestedCheckboxState === 'checked'
                                ? 'border-primary bg-primary'
                                : nestedCheckboxState === 'partial'
                                  ? 'border-primary bg-primary'
                                  : 'border-gray-300 dark:border-dark-border bg-white dark:bg-primary-dark hover:border-primary'
                            }`}
                          >
                            {nestedCheckboxState === 'checked' && (
                              <svg
                                className='w-2.5 h-2.5 text-white'
                                fill='none'
                                stroke='currentColor'
                                strokeWidth='2'
                                viewBox='0 0 24 24'
                              >
                                <path
                                  strokeLinecap='round'
                                  strokeLinejoin='round'
                                  d='M5 13l4 4L19 7'
                                />
                              </svg>
                            )}
                            {nestedCheckboxState === 'partial' && (
                              <svg
                                className='w-2.5 h-2.5 text-white'
                                fill='currentColor'
                                viewBox='0 0 24 24'
                              >
                                <path d='M19 13H5v-2h14v2z' />
                              </svg>
                            )}
                          </span>
                        </label>
                        <div className='flex-1 min-w-0'>
                          <div className='text-sm font-medium text-main dark:text-white'>
                            {nested.label}
                          </div>
                          <div className='text-xs text-gray-500 dark:text-gray-400'>
                            {nested.description}
                          </div>
                        </div>
                        {/* Expand/Collapse button for nested items with deep nesting */}
                        {hasDeepNested && (
                          <button
                            type='button'
                            onClick={() => toggleExpanded(nested.key)}
                            className='flex items-center justify-center w-5 h-5 text-gray-400 hover:text-primary transition-colors'
                          >
                            <img
                              src='icons/arrow-down.svg'
                              alt=''
                              className={`w-2.5 h-2.5 transition-transform ${nestedExpanded ? 'rotate-180' : ''}`}
                              aria-hidden='true'
                            />
                          </button>
                        )}
                      </div>

                      {/* Deep nested modules (3rd level) */}
                      {hasDeepNested && nestedExpanded && (
                        <div className='mt-2 ml-8 relative'>
                          {/* Vertical line for deep nested */}
                          <div className='absolute left-3 top-0 bottom-0 w-0.5 bg-gray-300 dark:bg-gray-600'></div>

                          <div className='space-y-2'>
                            {nested.nested.map((deepNested: any, _deepIndex: number) => (
                              <div key={deepNested.key} className='relative'>
                                {/* Horizontal line for deep nested */}
                                <div className='absolute left-3 top-4 w-4 h-0.5 bg-gray-300 dark:bg-gray-600'></div>

                                <div className='flex items-center gap-3 p-2 bg-green-50 dark:bg-green-900/10 border border-gray-200 dark:border-dark-border rounded-lg transition-all ml-8'>
                                  <label className='flex items-center select-none cursor-pointer flex-shrink-0'>
                                    <input
                                      type='checkbox'
                                      checked={isModuleEnabled(deepNested.key)}
                                      onChange={() =>
                                        handleDeepNestedModuleToggle(
                                          module.key,
                                          nested.key,
                                          deepNested.key
                                        )
                                      }
                                      className='peer sr-only'
                                    />
                                    <span
                                      className={`w-3.5 h-3.5 border-2 rounded flex items-center justify-center transition-all ${
                                        isModuleEnabled(deepNested.key)
                                          ? 'border-primary bg-primary'
                                          : 'border-gray-300 dark:border-dark-border bg-white dark:bg-primary-dark hover:border-primary'
                                      }`}
                                    >
                                      {isModuleEnabled(deepNested.key) && (
                                        <svg
                                          className='w-2 h-2 text-white'
                                          fill='none'
                                          stroke='currentColor'
                                          strokeWidth='2'
                                          viewBox='0 0 24 24'
                                        >
                                          <path
                                            strokeLinecap='round'
                                            strokeLinejoin='round'
                                            d='M5 13l4 4L19 7'
                                          />
                                        </svg>
                                      )}
                                    </span>
                                  </label>
                                  <div className='flex-1 min-w-0'>
                                    <div className='text-xs font-medium text-main dark:text-white'>
                                      {deepNested.label}
                                    </div>
                                    <div className='text-xs text-gray-500 dark:text-gray-400'>
                                      {deepNested.description}
                                    </div>
                                  </div>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className='mx-auto'>
      <div className='bg-white rounded-xl border border-primary-border p-4 grid grid-cols-1 lg:grid-cols-4 gap-4'>
        <div className='col-span-1 lg:col-span-3 p-4 flex flex-col gap-4'>
          <div className=''>
            <h2 className='text-base font-semibold text-primary'>Module Selection</h2>
            <p className='text-base text-gray-600 '>
              Configure which modules will be enabled for your application
            </p>
          </div>

          <form
            className='space-y-8'
            onSubmit={e => {
              e.preventDefault();
              setHasSubmitted(true);
              // Only proceed if validation passes
              if (isValid) {
                onNext(e);
              }
            }}
            action='#'
            method='post'
            noValidate
          >
            {/* Core Modules Section */}
            <div className='dark:bg-primary-dark-light border border-gray-200 dark:border-dark-border rounded-xl p-6 flex flex-col gap-3'>
              <div className='flex items-start justify-between gap-4'>
                <div className='flex items-center gap-4'>
                  <div>
                    <h3 className='text-sm font-semibold text-primary dark:text-white mb-1'>
                      Modules
                    </h3>
                  </div>
                  <span className='text-xs px-4 py-1 rounded-full bg-primary-lightest'>
                    All Modules
                  </span>
                </div>
                {/* Select All/None buttons */}
                <div className='flex gap-2'>
                  <button
                    type='button'
                    onClick={selectAllModules}
                    className='text-xs px-3 py-1 bg-primary text-white rounded-lg hover:bg-primary-dark transition-colors'
                  >
                    Select All
                  </button>
                  <button
                    type='button'
                    onClick={deselectAllModules}
                    className='text-xs px-3 py-1 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300 transition-colors'
                  >
                    Clear All
                  </button>
                </div>
              </div>
              <div className='grid grid-cols-1 md:grid-cols-2 gap-4'>
                {moduleConfig.map(renderModuleItem)}
              </div>
              {allErrors.modules && (
                <div className='text-error text-sm font-medium mt-4 p-3 bg-red-50 dark:bg-red-900/10 border border-red-200 dark:border-red-800 rounded-lg'>
                  {allErrors.modules}
                </div>
              )}
            </div>

            <div className='flex justify-between items-center'>
              {currentStep > 1 && (
                <Button label='Previous' type='button' variant='secondary' onClick={onBack} />
              )}
              <div className='ml-auto'>
                <Button label='Next' type='submit' variant='primary' />
              </div>
            </div>
          </form>
        </div>
        <RemarksPanel
          hasSubmitted={hasSubmitted}
          isValid={isValid}
          validationErrors={validationErrors}
          remarks={remarks}
        />
      </div>
    </div>
  );
};

export default FeatureSelection;
