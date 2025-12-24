import React, { useState, useCallback, useEffect } from 'react';
import Page from '@/components/global/PageC';
import type { TableData } from '@/components/global/Table';
import BACKEND_URL from '@/config';

const Notification: React.FC = () => {
  // State for modal
  const [isSendModalOpen, setIsSendModalOpen] = useState(false);
  const [editingNotification, setEditingNotification] = useState<any>(null);

  // Enhanced API state management
  const [failedApis, setFailedApis] = useState<
    Array<{
      id: string;
      name: string;
      retryFunction: () => Promise<void>;
      errorMessage: string;
    }>
  >([]);

  // State for notification stats
  const [notificationStats, setNotificationStats] = useState<any>({
    totalNotifications: 1250,
    unreadNotifications: 342,
    readNotifications: 908,
  });
  const [statsLoading, setStatsLoading] = useState(false);

  // Enhanced card data with smart fallbacks
  const cardData = [
    {
      title: 'Total Notifications',
      value: notificationStats?.totalNotifications || '0',
      icon: 'icons/bills.svg',
      subtitle1: notificationStats ? `Total notifications sent` : 'Total notifications sent',
      subtitle2: notificationStats ? 'All time' : 'All time',
    },
    {
      title: 'Unread',
      value: notificationStats?.unreadNotifications || '0',
      icon: 'icons/pending-payments.svg',
      subtitle1: notificationStats ? `Unread notifications` : 'Unread notifications',
      subtitle2: notificationStats
        ? `${Math.round((notificationStats.unreadNotifications / notificationStats.totalNotifications) * 100) || 0}% of total`
        : '0% of total',
    },
    {
      title: 'Read',
      value: notificationStats?.readNotifications || '0',
      icon: 'icons/paid.svg',
      subtitle1: notificationStats ? `Read notifications` : 'Read notifications',
      subtitle2: notificationStats
        ? `${Math.round((notificationStats.readNotifications / notificationStats.totalNotifications) * 100) || 0}% of total`
        : '0% of total',
    },
  ];

  // Mock table data
  const dummyTableData: TableData[] = [
    {
      id: '1',
      sNo: 1,
      notificationId: 'NOT-2024-001',
      title: 'Maintenance Schedule Update',
      message: 'The monthly maintenance schedule has been updated. Please check the new timings.',
      recipient: 'All Residents',
      sentDate: '2024-01-15T10:30:00',
      readCount: 125,
      unreadCount: 25,
      status: 'Sent',
    },
    {
      id: '2',
      sNo: 2,
      notificationId: 'NOT-2024-002',
      title: 'Water Supply Interruption',
      message:
        'Water supply will be interrupted on January 20th from 9 AM to 5 PM for pipeline maintenance.',
      recipient: 'Block A & B',
      sentDate: '2024-01-18T14:20:00',
      readCount: 89,
      unreadCount: 11,
      status: 'Sent',
    },
    {
      id: '3',
      sNo: 3,
      notificationId: 'NOT-2024-003',
      title: 'Society Meeting Reminder',
      message:
        'Reminder: Monthly society meeting scheduled for January 25th at 6 PM in the community hall.',
      recipient: 'All Residents',
      sentDate: '2024-01-20T09:15:00',
      readCount: 156,
      unreadCount: 44,
      status: 'Sent',
    },
    {
      id: '4',
      sNo: 4,
      notificationId: 'NOT-2024-004',
      title: 'Parking Rules Update',
      message:
        'New parking rules have been implemented. Please ensure your vehicle is parked in the designated area.',
      recipient: 'All Vehicle Owners',
      sentDate: '2024-01-22T11:45:00',
      readCount: 203,
      unreadCount: 47,
      status: 'Sent',
    },
    {
      id: '5',
      sNo: 5,
      notificationId: 'NOT-2024-005',
      title: 'Festival Celebration',
      message:
        'Join us for the annual festival celebration on January 30th. Food and entertainment will be provided.',
      recipient: 'All Residents',
      sentDate: '2024-01-25T16:00:00',
      readCount: 178,
      unreadCount: 22,
      status: 'Sent',
    },
    {
      id: '6',
      sNo: 6,
      notificationId: 'NOT-2024-006',
      title: 'Electricity Bill Payment Reminder',
      message:
        'Reminder: Electricity bill payment due date is approaching. Please make the payment before the due date.',
      recipient: 'All Units',
      sentDate: '2024-01-28T08:30:00',
      readCount: 167,
      unreadCount: 33,
      status: 'Sent',
    },
  ];

  // State for table data
  const [tableData, setTableData] = useState<TableData[]>(dummyTableData);
  const [isTableLoading, setIsTableLoading] = useState(false);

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
      key: 'notificationId',
      label: 'Notification ID',
    },
    {
      key: 'title',
      label: 'Title',
    },
    {
      key: 'message',
      label: 'Message',
      render: (value: string | number | boolean | null | undefined) => {
        const message = String(value);
        return (
          <span className='max-w-md truncate' title={message}>
            {message.length > 50 ? `${message.substring(0, 50)}...` : message}
          </span>
        );
      },
    },
    {
      key: 'recipient',
      label: 'Recipient',
    },
    {
      key: 'sentDate',
      label: 'Sent Date',
      autoDateFormat: true,
    },
    {
      key: 'readCount',
      label: 'Read',
    },
    {
      key: 'unreadCount',
      label: 'Unread',
    },
    {
      key: 'status',
      label: 'Status',
      render: (value: string | number | boolean | null | undefined) => {
        const status = String(value);
        const statusColors: Record<string, string> = {
          Sent: 'bg-positive text-positive-alt',
          Pending: 'bg-warning text-warning-alt',
          Failed: 'bg-danger text-danger-alt',
          Draft: 'bg-secondary text-secondary',
        };
        const colorClass = statusColors[status] || 'bg-text-secondary text-text-tertiary';
        return (
          <span className={`px-3 py-1 rounded-full text-sm font-medium ${colorClass}`}>
            {status}
          </span>
        );
      },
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
      const res = await fetch(`${BACKEND_URL}/notifications/stats`);

      if (!res.ok) {
        throw new Error(`Stats API failed with status ${res.status}`);
      }

      const contentType = res.headers.get('content-type');
      if (!contentType || !contentType.includes('application/json')) {
        throw new Error('Stats API returned non-JSON response');
      }

      const data = await res.json();
      setNotificationStats(data?.data || null);

      // Remove from failed APIs on success
      setFailedApis(prev => prev.filter(api => api.id !== 'stats'));
    } catch (err: any) {
      console.error('Error in Notification Stats:', err);
      // Set null data on retry failure
      setNotificationStats(null);
      // Keep the error in failedApis for retry
    } finally {
      setStatsLoading(false);
    }
  };

  // Enhanced retry function for Notifications Table API
  const retryNotificationsAPI = async () => {
    setIsTableLoading(true);
    try {
      const res = await fetch(`${BACKEND_URL}/notifications/list`);

      if (!res.ok) {
        throw new Error(`Notifications API failed with status ${res.status}`);
      }

      const contentType = res.headers.get('content-type');
      if (!contentType || !contentType.includes('application/json')) {
        throw new Error('Notifications API returned non-JSON response');
      }

      const data = await res.json();
      const notificationsData = data?.data || dummyTableData;
      // Add sNo to each row if not present
      const notificationsWithSNo = Array.isArray(notificationsData)
        ? notificationsData.map((notification: TableData, index: number) => ({
            ...notification,
            sNo: notification.sNo || index + 1,
          }))
        : dummyTableData;
      setTableData(notificationsWithSNo);

      // Remove from failed APIs on success
      setFailedApis(prev => prev.filter(api => api.id !== 'notifications'));
    } catch (err: any) {
      console.error('Error in Notifications Table:', err);
      // Set dummy data on retry failure
      setTableData(dummyTableData);
      // Keep the error in failedApis for retry
    } finally {
      setIsTableLoading(false);
    }
  };

  // Fetch Notification Stats
  useEffect(() => {
    const fetchNotificationStats = async () => {
      setStatsLoading(true);
      try {
        const response = await fetch(`${BACKEND_URL}/notifications/stats`);
        if (!response.ok) throw new Error('Failed to fetch notification stats');
        const result = await response.json();
        if (!result.success)
          throw new Error(result.message || 'Failed to fetch notification stats');
        setNotificationStats(result.data);
        // Remove from failed APIs if successful
        setFailedApis(prev => prev.filter(api => api.id !== 'stats'));
      } catch (err) {
        console.error(err instanceof Error ? err.message : 'Failed to fetch notification stats');
        setNotificationStats(null);
        // Add to failed APIs
        setFailedApis(prev => {
          if (!prev.find(api => api.id === 'stats')) {
            return [
              ...prev,
              {
                id: 'stats',
                name: 'Notification Statistics',
                retryFunction: retryStatsAPI,
                errorMessage: 'Failed to load Notification Statistics. Please try again.',
              },
            ];
          }
          return prev;
        });
      } finally {
        setStatsLoading(false);
      }
    };

    fetchNotificationStats();
  }, []);

  // Fetch Notifications Table Data
  useEffect(() => {
    const fetchNotifications = async () => {
      setIsTableLoading(true);
      try {
        const res = await fetch(`${BACKEND_URL}/notifications/list`);

        if (!res.ok) {
          throw new Error(`Notifications API failed with status ${res.status}`);
        }

        const contentType = res.headers.get('content-type');
        if (!contentType || !contentType.includes('application/json')) {
          throw new Error('Notifications API returned non-JSON response');
        }

        const data = await res.json();
        const notificationsData = data?.data || dummyTableData;
        const notificationsWithSNo = Array.isArray(notificationsData)
          ? notificationsData.map((notification: TableData, index: number) => ({
              ...notification,
              sNo: notification.sNo || index + 1,
            }))
          : dummyTableData;
        setTableData(notificationsWithSNo);
        // Remove from failed APIs if successful
        setFailedApis(prev => prev.filter(api => api.id !== 'notifications'));
      } catch (err: any) {
        console.error('Error in Notifications Table:', err);

        // Set dummy data from fallback
        setTableData(dummyTableData);

        // Add to failed APIs
        setFailedApis(prev => {
          if (!prev.find(api => api.id === 'notifications')) {
            return [
              ...prev,
              {
                id: 'notifications',
                name: 'Notifications Data',
                retryFunction: retryNotificationsAPI,
                errorMessage: 'Failed to load Notifications Table. Please try again.',
              },
            ];
          }
          return prev;
        });
      } finally {
        setIsTableLoading(false);
      }
    };

    fetchNotifications();
  }, []);

  // Handlers
  const handleSendMassNotification = useCallback(() => {
    setEditingNotification(null);
    setIsSendModalOpen(true);
  }, []);

  const handleCloseModal = useCallback(() => {
    setIsSendModalOpen(false);
    setEditingNotification(null);
  }, []);

  // Handle selection change
  const handleSelectionChange = useCallback((selectedIds: string[]) => {
    setSelectedRows(selectedIds);
  }, []);

  // Handle actions
  const handleEdit = useCallback((row: any) => {
    setEditingNotification(row);
    setIsSendModalOpen(true);
  }, []);

  const handleDelete = useCallback((row: any) => {
    console.log('Delete notification', row);
    // TODO: Implement delete notification functionality
    // Show confirmation dialog and delete notification
  }, []);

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
                      title: 'Notifications',
                      subtitle: 'Manage and send notifications to residents and commercial units',
                      buttons: [
                        {
                          id: 'send-mass-notification',
                          label: 'Send Mass Notifications',
                          variant: 'primary',
                          onClick: handleSendMassNotification,
                        },
                      ],
                      buttonsPosition: 'right',
                    },
                  },
                ],
              },
            ],
          },
        },
        // Cards Section (same pattern as Electricity.tsx second section)

        {
          layout: {
            type: 'grid',
            columns: 3,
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
                      title: 'Filters',
                      subtitle: 'Filter notifications by type, status, or search by title',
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
                      name: 'society',
                      onChange: () => {},
                      placeholder: 'Serch by title or content',
                      className: 'w-full',
                      showShortcut: false,
                    },
                  },
                  {
                    name: 'Dropdown',
                    props: {
                      name: 'unit',
                      searchable: false,
                      value: 'all status',
                      onChange: () => {},
                      options: [
                        {
                          value: 'all',
                          label: 'All',
                        },
                      ],
                      placeholder: 'All Status',
                      className: 'w-full',
                    },
                  },
                  {
                    name: 'Dropdown',
                    props: {
                      name: 'unit',
                      searchable: false,
                      value: 'all value',
                      onChange: () => {},
                      options: [
                        {
                          value: 'all',
                          label: 'All',
                        },
                      ],
                      placeholder: 'All Value',
                      className: 'w-full',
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
                columns: [
                  {
                    name: 'Table',
                    props: {
                      data: tableData,
                      columns: tableColumns,
                      searchable: true,
                      selectable: true,
                      showHeader: true,
                      headerTitle: 'Notifications',
                      selectedRows: selectedRows,
                      onSelectionChange: handleSelectionChange,
                      pagination: true,
                      initialRowsPerPage: 10,
                      isLoading: isTableLoading,
                      showActions: true,
                      onEdit: handleEdit,
                      onDelete: handleDelete,
                    },
                  },
                ],
              },
            ],
          },
        },

        // Modal Section
        {
          layout: {
            type: 'grid',
            columns: 1,
          },
          components: [
            {
              name: 'Modal',
              props: {
                isOpen: isSendModalOpen,
                onClose: handleCloseModal,
                title: editingNotification ? 'Edit Notification' : 'Send Mass Notification',
                size: '4xl',
                showConfirmButton: true,
                showFooterCancelButton: true,
                cancelButtonLabel: 'Cancel',
                confirmButtonLabel: editingNotification
                  ? 'Update Notification'
                  : 'Send Notification',
                confirmButtonVariant: 'primary',
                onConfirm: () => {
                  if (editingNotification) {
                    console.log('Update notification clicked', editingNotification);
                    // TODO: Implement update notification API call
                  } else {
                    console.log('Send notification clicked');
                    // TODO: Implement send notification API call
                  }
                },
                onSubmit: () => {},
                saveButtonLabel: editingNotification ? 'Update Notification' : 'Send Notification',
                showFormActions: false,
                contentBlocks: [
                  {
                    type: 'pageC',
                    sections: [
                      {
                        layout: {
                          type: 'column',
                          gap: 'gap-4',
                          rows: [
                            {
                              layout: 'row',
                              columns: [
                                {
                                  name: 'PageHeader',
                                  props: {
                                    title: editingNotification
                                      ? 'Edit Notification'
                                      : 'Send Mass Notification',
                                  },
                                },
                              ],
                            },
                          ],
                        },
                      },
                      {
                        layout: {
                          type: 'column',
                          gap: 'gap-4',
                          rows: [
                            {
                              layout: 'row',
                              columns: [
                                {
                                  name: 'Form',
                                  props: {
                                    showBackground: false,
                                    showBorder: false,
                                    padding: 'p-0',
                                    border: 'border-0',
                                    className: 'w-full',
                                    initialData: editingNotification
                                      ? {
                                          dropdown: editingNotification.templateId || '',
                                          title: editingNotification.title || '',
                                          message: editingNotification.message || '',
                                        }
                                      : undefined,
                                    inputs: [
                                      {
                                        name: 'dropdown',
                                        label: 'Template (Optional)',
                                        type: 'dropdown',
                                        required: true,
                                        description:
                                          'Select a template to pre-fill title and message, or leave empty to create custom notification',
                                      },
                                      {
                                        name: 'title',
                                        label: 'Title',
                                        type: 'text',
                                        required: true,
                                        placeholder: 'Enter the title of the notification',
                                      },

                                      {
                                        name: 'message',
                                        label: 'Message',
                                        type: 'textarea',
                                        required: true,
                                        placeholder: 'Enter the message of the notification',
                                        description: `${editingNotification?.message?.length || 0}/500 characters`,
                                      },
                                    ],
                                    gridLayout: {
                                      gridRows: 3,
                                      gridColumns: 1,
                                      gap: 'gap-4',
                                    },
                                  },
                                },
                              ],
                            },
                          ],
                        },
                      },
                      {
                        layout: {
                          type: 'column',
                          gap: 'gap-4',
                          rows: [
                            {
                              layout: 'grid',
                              gridColumns: 2,
                              columns: [
                                {
                                  name: 'PageHeader',
                                  props: {
                                    title: 'Select Recipients',
                                  },
                                  colSpan: 2,
                                },
                              ],
                            },
                            {
                              layout: 'grid',
                              gridColumns: 3,
                              className: 'items-center',
                              columns: [
                                {
                                  name: 'Search',
                                  props: {
                                    name: 'society',
                                    onChange: () => {},
                                    placeholder: 'Serch by title or content',
                                    className: 'w-full',
                                    showShortcut: false,
                                  },
                                  span: {
                                    rows: 1,
                                    col: 2,
                                  },
                                },
                                {
                                  name: 'Button',
                                  props: {
                                    label: 'Select All',
                                    variant: 'primary',
                                    onClick: () => {},
                                    className: 'w-full',
                                  },
                                },
                              ],
                            },
                            {
                              layout: 'grid',
                              gridColumns: 3,
                              className: 'items-center',
                              columns: [
                                {
                                  name: 'ActivityLog',
                                  props: {
                                    title: 'Selected Recipients',
                                    entries: [],
                                    showHeader: false,
                                    className: 'bg-background-secondary rounded-3xl p-4',
                                  },
                                  span: {
                                    rows: 1,
                                    col: 3,
                                  },
                                },
                              ],
                            },
                          ],
                        },
                      },
                      //   {
                      //     layout: {
                      //       type: 'column',
                      //       gap: 'gap-4',
                      //       rows: [
                      //         {
                      //           layout: 'grid',
                      //           gridColumns: 2,
                      //           columns: [
                      //             {
                      //               name: 'Table',
                      //               props: {
                      //                 data: tableData,
                      //                 columns: tableColumns,
                      //               },
                      //             },
                      //           ],
                      //         },
                      //       ],
                      //     },
                      //   },
                    ],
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

export default Notification;
