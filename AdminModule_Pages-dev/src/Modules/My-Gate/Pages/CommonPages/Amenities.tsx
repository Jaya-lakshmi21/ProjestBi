import React, { useCallback, useState, useEffect } from 'react';
import Page from '@/components/global/PageC';
import type { TableData } from '@/components/global/Table';
import BACKEND_URL from '@/config';

const Amenities: React.FC = () => {
  // Enhanced API state management
  const [failedApis, setFailedApis] = useState<
    Array<{
      id: string;
      name: string;
      retryFunction: () => Promise<void>;
      errorMessage: string;
    }>
  >([]);

  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isBookingModalOpen, setIsBookingModalOpen] = useState(false);
  const [selectedAmenity, setSelectedAmenity] = useState<TableData | null>(null);
  const [selectedAmenityType, setSelectedAmenityType] = useState<string>('');
  const [timeSlotFormData, setTimeSlotFormData] = useState<Record<string, unknown>>({
    day: '',
    startTime: '',
    endTime: '',
  });
  const [amenityStats, setAmenityStats] = useState<any>(null);
  const [isStatsLoading, setIsStatsLoading] = useState(true);
  const [amenitiesTableDataState, setAmenitiesTableDataState] = useState<TableData[]>([]);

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
    setIsStatsLoading(true);
    try {
      const res = await fetch(`${BACKEND_URL}/amenities/stats`);

      if (!res.ok) {
        throw new Error(`Stats API failed with status ${res.status}`);
      }

      const contentType = res.headers.get('content-type');
      if (!contentType || !contentType.includes('application/json')) {
        throw new Error('Stats API returned non-JSON response');
      }

      const data = await res.json();
      if (data?.success && data?.data) {
        setAmenityStats(data.data);
        setFailedApis(prev => prev.filter(api => api.id !== 'stats'));
      } else {
        throw new Error('Invalid response data');
      }
    } catch (err: any) {
      console.error('Error in Amenity Stats:', err);
      setAmenityStats(null);
    } finally {
      setIsStatsLoading(false);
    }
  };

  // Enhanced retry function for Table Data API
  const retryTableDataAPI = async () => {
    try {
      const res = await fetch(`${BACKEND_URL}/amenities`);

      if (!res.ok) {
        throw new Error(`Table Data API failed with status ${res.status}`);
      }

      const contentType = res.headers.get('content-type');
      if (!contentType || !contentType.includes('application/json')) {
        throw new Error('Table Data API returned non-JSON response');
      }

      const data = await res.json();
      if (data?.success && data?.data && Array.isArray(data.data)) {
        setAmenitiesTableDataState(data.data);
        setFailedApis(prev => prev.filter(api => api.id !== 'table-data'));
      } else {
        throw new Error('Invalid response data');
      }
    } catch (err: any) {
      console.error('Error in Amenity Table Data:', err);
      setAmenitiesTableDataState(amenitiesTableData);
    }
  };

  // Fetch Amenity Stats
  useEffect(() => {
    const fetchAmenityStats = async () => {
      setIsStatsLoading(true);
      try {
        const response = await fetch(`${BACKEND_URL}/amenities/stats`);
        if (!response.ok) throw new Error('Failed to fetch amenity stats');
        const result = await response.json();
        if (!result.success) throw new Error(result.message || 'Failed to fetch amenity stats');

        if (result.data) {
          setAmenityStats(result.data);
          setFailedApis(prev => prev.filter(api => api.id !== 'stats'));
        } else {
          throw new Error('No data received');
        }
      } catch (err) {
        console.error(err instanceof Error ? err.message : 'Failed to fetch amenity stats');
        setAmenityStats(null);
        setFailedApis(prev => {
          if (!prev.find(api => api.id === 'stats')) {
            return [
              ...prev,
              {
                id: 'stats',
                name: 'Amenity Statistics',
                retryFunction: retryStatsAPI,
                errorMessage: 'Failed to load Amenity Statistics. Please try again.',
              },
            ];
          }
          return prev;
        });
      } finally {
        setIsStatsLoading(false);
      }
    };

    fetchAmenityStats();
  }, []);

  // Fetch Amenity Table Data
  useEffect(() => {
    const fetchAmenityTableData = async () => {
      try {
        const response = await fetch(`${BACKEND_URL}/amenities`);
        if (!response.ok) throw new Error('Failed to fetch amenity table data');
        const result = await response.json();
        if (!result.success)
          throw new Error(result.message || 'Failed to fetch amenity table data');

        if (result.data && Array.isArray(result.data)) {
          setAmenitiesTableDataState(result.data);
          setFailedApis(prev => prev.filter(api => api.id !== 'table-data'));
        } else {
          throw new Error('No data received');
        }
      } catch (err) {
        console.error(err instanceof Error ? err.message : 'Failed to fetch amenity table data');
        setAmenitiesTableDataState(amenitiesTableData);
        setFailedApis(prev => {
          if (!prev.find(api => api.id === 'table-data')) {
            return [
              ...prev,
              {
                id: 'table-data',
                name: 'Amenity Table Data',
                retryFunction: retryTableDataAPI,
                errorMessage: 'Failed to load Amenity Table Data. Please try again.',
              },
            ];
          }
          return prev;
        });
      }
    };

    fetchAmenityTableData();
  }, []);

  // Parse time from chip label (e.g., "Morning (6-8 AM)" -> { startTime: "6:00 AM", endTime: "8:00 AM" })
  const parseTimeFromChip = useCallback((chipLabel: string) => {
    // Match pattern like "Morning (6-8 AM)" or "Evening (8-10 PM)"
    const match = chipLabel.match(/\((\d{1,2})-(\d{1,2})\s*(AM|PM)\)/i);
    if (match) {
      const startHour = parseInt(match[1], 10);
      const endHour = parseInt(match[2], 10);
      const period = match[3].toUpperCase();

      // Format times with leading zeros for minutes
      const startTime = `${startHour}:00 ${period}`;
      const endTime = `${endHour}:00 ${period}`;

      return { startTime, endTime };
    }
    return null;
  }, []);

  // Handle chip click to populate form fields
  const handleChipClick = useCallback(
    (chipLabel: string) => {
      const times = parseTimeFromChip(chipLabel);
      if (times) {
        setTimeSlotFormData(prev => ({
          ...prev,
          startTime: times.startTime,
          endTime: times.endTime,
        }));
      }
    },
    [parseTimeFromChip]
  );

  // Handle time slot form changes
  const handleTimeSlotFormChange = useCallback((data: Record<string, unknown>) => {
    setTimeSlotFormData(prev => ({ ...prev, ...data }));
  }, []);

  const handleAddAmenity = useCallback(() => {
    setIsAddModalOpen(true);
  }, []);

  const handleAddAmenitySubmit = useCallback((formData: Record<string, unknown>) => {
    console.log('Add amenity payload', formData);
    setIsAddModalOpen(false);
    setSelectedAmenityType('');
  }, []);

  const handleFormChange = useCallback((data: Record<string, unknown>) => {
    if (data.amenityType) {
      setSelectedAmenityType(data.amenityType as string);
    }
  }, []);

  const handleCloseModal = useCallback(() => {
    setIsAddModalOpen(false);
    setSelectedAmenityType('');
  }, []);

  const handleBookNow = useCallback((amenity: TableData) => {
    setSelectedAmenity(amenity);
    setIsBookingModalOpen(true);
  }, []);

  const handleBookingSubmit = useCallback(
    (formData: Record<string, unknown>) => {
      console.log('Booking payload', {
        amenity: selectedAmenity?.name,
        ...formData,
      });
      setIsBookingModalOpen(false);
      setSelectedAmenity(null);
    },
    [selectedAmenity]
  );

  const handleCreateCustomAmenity = useCallback(() => {
    console.log('Create custom amenity clicked');
    // TODO: Implement custom amenity creation logic
    // This could open another modal or navigate to a form
  }, []);
  const amenitiesTableData: TableData[] = [
    {
      id: '1',
      name: 'Swimming Pool',
      status: 'Available',
      bookings: 5,
      capacity: 20,
      priorityStatus: 'high',
    },
    {
      id: '2',
      name: 'Gymnasium',
      status: 'Available',
      bookings: 8,
      capacity: 15,
      priorityStatus: 'medium',
    },
    {
      id: '3',
      name: 'Clubhouse',
      status: 'Booked',
      bookings: 12,
      capacity: 50,
      priorityStatus: 'high',
    },
    {
      id: '4',
      name: 'Tennis Court',
      status: 'Available',
      bookings: 2,
      capacity: 4,
      priorityStatus: 'low',
    },
    {
      id: '5',
      name: 'Badminton Court',
      status: 'Blocked',
      bookings: 0,
      capacity: 2,
      priorityStatus: 'medium',
    },
    {
      id: '6',
      name: 'Party Hall',
      status: 'Available',
      bookings: 1,
      capacity: 100,
      priorityStatus: 'high',
    },
  ];

  return (
    <Page
      style={{
        position: 'sticky',
        top: 0,
      }}
      sections={[
        {
          layout: {
            type: 'column',
            gap: 'gap-4',
            rows: [
              {
                layout: 'column',
                columns: [
                  ...(failedApis.length > 0
                    ? [
                        {
                          name: 'Error',
                          props: {
                            visibleErrors: failedApis.map(api => api.errorMessage),
                            showRetry: true,
                            maxVisibleErrors: 3,
                            failedApis: failedApis,
                            onRetrySpecific: retrySpecificAPI,
                          },
                        },
                      ]
                    : []),
                  {
                    name: 'PageHeader',
                    props: {
                      title: 'Amenities',
                      backButtonText: 'Back to Dashboard',
                      onBackClick: () => window.history.back(),
                      buttonsLabel: 'Add Amenity',
                      variant: 'primary',
                      onClick: handleAddAmenity,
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
            columns: 4,
            gap: 'gap-4',
          },
          components: [
            {
              name: 'Card',
              props: {
                title: 'Total Amenities',
                value: amenityStats?.totalAmenities?.toString() || '6',
                icon: 'icons/dashboard.svg',
                loading: isStatsLoading,
              },
            },
            {
              name: 'Card',
              props: {
                title: 'Available',
                value: amenityStats?.availableAmenities?.toString() || '4',
                icon: 'icons/Asset_managment.svg',
                loading: isStatsLoading,
              },
            },
            {
              name: 'Card',
              props: {
                title: "Today's Bookings",
                value: amenityStats?.todayBookings?.toString() || '28',
                icon: 'icons/user.svg',
                loading: isStatsLoading,
              },
            },
            {
              name: 'Card',
              props: {
                title: 'Blocked Slots',
                value: amenityStats?.blockedSlots?.toString() || '1',
                icon: 'icons/customer-service.svg',
                loading: isStatsLoading,
              },
            },
          ],
        },

        {
          layout: {
            type: 'grid',
            columns: 3,
            gap: 'gap-4',
            className: 'mb-4',
          },
          components: (amenitiesTableDataState.length > 0
            ? amenitiesTableDataState
            : amenitiesTableData
          )
            .slice(0, 3)
            .map(amenity => ({
              name: 'AmenitieCard',
              props: {
                name: amenity.name,
                status: amenity.status as 'Available' | 'Booked' | 'Blocked' | 'Maintenance',
                priorityStatus: (amenity.priorityStatus as 'high' | 'medium' | 'low') || undefined,
                location:
                  amenity.name === 'Swimming Pool'
                    ? 'floor 2, block A'
                    : amenity.name === 'Gymnasium'
                      ? 'floor 1, block B'
                      : amenity.name === 'Clubhouse'
                        ? 'floor 3, block C'
                        : 'floor 1, block A',
                rules:
                  amenity.name === 'Swimming Pool'
                    ? 'No diving in shallow end. Shower required before entry.'
                    : amenity.name === 'Gymnasium'
                      ? 'Wipe down equipment after use. Proper gym attire required.'
                      : amenity.name === 'Clubhouse'
                        ? 'No outside food allowed. Maximum capacity: 50 people.'
                        : 'Please follow community guidelines.',
                timeSlots:
                  amenity.name === 'Swimming Pool'
                    ? [
                        { day: 'Monday', slots: ['6:00 AM - 8:00 AM', '4:00 PM - 6:00 PM'] },
                        { day: 'Tuesday', slots: ['6:00 AM - 8:00 AM', '4:00 PM - 6:00 PM'] },
                      ]
                    : amenity.name === 'Gymnasium'
                      ? [
                          { day: 'Monday', slots: ['5:00 AM - 11:00 PM'] },
                          { day: 'Tuesday', slots: ['5:00 AM - 11:00 PM'] },
                        ]
                      : amenity.name === 'Clubhouse'
                        ? [
                            { day: 'Monday', slots: ['9:00 AM - 10:00 PM'] },
                            { day: 'Tuesday', slots: ['9:00 AM - 10:00 PM'] },
                          ]
                        : [{ day: 'Monday', slots: ['9:00 AM - 5:00 PM'] }],
                onBookNow: () => handleBookNow(amenity),
                onEdit: () => {
                  console.log(`Editing ${amenity.name}`);
                },
                icon: 'icons/dashboard.svg',
              },
            })),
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
                isOpen: isAddModalOpen,
                onClose: handleCloseModal,
                title: 'Add New Residential Amenity',
                size: '4xl',
                onSave: handleAddAmenitySubmit,
                saveButtonLabel: 'Add Amenity',
                cancelButtonLabel: 'Cancel',
                showFooterCancelButton: true,
                contentBlocksWrapperClassName: 'space-y-4',
                contentBlocks: [
                  {
                    type: 'pageC',
                    key: 'add-amenity-header',
                    sections: [
                      {
                        layout: {
                          type: 'grid',
                          columns: 1,
                        },
                        components: [
                          {
                            name: 'ModalHeader',
                            props: {
                              title: 'Add New Residential Amenity',
                              subtitle: 'Choose from standard amenities or create a custom one',
                              icon: 'icons/edit.svg',
                              className: 'flex-row items-center gap-2',
                            },
                          },
                          {
                            name: 'ModalHeader',
                            props: {
                              title: 'Choose Amenity Type',
                              icon: 'icons/one.svg',
                              iconClassName: 'w-8 h-8 bg-primary p-1.5 icon:white rounded-full ',
                              className: 'flex-row items-center gap-2 pt-0',
                            },
                          },
                        ],
                      },
                    ],
                  },
                  {
                    type: 'form',
                    key: 'amenity-form',
                    formId: 'add-amenity-form',
                    onChange: handleFormChange,
                    fields: [
                      {
                        type: 'dropdown' as const,
                        label: 'Amenity Type *',
                        name: 'amenityType',
                        placeholder: 'Select amenity type',
                        aboveModal: true,
                        searchable: false,
                        customOptionLabel: 'Create Custom Amenity',
                        customOptionSectionLabel: 'CUSTOM OPTION',
                        customOptionIcon: 'icons/plus.svg',
                        onCustomOptionClick: handleCreateCustomAmenity,
                        options: [
                          { label: 'Swimming Pool', value: 'Swimming Pool' },
                          { label: 'Conference Room', value: 'Conference Room' },
                        ],
                        required: true,
                        row: 1,
                        colSpan: 2,
                        className: '',
                      },
                    ],
                    gridLayout: {
                      gridRows: 3,
                      gridColumns: 2,
                      gap: 'gap-4',
                    },
                  },
                  // Additional Information Section - Only show when amenity type is selected
                  ...(selectedAmenityType
                    ? [
                        {
                          type: 'pageC' as const,
                          sections: [
                            {
                              layout: {
                                type: 'grid',
                                columns: 1,
                                gap: 'gap-4',
                                className:
                                  'p-4 border border-primary-border rounded-xl bg-background-secondary ',
                              },
                              components: [
                                {
                                  name: 'ModalHeader',
                                  props: {
                                    title: 'Amenity Details',
                                    icon: 'icons/two.svg',
                                    iconClassName:
                                      'w-8 h-8 bg-primary p-1.5 icon:white rounded-full ',
                                    className: 'flex-row items-center gap-2',
                                  },
                                },
                                {
                                  name: 'Form',
                                  props: {
                                    formId: 'amenity-details-form',
                                    showBackground: false,
                                    showBorder: false,
                                    padding: 'p-0',
                                    initialData: {
                                      amenityType: selectedAmenityType,
                                    },
                                    inputs: [
                                      {
                                        type: 'text' as const,
                                        name: 'amenityType',
                                        label: 'Display Name: *',
                                        placeholder: 'Select amenity type',
                                        defaultValue: selectedAmenityType,
                                        row: 1,
                                        colSpan: 1,
                                      },
                                    ],
                                    gridLayout: {
                                      gridRows: 1,
                                      gridColumns: 1,
                                      gap: 'gap-4',
                                    },
                                  },
                                },
                              ],
                            },
                          ],
                        },
                        {
                          type: 'pageC' as const,
                          sections: [
                            {
                              layout: {
                                type: 'grid',
                                columns: 1,
                                gap: 'gap-4',
                                className:
                                  'p-4 border border-primary-border rounded-xl bg-background-secondary ',
                              },
                              components: [
                                {
                                  name: 'ModalHeader',
                                  props: {
                                    title: 'Additional Information (Optional)',
                                    icon: 'icons/three.svg',
                                    iconClassName:
                                      'w-8 h-8 bg-primary p-1.5 icon:white rounded-full ',
                                    className: 'flex-row items-center gap-2',
                                  },
                                },
                                {
                                  name: 'Form',
                                  props: {
                                    formId: 'additional-info-form',
                                    padding: 'p-0',
                                    key: 'additional-info-form',
                                    className: 'border-none bg-background-secondary',
                                    showBorder: false,
                                    showBackground: false,
                                    inputs: [
                                      {
                                        type: 'text' as const,
                                        name: 'location',
                                        label: 'Location',
                                        placeholder: 'Enter location',
                                        defaultValue: '',
                                        row: 1,
                                        colSpan: 1,
                                      },
                                      {
                                        type: 'number' as const,
                                        name: 'quantity',
                                        label: 'Quantity',
                                        placeholder: 'Enter quantity',
                                        defaultValue: '',
                                        row: 1,
                                        colSpan: 1,
                                      },
                                      {
                                        type: 'dropdown' as const,
                                        name: 'canUsersBook',
                                        label: 'Can residents book this?:',
                                        placeholder: 'Select option',
                                        searchable: false,
                                        defaultValue: '',
                                        row: 1,
                                        colSpan: 1,
                                        options: [
                                          { label: 'Yes, bookable', value: 'yes' },
                                          { label: 'No, not bookable', value: 'no' },
                                        ],
                                      },
                                      {
                                        type: 'dropdown' as const,
                                        name: 'isPayable',
                                        label: 'Is this payable?:',
                                        placeholder: 'Select option',
                                        searchable: false,
                                        defaultValue: '',
                                        row: 1,
                                        colSpan: 1,
                                        options: [
                                          { label: 'Yes, payable', value: 'yes' },
                                          { label: 'No, not payable', value: 'no' },
                                        ],
                                      },
                                    ],
                                    gridLayout: {
                                      gridRows: 2,
                                      gridColumns: 3,
                                      gap: 'gap-4',
                                    },
                                  },
                                },
                              ],
                            },
                          ],
                        },
                        {
                          type: 'pageC' as const,
                          key: 'custom-specs-header',
                          sections: [
                            {
                              layout: {
                                type: 'grid' as const,
                                columns: 1,
                                className:
                                  'border border-primary-border rounded-xl p-4 bg-background-secondary',
                              },
                              components: [
                                {
                                  name: 'ModalHeader',
                                  props: {
                                    title: 'Custom Specifications',
                                    subtitle:
                                      'Add specific details like capacity, hours, rules, etc.',
                                    icon: 'icons/three.svg',
                                    iconClassName:
                                      'w-8 h-8 bg-primary p-1.5 icon:white rounded-full',
                                    className: 'flex-row items-center gap-2',
                                  },
                                },
                                {
                                  name: 'Form',
                                  props: {
                                    formId: 'custom-specs-form',
                                    padding: 'p-0',
                                    key: 'custom-specs-form',
                                    className: 'border-none bg-background-secondary',
                                    showBorder: false,
                                    showBackground: false,
                                    inputs: [
                                      {
                                        type: 'text' as const,
                                        name: 'capacity',
                                        placeholder: 'Enter capacity',
                                        defaultValue: '',
                                        row: 1,
                                        col: 1,
                                        colSpan: 1,
                                      },
                                      {
                                        type: 'text' as const,
                                        name: 'rules',
                                        placeholder: 'Enter rules and guidelines...',
                                        row: 2,
                                        col: 1,
                                        colSpan: 1,
                                      },
                                      {
                                        type: 'button' as const,
                                        name: 'addMoreSpecsButton',
                                        label: 'Add More Specifications',
                                        onClick: () => {
                                          console.log('Add more specifications clicked');
                                        },
                                        row: 3,
                                        col: 2,
                                        colSpan: 1,
                                      },
                                    ],

                                    gridLayout: {
                                      gridRows: 3,
                                      gridColumns: 3,
                                      gap: 'gap-4',
                                    },
                                    showFormActions: false,
                                  },
                                },
                                {
                                  name: 'ChipGroup',

                                  props: {
                                    title: 'Custom Specifications',
                                    chips: [
                                      {
                                        label: 'Capacity',
                                        value: '50 people',
                                      },
                                      {
                                        label: 'Operating Hours',
                                        value: '6 AM - 10 PM',
                                      },
                                      {
                                        label: 'Status',
                                        value: 'Active',
                                      },
                                      {
                                        label: 'Bookings',
                                        value: '12 today',
                                      },
                                    ],
                                    gap: 'gap-2',
                                  },
                                },
                              ],
                            },
                          ],
                        },

                        {
                          type: 'pageC' as const,
                          key: 'time-slot-header',
                          sections: [
                            {
                              layout: {
                                type: 'grid' as const,
                                columns: 1,
                                className:
                                  'border border-primary-border rounded-xl p-4 bg-background-secondary',
                              },
                              components: [
                                {
                                  name: 'ModalHeader',
                                  props: {
                                    title: 'Time Slot Configuration',
                                    subtitle: 'Configure when users can book this amenity',
                                    icon: 'icons/four.svg',
                                    iconClassName:
                                      'w-8 h-8 bg-primary p-1.5 icon:white rounded-full',
                                    className: 'flex-row items-center gap-2',
                                  },
                                },
                                {
                                  name: 'InstructionBox',
                                  props: {
                                    className: {
                                      container:
                                        'bg-background-secondary rounded-3xl p-4 border border-primary-border text-primary dark:text-white',
                                    },
                                    title: 'Time Slot Configuration',
                                    instructions: [
                                      'Select a day and set your first time slot',
                                      '• Click "Add" to add the slot',
                                      '• Select the same day again and set another time slot',
                                      '• Click "Add" to add more slots for the same day',
                                      '• Repeat for different days as needed',
                                    ],
                                  },
                                },
                                {
                                  name: 'Form',
                                  props: {
                                    formId: 'custom-specs-form',
                                    key: `time-slot-form-${timeSlotFormData.startTime}-${timeSlotFormData.endTime}`,
                                    initialData: timeSlotFormData,
                                    border: 'border-none',
                                    onChange: handleTimeSlotFormChange,
                                    className: 'border border-none bg-background-secondary',
                                    showBackground: false,
                                    showBorder: false,
                                    padding: 'p-0',
                                    inputs: [
                                      {
                                        label: 'Day of Week',
                                        type: 'dropdown' as const,
                                        name: 'day',
                                        placeholder: 'Select day',
                                        defaultValue: (timeSlotFormData.day as string) || '',
                                        options: [
                                          { label: 'Monday', value: 'Monday' },
                                          { label: 'Tuesday', value: 'Tuesday' },
                                          { label: 'Wednesday', value: 'Wednesday' },
                                          { label: 'Thursday', value: 'Thursday' },
                                          { label: 'Friday', value: 'Friday' },
                                          { label: 'Saturday', value: 'Saturday' },
                                          { label: 'Sunday', value: 'Sunday' },
                                        ],
                                        row: 1,
                                        col: 1,
                                        colSpan: 2,
                                      },
                                      {
                                        label: 'Start Time',
                                        type: 'choosetime' as const,
                                        name: 'startTime',
                                        defaultValue: (timeSlotFormData.startTime as string) || '',
                                        row: 1,
                                        col: 3,
                                        colSpan: 1,
                                        timeFormat: '12',
                                        className: 'mt-1',
                                      },
                                      {
                                        label: 'End Time',
                                        type: 'choosetime' as const,
                                        name: 'endTime',
                                        defaultValue: (timeSlotFormData.endTime as string) || '',
                                        row: 1,
                                        col: 4,
                                        colSpan: 1,
                                        timeFormat: '12',
                                        className: 'mt-1',
                                      },
                                      {
                                        type: 'button' as const,
                                        name: 'Add Slots',
                                        label: 'Add  Slots',
                                        onClick: () => {
                                          console.log('Add more time slots clicked');
                                        },
                                        row: 2,
                                        col: 1,
                                        colSpan: 1,
                                        className: 'w-full mt-4',
                                      },
                                    ],

                                    gridLayout: {
                                      gridRows: 3,
                                      gridColumns: 5,
                                      gap: 'gap-4',
                                    },
                                    showFormActions: false,
                                  },
                                },
                                {
                                  name: 'ChipGroup',
                                  props: {
                                    title: 'Quick presets:',
                                    chips: [
                                      {
                                        label: 'Morning (6-8 AM)',
                                        onClick: () => handleChipClick('Morning (6-8 AM)'),
                                      },
                                      {
                                        label: 'Morning (8-10 AM)',
                                        onClick: () => handleChipClick('Morning (8-10 AM)'),
                                      },
                                      {
                                        label: 'Afternoon (2-4 PM)',
                                        onClick: () => handleChipClick('Afternoon (2-4 PM)'),
                                      },
                                      {
                                        label: 'Evening (6-8 PM)',
                                        onClick: () => handleChipClick('Evening (6-8 PM)'),
                                      },
                                      {
                                        label: 'Evening (8-10 PM)',
                                        onClick: () => handleChipClick('Evening (8-10 PM)'),
                                      },
                                    ],
                                  },
                                },
                              ],
                            },
                          ],
                        },
                      ]
                    : []),
                ],
              },
            },
            {
              name: 'Modal',
              props: {
                isOpen: isBookingModalOpen,
                onClose: () => {
                  setIsBookingModalOpen(false);
                  setSelectedAmenity(null);
                },
                title: `Book ${selectedAmenity?.name || 'Amenity'}`,
                size: '3xl',
                onSave: handleBookingSubmit,
                saveButtonLabel: 'Confirm Booking',
                cancelButtonLabel: 'Cancel',
                showFooterCancelButton: true,
                contentBlocksWrapperClassName: 'space-y-4',
                contentBlocks: [
                  {
                    type: 'pageC',
                    key: 'booking-page',
                    className: ' gap-2 ',
                    sections: [
                      {
                        layout: {
                          type: 'grid',
                          columns: 1,
                          className: 'flex-row items-center gap-2 p-4 bg-primary-border rounded-xl',
                          rows: [
                            {
                              columns: [
                                {
                                  name: 'ModalHeader',
                                  className: '',
                                  props: {
                                    title: `conference room`,
                                    icon: 'icons/conference.svg',
                                    className: 'flex-row items-center gap-2',
                                    infoItems: [
                                      {
                                        icon: 'icons/Asset_managment.svg',
                                        text: '20',
                                      },
                                      {
                                        icon: 'icons/location.svg',
                                        text: 'floor 3 , block 6',
                                      },
                                      {
                                        icon: 'icons/audience.svg',
                                        text: 'Capacity: 100',
                                      },
                                    ],
                                  },
                                },
                              ],
                            },
                          ],
                        },
                      },
                    ],
                  },
                  {
                    type: 'form',
                    key: 'booking-form',
                    formId: 'book-amenity-form',
                    fields: [
                      {
                        type: 'calendar' as const,
                        label: 'Booking Date *',
                        name: 'bookingDate',
                        placeholder: 'Select date',
                        description: '30 dates available for booking', // TODO: Add description
                        required: true,
                        row: 2,
                        col: 2,
                      },
                    ],
                    gridLayout: {
                      gridRows: 4,
                      gridColumns: 2,
                      gap: 'gap-4',
                    },
                  },
                  {
                    type: 'form',
                    key: 'booking-form',
                    formId: 'book-amenity-form',
                    fields: [
                      {
                        type: 'number' as const,
                        label: 'Number of People *',
                        name: 'duration',
                        placeholder: 'Enter duration',
                        required: true,
                        row: 2,
                        colSpan: 2,
                      },
                    ],
                    gridLayout: {
                      gridRows: 2,
                      gridColumns: 2,
                      gap: 'gap-4',
                    },
                  },
                  {
                    type: 'form',
                    key: 'booking-form',
                    formId: 'book-amenity-form',
                    fields: [
                      {
                        type: 'textarea' as const,
                        label: 'Additional Notes (Optional)',
                        name: 'description',
                        placeholder: 'Add Any Special Requirements (or) Notes...',
                        required: true,
                        row: 2,
                        colSpan: 2,
                      },
                    ],
                    gridLayout: {
                      gridRows: 2,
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

export default Amenities;
