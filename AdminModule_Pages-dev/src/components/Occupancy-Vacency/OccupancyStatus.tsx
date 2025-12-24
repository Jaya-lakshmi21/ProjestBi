import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import PageC from '@/components/global/PageC';
import BACKEND_URL from '../../config';

interface OccupancyStatusProps {
  HeaderTest?: React.ComponentType<any>;
  onNavigate?: (path: string) => void;
}

interface Step {
  id: number;
  label: string;
  isActive: boolean;
  isCompleted: boolean;
}

// Data interfaces for each step
interface OccupancyData {
  unit_id?: string;
  meter_no?: string;
  consumer_name?: string;
  property_address?: string;
  current_reading?: string;
  previous_reading?: string;
  electricity_usage?: string;
  electricity_charges?: string;
  final_amount?: string;
  bill_date?: string;
  bill_id?: string;
  payment_method?: string;
  completion_date?: string;
}

const OccupancyStatus: React.FC<OccupancyStatusProps> = ({ onNavigate }) => {
  const navigate = useNavigate();
  const [currentStep, setCurrentStep] = useState(1); // Start at step 1 (Confirmation) as shown in image
  const [loading, setLoading] = useState(true);

  // Enhanced API state management (same pattern as other pages)
  const [failedApis, setFailedApis] = useState<
    Array<{
      id: string;
      name: string;
      retryFunction: () => Promise<void>;
      errorMessage: string;
    }>
  >([]);

  // Centralized data management for all steps
  const [occupancyData, setOccupancyData] = useState<OccupancyData>({
    unit_id: '0',
    meter_no: '0',
    consumer_name: '0',
    property_address: '0',
    current_reading: '0',
    previous_reading: '0',
    electricity_usage: '0',
    electricity_charges: '0',
    final_amount: '0',
    bill_date: '0',
    bill_id: '0',
    payment_method: '0',
    completion_date: '0',
  });

  const steps: Step[] = [
    {
      id: 1,
      label: 'Confirmation',
      isActive: currentStep === 1,
      isCompleted: currentStep > 1,
    },
    {
      id: 2,
      label: 'Usage-Summary',
      isActive: currentStep === 2,
      isCompleted: currentStep > 2,
    },
    {
      id: 3,
      label: 'Payment',
      isActive: currentStep === 3,
      isCompleted: currentStep > 3,
    },
    {
      id: 4,
      label: 'Freeze-Status',
      isActive: currentStep === 4,
      isCompleted: currentStep > 4,
    },
  ];

  const handleStepClick = (stepId: number) => {
    setCurrentStep(stepId);
  };

  const handleDarkModeToggle = () => {
    // Handle dark mode toggle
  };

  const handleClose = () => {
    if (onNavigate) {
      onNavigate('/');
    } else {
      navigate('/');
    }
  };

  const handleLogoClick = () => {
    // Handle logo click - navigate to dashboard or home
  };

  // Retry specific API function
  const retrySpecificAPI = (apiId: string) => {
    const api = failedApis.find(a => a.id === apiId);
    if (api) {
      api.retryFunction();
    }
  };

  // Update occupancy data
  const updateOccupancyData = (newData: Partial<OccupancyData>) => {
    setOccupancyData(prev => ({ ...prev, ...newData }));
  };

  // Fetch occupancy data from API
  const fetchOccupancyData = async () => {
    setLoading(true);
    setFailedApis([]);

    try {
      // For testing purposes, let's force an error to see if the error component shows
      // Remove this line once you confirm the error component works
      throw new Error('Test error to verify error component display');

      // Fetch confirmation data (Step 1)
      const confirmationResponse = await fetch(`${BACKEND_URL}/occupancy/confirmation`);
      if (!confirmationResponse.ok) {
        throw new Error(`HTTP error! status: ${confirmationResponse.status}`);
      }
      const confirmationResult = await confirmationResponse.json();
      if (!confirmationResult.success) {
        throw new Error(confirmationResult.message || 'Failed to fetch confirmation data');
      }

      // Fetch usage summary data (Step 2)
      const usageResponse = await fetch(`${BACKEND_URL}/occupancy/usage-summary`);
      if (!usageResponse.ok) {
        throw new Error(`HTTP error! status: ${usageResponse.status}`);
      }
      const usageResult = await usageResponse.json();
      if (!usageResult.success) {
        throw new Error(usageResult.message || 'Failed to fetch usage summary data');
      }

      // Fetch payment data (Step 3)
      const paymentResponse = await fetch(`${BACKEND_URL}/occupancy/payment`);
      if (!paymentResponse.ok) {
        throw new Error(`HTTP error! status: ${paymentResponse.status}`);
      }
      const paymentResult = await paymentResponse.json();
      if (!paymentResult.success) {
        throw new Error(paymentResult.message || 'Failed to fetch payment data');
      }

      // Fetch freeze status data (Step 4)
      const freezeResponse = await fetch(`${BACKEND_URL}/occupancy/freeze-status`);
      if (!freezeResponse.ok) {
        throw new Error(`HTTP error! status: ${freezeResponse.status}`);
      }
      const freezeResult = await freezeResponse.json();
      if (!freezeResult.success) {
        throw new Error(freezeResult.message || 'Failed to fetch freeze status data');
      }

      // Combine all data
      const combinedData = {
        ...confirmationResult.data,
        ...usageResult.data,
        ...paymentResult.data,
        ...freezeResult.data,
      };

      setOccupancyData(combinedData);
    } catch (err: any) {
      console.error('Error fetching occupancy data:', err);
      setOccupancyData({
        unit_id: '0',
        meter_no: '0',
        consumer_name: '0',
        property_address: '0',
        current_reading: '0',
        previous_reading: '0',
        electricity_usage: '0',
        electricity_charges: '0',
        final_amount: '0',
        bill_date: '0',
        bill_id: '0',
        payment_method: '0',
        completion_date: '0',
      });

      // Add to failed APIs
      setFailedApis([
        {
          id: 'confirmation',
          name: 'Confirmation Data',
          retryFunction: fetchOccupancyData,
          errorMessage: 'Failed to load Confirmation Data. Please try again.',
        },
        {
          id: 'usageSummary',
          name: 'Usage Summary Data',
          retryFunction: fetchOccupancyData,
          errorMessage: 'Failed to load Usage Summary Data. Please try again.',
        },
        {
          id: 'payment',
          name: 'Payment Data',
          retryFunction: fetchOccupancyData,
          errorMessage: 'Failed to load Payment Data. Please try again.',
        },
        {
          id: 'freezeStatus',
          name: 'Freeze Status Data',
          retryFunction: fetchOccupancyData,
          errorMessage: 'Failed to load Freeze Status Data. Please try again.',
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  // Initial loading state with timeout
  useEffect(() => {
    const timer = setTimeout(() => {
      setLoading(false);
    }, 3000); // 3 seconds initial loading

    return () => clearTimeout(timer);
  }, []);

  // Fetch data on component mount
  useEffect(() => {
    fetchOccupancyData();
  }, []);

  // Get the component name and props based on current step
  const getStepComponentConfig = () => {
    switch (currentStep) {
      case 1:
        return {
          name: 'ConfirmationPage',
          props: {
            currentStep: currentStep,
            onStepChange: setCurrentStep,
            unit_id: occupancyData.unit_id,
            meter_no: occupancyData.meter_no,
            consumer_name: occupancyData.consumer_name,
            property_address: occupancyData.property_address,
            className: 'w-full h-full',
          },
        };
      case 2:
        return {
          name: 'UsageSummaryPage',
          props: {
            currentStep: currentStep,
            onStepChange: setCurrentStep,
            meter_no: occupancyData.meter_no,
            unit_id: occupancyData.unit_id,
            previous_reading: occupancyData.previous_reading,
            final_reading: occupancyData.current_reading,
            electricity_usage: occupancyData.electricity_usage,
            electricity_charges: occupancyData.electricity_charges,
            onDataUpdate: updateOccupancyData,
            className: 'w-full h-full',
          },
        };
      case 3:
        return {
          name: 'Payment',
          props: {
            currentStep: currentStep,
            onStepChange: setCurrentStep,
            amount: occupancyData.final_amount,
            billId: occupancyData.bill_id,
            billDate: occupancyData.bill_date,
            onPaymentComplete: (paymentMethod: string) => {
              updateOccupancyData({ payment_method: paymentMethod });
              setCurrentStep(4);
            },
            className: 'w-full h-full',
          },
        };
      case 4:
        return {
          name: 'FreezeStatus',
          props: {
            currentStep: currentStep,
            onStepChange: setCurrentStep,
            completionDate: occupancyData.completion_date,
            electricity_usage: occupancyData.electricity_usage,
            final_reading: occupancyData.current_reading,
            final_amount: occupancyData.final_amount,
            payment_method: occupancyData.payment_method,
            onDone: () => {
              // Navigate to dashboard or show success message
            },
            className: 'w-full h-full',
          },
        };
      default:
        return {
          name: 'ConfirmationPage',
          props: {
            currentStep: currentStep,
            onStepChange: setCurrentStep,
            className: 'w-full h-full',
          },
        };
    }
  };

  const stepConfig = getStepComponentConfig();

  return (
    <div className='h-screen overflow-hidden scroll-y-hidden'>
      <PageC
        sections={[
          {
            layout: {
              type: 'column',
              className: ' h-100vh',
              gap: 'gap-1',
              rows: [
                {
                  layout: 'row' as const,
                  columns: [
                    {
                      name: 'OccupancyHeader',
                      props: {
                        logo: 'icons/bi-logo-latest.svg', // Pass icon path
                        onLogoClick: handleLogoClick,
                        steps: steps,
                        currentStep: currentStep,
                        onStepClick: handleStepClick,
                        onDarkModeToggle: handleDarkModeToggle,
                        onClose: handleClose,
                        className: 'border-b border-gray-200',
                        loading: loading,
                      },
                    },
                  ],
                },
                // Error Section (show when there are failed APIs) - Between header and step component
                ...(failedApis.length > 0
                  ? [
                      {
                        layout: 'column' as const,
                        columns: [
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
                        ],
                      },
                    ]
                  : []),
                {
                  layout: 'row' as const,
                  className: 'flex-1',
                  columns: [
                    {
                      name: stepConfig.name,
                      props: {
                        ...stepConfig.props,
                        loading: loading,
                        failedApis: failedApis,
                        onRetrySpecific: retrySpecificAPI,
                      },
                    },
                  ],
                },
              ],
            },
          },
        ]}
      />
    </div>
  );
};

export default OccupancyStatus;
