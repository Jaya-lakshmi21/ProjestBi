import React, { useEffect, useRef, useState, useMemo } from 'react';
import axios from 'axios';
import FormInput from '@components/Form/FormInput';
import Dropdown from '@components/global/Dropdown';
import Button from '@components/global/Button';
import type { FormInputValue, FormInputConfig } from '@components/Form/types';
import { validateApplicationSetup } from '@pages/Apps_module/utils';
import RemarksPanel from '@pages/Apps_module/components/RemarksPanel';

interface ApplicationSetupProps {
  formData: any;
  errors: Record<string, string>;
  onInputChange: (e: React.ChangeEvent<any> | { target: { name: string; value: any } }) => void;
  onArrayChange: (name: string, value: any) => void;
  onNext: (e: React.FormEvent<HTMLFormElement>) => void;
  currentStep?: number;
  onBack?: () => void;
  onExcelFileChange?: (file: File | null) => void;
  excelFile?: File | null;
}

const ApplicationSetup: React.FC<ApplicationSetupProps> = ({
  formData,
  errors,
  onInputChange,
  onArrayChange,
  onNext,
  currentStep = 1,
  onBack,
  onExcelFileChange,
  excelFile: propExcelFile,
}) => {
  const fileInputRefs = useRef<{ [key: string]: HTMLInputElement | null }>({});
  const [hasSubmitted, setHasSubmitted] = useState(false);
  const [isGettingLocation, setIsGettingLocation] = useState(false);
  const [locationLocked, setLocationLocked] = useState(false);
  const [uploadMessage, setUploadMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const excelFileInputRef = useRef<HTMLInputElement | null>(null);
  const excelFile = propExcelFile;

  // Dynamic location data states - keep API but filter to only India
  const [countryOptions, setCountryOptions] = useState<{ value: string; label: string }[]>([]);

  // Unified loading state and debounce ref for location lookups
  const locationDebounceRef = useRef<NodeJS.Timeout | null>(null);

  // Fetch countries on mount but filter to only India
  useEffect(() => {
    axios
      .get('https://countriesnow.space/api/v0.1/countries/positions')
      .then((res: any) => {
        if (res.data && res.data.data) {
          // Filter to only show India
          const indiaOnly = res.data.data
            .filter((c: any) => c.name === 'India')
            .map((c: any) => ({ value: c.name, label: c.name }));
          setCountryOptions(indiaOnly);
        }
      })
      .catch(() => setCountryOptions([{ value: 'India', label: 'India' }]));
  }, []);

  // Fetch all project configuration including categories from single API
  useEffect(() => {
    const fetchProjectConfig = async () => {
      setIsLoadingProjectConfig(true);
      try {
        const apiUrl = `${import.meta.env.VITE_API_BASE_URL}/apps/project-config/all`;
        console.log(apiUrl);
        const response = await fetch(apiUrl);

        if (response.ok) {
          const result = await response.json();

          if (result.success && result.data) {
            const config = result.data;

            // Transform backend data to frontend format for each dropdown
            const categories =
              config.applicationCategories ||
              config.categories ||
              config.applicationCategory ||
              config.category;

            if (categories && Array.isArray(categories) && categories.length > 0) {
              const transformedCategories = categories.map((category: any) => ({
                value: category.id?.toString() || category.toLowerCase().replace(/\s+/g, '-'),
                label: category.name || category,
              }));
              setApplicationCategoryOptions(transformedCategories);
            }

            if (
              config.projectType &&
              Array.isArray(config.projectType) &&
              config.projectType.length > 0
            ) {
              setProjectTypeOptions(
                config.projectType.map((option: string) => ({
                  value: option.toLowerCase().replace(/\s+/g, '-'),
                  label: option,
                }))
              );
            }

            if (
              config.ownershipType &&
              Array.isArray(config.ownershipType) &&
              config.ownershipType.length > 0
            ) {
              setOwnershipTypeOptions(
                config.ownershipType.map((option: string) => ({
                  value: option.toLowerCase().replace(/\s+/g, '-'),
                  label: option,
                }))
              );
            }

            if (
              config.meteringType &&
              Array.isArray(config.meteringType) &&
              config.meteringType.length > 0
            ) {
              setMeteringTypeOptions(
                config.meteringType.map((option: string) => ({
                  value: option.toLowerCase().replace(/\s+/g, '-'),
                  label: option,
                }))
              );
            }

            if (
              config.tariffPlans &&
              Array.isArray(config.tariffPlans) &&
              config.tariffPlans.length > 0
            ) {
              setTariffPlanOptions(
                config.tariffPlans.map((option: string) => ({
                  value: option.toLowerCase().replace(/\s+/g, '-'),
                  label: option,
                }))
              );
            }

            if (
              config.billingMode &&
              Array.isArray(config.billingMode) &&
              config.billingMode.length > 0
            ) {
              setBillingModeOptions(
                config.billingMode.map((option: string) => ({
                  value: option.toLowerCase().replace(/\s+/g, '-'),
                  label: option,
                }))
              );
            }
          }
        }
      } catch (error) {
      } finally {
        setIsLoadingProjectConfig(false);
      }
    };

    fetchProjectConfig();
  }, []);

  // Set India as the default country on component mount
  useEffect(() => {
    if (!formData.country) {
      onInputChange({ target: { name: 'country', value: 'India' } });
    }
  }, []);

  // Get user's current location
  const getCurrentLocation = () => {
    setIsGettingLocation(true);
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        position => {
          const { latitude, longitude } = position.coords;

          // Use reverse geocoding to get address details
          fetch(
            `https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}&addressdetails=1`
          )
            .then(response => response.json())
            .then(data => {
              if (data.address) {
                const address = data.address;

                // Check if location is in India
                if (address.country !== 'India') {
                  alert(
                    'Location detected is not in India. Please select an Indian city manually.'
                  );
                  setIsGettingLocation(false);
                  return;
                }

                // Update form with location data
                onInputChange({ target: { name: 'addressLine', value: data.display_name || '' } });

                // Always set country to India
                onInputChange({ target: { name: 'country', value: 'India' } });

                if (address.state) {
                  onInputChange({ target: { name: 'state', value: address.state } });
                }

                if (address.city || address.town || address.village) {
                  onInputChange({
                    target: {
                      name: 'city',
                      value: address.city || address.town || address.village,
                    },
                  });
                }
                setLocationLocked(true);
              }
            })
            .catch(() => {
              alert('Could not get location details. Please fill in manually.');
            })
            .finally(() => {
              setIsGettingLocation(false);
            });
        },
        () => {
          alert('Could not get your location. Please fill in manually.');
          setIsGettingLocation(false);
        }
      );
    } else {
      alert('Geolocation is not supported by this browser. Please fill in manually.');
      setIsGettingLocation(false);
    }
  };

  // Auto-generate subdomain from app name
  const prevAppNameRef = useRef<string>('');
  const isInitialMount = useRef(true);

  useEffect(() => {
    // Skip on initial mount to avoid setting subdomain when component first loads
    if (isInitialMount.current) {
      isInitialMount.current = false;
      prevAppNameRef.current = formData.appName || '';
      return;
    }

    // Only update if app name has actually changed and is different from previous
    if (formData.appName && formData.appName !== prevAppNameRef.current) {
      const generated = formData.appName
        .toLowerCase()
        .replace(/[^a-z0-9]/g, '-')
        .replace(/-+/g, '-')
        .replace(/^-|-$/g, '');
      const fullUrl = `https://www.${generated}.bestinfra.app`;
      onInputChange({ target: { name: 'subdomain', value: fullUrl } });
    } else {
      onInputChange({ target: { name: 'subdomain', value: '' } });
    }
  }, [formData.appName]);

  // Fetch state from Indian city with validation
  const fetchStateFromIndianCity = async (city: string) => {
    if (!city) return;
    try {
      const response = await fetch(
        `https://nominatim.openstreetmap.org/search?city=${encodeURIComponent(city)}&country=India&format=json&addressdetails=1&limit=1`
      );
      const data = await response.json();
      if (data && data.length > 0 && data[0].address) {
        const address = data[0].address;
        // Verify it's actually in India
        if (address.country === 'India' && address.state) {
          onInputChange({ target: { name: 'state', value: address.state } });
          // Always ensure country is set to India
          onInputChange({ target: { name: 'country', value: 'India' } });
        } else {
          // If city is not found in India, show error
          onInputChange({ target: { name: 'city', value: '' } });
          alert('Please enter a valid Indian city.');
        }
      } else {
        // If no results found, it might not be an Indian city
        onInputChange({ target: { name: 'city', value: '' } });
        alert('Please enter a valid Indian city.');
      }
    } catch {
      // Handle error silently
    }
  };

  const handleFormInputChange = (name: string, value: FormInputValue) => {
    onInputChange({ target: { name, value } } as any);
    if (hasSubmitted) setHasSubmitted(false);

    // Debounced location lookups for Indian cities only
    if (locationDebounceRef.current) clearTimeout(locationDebounceRef.current);
    if (name === 'city' && typeof value === 'string' && value.trim() !== '') {
      locationDebounceRef.current = setTimeout(() => {
        fetchStateFromIndianCity(value.trim());
      }, 500);
    }

    // Always ensure country is set to India
    if (name === 'country' && value !== 'India') {
      onInputChange({ target: { name: 'country', value: 'India' } });
    }
  };

  const handleFormInputBlur = (name: string, value: FormInputValue, _config: FormInputConfig) => {
    // Provide real-time validation feedback for app name
    if (name === 'appName' && value && typeof value === 'string' && value.trim()) {
      // The validation will be handled by the useMemo hook below
      // This ensures immediate feedback when user leaves the field
    }
  };

  // Validate form data and generate remarks
  const {
    isValid,
    errors: validationErrors,
    remarks,
  } = useMemo(() => {
    return validateApplicationSetup(formData);
  }, [
    formData.appName,
    formData.subdomain,
    formData.addressLine,
    formData.country,
    formData.state,
    formData.city,
    formData.applicationCategory,
    formData.projectType,
    formData.ownershipType,
    formData.tariffPlans,
    formData.billingMode,
    formData.meteringType,
  ]);

  // Only show validation errors if form has been submitted
  const allErrors = hasSubmitted ? { ...errors, ...validationErrors } : errors;

  // Dropdown options state variables
  const [applicationCategoryOptions, setApplicationCategoryOptions] = useState<
    { value: string; label: string }[]
  >([]);
  const [projectTypeOptions, setProjectTypeOptions] = useState<{ value: string; label: string }[]>(
    []
  );
  const [ownershipTypeOptions, setOwnershipTypeOptions] = useState<
    { value: string; label: string }[]
  >([]);
  const [meteringTypeOptions, setMeteringTypeOptions] = useState<
    { value: string; label: string }[]
  >([]);
  const [tariffPlanOptions, setTariffPlanOptions] = useState<{ value: string; label: string }[]>(
    []
  );
  const [billingModeOptions, setBillingModeOptions] = useState<{ value: string; label: string }[]>(
    []
  );
  const [isLoadingProjectConfig, setIsLoadingProjectConfig] = useState(false);

  // Unified Dropdown handler
  const handleDropdownChange = (e: { target: { name: string; value: string | string[] } }) => {
    // Clear submitted state when user starts editing
    if (hasSubmitted) {
      setHasSubmitted(false);
    }

    // Multi-select fields
    if (
      e.target.name === 'applicationCategory' ||
      e.target.name === 'tariffPlans' ||
      e.target.name === 'meteringType'
    ) {
      onArrayChange(e.target.name, e.target.value);
    } else {
      onInputChange(e);
    }
  };

  // Handle Excel file selection (store for later upload during app creation)
  const handleExcelFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    // Validate file type
    const allowedTypes = [
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'application/vnd.ms-excel',
    ];
    const allowedExtensions = ['.xlsx', '.xls'];
    const fileExtension = file.name.toLowerCase().substring(file.name.lastIndexOf('.'));

    if (!allowedTypes.includes(file.type) && !allowedExtensions.includes(fileExtension)) {
      setUploadMessage({
        type: 'error',
        text: 'Invalid file type. Please upload an Excel file (.xlsx or .xls)',
      });
      return;
    }

    // Store the file - it will be uploaded when app is created
    if (onExcelFileChange) {
      onExcelFileChange(file);
    }
    setUploadMessage({
      type: 'success',
      text: `Excel file "${file.name}" selected. It will be processed when you create the app.`,
    });
  };

  // Clear upload message after 5 seconds
  useEffect(() => {
    if (uploadMessage) {
      const timer = setTimeout(() => {
        setUploadMessage(null);
      }, 5000);
      return () => clearTimeout(timer);
    }
  }, [uploadMessage]);

  return (
    <div className='mx-auto'>
      <div className='bg-white rounded-xl border border-primary-border p-4 grid grid-cols-1 lg:grid-cols-4 gap-4'>
        <div className='col-span-1 lg:col-span-3 p-4 flex flex-col gap-4'>
          <div className=''>
            <h2 className='text-base font-semibold text-primary'>Application Setup</h2>
            <p className='text-base text-neutral mt-2'>
              Configure your application's basic information, location details, project
              specifications, and billing preferences to get started.
            </p>
          </div>

          <form
            className='flex flex-col gap-4'
            onSubmit={e => {
              e.preventDefault();
              setHasSubmitted(true);

              // Only proceed if validation passes
              if (isValid) {
                onNext(e);
              }
            }}
            action='#'
            method='post'
            noValidate
          >
            {/* Application Information Section */}
            <div className='p-4 border border-primary-border rounded-xl'>
              <div className='mb-4'>
                <h3 className='text-sm font-semibold text-primary'>Application Information</h3>
              </div>

              <div className='grid grid-cols-1 lg:grid-cols-2 gap-4'>
                <div>
                  <FormInput
                    input={{
                      name: 'appName',
                      type: 'text',
                      label: '',
                      placeholder: 'Enter your Application Name',
                      required: true,
                    }}
                    value={formData.appName}
                    error={allErrors.appName}
                    showError={!!allErrors.appName}
                    disabled={false}
                    onInputChange={handleFormInputChange}
                    onInputBlur={handleFormInputBlur}
                    fileInputRefs={fileInputRefs}
                  />
                </div>

                <div>
                  <FormInput
                    input={{
                      name: 'subdomain',
                      type: 'text',
                      label: '',
                      placeholder: 'Enter Sub Domain',
                      required: true,
                    }}
                    value={formData.subdomain}
                    error={allErrors.subdomain}
                    showError={!!allErrors.subdomain}
                    disabled={false}
                    onInputChange={handleFormInputChange}
                    onInputBlur={handleFormInputBlur}
                    fileInputRefs={fileInputRefs}
                  />
                </div>
              </div>
            </div>

            {/* Location Information Section */}
            <div className='p-4 border border-primary-border rounded-xl'>
              <div className='flex items-start justify-between mb-4'>
                <h3 className='text-sm font-semibold text-primary'>Location Information</h3>
                <button
                  type='button'
                  onClick={getCurrentLocation}
                  disabled={isGettingLocation}
                  className='flex items-center gap-2 text-sm font-semibold text-primary rounded-full disabled:opacity-50 disabled:cursor-not-allowed'
                >
                  {isGettingLocation ? (
                    <svg className='w-4 h-4 animate-spin' fill='none' viewBox='0 0 24 24'>
                      <circle
                        className='opacity-25'
                        cx='12'
                        cy='12'
                        r='10'
                        stroke='currentColor'
                        strokeWidth='4'
                      ></circle>
                      <path
                        className='opacity-75'
                        fill='currentColor'
                        d='M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z'
                      ></path>
                    </svg>
                  ) : (
                    <svg className='w-4 h-4' fill='none' stroke='currentColor' viewBox='0 0 24 24'>
                      <path
                        strokeLinecap='round'
                        strokeLinejoin='round'
                        strokeWidth={2}
                        d='M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z'
                      />
                      <path
                        strokeLinecap='round'
                        strokeLinejoin='round'
                        strokeWidth={2}
                        d='M15 11a3 3 0 11-6 0 3 3 0 016 0z'
                      />
                    </svg>
                  )}
                  {isGettingLocation ? 'Getting Location...' : 'Get Location'}
                </button>
              </div>

              <div className='grid grid-cols-2 gap-4'>
                <div>
                  <FormInput
                    input={{
                      name: 'addressLine',
                      type: 'text',
                      label: '',
                      placeholder: 'Enter Address Line',
                      required: true,
                    }}
                    value={formData.addressLine}
                    error={allErrors.addressLine}
                    showError={!!allErrors.addressLine}
                    disabled={locationLocked}
                    onInputChange={handleFormInputChange}
                    onInputBlur={handleFormInputBlur}
                    fileInputRefs={fileInputRefs}
                  />
                </div>
                <div>
                  <FormInput
                    input={{
                      name: 'city',
                      type: 'text',
                      label: '',
                      placeholder: 'Enter Indian City',
                      required: true,
                    }}
                    value={formData.city}
                    error={allErrors.city}
                    showError={!!allErrors.city}
                    disabled={locationLocked}
                    onInputChange={handleFormInputChange}
                    onInputBlur={handleFormInputBlur}
                    fileInputRefs={fileInputRefs}
                  />
                </div>
              </div>

              <div className='grid grid-cols-1 md:grid-cols-2 gap-4 mt-4'>
                <div>
                  <FormInput
                    input={{
                      name: 'state',
                      type: 'text',
                      label: '',
                      placeholder: 'Enter State/Province',
                      required: true,
                    }}
                    value={formData.state}
                    error={allErrors.state}
                    showError={!!allErrors.state}
                    disabled={locationLocked}
                    onInputChange={handleFormInputChange}
                    onInputBlur={handleFormInputBlur}
                    fileInputRefs={fileInputRefs}
                  />
                </div>
                <div>
                  <Dropdown
                    name='country'
                    value={formData.country}
                    onChange={handleDropdownChange}
                    options={countryOptions}
                    placeholder='Select Country'
                    error={allErrors.country}
                    disabled={true}
                  />
                </div>
              </div>
            </div>

            {/* Project Configuration Section */}
            <div className='p-4 border border-primary-border rounded-xl'>
              <div className='mb-4'>
                <h3 className='text-sm font-semibold text-primary'>Project Configuration</h3>
              </div>

              <div className='grid grid-cols-1 lg:grid-cols-2 gap-4'>
                <div>
                  <Dropdown
                    name='applicationCategory'
                    value={formData.applicationCategory}
                    onChange={handleDropdownChange}
                    options={applicationCategoryOptions}
                    placeholder={
                      isLoadingProjectConfig ? 'Loading...' : 'Select Application Category'
                    }
                    isMultiSelect={true}
                    error={allErrors.applicationCategory}
                  />
                </div>
                <div>
                  <Dropdown
                    name='projectType'
                    value={formData.projectType}
                    onChange={handleDropdownChange}
                    options={projectTypeOptions}
                    placeholder={isLoadingProjectConfig ? 'Loading...' : 'Select Project Type'}
                    error={allErrors.projectType}
                  />
                </div>
              </div>

              <div className='grid grid-cols-1 lg:grid-cols-2 gap-4 mt-4'>
                <div>
                  <Dropdown
                    name='ownershipType'
                    value={formData.ownershipType}
                    onChange={handleDropdownChange}
                    options={ownershipTypeOptions}
                    placeholder={isLoadingProjectConfig ? 'Loading...' : 'Select Ownership Type'}
                    error={allErrors.ownershipType}
                  />
                </div>
                <div>
                  <Dropdown
                    name='meteringType'
                    value={formData.meteringType}
                    onChange={handleDropdownChange}
                    options={meteringTypeOptions}
                    placeholder={isLoadingProjectConfig ? 'Loading...' : 'Select Metering Type'}
                    isMultiSelect={true}
                    error={allErrors.meteringType}
                  />
                </div>
              </div>

              <div className='grid grid-cols-1 lg:grid-cols-2 gap-4 mt-4'>
                <div>
                  <Dropdown
                    name='tariffPlans'
                    value={formData.tariffPlans}
                    onChange={handleDropdownChange}
                    options={tariffPlanOptions}
                    placeholder={isLoadingProjectConfig ? 'Loading...' : 'Select Tariff Plans'}
                    isMultiSelect={true}
                    error={allErrors.tariffPlans}
                  />
                </div>
                <div>
                  <Dropdown
                    name='billingMode'
                    value={formData.billingMode}
                    onChange={handleDropdownChange}
                    options={billingModeOptions}
                    placeholder={isLoadingProjectConfig ? 'Loading...' : 'Select Billing Mode'}
                    error={allErrors.billingMode}
                  />
                </div>
              </div>
            </div>

            {/* Database Location Data Section */}
            <div className='p-4 border border-primary-border rounded-xl'>
              <div className='mb-4'>
                <h3 className='text-sm font-semibold text-primary'>Database Location Data</h3>
                <p className='text-xs text-neutral mt-1'>
                  Upload Excel file to populate location_types and locations database tables
                </p>
              </div>

              <div className='flex flex-col gap-3'>
                <div className='flex items-center gap-3'>
                  <button
                    type='button'
                    onClick={() => excelFileInputRef.current?.click()}
                    className='flex items-center gap-2 text-sm font-semibold text-primary rounded-lg px-4 py-2 border border-primary-border hover:bg-primary-light bg-white'
                  >
                    <svg className='w-4 h-4' fill='none' stroke='currentColor' viewBox='0 0 24 24'>
                      <path
                        strokeLinecap='round'
                        strokeLinejoin='round'
                        strokeWidth={2}
                        d='M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12'
                      />
                    </svg>
                    <span>{excelFile ? `Selected: ${excelFile.name}` : 'Select Locations Excel'}</span>
                  </button>
                  <input
                    ref={excelFileInputRef}
                    type='file'
                    accept='.xlsx,.xls'
                    onChange={handleExcelFileSelect}
                    className='hidden'
                  />
                  <span className='text-xs text-neutral'>
                    Supports .xlsx and .xls files
                  </span>
                </div>

                {/* Upload message */}
                {uploadMessage && (
                  <div
                    className={`p-3 rounded-lg text-sm ${
                      uploadMessage.type === 'success'
                        ? 'bg-green-50 text-green-800 border border-green-200'
                        : 'bg-red-50 text-red-800 border border-red-200'
                    }`}
                  >
                    {uploadMessage.text}
                  </div>
                )}

                <div className='text-xs text-neutral mt-2'>
                  <p className='font-semibold mb-1'>Excel Format:</p>
                  <ul className='list-disc list-inside space-y-1 ml-2'>
                    <li><strong>Location Types Sheet:</strong> name, level (required), description, isActive</li>
                    <li><strong>Locations Sheet:</strong> name, code (required), locationType (required), parentCode, latitude, longitude, address, pincode</li>
                  </ul>
                </div>
              </div>
            </div>

            {/* Submit Button */}
            <div className='flex justify-between items-center'>
              {currentStep > 1 && (
                <Button label='Previous' type='button' variant='secondary' onClick={onBack} />
              )}
              <div className='ml-auto'>
                <Button label='Next' type='submit' variant='primary' />
              </div>
            </div>
          </form>
        </div>
        <RemarksPanel
          hasSubmitted={hasSubmitted}
          isValid={isValid}
          validationErrors={validationErrors}
          remarks={remarks}
        />
      </div>
    </div>
  );
};

export default ApplicationSetup;
