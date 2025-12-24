import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { STEP_COUNT } from '../constants';
import { combineFormData, submitAppCreation, isValidStep } from '../utils';
import type { StepData, HeaderConfig } from '../types';

export const useStepNavigation = (stepData: StepData, resetAllData: () => void) => {
  const navigate = useNavigate();
  const [currentStep, setCurrentStep] = useState(1);
  const [loading, setLoading] = useState(false);

  // Step navigation
  const handleNext = () => {
    setCurrentStep(prev => Math.min(prev + 1, STEP_COUNT));
  };

  const handleBack = () => {
    setCurrentStep(prev => Math.max(prev - 1, 1));
  };

  const handleEditStep = (stepIndex: number) => {
    const step = stepIndex + 1; // Convert 0-based to 1-based
    if (isValidStep(step)) {
      setCurrentStep(step);
    }
  };

  // Step submit handlers
  const handleAppBasicsSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    // Validation is handled in the component itself
    // The component will only call this if validation passes
    handleNext();
  };

  const handleAdminSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    handleNext();
  };

  const handleBrandingSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    handleNext();
  };

  const handleModuleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    handleNext();
  };

  // Final submit handler
  const handleFinalSubmit = async (excelFile?: File | null) => {
    setLoading(true);
    try {
      const allFormData = combineFormData(stepData);
      const result = await submitAppCreation(allFormData, excelFile);

      // If backend returns a job/status endpoint, poll until completion
      const pollUntilComplete = async (
        statusUrl: string,
        timeoutMs = 15 * 60 * 1000,
        intervalMs = 1500
      ) => {
        const start = Date.now();
        // eslint-disable-next-line no-constant-condition
        while (true) {
          if (Date.now() - start > timeoutMs) throw new Error('Operation timed out');
          try {
            const res = await fetch(statusUrl, { credentials: 'include' });
            if (res.ok) {
              const body = await res.json();
              const status = (body?.status || body?.state || body?.jobStatus || '')
                .toString()
                .toLowerCase();
              if (['done', 'completed', 'success', 'succeeded'].includes(status)) break;
              if (['failed', 'error'].includes(status)) throw new Error('Operation failed');
            }
          } catch {
            // swallow transient errors and continue polling
          }
          await new Promise(r => setTimeout(r, intervalMs));
        }
      };

      if ((result as any)?.statusUrl || (result as any)?.jobStatusUrl) {
        await pollUntilComplete((result as any).statusUrl || (result as any).jobStatusUrl);
      }

      // If backend returns a download URL, fetch it and wait for the blob so UI stays in loading
      if ((result as any)?.downloadUrl) {
        try {
          const res = await fetch((result as any).downloadUrl, { credentials: 'include' });
          if (res.ok) {
            const blob = await res.blob();
            const objectUrl = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = objectUrl;
            a.download = (result as any).filename || 'app.zip';
            document.body.appendChild(a);
            a.click();
            a.remove();
            URL.revokeObjectURL(objectUrl);
          }
        } catch (e) {
          console.error('Download failed:', e);
        }
      }

      // Return the result so it can be used by the success modal
      return result;
      // Optional: Reset form or redirect after successful submission
      // resetAllData();
      // setCurrentStep(1);
    } catch (error) {
      console.error('Error creating app:', error);
      // Error handling is now done in the FinalizeAndDeploy component
      throw error;
    } finally {
      setLoading(false);
    }
  };

  // Get header configuration based on current step
  const getHeaderConfig = (): HeaderConfig => {
    const stepLabels = [
      { label: 'Application Setup', sub: 'Define your settings and preferences' },
      { label: 'Access Control', sub: 'Establish admin roles and secure access' },
      { label: 'Brand Personalization', sub: 'Apply your identity and visual themes' },
      { label: 'Feature Selection', sub: 'Choose modules to your operations' },
      { label: 'Finalize & Deploy', sub: 'Review configuration and go live confidently' },
    ];

    const currentStepLabel = stepLabels[currentStep - 1];

    return {
      title: currentStepLabel.label,
      showMenu: currentStep === 5,
      menuItems:
        currentStep === 5
          ? [
              { id: 'save', label: 'Save as Template' },
              { id: 'export', label: 'Export Configuration' },
              { id: 'reset', label: 'Reset Form', isDestructive: true },
            ]
          : [],
      onMenuItemClick: (itemId: string) => {
        switch (itemId) {
          case 'save':
            // Save as template
            break;
          case 'export':
            // Export configuration
            break;
          case 'reset':
            if (confirm('Are you sure you want to reset the form? This will clear all data.')) {
              setCurrentStep(1);
              resetAllData();
            }
            break;
        }
      },
      onBackClick: () => navigate('/'),
      backButtonText: 'Dashboard',
    };
  };

  return {
    currentStep,
    loading,
    handleNext,
    handleBack,
    handleEditStep,
    handleAppBasicsSubmit,
    handleAdminSubmit,
    handleBrandingSubmit,
    handleModuleSubmit,
    handleFinalSubmit,
    getHeaderConfig,
  };
};
