import React, { useState, useCallback, useEffect } from 'react';
import Page from '@/components/global/PageC';
import BACKEND_URL from '@/config';

const Contacts: React.FC = () => {
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [selectedContact, setSelectedContact] = useState<any>(null);
  const [isEditMode, setIsEditMode] = useState(false);

  // Enhanced API state management
  const [failedApis, setFailedApis] = useState<
    Array<{
      id: string;
      name: string;
      retryFunction: () => Promise<void>;
      errorMessage: string;
    }>
  >([]);

  const [isContactsLoading, setIsContactsLoading] = useState(true);

  const handleAddContact = () => {
    setSelectedContact(null);
    setIsEditMode(false);
    setIsAddModalOpen(true);
  };

  const handleCloseModal = () => {
    setIsAddModalOpen(false);
    setSelectedContact(null);
    setIsEditMode(false);
  };

  const handleAddContactSubmit = (formData: Record<string, unknown>) => {
    if (isEditMode && selectedContact) {
      console.log('Update contact payload', { id: selectedContact.id, ...formData });
      // Update the contact in the table data
      if (selectedContact?.id) {
        const updatedContact = {
          ...selectedContact,
          contactName: formData.contactName || '',
          phoneNumber: formData.phoneNumber || '',
          role: formData.role || '',
          block: formData.block || '',
          status: formData.status || selectedContact.status,
        };

        setContactTableData(prevData =>
          prevData.map(contact => (contact.id === selectedContact.id ? updatedContact : contact))
        );
      }
    } else {
      console.log('Add contact payload', formData);
      // TODO: Add API call to create contact
    }
    handleCloseModal();
  };

  const handleEdit = (row: any) => {
    setSelectedContact(row);
    setIsEditMode(true);
    setIsAddModalOpen(true);
  };

  const handleDelete = (row: any) => {
    console.log('Delete contact', row);
  };

  const handleView = (row: any) => {
    console.log('View contact', row);
  };

  const contactTableColumns = [
    { key: 'contactName', label: 'Contact Name' },
    { key: 'role', label: 'Role' },
    { key: 'phoneNumber', label: 'Phone Number' },
    { key: 'block', label: 'Block' },
    {
      key: 'status',
      label: 'Status',
      statusIndicator: {
        activeColor: 'bg-positive',
        inactiveColor: 'bg-secondary',
      },
      isActive: (value: string | number | boolean | null | undefined) => value === 'Active',
    },
  ];

  const dummyContactTableData = [
    {
      id: '1',
      contactName: 'John Smith',
      role: 'Secretary',
      phoneNumber: '+91 98765 43210',
      block: 'Block A',
      status: 'Active',
    },
    {
      id: '2',
      contactName: 'Sarah Johnson',
      role: 'Treasurer',
      phoneNumber: '+91 98765 43211',
      block: 'Block B',
      status: 'Active',
    },
    {
      id: '3',
      contactName: 'Michael Brown',
      role: 'Committee Member',
      phoneNumber: '+91 98765 43212',
      block: 'Block C',
      status: 'Active',
    },
    {
      id: '4',
      contactName: 'Emily Davis',
      role: 'Security Head',
      phoneNumber: '+91 98765 43213',
      block: 'Block A',
      status: 'Inactive',
    },
    {
      id: '5',
      contactName: 'David Wilson',
      role: 'Maintenance Head',
      phoneNumber: '+91 98765 43214',
      block: 'Block D',
      status: 'Active',
    },
  ];

  const [contactTableData, setContactTableData] = useState(dummyContactTableData);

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

  // Enhanced retry function for Contacts API
  const retryContactsAPI = async () => {
    setIsContactsLoading(true);
    try {
      const res = await fetch(`${BACKEND_URL}/commercial/contacts`);

      if (!res.ok) {
        throw new Error(`Contacts API failed with status ${res.status}`);
      }

      const contentType = res.headers.get('content-type');
      if (!contentType || !contentType.includes('application/json')) {
        throw new Error('Contacts API returned non-JSON response');
      }

      const data = await res.json();
      const contactsData = data?.data || dummyContactTableData;
      setContactTableData(contactsData);

      setFailedApis(prev => prev.filter(api => api.id !== 'contacts'));
    } catch (err: any) {
      console.error('Error in Contacts Table:', err);
      setContactTableData(dummyContactTableData);
    } finally {
      setIsContactsLoading(false);
    }
  };

  // Fetch Contacts Table Data
  useEffect(() => {
    const fetchContacts = async () => {
      setIsContactsLoading(true);
      try {
        const res = await fetch(`${BACKEND_URL}/commercial/contacts`);

        if (!res.ok) {
          throw new Error(`Contacts API failed with status ${res.status}`);
        }

        const contentType = res.headers.get('content-type');
        if (!contentType || !contentType.includes('application/json')) {
          throw new Error('Contacts API returned non-JSON response');
        }

        const data = await res.json();
        const contactsData = data?.data || dummyContactTableData;
        setContactTableData(contactsData);
        setFailedApis(prev => prev.filter(api => api.id !== 'contacts'));
      } catch (err: any) {
        console.error('Error in Contacts Table:', err);
        setContactTableData(dummyContactTableData);
        setFailedApis(prev => {
          if (!prev.find(api => api.id === 'contacts')) {
            return [
              ...prev,
              {
                id: 'contacts',
                name: 'Contacts Data',
                retryFunction: retryContactsAPI,
                errorMessage: 'Failed to load Contacts Table. Please try again.',
              },
            ];
          }
          return prev;
        });
      } finally {
        setIsContactsLoading(false);
      }
    };

    fetchContacts();
  }, []);

  const addContactFormFields = [
    {
      type: 'text' as const,
      label: 'Contact Name*',
      name: 'contactName',
      placeholder: 'Enter contact name',
      required: true,
      row: 1,
      colSpan: 1,
    },
    {
      type: 'text' as const,
      label: 'Phone Number*',
      name: 'phoneNumber',
      placeholder: 'Enter phone number',
      required: true,
      row: 1,
      colSpan: 1,
    },
    {
      type: 'dropdown' as const,
      label: 'Contact Role *',
      name: 'role',
      placeholder: 'Select role',
      options: [
        { label: 'Secretary', value: 'Secretary' },
        { label: 'Treasurer', value: 'Treasurer' },
        { label: 'Committee Member', value: 'Committee Member' },
        { label: 'Security Head', value: 'Security Head' },
        { label: 'Maintenance Head', value: 'Maintenance Head' },
        { label: 'President', value: 'President' },
      ],
      required: true,
      row: 2,
      colSpan: 1,
    },
    {
      type: 'dropdown' as const,
      label: 'Block (Optional)*',
      name: 'block',
      placeholder: 'Select block',
      options: [
        { label: 'Block A', value: 'Block A' },
        { label: 'Block B', value: 'Block B' },
        { label: 'Block C', value: 'Block C' },
        { label: 'Block D', value: 'Block D' },
        { label: 'Block E', value: 'Block E' },
      ],
      required: true,
      row: 2,
      colSpan: 1,
    },
    {
      type: 'dropdown' as const,
      label: 'Status*',
      name: 'status',
      placeholder: 'Select status',
      options: [
        { label: 'Active', value: 'Active' },
        { label: 'Inactive', value: 'Inactive' },
      ],
      required: true,
      row: 3,
      colSpan: 1,
    },
  ];

  // Map contact data to form initial data
  const getFormInitialData = (contact: any) => {
    if (!contact) return undefined;

    return {
      contactName: contact.contactName || '',
      phoneNumber: contact.phoneNumber || '',
      role: contact.role || '',
      block: contact.block || '',
      status: contact.status || '',
    };
  };

  return (
    <Page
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
                      title: 'Society Contacts',
                      subtitle: 'Manage and track all society contact information',
                      buttonsLabel: 'Add Contact',
                      variant: 'primary',
                      onClick: handleAddContact,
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
              name: 'Table',
              props: {
                data: contactTableData,
                columns: contactTableColumns,
                showHeader: false,
                headerTitle: 'Contacts',
                dateRange: 'Updated today',
                showDownload: true,
                downloadFileName: 'society-contacts',
                searchable: true,
                searchContainerClassName: 'p-4 bg-background-secondary rounded-3xl',
                showFilterDropdowns: true,
                customFilterOptions: [
                  {
                    key: 'block',
                    label: 'Roles',
                    searchable: false,
                    options: [
                      { label: 'Secretary', value: 'Secretary' },
                      { label: 'Treasurer', value: 'Treasurer' },
                      { label: 'Committee Member', value: 'Committee Member' },
                      { label: 'Security Head', value: 'Security Head' },
                      { label: 'Maintenance Head', value: 'Maintenance Head' },
                      { label: 'President', value: 'President' },
                    ],
                  },
                  {
                    key: 'block',
                    label: 'Block',
                    searchable: false,
                    options: [
                      { label: 'Block A', value: 'Block A' },
                      { label: 'Block B', value: 'Block B' },
                      { label: 'Block C', value: 'Block C' },
                      { label: 'Block D', value: 'Block D' },
                      { label: 'Block E', value: 'Block E' },
                    ],
                  },
                  {
                    key: 'status',
                    label: 'Status',
                    searchable: false,
                    options: [
                      { label: 'Active', value: 'Active' },
                      { label: 'Inactive', value: 'Inactive' },
                    ],
                  },
                ],
                selectable: true,
                pagination: true,
                initialRowsPerPage: 10,
                showActions: true,
                onEdit: handleEdit,
                onDelete: handleDelete,
                onView: handleView,
                loading: isContactsLoading,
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
                onClose: handleCloseModal,
                title: isEditMode ? 'Edit Society Contact' : 'Add Society Contact',
                size: '3xl',
                onSave: handleAddContactSubmit,
                saveButtonLabel: isEditMode ? 'Update Contact' : 'Add Contact',
                cancelButtonLabel: 'Cancel',
                showFooterCancelButton: true,
                contentBlocksWrapperClassName: 'space-y-4',
                contentBlocks: [
                  {
                    type: 'form',
                    key: isEditMode ? 'edit-contact-form' : 'add-contact-form',
                    formId: isEditMode ? 'edit-contact-form' : 'add-contact-form',
                    fields: addContactFormFields,
                    initialData: getFormInitialData(selectedContact),
                    gridLayout: {
                      gridRows: 3,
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

export default Contacts;
