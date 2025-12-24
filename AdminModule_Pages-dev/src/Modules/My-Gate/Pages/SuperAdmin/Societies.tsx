import React, { useCallback, useEffect, useState } from 'react';
import Page from '@/components/global/PageC';
import BACKEND_URL from '@/config';

const Societies: React.FC = () => {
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
  const [societyWidgetData, setSocietyWidgetData] = useState<any>(null);
  const [isWidgetDataLoading, setIsWidgetDataLoading] = useState(true);
  const [societyTableDataState, setSocietyTableDataState] = useState<any[]>([]);
  const [isTableLoading, setIsTableLoading] = useState(true);
  const [showAmenityForm, setShowAmenityForm] = useState(false);
  const [selectedAmenityType, setSelectedAmenityType] = useState<string>('');
  const [timeSlotFormData, setTimeSlotFormData] = useState<Record<string, unknown>>({
    day: '',
    startTime: '',
    endTime: '',
  });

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

  // Enhanced retry function for Widget Data API
  const retryWidgetDataAPI = async () => {
    setIsWidgetDataLoading(true);
    try {
      const res = await fetch(`${BACKEND_URL}/societies/widget-data`);

      if (!res.ok) {
        throw new Error(`Widget Data API failed with status ${res.status}`);
      }

      const contentType = res.headers.get('content-type');
      if (!contentType || !contentType.includes('application/json')) {
        throw new Error('Widget Data API returned non-JSON response');
      }

      const data = await res.json();
      if (data?.success && data?.data) {
        setSocietyWidgetData(data.data);
        // Remove from failed APIs on success
        setFailedApis(prev => prev.filter(api => api.id !== 'widget-data'));
      } else {
        throw new Error('Invalid response data');
      }
    } catch (err: any) {
      console.error('Error in Widget Data:', err);
      setSocietyWidgetData(null);
      // Keep the error in failedApis for retry
    } finally {
      setIsWidgetDataLoading(false);
    }
  };

  // Enhanced retry function for Table Data API
  const retryTableDataAPI = async () => {
    setIsTableLoading(true);
    try {
      const res = await fetch(`${BACKEND_URL}/societies`);

      if (!res.ok) {
        throw new Error(`Table Data API failed with status ${res.status}`);
      }

      const contentType = res.headers.get('content-type');
      if (!contentType || !contentType.includes('application/json')) {
        throw new Error('Table Data API returned non-JSON response');
      }

      const data = await res.json();
      if (data?.success && data?.data && Array.isArray(data.data)) {
        setSocietyTableDataState(data.data);
        setFailedApis(prev => prev.filter(api => api.id !== 'table-data'));
      } else {
        throw new Error('Invalid response data');
      }
    } catch (err: any) {
      console.error('Error in Society Table Data:', err);
      setSocietyTableDataState([]);
    } finally {
      setIsTableLoading(false);
    }
  };

  useEffect(() => {
    const fetchSocietyWidgetData = async () => {
      setIsWidgetDataLoading(true);
      try {
        const response = await fetch(`${BACKEND_URL}/societies/widget-data`);
        if (!response.ok) throw new Error('Failed to fetch society widget data');
        const result = await response.json();
        if (!result.success)
          throw new Error(result.message || 'Failed to fetch society widget data');

        if (result.data) {
          setSocietyWidgetData(result.data);
          // Remove from failed APIs if successful
          setFailedApis(prev => prev.filter(api => api.id !== 'widget-data'));
        } else {
          throw new Error('No data received');
        }
      } catch (err) {
        console.error(err instanceof Error ? err.message : 'Error fetching society widget data');
        setSocietyWidgetData(null);
        // Add to failed APIs
        setFailedApis(prev => {
          if (!prev.find(api => api.id === 'widget-data')) {
            return [
              ...prev,
              {
                id: 'widget-data',
                name: 'Society Widget Data',
                retryFunction: retryWidgetDataAPI,
                errorMessage: 'Failed to load Society Widget Data. Please try again.',
              },
            ];
          }
          return prev;
        });
      } finally {
        setIsWidgetDataLoading(false);
      }
    };
    fetchSocietyWidgetData();
  }, []);

  // Fetch Society Table Data
  useEffect(() => {
    const fetchSocietyTableData = async () => {
      setIsTableLoading(true);
      try {
        const response = await fetch(`${BACKEND_URL}/societies`);
        if (!response.ok) throw new Error('Failed to fetch society table data');
        const result = await response.json();
        if (!result.success)
          throw new Error(result.message || 'Failed to fetch society table data');

        if (result.data && Array.isArray(result.data)) {
          setSocietyTableDataState(result.data);
          setFailedApis(prev => prev.filter(api => api.id !== 'table-data'));
        } else {
          throw new Error('No data received');
        }
      } catch (err) {
        console.error(err instanceof Error ? err.message : 'Failed to fetch society table data');
        setSocietyTableDataState([]);
        setFailedApis(prev => {
          if (!prev.find(api => api.id === 'table-data')) {
            return [
              ...prev,
              {
                id: 'table-data',
                name: 'Society Table Data',
                retryFunction: retryTableDataAPI,
                errorMessage: 'Failed to load Society Table Data. Please try again.',
              },
            ];
          }
          return prev;
        });
      } finally {
        setIsTableLoading(false);
      }
    };

    fetchSocietyTableData();
  }, []);

  // Initialize with fallback data if state is empty and not loading
  useEffect(() => {
    if (societyTableDataState.length === 0 && !isTableLoading) {
      setSocietyTableDataState(societyTableData);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isTableLoading]);

  const societyTableColumns = [
    { key: 'society', label: 'Society' },
    { key: 'location', label: 'Location' },
    { key: 'units', label: 'Units', align: 'right' as const },
    { key: 'blocks', label: 'Blocks', align: 'right' as const },
    {
      key: 'admin',
      label: 'Admin',
      iconSize: 'sm',
    },
    {
      key: 'status',
      label: 'Status',
      statusIndicator: {
        activeColor: 'bg-danger',
        inactiveColor: 'bg-secondary',
      },
      isActive: (value: string | number | boolean | null | undefined) => value === 'Active',
    },
  ];

  const societyTableData = [
    {
      society: 'Skyline Residency',
      location: 'Hyderabad',
      units: 320,
      blocks: 6,
      status: 'Active',
      admin: 'Srikanth R.',
    },
    {
      society: 'Lake View Homes',
      location: 'Bangalore',
      units: 280,
      blocks: 5,
      status: 'Active',
      admin: 'Neha Kapoor',
    },
    {
      society: 'Green Meadows',
      location: 'Chennai',
      units: 410,
      blocks: 8,
      status: 'Onboarding',
      admin: 'Vivek Rao',
    },
    {
      society: 'Orchid Towers',
      location: 'Pune',
      units: 365,
      blocks: 7,
      status: 'Active',
      admin: 'Ankita Jain',
    },
    {
      society: 'Palm Grove',
      location: 'Mumbai',
      units: 510,
      blocks: 9,
      status: 'Onboarding',
      admin: 'Rahul Singh',
    },
    {
      society: 'Royal Heights',
      location: 'Delhi',
      units: 450,
      blocks: 10,
      status: 'Active',
      admin: 'Priya Sharma',
    },
    {
      society: 'Sunset Villas',
      location: 'Gurgaon',
      units: 220,
      blocks: 4,
      status: 'Active',
      admin: 'Amit Patel',
    },
    {
      society: 'Emerald Gardens',
      location: 'Noida',
      units: 380,
      blocks: 8,
      status: 'Active',
      admin: 'Kavita Mehta',
    },
    {
      society: 'Crystal Park',
      location: 'Kolkata',
      units: 295,
      blocks: 6,
      status: 'Onboarding',
      admin: 'Rajesh Kumar',
    },
    {
      society: 'Diamond Residency',
      location: 'Ahmedabad',
      units: 340,
      blocks: 7,
      status: 'Active',
      admin: 'Sunita Desai',
    },
    {
      society: 'Golden Gate',
      location: 'Jaipur',
      units: 275,
      blocks: 5,
      status: 'Active',
      admin: 'Manoj Agarwal',
    },
    {
      society: 'Silver Springs',
      location: 'Chandigarh',
      units: 195,
      blocks: 4,
      status: 'Active',
      admin: 'Deepak Verma',
    },
    {
      society: 'Platinum Towers',
      location: 'Indore',
      units: 420,
      blocks: 9,
      status: 'Active',
      admin: 'Ritu Gupta',
    },
    {
      society: 'Pearl Complex',
      location: 'Surat',
      units: 310,
      blocks: 6,
      status: 'Onboarding',
      admin: 'Nikhil Shah',
    },
    {
      society: 'Ruby Heights',
      location: 'Lucknow',
      units: 260,
      blocks: 5,
      status: 'Active',
      admin: 'Shweta Mishra',
    },
    {
      society: 'Sapphire Residency',
      location: 'Nagpur',
      units: 285,
      blocks: 6,
      status: 'Active',
      admin: 'Vikram Joshi',
    },
    {
      society: 'Topaz Gardens',
      location: 'Vadodara',
      units: 335,
      blocks: 7,
      status: 'Active',
      admin: 'Meera Reddy',
    },
    {
      society: 'Coral Bay',
      location: 'Coimbatore',
      units: 245,
      blocks: 5,
      status: 'Onboarding',
      admin: 'Arjun Nair',
    },
    {
      society: 'Ivory Towers',
      location: 'Kochi',
      units: 290,
      blocks: 6,
      status: 'Active',
      admin: 'Lakshmi Menon',
    },
    {
      society: 'Marble Estates',
      location: 'Bhopal',
      units: 315,
      blocks: 7,
      status: 'Active',
      admin: 'Suresh Tiwari',
    },
    {
      society: 'Granite Heights',
      location: 'Visakhapatnam',
      units: 270,
      blocks: 5,
      status: 'Active',
      admin: 'Padma Rao',
    },
    {
      society: 'Quartz Residency',
      location: 'Thane',
      units: 395,
      blocks: 8,
      status: 'Active',
      admin: 'Rohan Malhotra',
    },
    {
      society: 'Jade Park',
      location: 'Faridabad',
      units: 225,
      blocks: 4,
      status: 'Onboarding',
      admin: 'Anjali Bhatia',
    },
    {
      society: 'Amber Villas',
      location: 'Ghaziabad',
      units: 255,
      blocks: 5,
      status: 'Active',
      admin: 'Varun Chawla',
    },
    {
      society: 'Crimson Residency',
      location: 'Nashik',
      units: 300,
      blocks: 6,
      status: 'Active',
      admin: 'Divya Iyer',
    },
  ];

  const addSocietyFormFields = [
    {
      type: 'text' as const,
      label: 'Society Name*',
      name: 'societyName',
      placeholder: 'Enter society name',
      required: true,
    },
    {
      type: 'text' as const,
      label: 'Address Line*',
      name: 'addressLine',
      placeholder: 'Enter address line',
      required: true,
    },
    {
      type: 'text' as const,
      label: 'City*',
      name: 'city',
      placeholder: 'Enter city',
      required: true,
    },
    {
      type: 'text' as const,
      label: 'State*',
      name: 'state',
      placeholder: 'Enter state',
      required: true,
    },
    {
      type: 'text' as const,
      label: 'Pincode*',
      name: 'pincode',
      placeholder: 'Enter 6-digit pincode',
      maxLength: 6,
      required: true,
    },
    {
      type: 'select' as const,
      label: 'Status',
      name: 'status',
      options: [
        { label: 'Active', value: 'Active' },
        { label: 'Inactive', value: 'Inactive' },
      ],
      defaultValue: 'Active',
    },
    {
      type: 'select' as const,
      label: 'Society Type*',
      name: 'societyType',
      options: [
        { label: 'Residential', value: 'Residential' },
        { label: 'Commercial', value: 'Commercial' },
        { label: 'Mixed Use', value: 'Mixed' },
      ],
      defaultValue: 'Residential',
      required: true,
    },
    {
      type: 'text' as const,
      label: 'Contact Name*',
      name: 'contactName',
      placeholder: 'Enter contact person name',
      required: true,
    },
    {
      type: 'text' as const,
      label: 'Mobile*',
      name: 'mobile',
      placeholder: 'Enter 10-digit mobile number',
      maxLength: 10,
      required: true,
    },
  ];

  const handleAddSociety = useCallback((formData: Record<string, unknown>) => {
    console.log('Add society payload', formData);
    setIsAddModalOpen(false);
  }, []);

  const handleAddAmenityClick = useCallback(() => {
    setShowAmenityForm(prev => !prev);
  }, []);

  const parseTimeFromChip = useCallback((chipLabel: string) => {
    const match = chipLabel.match(/\((\d{1,2})-(\d{1,2})\s*(AM|PM)\)/i);
    if (match) {
      const startHour = parseInt(match[1], 10);
      const endHour = parseInt(match[2], 10);
      const period = match[3].toUpperCase();
      const startTime = `${startHour}:00 ${period}`;
      const endTime = `${endHour}:00 ${period}`;
      return { startTime, endTime };
    }
    return null;
  }, []);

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



  const handleFormChange = useCallback((data: Record<string, unknown>) => {
    if (data.amenityType) {
      setSelectedAmenityType(data.amenityType as string);
    }
  }, []);

  const handleCreateCustomAmenity = useCallback(() => {
    console.log('Create custom amenity clicked');
  }, []);



  return (
    <Page
      sections={[
        // Error Section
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
                      title: 'Societies Overview',
                      onBackClick: () => window.history.back(),
                      backButtonText: 'Back Dashboard',
                      buttonsLabel: 'Add Society',
                      variant: 'primary',
                      onClick: () => setIsAddModalOpen(true),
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
            columns: 3,
            gap: 'gap-4',
          },
          components: [
            {
              name: 'Card',
              props: {
                title: 'Total Societies',
                value: societyWidgetData?.totalSocieties?.toString() || '126',
                icon: 'icons/Asset_managment.svg',
                loading: isWidgetDataLoading,
              },
            },
            {
              name: 'Card',
              props: {
                title: 'Active',
                value: societyWidgetData?.activeSocieties?.toString() || '118',
                icon: 'icons/check-circle.svg',
                loading: isWidgetDataLoading,
              },
            },
            {
              name: 'Card',
              props: {
                title: 'Total Units',
                value: societyWidgetData?.totalUnits?.toString() || '4,350',
                icon: 'icons/dashboard.svg',
                loading: isWidgetDataLoading,
              },
            },
          ],
        },
        {
          layout: {
            type: 'grid',
            columns: 1,
          },
          components: [
            {
              name: 'Table',
              props: {
                data: societyTableDataState.length > 0 ? societyTableDataState : societyTableData,
                columns: societyTableColumns,
                showHeader: true,
                headerTitle: 'Registered Societies',
                // dateRange: 'Updated today',
                showDownload: true,
                downloadFileName: 'societies',

                searchable: true,
                selectable: true,
                pagination: true,
                showFilterDropdowns: true,
                customFilterOptions: [
                  {
                    key: 'Types',
                    label: 'Types',
                    searchable: false,
                    options: [
                      { label: 'Residential', value: 'Residential' },
                      { label: 'Commercial', value: 'Commercial' },
                      { label: 'Mixed Use', value: 'Mixed Use' },
                    ],
                  },
                  {
                    key: 'Status',
                    label: 'Status',
                    searchable: false,
                    options: [
                      { label: 'Active', value: 'Active' },
                      { label: 'Inactive', value: 'Inactive' },
                      { label: 'Pending', value: 'Pending' },
                    ],
                  },
                ],
                initialRowsPerPage: 5,
                isLoading: isTableLoading,
              },
            },
          ],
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
                onClose: () => setIsAddModalOpen(false),
                title: 'Add Society',
                size: '6xl',
                contentBlocks: [
                  {
                    type: 'form' as const,
                    fields: addSocietyFormFields,
                    onSubmit: handleAddSociety,
                    saveButtonLabel: 'Create Society',
                    cancelButtonLabel: 'Cancel',
                    submitWithFooter: true,
                    showFormActions: false,
                  },
                  {
                    type: 'pageC' as const,
                    sections: [
                      {
                        layout: {
                          type: 'grid',
                          columns: 1,
                          gap: 'gap-4',
                          className: 'mt-4',
                        },
                        components: [
                          {
                            name: 'PageHeader',
                            props: {
                              title: 'Society Amenities',
                            },
                          },
                          {
                            name: 'PageHeader',
                            props: {
                              subtitle:
                                'Add facilities and services available in your society (optional)',
                              titleIcon: 'icons/info.svg',
                              backButtonText: 'Back',
                              buttonsLabel: showAmenityForm ? 'Cancel Amenity' : 'Add Amenity',
                              variant: showAmenityForm ? 'danger' : 'primary',
                              onClick: handleAddAmenityClick,
                            },
                          },
                        ],
                      },
                    ],
                  },
                  ...(showAmenityForm
                    ? [
                        {
                          type: 'pageC' as const,
                          sections: [
                            {
                              layout: {
                                type: 'grid',
                                columns: 1,
                                gap: 'gap-4',
                                className: 'mb-4',
                              },
                              components: [
                                {
                                  name: 'ModalHeader',
                                  props: {
                                    title: 'Add New Residential Amenity',
                                    subtitle:
                                      'Choose from standard amenities or create a custom one',
                                    icon: 'icons/edit.svg',
                                    className: 'flex-row items-center gap-2',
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
                                className: 'mb-4',
                              },
                              components: [
                                {
                                  name: 'ModalHeader',
                                  props: {
                                    title: 'Choose Amenity Type',
                                    icon: 'icons/one.svg',
                                    iconClassName:
                                      'w-8 h-8 bg-primary p-1.5 icon:white rounded-full ',
                                    className: 'flex-row items-center gap-2',
                                  },
                                },
                              ],
                            },
                          ],
                        },
                        {
                          type: 'form' as const,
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
                              className: 'mb-4',
                            },
                          ],
                          gridLayout: {
                            gridRows: 3,
                            gridColumns: 2,
                            gap: 'gap-4',
                          },
                        },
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
                                        'p-4 border border-primary-border rounded-xl bg-background-secondary mb-4',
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
                                        'p-4 border border-primary-border rounded-xl bg-background-secondary mb-4',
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
                                        'border border-primary-border rounded-xl p-4 bg-background-secondary mb-4',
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
                                          padding: 'p-0',
                                          className: 'border-none bg-background-secondary',
                                          showBorder: false,
                                          showBackground: false,
                                          onChange: handleTimeSlotFormChange,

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
                                              defaultValue:
                                                (timeSlotFormData.startTime as string) || '',
                                              row: 1,
                                              col: 3,
                                              colSpan: 1,
                                              timeFormat: '12',
                                            },
                                            {
                                              label: 'End Time',
                                              type: 'choosetime' as const,
                                              name: 'endTime',
                                              defaultValue:
                                                (timeSlotFormData.endTime as string) || '',
                                              row: 1,
                                              col: 4,
                                              colSpan: 1,
                                              timeFormat: '12',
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
                                              className: 'w-full mt-3',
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
                      ]
                    : []),
                ],
              },
            },
          ],
        },
      ]}
    />
  );
};

export default Societies;
