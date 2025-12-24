import { lazy } from 'react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Suspense } from 'react';
const Page = lazy(() => import('SuperAdmin/Page'));
import type { FormInputConfig } from '../components/Form/types';
import BACKEND_URL from '../config';

export default function AddTicket() {
    const navigate = useNavigate();
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');
    const [consumerId, setConsumerId] = useState(null);
    const [consumerName, setConsumerName] = useState('');
    const [consumerNumber, setConsumerNumber] = useState('');
    const [consumerMobile, setConsumerMobile] = useState('');
    const [consumerEmail, setConsumerEmail] = useState('');

    const priorityOptions = [
        { value: '', label: 'Select Priority' },
        { value: 'LOW', label: 'Low Priority' },
        { value: 'MEDIUM', label: 'Medium Priority' },
        { value: 'HIGH', label: 'High Priority' },
        { value: 'URGENT', label: 'Urgent Priority' },
    ];

    const categoryOptions = [
        { value: '', label: 'Select Category' },
        { value: 'BILLING', label: 'Billing Issue' },
        { value: 'METER', label: 'Meter Reading' },
        { value: 'CONNECTION', label: 'Connection/Disconnection' },
        { value: 'TECHNICAL', label: 'Technical Problem' },
        { value: 'OTHER', label: 'Other' },
    ];

    // Form inputs configuration
    const formInputs: FormInputConfig[] = [
        // Row 1: Consumer Number lookup
        {
            name: 'Consumer Number',
            type: 'text',
            label: 'Consumer Number',
            placeholder: 'Enter Consumer Number to lookup',
            required: true,
            row: 1,
            col: 1,
            defaultValue: consumerNumber,
        },
        {
            name: 'Consumer Name',
            type: 'text',
            label: 'Consumer Name',
            placeholder: 'Consumer Name (auto-filled)',
            required: true,
            row: 1,
            col: 2,
            defaultValue: consumerName,
        },
        {
            name: 'Mobile',
            type: 'text',
            label: 'Mobile',
            placeholder: 'Mobile (auto-filled)',
            required: true,
            row: 1,
            col: 3,
            defaultValue: consumerMobile,
        },
        // Row 2: Email and Priority
        {
            name: 'Email',
            type: 'text',
            label: 'Email',
            placeholder: 'Email (auto-filled)',
            required: true,
            row: 2,
            col: 1,
            defaultValue: consumerEmail,
        },
        {
            name: 'Priority',
            type: 'dropdown',
            label: 'Priority',
            options: priorityOptions,
            required: true,
            row: 2,
            col: 2,
        },
        {
            name: 'category',
            type: 'dropdown',
            label: 'Category',
            options: categoryOptions,
            required: true,
            row: 2,
            col: 3,
        },
        // Row 3: Subject
        {
            name: 'subject',
            type: 'text',
            label: 'Subject',
            placeholder: 'Enter Ticket Subject',
            required: true,
            row: 3,
            col: 1,
            colSpan: 3,
        },
        // Row 4: Full textarea
        {
            name: 'description',
            type: 'textareafield',
            label: 'Description',
            placeholder: 'Enter detailed description of the issue',
            required: true,
            row: 4,
            col: 1,
            colSpan: 3,
        },
        // Row 5: File upload
        {
            name: 'attachments',
            type: 'file',
            label: 'Attachments',
            required: false,
            row: 5,
            col: 1,
            colSpan: 3,
        },
    ];

    // Function to handle Consumer Number change and auto-populate fields
    async function handleConsumerNumberChange(consumerNumber: string) {
        // Update the Consumer Number state immediately
        setConsumerNumber(consumerNumber);
        
        if (consumerNumber && consumerNumber.trim()) {
            try {
                setLoading(true);
                setError('');
                setSuccess('');
                
                // Call the API to get consumer details
                const response = await fetch(`${BACKEND_URL}/tickets/consumer/${consumerNumber.trim()}`, {
                    method: 'GET',
                    credentials: 'include',
                });

                if (response.ok) {
                    const result = await response.json();
                    
                    if (result.success && result.data) {
                        const consumerData = result.data;
                        
                        // Auto-populate the fields
                        setConsumerId(consumerData.consumerId);
                        setConsumerName(consumerData.name || '');
                        setConsumerMobile(consumerData.primaryPhone || '');
                        setConsumerEmail(consumerData.email || '');
                        
                        // Show success message
                        setSuccess(`Consumer found! Name: ${consumerData.name}, Location: ${consumerData.location || '-'}`);
                    } else {
                        setError('Consumer not found');
                        setConsumerId(null);
                        setConsumerName('');
                        setConsumerMobile('');
                        setConsumerEmail('');
                    }
                } else {
                    setError('Failed to fetch consumer details');
                    setConsumerId(null);
                    setConsumerName('');
                    setConsumerMobile('');
                    setConsumerEmail('');
                }
            } catch (error) {
                console.error('Error fetching consumer details:', error);
                setError('Error fetching consumer details');
                setConsumerId(null);
                setConsumerName('');
                setConsumerMobile('');
                setConsumerEmail('');
            } finally {
                setLoading(false);
            }
        } else {
            setConsumerId(null);
            setConsumerName('');
            setConsumerMobile('');
            setConsumerEmail('');
            setSuccess('');
        }
    }

    // Handle form data changes
    const handleFormChange = (newFormData: Record<string, any>) => {
        // Check if Consumer Number has changed
        if (newFormData['Consumer Number'] !== consumerNumber) {
            handleConsumerNumberChange(newFormData['Consumer Number'] || '');
        }
    };

    const handleFormSubmit = async (formData: Record<string, any>) => {
        try {
            setLoading(true);
            setError('');

            // Prepare the data for the API
            const ticketData = {
                subject: formData.subject,
                description: formData.description,
                type: 'COMPLAINT',
                category: formData.category,
                priority: formData.Priority.toUpperCase(),
                // Consumer relation
                consumerId: consumerId,
                attachments: formData.attachments || null,
            };

            const response = await fetch(`${BACKEND_URL}/tickets`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(ticketData),
                credentials: 'include',
            });

            const result = await response.json();

            if (result.success) {
                // Navigate back after successful creation
                setTimeout(() => {
                    navigate('/tickets');
                }, 1500);
            } else {
                setError(result.message || 'Failed to create ticket');
            }
        } catch (error) {
            console.error('Error creating ticket:', error);
            setError('Error creating ticket. Please try again.');
        } finally {
            setLoading(false);
        }
    };

    const handleFormCancel = () => {
        navigate('/tickets');
    };

    return (
        <Suspense fallback={<div>Loading...</div>}>
            <Page
                sections={[
                    // Page Header Section
                    {
                        layout: {
                            type: 'row' as const,
                            gap: 'gap-4',
                            rows: [
                                {
                                    layout: 'row' as const,
                                    columns: [
                                        {
                                            name: 'PageHeader',
                                            props: {
                                                title: 'Create New Ticket',
                                                onBackClick: () => navigate('/tickets'),
                                                showMenu: false,
                                                showDropdown: false,
                                            },
                                        },
                                    ],
                                },
                            ],
                        },
                    },
                    // Error Display Section
                    ...(error ? [{
                        layout: {
                            type: 'row' as const,
                            gap: 'gap-4',
                            rows: [
                                {
                                    layout: 'row' as const,
                                    columns: [
                                        {
                                            name: 'Alert',
                                            props: {
                                                type: 'error',
                                                message: error,
                                                onClose: () => setError(''),
                                            },
                                        },
                                    ],
                                },
                            ],
                        },
                    }] : []),
                    // Success Display Section
                    ...(success ? [{
                        layout: {
                            type: 'row' as const,
                            gap: 'gap-4',
                            rows: [
                                {
                                    layout: 'row' as const,
                                    columns: [
                                        {
                                            name: 'Alert',
                                            props: {
                                                type: 'success',
                                                message: success,
                                                onClose: () => setSuccess(''),
                                            },
                                        },
                                    ],
                                },
                            ],
                        },
                    }] : []),
                    // Form Section
                    {
                        layout: {
                            type: 'grid' as const,
                            columns: 1,
                            gap: 'gap-4',
                            rows: [
                                {
                                    layout: 'grid' as const,
                                    gridColumns: 1,
                                    gap: 'gap-4',
                                    columns: [
                                        {
                                            name: 'Form',
                                            props: {
                                                inputs: formInputs,
                                                onSubmit: handleFormSubmit,
                                                submitLabel: loading ? 'Creating...' : 'Submit',
                                                cancelLabel: 'Cancel',
                                                showFormActions: true,
                                                cancelAction: handleFormCancel,
                                                gridLayout: {
                                                    gridRows: 4,
                                                    gridColumns: 3,
                                                    gap: 'gap-4',
                                                    className: 'w-full',
                                                },
                                                formBackground:
                                                    'bg-white dark:bg-gray-800 border border-primary-border dark:border-gray-700 p-4 rounded-2xl ',
                                                className: 'w-full',
                                                disabled: loading,
                                                onChange: handleFormChange,
                                                initialData: {
                                                    'Consumer Number': consumerNumber,
                                                    'Consumer Name': consumerName,
                                                    'Mobile': consumerMobile,
                                                    'Email': consumerEmail,
                                                },
                                            },
                                        },
                                    ],
                                },
                            ],
                        },
                    },
                ]}
            />
        </Suspense>
    );
}
