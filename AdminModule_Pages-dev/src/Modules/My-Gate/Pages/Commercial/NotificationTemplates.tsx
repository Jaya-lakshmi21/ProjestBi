import React, { useState, useCallback, useEffect } from 'react';
import Page from '@/components/global/PageC';
import type { TableData } from '@/components/global/Table';
import BACKEND_URL from '@/config';

const NotificationTemplates: React.FC = () => {
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<any>(null);
  const [searchValue, setSearchValue] = useState<string>('');
  const [selectedPriority, setSelectedPriority] = useState<string>('');

  // Enhanced API state management
  const [failedApis, setFailedApis] = useState<
    Array<{
      id: string;
      name: string;
      retryFunction: () => Promise<void>;
      errorMessage: string;
    }>
  >([]);

  // State for API data with smart fallbacks
  const [templateStats, setTemplateStats] = useState<any>(null);
  const [statsLoading, setStatsLoading] = useState(true);
  const [isTemplatesLoading, setIsTemplatesLoading] = useState(true);

  // Enhanced card data with smart fallbacks and conditional rendering
  const cardData = [
    {
      title: 'Total Templates',
      value: templateStats?.totalTemplates || '0',
      icon: 'icons/bills.svg',
    },
    {
      title: 'Complaint',
      value: templateStats?.complaintTemplates || '0',
      icon: 'icons/customer-service.svg',
    },
    {
      title: 'Visitor',
      value: templateStats?.visitorTemplates || '0',
      icon: 'icons/user.svg',
    },
    {
      title: 'Custom',
      value: templateStats?.customTemplates || '0',
      icon: 'icons/dashboard.svg',
    },
  ];

  const priorityOptions = [
    { value: 'high', label: 'High' },
    { value: 'medium', label: 'Medium' },
    { value: 'low', label: 'Low' },
  ];

  // Mock table data (fallback)
  const dummyTableData: TableData[] = [
    {
      id: '1',
      sNo: 1,
      templateName: 'Visitor Entry Notification',
      type: 'Visitor',
      title: 'New Visitor Entry',
      priority: 'High',
      placeholders: '{visitorName}, {hostName}, {entryTime}',
      created: '2024-01-15',
    },
    {
      id: '2',
      sNo: 2,
      templateName: 'Complaint Registered',
      type: 'Complaint',
      title: 'Complaint Registration Confirmation',
      priority: 'Medium',
      placeholders: '{complaintId}, {category}, {status}',
      created: '2024-01-20',
    },
    {
      id: '3',
      sNo: 3,
      templateName: 'Custom Maintenance Alert',
      type: 'Custom',
      title: 'Maintenance Schedule Reminder',
      priority: 'Low',
      placeholders: '{maintenanceType}, {date}, {time}',
      created: '2024-02-01',
    },
    {
      id: '4',
      sNo: 4,
      templateName: 'Visitor Exit Notification',
      type: 'Visitor',
      title: 'Visitor Exit Alert',
      priority: 'Medium',
      placeholders: '{visitorName}, {exitTime}',
      created: '2024-02-10',
    },
    {
      id: '5',
      sNo: 5,
      templateName: 'Complaint Resolved',
      type: 'Complaint',
      title: 'Complaint Resolution Notification',
      priority: 'High',
      placeholders: '{complaintId}, {resolutionDate}',
      created: '2024-02-15',
    },
    {
      id: '6',
      sNo: 6,
      templateName: 'Custom Payment Reminder',
      type: 'Custom',
      title: 'Payment Due Reminder',
      priority: 'High',
      placeholders: '{amount}, {dueDate}, {billNumber}',
      created: '2024-02-20',
    },
  ];

  // State for table data
  const [tableData, setTableData] = useState<TableData[]>(dummyTableData);

  // State for selected rows
  const [selectedRows, setSelectedRows] = useState<string[]>([]);

  // Table columns
  const tableColumns = [
    {
      key: 'sNo',
      label: 'S.No',
      spacing: 'px-1 py-1',
      compact: 'tight',
    },
    {
      key: 'templateName',
      label: 'Template Name',
    },
    {
      key: 'type',
      label: 'Type',
      render: (value: string | number | boolean | null | undefined) => {
        const type = String(value);
        const typeColors: Record<string, string> = {
          Complaint: 'bg-warning text-warning-alt',
          Visitor: 'bg-positive text-positive-alt',
          Custom: 'bg-secondary text-secondary',
        };
        const colorClass = typeColors[type] || 'bg-text-secondary text-text-tertiary';
        return (
          <span className={`px-3 py-1 rounded-full text-sm font-medium ${colorClass}`}>{type}</span>
        );
      },
    },
    {
      key: 'title',
      label: 'Title',
    },
    {
      key: 'priority',
      label: 'Priority',
      render: (value: string | number | boolean | null | undefined) => {
        const priority = String(value);
        const priorityColors: Record<string, string> = {
          High: 'bg-danger text-danger-alt',
          Medium: 'bg-warning text-warning-alt',
          Low: 'bg-positive text-positive-alt',
        };
        const colorClass = priorityColors[priority] || 'bg-text-secondary text-text-tertiary';
        return (
          <span className={`px-3 py-1 rounded-full text-sm font-medium ${colorClass}`}>
            {priority}
          </span>
        );
      },
    },
    {
      key: 'placeholders',
      label: 'Placeholders',
      render: (value: string | number | boolean | null | undefined) => {
        const placeholders = String(value);
        return <span className='text-sm text-text-secondary font-mono'>{placeholders}</span>;
      },
    },
    {
      key: 'created',
      label: 'Created',
      autoDateFormat: true,
    },
  ];

  // Retry specific API function
  const retrySpecificAPI = useCallback(
    (apiId: string) => {
      const api = failedApis.find(a => a.id === apiId);
      if (api) {
        api.retryFunction();
      }
    },
    [failedApis]
  );

  // Enhanced retry function for Stats API
  const retryStatsAPI = async () => {
    setStatsLoading(true);
    try {
      const res = await fetch(`${BACKEND_URL}/notification-templates/stats`);

      if (!res.ok) {
        throw new Error(`Stats API failed with status ${res.status}`);
      }

      const contentType = res.headers.get('content-type');
      if (!contentType || !contentType.includes('application/json')) {
        throw new Error('Stats API returned non-JSON response');
      }

      const data = await res.json();
      setTemplateStats(data?.data || null);

      // Remove from failed APIs on success
      setFailedApis(prev => prev.filter(api => api.id !== 'stats'));
    } catch (err: any) {
      console.error('Error in Notification Templates Stats:', err);
      // Set null data on retry failure
      setTemplateStats(null);
      // Keep the error in failedApis for retry
    } finally {
      setStatsLoading(false);
    }
  };

  // Enhanced retry function for Templates API
  const retryTemplatesAPI = async () => {
    setIsTemplatesLoading(true);
    try {
      const res = await fetch(`${BACKEND_URL}/notification-templates/list`);

      if (!res.ok) {
        throw new Error(`Templates API failed with status ${res.status}`);
      }

      const contentType = res.headers.get('content-type');
      if (!contentType || !contentType.includes('application/json')) {
        throw new Error('Templates API returned non-JSON response');
      }

      const data = await res.json();
      const templatesData = data?.data || dummyTableData;
      // Add sNo to each row if not present
      const templatesWithSNo = Array.isArray(templatesData)
        ? templatesData.map((template: TableData, index: number) => ({
            ...template,
            sNo: template.sNo || index + 1,
          }))
        : dummyTableData;
      setTableData(templatesWithSNo);

      // Remove from failed APIs on success
      setFailedApis(prev => prev.filter(api => api.id !== 'templates'));
    } catch (err: any) {
      console.error('Error in Templates Table:', err);
      // Set dummy data on retry failure
      setTableData(dummyTableData);
      // Keep the error in failedApis for retry
    } finally {
      setIsTemplatesLoading(false);
    }
  };

  // Fetch Notification Templates Stats
  useEffect(() => {
    const fetchTemplateStats = async () => {
      setStatsLoading(true);
      try {
        const response = await fetch(`${BACKEND_URL}/notification-templates/stats`);
        if (!response.ok) throw new Error('Failed to fetch template stats');
        const result = await response.json();
        if (!result.success) throw new Error(result.message || 'Failed to fetch template stats');
        setTemplateStats(result.data);
        // Remove from failed APIs if successful
        setFailedApis(prev => prev.filter(api => api.id !== 'stats'));
      } catch (err) {
        console.error(err instanceof Error ? err.message : 'Failed to fetch template stats');
        setTemplateStats(null);
        // Add to failed APIs
        setFailedApis(prev => {
          if (!prev.find(api => api.id === 'stats')) {
            return [
              ...prev,
              {
                id: 'stats',
                name: 'Notification Templates Statistics',
                retryFunction: retryStatsAPI,
                errorMessage: 'Failed to load Notification Templates Statistics. Please try again.',
              },
            ];
          }
          return prev;
        });
      } finally {
        setStatsLoading(false);
      }
    };

    fetchTemplateStats();
  }, []);

  // Fetch Templates Table Data
  useEffect(() => {
    const fetchTemplates = async () => {
      setIsTemplatesLoading(true);
      try {
        const res = await fetch(`${BACKEND_URL}/notification-templates/list`);

        if (!res.ok) {
          throw new Error(`Templates API failed with status ${res.status}`);
        }

        const contentType = res.headers.get('content-type');
        if (!contentType || !contentType.includes('application/json')) {
          throw new Error('Templates API returned non-JSON response');
        }

        const data = await res.json();
        const templatesData = data?.data || dummyTableData;
        // Add sNo to each row if not present
        const templatesWithSNo = Array.isArray(templatesData)
          ? templatesData.map((template: TableData, index: number) => ({
              ...template,
              sNo: template.sNo || index + 1,
            }))
          : dummyTableData;
        setTableData(templatesWithSNo);
        // Remove from failed APIs if successful
        setFailedApis(prev => prev.filter(api => api.id !== 'templates'));
      } catch (err: any) {
        console.error('Error in Templates Table:', err);

        // Set dummy data from fallback
        setTableData(dummyTableData);

        // Add to failed APIs
        setFailedApis(prev => {
          if (!prev.find(api => api.id === 'templates')) {
            return [
              ...prev,
              {
                id: 'templates',
                name: 'Templates Data',
                retryFunction: retryTemplatesAPI,
                errorMessage: 'Failed to load Templates Table. Please try again.',
              },
            ];
          }
          return prev;
        });
      } finally {
        setIsTemplatesLoading(false);
      }
    };

    fetchTemplates();
  }, []);

  // Handlers
  const handlePriorityChange = useCallback(
    (e: { target: { name: string; value: string | string[] } }) => {
      setSelectedPriority(Array.isArray(e.target.value) ? e.target.value[0] : e.target.value);
    },
    []
  );

  const handleSearchChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    setSearchValue(e.target.value);
  }, []);

  // Handle selection change
  const handleSelectionChange = useCallback((selectedIds: string[]) => {
    setSelectedRows(selectedIds);
  }, []);

  // Handle actions
  const handleEdit = useCallback((row: any) => {
    setEditingTemplate(row);
    setIsCreateModalOpen(true);
  }, []);

  const handleDelete = useCallback((row: any) => {
    console.log('Delete template', row);
    // TODO: Implement delete template functionality
    // Show confirmation dialog and delete template
  }, []);

  const handleView = useCallback((row: any) => {
    console.log('View template', row);
    // TODO: Implement view template functionality
    // Open view modal with template details
  }, []);

  // Handle create template modal
  const handleCreateTemplate = useCallback(() => {
    setEditingTemplate(null);
    setIsCreateModalOpen(true);
  }, []);

  const handleCloseModal = useCallback(() => {
    setIsCreateModalOpen(false);
    setEditingTemplate(null);
  }, []);

  const handleCreateTemplateSubmit = useCallback(
    (formData: Record<string, unknown>) => {
      if (editingTemplate) {
        console.log('Update template payload', formData, editingTemplate);
        // TODO: Add API call to update template
      } else {
        console.log('Create template payload', formData);
        // TODO: Add API call to create template
      }
      setIsCreateModalOpen(false);
      setEditingTemplate(null);
    },
    [editingTemplate]
  );

  // Map template data to form initial data
  const getFormInitialData = useCallback(() => {
    if (!editingTemplate) return undefined;

    // Convert placeholders string to array for chipinput
    // Handle format like '{visitorName}, {hostName}, {entryTime}' or 'visitorName, hostName, entryTime'
    const placeholdersArray = editingTemplate.placeholders
      ? editingTemplate.placeholders
          .split(',')
          .map((p: string) => {
            const trimmed = p.trim();
            // Remove curly braces if present
            return trimmed.replace(/[{}]/g, '');
          })
          .filter((p: string) => p.length > 0)
      : [];

    // Convert type and priority to lowercase for form
    const templateType = editingTemplate.type?.toLowerCase() || '';
    const priority = editingTemplate.priority?.toLowerCase() || 'normal';

    return {
      templateName: editingTemplate.templateName || '',
      templateType: templateType,
      title: editingTemplate.title || '',
      message: editingTemplate.message || '',
      placeholders: placeholdersArray,
      notificationColor: editingTemplate.notificationColor || '#FF5733',
      backgroundColor: editingTemplate.backgroundColor || '#FFFFFF',
      iconUrl: editingTemplate.iconUrl || '',
      sound: editingTemplate.sound || 'default',
      clickAction: editingTemplate.clickAction || '',
      fontFamily: editingTemplate.fontFamily || 'Arial, sans-serif',
      fontSize: editingTemplate.fontSize || '14px',
      priority: priority,
    };
  }, [editingTemplate]);

  return (
    <Page
      sections={[
        // PageHeader Section (with Error component inside)
        {
          layout: {
            type: 'column',
            gap: 'gap-4',
            rows: [
              {
                layout: 'column',
                columns: [
                  // Show stacked error effect when there are failed APIs
                  ...(failedApis.length > 0
                    ? [
                        {
                          name: 'Error',
                          props: {
                            visibleErrors: failedApis.map(api => api.errorMessage),
                            showRetry: true,
                            maxVisibleErrors: 3, // Show max 3 errors at once
                            failedApis: failedApis, // Pass all failed APIs for individual retry
                            onRetrySpecific: retrySpecificAPI, // Pass the retry function
                          },
                        },
                      ]
                    : []),
                  {
                    name: 'PageHeader',
                    props: {
                      title: 'Notification Templates',
                      subtitle: 'Manage notification templates for customization',
                      buttonsLabel: 'Create Template',
                      variant: 'primary',
                      onClick: handleCreateTemplate,
                    },
                  },
                ],
              },
            ],
          },
        },
        // Cards Section
        {
          layout: {
            type: 'grid',
            columns: 4,
            gap: 'gap-4',
          },
          components: cardData.map(card => ({
            name: 'Card',
            props: {
              ...card,
              bg: 'bg-stat-icon-gradient',
              loading: statsLoading,
            },
          })),
        },
        // Search and Filters Section
        {
          layout: {
            type: 'column',
            gap: 'gap-4',
            className: 'w-full p-4 bg-background-secondary rounded-3xl',
            rows: [
              {
                layout: 'row',
                columns: [
                  {
                    name: 'ModalHeader',
                    props: {
                      title: 'Notification Templates',
                      subtitle: 'Filter templates by type or search by name',
                    },
                  },
                ],
              },
              {
                layout: 'row',
                columns: [
                  {
                    name: 'Search',
                    props: {
                      value: searchValue,
                      onChange: handleSearchChange,
                      placeholder: 'Search by template name, title, or type...',
                      name: 'search',
                      showShortcut: false,
                    },
                  },
                  {
                    name: 'Dropdown',
                    props: {
                      name: 'priority',
                      value: selectedPriority,
                      onChange: handlePriorityChange,
                      options: priorityOptions,
                      placeholder: 'Select Priority',
                      className: 'w-full',
                      searchable: false,
                    },
                  },
                ],
              },
            ],
          },
        },
        // Table Section
        {
          layout: {
            type: 'column',
            gap: 'gap-4',

            rows: [
              {
                layout: 'row',
                className: 'mb-4',
                columns: [
                  {
                    name: 'Table',
                    props: {
                      data: tableData,
                      columns: tableColumns,
                      searchable: true, // We have a separate search component
                      selectable: true,
                      showHeader: true,
                      headerTitle: 'Recent Templates',
                      selectedRows: selectedRows,
                      onSelectionChange: handleSelectionChange,
                      pagination: true,
                      initialRowsPerPage: 10,
                      isLoading: isTemplatesLoading,
                      showActions: true,
                      onEdit: handleEdit,
                      onDelete: handleDelete,
                      onView: handleView,
                    },
                  },
                ],
              },
            ],
          },
        },
        {
          layout: {
            type: 'grid',
            columns: 1,
          },
          components: [
            {
              name: 'Modal',
              props: {
                isOpen: isCreateModalOpen,
                onClose: handleCloseModal,
                title: editingTemplate
                  ? 'Edit Notification Template'
                  : 'Create Notification Template',
                size: '4xl',
                onSave: handleCreateTemplateSubmit,
                saveButtonLabel: editingTemplate ? 'Update Template' : 'Create Template',
                cancelButtonLabel: 'Cancel',
                showFooterCancelButton: true,
                contentBlocksWrapperClassName: 'space-y-4',
                contentBlocks: [
                  {
                    type: 'form',
                    key: 'create-template-form',
                    formId: 'create-template-form',
                    initialData: getFormInitialData(),
                    fields: [
                      {
                        type: 'label' as const,
                        name: 'template-information',
                        label: 'Template Information',
                        colSpan: 2,
                        row: 1,
                        labelClassName:
                          'items-start text-lg font-semibold text-text-primary mt-2 w-full',
                      },
                      {
                        type: 'text' as const,
                        label: 'Template Name*',
                        name: 'templateName',
                        placeholder: 'e.g., Complaint Notification',
                        required: true,
                        row: 2,
                        colSpan: 1,
                      },
                      {
                        type: 'dropdown' as const,
                        label: 'Template Type*',
                        name: 'templateType',
                        placeholder: 'Select Template Type',
                        options: [
                          { label: 'Complaint', value: 'complaint' },
                          { label: 'Visitor', value: 'visitor' },
                          { label: 'Custom', value: 'custom' },
                        ],
                        required: true,
                        row: 2,
                        colSpan: 1,
                      },
                      {
                        type: 'label' as const,
                        name: 'notification-content',
                        label: 'Notification Content',
                        colSpan: 2,
                        row: 3,
                        labelClassName:
                          'items-start text-lg font-semibold text-text-primary mt-6 w-full',
                      },
                      {
                        type: 'text' as const,
                        label: 'Title*',
                        name: 'title',
                        placeholder: 'e.g., New Complaint Received',
                        required: true,
                        row: 4,
                        colSpan: 2,
                      },
                      {
                        type: 'textarea' as const,
                        label: 'Message*',
                        name: 'message',
                        placeholder:
                          'e.g., A new complaint has been raised by {{name}} in {{flat}}',
                        required: true,
                        row: 5,
                        colSpan: 2,
                        description: 'Use {{placeholder}} syntax for dynamic values',
                      },
                      {
                        type: 'label' as const,
                        name: 'placeholders-section',
                        label: 'Placeholders',
                        colSpan: 2,
                        row: 6,
                        labelClassName:
                          'items-start text-lg font-semibold text-text-primary mt-6 w-full',
                      },
                      {
                        type: 'chipinput' as const,
                        name: 'placeholders',
                        placeholder: 'e.g., name, flat, date',
                        required: false,
                        row: 7,
                        colSpan: 2,
                        description: 'Use placeholder syntax for dynamic values',
                        showChipsOnRight: false,
                      },
                      {
                        type: 'label' as const,
                        name: 'customization-section',
                        label: 'Customization (Optional)',
                        colSpan: 2,
                        row: 8,
                        labelClassName:
                          'items-start text-lg font-semibold text-text-primary mt-6 w-full',
                      },
                      {
                        type: 'colorpicker' as const,
                        label: 'Notification Color',
                        name: 'notificationColor',
                        defaultValue: '#FF5733',
                        required: false,
                        row: 9,
                        colSpan: 1,
                        description: 'Color for notification icon/accent',
                      },
                      {
                        type: 'colorpicker' as const,
                        label: 'Background Color',
                        name: 'backgroundColor',
                        defaultValue: '#FFFFFF',
                        required: false,
                        row: 9,
                        colSpan: 1,
                        description: 'Background color for notification',
                      },
                      {
                        type: 'chosenfile' as const,
                        label: 'Icon',
                        name: 'icon',
                        accept: '.png,.jpg,.jpeg,.svg,image/png,image/jpeg,image/svg+xml',
                        description: 'PNG, JPG, SVG (max 5MB)',
                        required: false,
                        row: 10,
                        colSpan: 1,
                      },
                      {
                        type: 'text' as const,
                        label: 'Icon URL',
                        name: 'iconUrl',
                        placeholder: 'Or enter icon URL (e.g., /icons/warning.png)',
                        required: false,
                        row: 10,
                        colSpan: 1,
                      },
                      {
                        type: 'text' as const,
                        label: 'Sound',
                        name: 'sound',
                        placeholder: 'e.g., default or doorbell.wav',
                        defaultValue: 'default',
                        required: false,
                        row: 11,
                        colSpan: 1,
                      },
                      {
                        type: 'text' as const,
                        label: 'Click Action',
                        name: 'clickAction',
                        placeholder: 'e.g., /commercial/complaints',
                        required: false,
                        row: 11,
                        colSpan: 1,
                      },
                      {
                        type: 'text' as const,
                        label: 'Font Family',
                        name: 'fontFamily',
                        placeholder: 'e.g., Arial, sans-serif',
                        defaultValue: 'Arial, sans-serif',
                        required: false,
                        row: 12,
                        colSpan: 1,
                      },
                      {
                        type: 'text' as const,
                        label: 'Font Size',
                        name: 'fontSize',
                        placeholder: 'e.g., 14px',
                        defaultValue: '14px',
                        required: false,
                        row: 12,
                        colSpan: 1,
                      },
                      {
                        type: 'dropdown' as const,
                        label: 'Priority',
                        name: 'priority',
                        placeholder: 'Select Priority',
                        options: [
                          { label: 'High', value: 'high' },
                          { label: 'Medium', value: 'medium' },
                          { label: 'Low', value: 'low' },
                          { label: 'Normal', value: 'normal' },
                        ],
                        defaultValue: 'normal',
                        required: false,
                        row: 13,
                        colSpan: 2,
                      },
                    ],
                    gridLayout: {
                      gridRows: 13,
                      gridColumns: 2,
                      gap: 'gap-4',
                    },
                  },
                ],
              },
            },
          ],
        },
      ]}
    />
  );
};

export default NotificationTemplates;
