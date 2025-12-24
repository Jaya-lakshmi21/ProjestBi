import React, { useState, useEffect } from "react";

interface Step {
  id: number;
  label: string;
  isActive: boolean;
  isCompleted: boolean;
}

interface StepsProps {
  steps: Step[];
  currentStep: number;
  className?: string;
}

const Steps: React.FC<StepsProps> = ({ steps, currentStep, className = "" }) => {
  const [mountedSteps, setMountedSteps] = useState<Set<number>>(new Set());
  const [showCheckmark, setShowCheckmark] = useState<Set<number>>(new Set());

  // Handle step mounting animation
  useEffect(() => {
    steps.forEach((step) => {
      setTimeout(() => {
        setMountedSteps((prev) => new Set(prev).add(step.id));
      }, step.id * 50); // Stagger animation
    });
  }, [steps]);

  // Handle checkmark animation when step becomes completed
  useEffect(() => {
    steps.forEach((step) => {
      if (step.isCompleted) {
        setTimeout(() => {
          setShowCheckmark((prev) => new Set(prev).add(step.id));
        }, 100);
      } else {
        setShowCheckmark((prev) => {
          const newSet = new Set(prev);
          newSet.delete(step.id);
          return newSet;
        });
      }
    });
  }, [steps, currentStep]);

  const getStepNumberClass = (step: Step) => {
    const baseClasses = "w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium mb-2 relative z-10 transition-all duration-300 cursor-not-allowed";
    
    if (step.isCompleted) {
      return `${baseClasses} text-white bg-green-500 border-2 border-green-500 shadow-md step-hover-scale`;
    }
    if (step.isActive) {
      return `${baseClasses} text-white bg-primary border-2 border-primary shadow-md animate-pulse step-hover-scale`;
    }
    return `${baseClasses} text-gray-500 bg-white border-2 border-gray-300 opacity-80 step-hover-scale-subtle`;
  };

  const getStepLabelClass = (step: Step) => {
    if (step.isCompleted)
      return "text-sm text-green-600 font-medium text-center whitespace-nowrap step-label-fade-in";
    if (step.isActive)
      return "text-sm text-primary font-medium text-center whitespace-nowrap step-label-fade-in";
    return "text-sm text-gray-400 text-center whitespace-nowrap step-label-fade-in";
  };

  const getConnectorClass = (index: number) => {
    const baseClasses = "absolute top-4 left-[calc(50%+1rem)] h-0.5 z-0 w-[calc(100%-2rem)] transition-colors duration-500";
    if (currentStep > index + 1) return `${baseClasses} bg-green-500`;
    return `${baseClasses} bg-gray-300`;
  };

  const getStepContainerClass = (step: Step) => {
    const baseClasses = "flex flex-col items-center relative z-10 flex-1 px-4 select-none";
    if (mountedSteps.has(step.id)) {
      return `${baseClasses} step-fade-in-up`;
    }
    return `${baseClasses} step-fade-in-up step-fade-in-up-initial`;
  };

  const getCheckmarkClass = (step: Step) => {
    const baseClass = "w-4 h-4";
    if (step.isCompleted && showCheckmark.has(step.id)) {
      return `${baseClass} checkmark-scale-in`;
    }
    return `${baseClass} checkmark-scale-in-initial`;
  };

  const getNumberClass = (step: Step) => {
    if (step.isCompleted) {
      return "number-fade-out";
    }
    return "number-fade-in-up";
  };

  return (
    <>
      <style>{`
        @keyframes fadeInUp {
          from {
            opacity: 0;
            transform: translateY(-10px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }

        @keyframes fadeIn {
          from {
            opacity: 0;
          }
          to {
            opacity: 1;
          }
        }

        @keyframes scaleIn {
          from {
            transform: scale(0);
          }
          to {
            transform: scale(1);
          }
        }

        @keyframes numberFadeInUp {
          from {
            opacity: 0;
            transform: translateY(-5px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }

        @keyframes numberFadeOut {
          from {
            opacity: 1;
            transform: translateY(0);
          }
          to {
            opacity: 0;
            transform: translateY(-5px);
          }
        }

        .step-fade-in-up {
          animation: fadeInUp 0.4s ease-in-out forwards;
        }

        .step-fade-in-up-initial {
          opacity: 0;
          transform: translateY(-10px);
        }

        .step-label-fade-in {
          animation: fadeIn 0.4s ease-in-out forwards;
        }

        .checkmark-scale-in {
          animation: scaleIn 0.3s ease-in-out forwards;
        }

        .checkmark-scale-in-initial {
          transform: scale(0);
          opacity: 0;
        }

        .number-fade-in-up {
          animation: numberFadeInUp 0.3s ease-in-out forwards;
        }

        .number-fade-out {
          animation: numberFadeOut 0.3s ease-in-out forwards;
        }

        .step-hover-scale {
          transition: transform 0.2s cubic-bezier(0.34, 1.56, 0.64, 1);
        }

        .step-hover-scale:hover {
          transform: scale(1.08);
        }

        .step-hover-scale-subtle {
          transition: transform 0.2s cubic-bezier(0.34, 1.56, 0.64, 1);
        }

        .step-hover-scale-subtle:hover {
          transform: scale(1.02);
        }
      `}</style>
      <div
        className={`flex items-center relative w-full max-w-2xl mx-auto px-4 transition-all duration-500 ease-in-out ${className}`}
      >
        {steps.map((step, index) => (
          <div
            key={step.id}
            className={getStepContainerClass(step)}
          >
            {/* Connector line */}
            {index < steps.length - 1 && (
              <div
                className={getConnectorClass(index)}
              />
            )}

            {/* Step circle (disabled click but animated hover) */}
            <div
              className={getStepNumberClass(step)}
              role="button"
              aria-disabled="true"
            >
              {step.isCompleted ? (
                <svg
                  className={getCheckmarkClass(step)}
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                  style={{ opacity: showCheckmark.has(step.id) ? 1 : 0 }}
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M5 13l4 4L19 7"
                  />
                </svg>
              ) : (
                <span className={getNumberClass(step)}>
                  {step.id}
                </span>
              )}
            </div>

            {/* Step label with smooth fade */}
            <span className={getStepLabelClass(step)}>
              {step.label}
            </span>
          </div>
        ))}
      </div>
    </>
  );
};

export default Steps;
