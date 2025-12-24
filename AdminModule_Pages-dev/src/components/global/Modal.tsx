import Form from '@components/Form/Form';
import type { FormInputConfig, FormInputValue } from '@components/Form/types';
import Button from '@components/global/Button';
import ModalTabs from '@components/ModalComponents/ModalTabs';
// import { Squircle } from "@squircle-js/react";
// import { Squircle } from "@squircle-js/react";
import React, { useEffect, useMemo, useRef } from 'react';
import { createPortal } from 'react-dom';
import ColoredIcon from './ColoredIcon';
import type { SectionConfig } from './PageC';
import Page from './PageC';

interface TabItem {
  label: string;
  content: React.ReactNode;
  icon?: React.ReactNode;
  disabled?: boolean;
}

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  showCloseIcon?: boolean;
  children?: React.ReactNode;
  size?: 'sm' | 'md' | 'lg' | 'xl' | '2xl' | '3xl' | '4xl' | '5xl' | '6xl' | 'full';
  centered?: boolean;
  backdropClosable?: boolean;
  className?: string;
  modalId?: string;
  showConfirmButton?: boolean;
  confirmButtonLabel?: string;
  onConfirm?: () => void;
  message?: string;
  warningMessage?: string;
  // Data props for content
  content?: string;
  bodyContent?: React.ReactNode;
  transparent?: boolean;
  bodyClassName?: string;
  // Form props for edit/add role
  showForm?: boolean;
  formFields?: FormInputConfig[];
  onSave?: (formData: Record<string, FormInputValue>) => void;
  saveButtonLabel?: string;
  cancelButtonLabel?: string;
  cancelButtonVariant?: 'primary' | 'secondary' | 'outline';
  confirmButtonVariant?: 'primary' | 'secondary' | 'outline' | 'danger';
  formInitialData?: Record<string, FormInputValue>;
  formErrorMessages?: Record<string, string>;
  formId?: string;
  gridLayout?: {
    gridRows: number;
    gridColumns: number;
    gap: string;
    className?: string;
  };
  // Tabs props
  showTabs?: boolean;
  tabs?: TabItem[];
  defaultTab?: number;
  activeTabIndex?: number;
  onTabChange?: (index: number) => void;
  // Tabs styling props
  tabsClassName?: string;
  tabsContainerClassName?: string;
  tabsTabListClassName?: string;
  tabsTabButtonClassName?: string;
  tabsActiveTabButtonClassName?: string;
  tabsInactiveTabButtonClassName?: string;
  tabsContentClassName?: string;
  tabsOrientation?: 'horizontal' | 'vertical';
  tabsSize?: 'sm' | 'md' | 'lg';
  tabsAllowTabSwitch?: boolean;
  tabsShowTabIcons?: boolean;
  tabsShowTabLabels?: boolean;
  tabsEnableAnimations?: boolean;
  tabsAnimationDuration?: number;
  tabsAriaLabel?: string;
  tabsTabAriaLabel?: string;
  // PageC configuration props
  showPageC?: boolean;
  pageCSections?: SectionConfig[];
  pageCSectionWrapperClassName?: string;
  pageCStyle?: React.CSSProperties;
}

