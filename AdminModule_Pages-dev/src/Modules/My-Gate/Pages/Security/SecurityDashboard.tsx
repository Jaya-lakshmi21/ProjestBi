import React, { useState } from 'react';
import Page from '@/components/global/PageC';
import type { FormInputConfig } from '@/components/Form/types';

const SecurityDashboard: React.FC = () => {
  const [verificationCode, setVerificationCode] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Dummy stats data - replace with API call
  const securityStats = {
    requests: '24',
    total: '156',
    approved: '132',
    completed: '98',
    overdue: '8',
  };

  // Form inputs configuration for Add Visitor form
  const formInputs: FormInputConfig[] = [
    // Row 1: Block Name, Unit Name, Tenant Name
    {
      name: 'blockName',
      type: 'dropdown',
      label: 'Block Name',
      placeholder: 'Select Block Name',
      required: true,
      icon: 'icons/location-pin.svg',
      row: 1,
      col: 1,
      options: [
        { value: '', label: 'Select Block Name' },
        { value: 'block-a', label: 'Block A' },
        { value: 'block-b', label: 'Block B' },
        { value: 'block-c', label: 'Block C' },
      ],
    },
    {
      name: 'unitName',
      type: 'dropdown',
      label: 'Unit Name',
      placeholder: 'Select Unit Name',
      required: true,
      icon: 'icons/location-pin.svg',
      row: 1,
      col: 2,
      options: [
        { value: '', label: 'Select Unit Name' },
        { value: 'unit-101', label: 'Unit 101' },
        { value: 'unit-102', label: 'Unit 102' },
        { value: 'unit-201', label: 'Unit 201' },
      ],
    },
    {
      name: 'tenantName',
      type: 'dropdown',
      label: 'Tenant Name',
      placeholder: 'Select unit first',
      required: true,
      icon: 'icons/user.svg',
      row: 1,
      col: 3,
      options: [{ value: '', label: 'Select unit first' }],
    },
    // Row 2: Visitor Name, Age, Phone Number
    {
      name: 'visitorName',
      type: 'text',
      label: 'Visitor Name',
      placeholder: "Enter visitor's full name",
      required: true,
      icon: 'icons/user.svg',
      row: 2,
      col: 1,
    },
    {
      name: 'age',
      type: 'number',
      label: 'Age',
      placeholder: 'Age',
      required: true,
      icon: 'icons/calendar.svg',
      row: 2,
      col: 2,
    },
    {
      name: 'phoneNumber',
      type: 'tel',
      label: 'Phone Number',
      placeholder: '+91-9876543210',
      required: true,
      icon: 'icons/phone.svg',
      defaultValue: '+91-9876543210',
      row: 2,
      col: 3,
    },
    // Row 3: Gender, Purpose of Visit, Vehicle Number
    {
      name: 'gender',
      type: 'dropdown',
      label: 'Gender',
      placeholder: 'Select Gender',
      required: true,
      row: 3,
      col: 1,
      options: [
        { value: 'male', label: 'Male' },
        { value: 'female', label: 'Female' },
        { value: 'other', label: 'Other' },
      ],
      defaultValue: 'male',
    },
    {
      name: 'purposeOfVisit',
      type: 'text',
      label: 'Purpose of Visit',
      placeholder: 'e.g., Delivery, Family Visit, Maintenance',
      required: true,
      row: 3,
      col: 2,
    },
    {
      name: 'vehicleNumber',
      type: 'text',
      label: 'Vehicle Number (Optional)',
      placeholder: 'e.g., DL-01-AB-1234',
      required: false,
      row: 3,
      col: 3,
    },
    // Row 4: Expected Duration (spans 2 columns)
    {
      name: 'expectedDuration',
      type: 'text',
      label: 'Expected Duration',
      placeholder: 'e.g., 2 hours',
      required: true,
      row: 4,
      col: 1,
      colSpan: 2,
    },
    // Row 5: Visitor Photo (spans full width)
    {
      name: 'visitorPhoto',
      type: 'file',
      label: 'Visitor Photo (Optional)',
      required: false,
      accept: 'image/*',
      row: 5,
      col: 1,
      colSpan: 3,
      description: 'Capture or upload a photo of the visitor. Maximum file size: 5MB',
    },
  ];



  const handleAddVisitorSubmit = async (formData: Record<string, any>) => {
    setIsSubmitting(true);
    try {
      // Handle form submission
      console.log('Form data:', formData);
      // Add API call here
    } catch (error) {
      console.error('Error submitting form:', error);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleVerificationCodeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '')
      .slice(0, 6);
    setVerificationCode(value);
  };

  return (
    <Page
      sections={[
        // Page Header Section
        {
          layout: {
            type: 'column',
            gap: 'gap-4',
            rows: [
              {
                layout: 'column',
                columns: [
                  {
                    name: 'Error',
                    props: {
                      visibleErrors: ['Error loading security dashboard'],
                      showRetry: true,
                      maxVisibleErrors: 3,
                      failedApis: '',
                      onRetrySpecific: '',
                    },
                  },
                ],
              },
            ],
          },
        },
        // Main Dashboard Header Section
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
                title: 'Commercial Security Dashboard',
                subtitle: 'Monitor and manage commercial building security',
                className: 'mb-2',
              },
            },
          ],
        },
        // Statistics Cards Section
        {
          layout: {
            type: 'grid',
            columns: 5,
            gap: 'gap-4',
          },
          components: [
            {
              name: 'Card',
              props: {
                title: 'Requests',
                value: securityStats.requests,
                icon: 'icons/alert-triggered.svg',
              },
            },
            {
              name: 'Card',
              props: {
                title: 'Total',
                value: securityStats.total,
                icon: 'icons/dashboard.svg',
              },
            },
            {
              name: 'Card',
              props: {
                title: 'Approved',
                value: securityStats.approved,
                icon: 'icons/user.svg',
              },
            },
            {
              name: 'Card',
              props: {
                title: 'Completed',
                value: securityStats.completed,
                icon: 'icons/Asset_managment.svg',
              },
            },
            {
              name: 'Card',
              props: {
                title: 'Overdue',
                value: securityStats.overdue,
                icon: 'icons/alert-triggered.svg',
              },
            },
          ],
        },
        // Verify Visitor/User Code Section
        {
          layout: {
            type: 'grid',
            columns: 1,
            gap: 'gap-4',
            rows: [
              {
                layout: 'grid',
                gridColumns: 1,
                gap: 'gap-1',
                className: 'border border-primary-border rounded-3xl p-6 bg-background-secondary',
                columns: [
                  {
                    name: 'ModalHeader',
                    props: {
                      title: 'Verify Visitor/User Code',
                      subtitle:
                        'Enter 6-character code (letters and numbers) to view visitor or user details',
                      icon: 'icons/user.svg',
                      iconBackground: 'bg-stat-icon-gradient',
                      iconSize: 'w-10 h-10',
                      className: 'mb-4 gap-2',
                    },
                  },
                  {
                    name: 'InputText',
                    props: {
                      label: 'Verification Code',
                      placeholder: 'Enter 6-character code',
                      value: verificationCode,
                      onChange: handleVerificationCodeChange,
                      required: true,
                      type: 'text',
                      name: 'verificationCode',
                      id: 'verificationCode',
                      textAlign: 'center',
                    },
                  },
                  //   {
                  //     name: 'Button',
                  //     props: {
                  //       label: 'Verify Code',
                  //       variant: 'primary',
                  //       onClick: handleVerificationCodeSubmit,
                  //       disabled: verificationCode.length !== 6,
                  //       className: 'w-fit',
                  //     },
                  //   },
                ],
              },
            ],
          },
        },
        // New Visitor Request Section
        {
          layout: {
            type: 'grid',
            columns: 1,
            gap: 'gap-4',
            rows: [
              {
                layout: 'grid',
                gridColumns: 1,
                gap: 'gap-4',
                className:
                  'border border-primary-border rounded-3xl p-6 bg-background-secondary mb-4',
                columns: [
                  {
                    name: 'ModalHeader',
                    props: {
                      title: 'New Visitor Request',
                      subtitle: 'Add a new visitor to the system',
                      icon: 'icons/user.svg',
                      iconBackground: 'bg-stat-icon-gradient',
                      iconSize: 'w-10 h-10',
                      className: 'mb-4 gap-2',
                    },
                  },
                  {
                    name: 'Form',
                    props: {
                      inputs: formInputs,
                      onSubmit: handleAddVisitorSubmit,
                      submitLabel: isSubmitting ? 'Adding...' : 'Add Visitor',
                      cancelLabel: 'Cancel',
                      actionsClassName: 'flex items-center justify-end w-full space-x-4',
                      showFormActions: true,
                      gridLayout: {
                        gridRows: 5,
                        gridColumns: 3,
                        gap: 'gap-4',
                        className: 'w-full',
                      },
                      formBackground: 'bg-transparent',
                      className: 'w-full',
                      disabled: isSubmitting,
                    },
                  },
                ],
              },
            ],
          },
        },
      ]}
    />
  );
};

export default SecurityDashboard;
