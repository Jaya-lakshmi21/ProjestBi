import React, { useState, useCallback } from 'react';
import Page from '@/components/global/PageC';

const SecurityEmergency: React.FC = () => {
  // Enhanced API state management
  const [failedApis, _setFailedApis] = useState<
    Array<{
      id: string;
      name: string;
      retryFunction: () => Promise<void>;
      errorMessage: string;
    }>
  >([]);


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

  // Emergency contacts data
  const emergencyContacts = [
    {
      id: '1',
      name: 'Police Emergency',
      status: 'Available' as const,
      location: 'Local Police Station',
      rules: '+91-100',
      icon: 'icons/alert-triggered.svg',
      timeSlots: [{ day: 'Availability', slots: ['24/7'] }],
      onBookNow: () => {
        window.open('tel:+91100');
      },
      bookNowLabel: 'Call Now',
      bookNowIcon: 'icons/phone.svg',
    },
    {
      id: '2',
      name: 'Fire Department',
      status: 'Available' as const,
      location: 'Fire Station - Sector 5',
      rules: '+91-101',
      icon: 'icons/alert-triggered.svg',
      timeSlots: [{ day: 'Availability', slots: ['24/7'] }],
      onBookNow: () => {
        window.open('tel:+91101');
      },
      bookNowLabel: 'Call Now',
      bookNowIcon: 'icons/phone.svg',
    },
    {
      id: '3',
      name: 'Ambulance Service',
      status: 'Available' as const,
      location: 'Emergency Medical Services',
      rules: '+91-102',
      icon: 'icons/alert-triggered.svg',
      timeSlots: [{ day: 'Availability', slots: ['24/7'] }],
      onBookNow: () => {
        window.open('tel:+91102');
      },
      bookNowLabel: 'Call Now',
      bookNowIcon: 'icons/phone.svg',
    },
    {
      id: '4',
      name: 'Security Control Room',
      status: 'Available' as const,
      location: 'Building Security Office',
      rules: '+91-9876543210',
      icon: 'icons/user.svg',
      timeSlots: [{ day: 'Availability', slots: ['24/7'] }],
      onBookNow: () => {
        window.open('tel:+919876543210');
      },
      bookNowLabel: 'Call Now',
      bookNowIcon: 'icons/phone.svg',
    },
    {
      id: '5',
      name: 'Building Management',
      status: 'Available' as const,
      location: 'Management Office - Ground Floor',
      rules: '+91-9876543211',
      icon: 'icons/dashboard.svg',
      timeSlots: [
        { day: 'Monday - Friday', slots: ['9:00 AM - 6:00 PM'] },
        { day: 'Saturday', slots: ['9:00 AM - 2:00 PM'] },
        { day: 'Sunday', slots: ['Closed'] },
      ],
      onBookNow: () => {
        window.open('tel:+919876543211');
      },
      bookNowLabel: 'Call Now',
      bookNowIcon: 'icons/phone.svg',
    },
    {
      id: '6',
      name: 'Medical Emergency',
      status: 'Available' as const,
      location: 'Nearest Hospital',
      rules: '+91-9876543212',
      icon: 'icons/alert-triggered.svg',
      timeSlots: [{ day: 'Availability', slots: ['24/7'] }],
      onBookNow: () => {
        window.open('tel:+919876543212');
      },
      bookNowLabel: 'Call Now',
      bookNowIcon: 'icons/phone.svg',
    },
  ];

  const handleFetchLatestData = useCallback(() => {
    // Retry all failed APIs
    failedApis.forEach(api => {
      api.retryFunction();
    });
  }, [failedApis]);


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
                      title: 'Emergency',
                      variant: 'primary',
                      onClick: handleFetchLatestData,
                      showMenu: false,
                    },
                  },
                ],
              },
            ],
          },
        },
        // ModalHeader Section
        {
          layout: {
            type: 'grid',
            columns: 1,
            gap: 'gap-4',
          },
          components: [
            {
              name: 'ModalHeader',
              props: {
                title: 'Emergency Contacts',

                subtitle: 'Quick access to emergency and support contacts for commercial building',
                icon: 'icons/alert-triggered.svg',
                iconBackground: 'bg-stat-icon-gradient',
                showPriorityStatus: true,
                iconSize: 'w-12 h-12',
                className: 'mb-2',
              },
            },
          ],
        },
        // Emergency Contacts Cards Section
        {
          layout: {
            type: 'grid',
            columns: 3,
            gap: 'gap-4',
          },
          components: emergencyContacts.map(contact => ({
            name: 'AmenitieCard',
            props: {
              name: contact.name,
              infoItems: [
                { icon: 'icons/location.svg', text: contact.location },
                { icon: 'icons/phone.svg', text: contact.rules },
              ],
              showSpecifications: false,

              showPriorityStatus: false,
              showEditIcon: false,
            },
          })),
        },
      ]}
    />
  );
};

export default SecurityEmergency;