const Modal: React.FC<ModalProps> = React.memo(
  ({
    isOpen,
    onClose,
    title,
    showCloseIcon = true,
    children,
    size = 'md',
    centered = false,
    backdropClosable = true,
    className = '',
    modalId,
    showConfirmButton = false,
    confirmButtonLabel = 'Confirm',
    onConfirm,
    message,
    warningMessage,
    content,
    bodyContent,
    transparent = false,
    bodyClassName = '',
    showForm = false,
    formFields = [],
    onSave,
    saveButtonLabel = 'Save',
    cancelButtonLabel = 'Cancel',
    // cancelButtonVariant = 'secondary',
    confirmButtonVariant = 'primary',
    formInitialData,
    formErrorMessages,
    formId,
    gridLayout,
    // ModalTabs props
    showTabs = false,
    tabs = [],
    defaultTab = 0,
    activeTabIndex,
    onTabChange,
    tabsClassName = '',
    tabsContainerClassName = '',
    tabsTabListClassName = '',
    tabsTabButtonClassName = '',
    tabsActiveTabButtonClassName = '',
    tabsInactiveTabButtonClassName = '',
    tabsContentClassName = '',
    tabsOrientation = 'horizontal',
    tabsSize = 'md',
    tabsAllowTabSwitch = true,
    tabsShowTabIcons = true,
    tabsShowTabLabels = true,
    tabsEnableAnimations = true,
    tabsAnimationDuration = 200,
    tabsAriaLabel = 'Modal tabs',
    tabsTabAriaLabel = 'tab',
    // PageC configuration props with defaults
    showPageC = false,
    pageCSections = [],
    pageCSectionWrapperClassName = '',
    pageCStyle = {},
  }) => {
    const uniqueModalId = modalId || `modal-${Math.random().toString(36).substr(2, 9)}`;

    const modalRef = useRef<HTMLDivElement>(null);
    const previousActiveElement = useRef<HTMLElement | null>(null);

    useEffect(() => {
      const handleEscape = (event: KeyboardEvent) => {
        if (event.key === 'Escape' && isOpen) {
          onClose();
        }
      };

      if (isOpen) {
        document.addEventListener('keydown', handleEscape);
        previousActiveElement.current = document.activeElement as HTMLElement;
        modalRef.current?.focus();
      }

      return () => {
        document.removeEventListener('keydown', handleEscape);
        if (previousActiveElement.current) {
          previousActiveElement.current.focus();
        }
      };
    }, [isOpen, onClose]);

    useEffect(() => {
      if (isOpen) {
        document.body.style.overflow = 'hidden';
        document.body.style.paddingRight = '0px';
      } else {
        document.body.style.overflow = 'unset';
        document.body.style.paddingRight = '0px';
      }

      return () => {
        document.body.style.overflow = 'unset';
        document.body.style.paddingRight = '0px';
      };
    }, [isOpen]);

    const handleBackdropClick = (event: React.MouseEvent) => {
      if (backdropClosable && event.target === event.currentTarget) {
        onClose();
      }
    };

    const handleFormSubmit = (formData: Record<string, FormInputValue>) => {
      if (onSave) {
        onSave(formData);
      }
    };

    // Memoize content rendering to prevent unnecessary re-renders
    const memoizedContent = useMemo(() => {
      if (content) {
        return (
          <div className='text-text-secondary dark:text-text-tertiary whitespace-pre-line max-h-[60vh] overflow-y-auto leading-relaxed scroll-y-hidden'>
            {content}
          </div>
        );
      }
      return null;
    }, [content]);

    const sizeClasses = {
      sm: 'max-w-sm w-full mx-4',
      md: 'max-w-md w-full mx-4',
      lg: 'max-w-lg w-full mx-4',
      xl: 'max-w-xl w-full mx-4',
      '2xl': 'max-w-2xl w-full mx-4',
      '3xl': 'max-w-3xl w-full mx-4',
      '4xl': 'max-w-4xl w-full mx-4',
      '5xl': 'max-w-5xl w-full mx-4',
      '6xl': 'max-w-6xl w-full mx-4',
      full: 'max-w-full w-full mx-4',
    };

    if (!isOpen) return null;

    return (
      <>
        {createPortal(
          <>
            <section
              className={`fixed inset-0 z-[100] overflow-y-auto transition-opacity duration-300 ${
                isOpen ? 'opacity-100' : 'opacity-0'
              }`}
              aria-labelledby={title ? `${uniqueModalId}-title` : undefined}
              aria-describedby={`${uniqueModalId}-description`}
              role='dialog'
              aria-modal='true'
              id={uniqueModalId}
            >
              <button
                className={`fixed inset-0  bg-opacity-60 backdrop-blur-md transition-all duration-300 ${
                  isOpen ? 'opacity-100' : 'opacity-0'
                }`}
                onClick={handleBackdropClick}
                aria-hidden='true'
                type='button'
              />

              <main
                className={`flex min-h-full items-center justify-center p-4 ${
                  centered ? '' : 'pt-16'
                }`}
              >
                <div
                  // cornerRadius={20}
                  // cornerSmoothing={1}
                  // ref={modalRef}
                  className={`relative w-full rounded-2xl ${
                    sizeClasses[size]
                  } ${transparent ? 'bg-transparent' : 'dark:bg-primary-dark-light'} ${transparent ? '' : 'shadow-2xl'} ${transparent ? 'border-transparent' : 'border-primary-border dark:border-primary-dark-light'} transform transition-all duration-300 ease-out ${
                    isOpen
                      ? 'scale-100 opacity-100 translate-y-0'
                      : 'scale-95 opacity-0 translate-y-4'
                  } ${className}`}
                  style={transparent ? { background: 'transparent', border: 'none' } : {}}
                  tabIndex={-1}
                  role='document'
                >
                  {(title || showCloseIcon) && (
                    <header
                      className={`flex items-center justify-between p-6 ${transparent ? 'border-transparent' : 'border-b border-primary-border dark:border-primary-dark-light'} ${transparent ? 'bg-transparent' : 'bg-white dark:bg-primary-dark'} rounded-t-xl`}
                      style={
                        transparent ? { background: 'transparent', borderColor: 'transparent' } : {}
                      }
                    >
                      {title && (
                        <h2
                          id={`${uniqueModalId}-title`}
                          className='text-lg font-semibold text-text-primary dark:text-white'
                        >
                          {title}
                        </h2>
                      )}
                      {showCloseIcon && (
                        <span
                          onClick={onClose}
                          className='w-8 h-8 rounded-full bg-background-secondary dark:bg-dark-secondary flex justify-center items-center relative transition-colors duration-300 cursor-pointer'
                          aria-label='Close modal'
                        >
                          <ColoredIcon src='icons/crossIcon.svg' alt='Close' className='w-5 h-5' />
                        </span>
                      )}
                    </header>
                  )}
                  <main
                    className={`${
                      showPageC ? 'px-4 py-4' : 'px-6 py-6'
                    } ${transparent ? 'bg-transparent' : 'bg-white dark:bg-primary-dark'} text-text-primary dark:text-white ${bodyClassName}`}
                    style={transparent ? { background: 'transparent' } : {}}
                  >
                    <section
                      id={`${uniqueModalId}-description`}
                      className={showPageC ? '' : 'space-y-4'}
                    >
                      {/* ModalTabs at the top of content */}
                      {showTabs && tabs && tabs.length > 0 && (
                        <div className=''>
                          <ModalTabs
                            tabs={tabs}
                            defaultTab={defaultTab}
                            activeTabIndex={activeTabIndex}
                            onTabChange={onTabChange}
                            className={tabsClassName}
                            containerClassName={tabsContainerClassName}
                            tabListClassName={tabsTabListClassName}
                            tabButtonClassName={tabsTabButtonClassName}
                            activeTabButtonClassName={tabsActiveTabButtonClassName}
                            inactiveTabButtonClassName={tabsInactiveTabButtonClassName}
                            contentClassName={tabsContentClassName}
                            orientation={tabsOrientation}
                            size={tabsSize}
                            allowTabSwitch={tabsAllowTabSwitch}
                            showTabIcons={tabsShowTabIcons}
                            showTabLabels={tabsShowTabLabels}
                            enableAnimations={tabsEnableAnimations}
                            animationDuration={tabsAnimationDuration}
                            ariaLabel={tabsAriaLabel}
                            tabAriaLabel={tabsTabAriaLabel}
                          />
                        </div>
                      )}
                      {bodyContent !== undefined
                        ? bodyContent
                        : children || (
                            <>
                              {showPageC && pageCSections.length > 0 ? (
                                <Page
                                  sections={pageCSections}
                                  sectionWrapperClassName={pageCSectionWrapperClassName}
                                  style={pageCStyle}
                                />
                              ) : showForm && formFields.length > 0 ? (
                                <Form
                                  key={`form-${activeTabIndex || 0}`} // Force re-render when tab changes
                                  inputs={formFields}
                                  onSubmit={handleFormSubmit}
                                  submitLabel={saveButtonLabel}
                                  cancelLabel={cancelButtonLabel}
                                  formId={formId || `${uniqueModalId}-form`}
                                  initialData={formInitialData}
                                  errorMessages={formErrorMessages}
                                  showFormActions={false}
                                  formBackground=''
                                  padding='p-0'
                                  border='none'
                                  gridLayout={
                                    gridLayout || {
                                      gridRows: formFields.length,
                                      gridColumns: 3,
                                      gap: 'gap-4',
                                    }
                                  }
                                />
                              ) : content ? (
                                memoizedContent
                              ) : (
                                <>
                                  {message && (
                                    <p className='text-text-secondary dark:text-text-tertiary'>
                                      {message}
                                    </p>
                                  )}
                                  {warningMessage && (
                                    <p className='text-sm text-text-secondary dark:text-text-tertiary'>
                                      {warningMessage}
                                    </p>
                                  )}
                                </>
                              )}
                            </>
                          )}
                    </section>
                  </main>

                  {(showConfirmButton || (showForm && formFields.length > 0)) && (
                    <footer
                      className={`flex justify-end gap-3 px-6 py-4 ${transparent ? 'border-transparent' : 'border-t border-primary-border dark:border-primary-dark-light'} ${transparent ? 'bg-transparent' : ' dark:bg-primary-dark'} rounded-b-xl`}
                      style={
                        transparent ? { background: 'transparent', borderColor: 'transparent' } : {}
                      }
                    >
                      {showForm && formFields.length > 0 ? (
                        <>
                          <Button
                            label={saveButtonLabel}
                            onClick={() => {
                              // Trigger form submission
                              const formElement = document.getElementById(
                                formId || `${uniqueModalId}-form`
                              ) as HTMLFormElement;
                              if (formElement) {
                                formElement.requestSubmit();
                              }
                            }}
                          />
                        </>
                      ) : (
                        <Button
                          label={confirmButtonLabel}
                          onClick={onConfirm}
                          variant={confirmButtonVariant}
                        />
                      )}
                    </footer>
                  )}
                </div>
              </main>
            </section>
          </>,
          document.body
        )}
      </>
    );
  }
);

export default Modal;
