import React, { useEffect } from 'react';
import VersionManager from '@/utils/VersionController';

interface StepperStep {
  label: string;
  description: string;
  isActive: boolean;
  isCompleted: boolean;
  isClickable: boolean;
  onClick?: () => void;
}

interface StepperProps {
  steps: StepperStep[];
  className?: string;
  version?: string;
}

const Stepper: React.FC<StepperProps> = ({ steps, className = '', version: versionProp }) => {
  // Store component version from backend (using VersionManager)
  useEffect(() => {
    const componentName = "stepper-component";
    const versionManager = VersionManager.getInstance();
    
    const versionToStore = versionProp || versionManager.getVersion(componentName) || "1.0.0";
    versionManager.registerComponent(componentName, versionToStore);
  }, [versionProp]);

  return (
    <aside
      className={`w-full lg:w-auto lg:min-w-fit bg-primary-lightest lg:max-w-md  rounded-2xl shadow-sm border border-primary-border p-6 h-fit ${className}`}
    >
      <nav className='w-full flex flex-col gap-4'>
        {steps.map((step, idx) => (
          <div
            key={step.label}
            className={`flex items-start gap-4 p-4  rounded-lg transition-all duration-200 ${
              step.isClickable ? 'cursor-pointer hover:bg-background-secondary' : 'cursor-default'
            } ${step.isActive ? 'bg-white shadow-sm ' : ''}`}
            onClick={step.onClick}
          >
            <div
              className={`w-10 h-10 rounded-full flex items-center justify-center text-sm font-bold transition-all duration-200 flex-shrink-0 ${
                step.isCompleted
                  ? 'bg-positive text-white shadow-sm'
                  : step.isActive
                    ? 'bg-positive text-white'
                    : 'bg-primary text-white'
              }`}
            >
              {step.isCompleted ? (
                <svg className='w-5 h-5' fill='none' stroke='currentColor' viewBox='0 0 24 24'>
                  <path
                    strokeLinecap='round'
                    strokeLinejoin='round'
                    strokeWidth={2}
                    d='M5 13l4 4L19 7'
                  />
                </svg>
              ) : (
                <span>{idx + 1}</span>
              )}
            </div>
            <div className='flex-1 flex flex-col min-w-0'>
              <h3
                className={`font-semibold text-base mb-1 ${
                  step.isActive ? 'text-positive' : 'text-text-primary'
                }`}
              >
                {step.label}
              </h3>
              <p
                className={`text-sm leading-relaxed ${
                  step.isActive ? 'text-positive' : 'text-text-secondary'
                }`}
              >
                {step.description}
              </p>
            </div>
          </div>
        ))}
      </nav>
    </aside>
  );
};

export default Stepper;
