import { Form } from '@/components/Form';
import type { FormInputConfig } from '@/components/Form/types';
import Button from '@/components/global/Button';
import Search from '@/components/global/Search';
import { useCallback, useMemo } from 'react';

interface Step1Props {
  formData: any;
  errors: Record<string, string>;
  valid?: Record<string, boolean>;
  focus?: Record<string, boolean>;
  handleInputChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => void;
  buildingSearch: string;
  setBuildingSearch: (value: string) => void;
  selectedBuilding: string;
  handleBuildingSelect: (name: string) => void;
  onNext: () => void;
  isAdmin?: boolean;
  navigate?: any;
  idTypeOptions: Array<{ value: string; label: string }>;
  meterOptions: Array<{ name: string; units: string; type: string }>;
  propertyTypes: Array<{ value: string; label: string }>;
}

const Step1: React.FC<Step1Props> = ({
  formData,
  errors,
  valid = {},
  handleInputChange,
  buildingSearch,
  setBuildingSearch,
  selectedBuilding,
  handleBuildingSelect,
  onNext,
  idTypeOptions,
  meterOptions,
  propertyTypes,
}) => {
  // Memoize form input configurations
  const formInputs: FormInputConfig[] = useMemo(
    () => [
      {
        name: 'first_name',
        type: 'text',
        label: 'First Name',
        placeholder: 'Enter first name',
        required: true,
        rightIcon: valid.first_name ? 'icons/checkmark.svg' : undefined,
      },
      {
        name: 'last_name',
        type: 'text',
        label: 'Last Name',
        placeholder: 'Enter last name',
        required: true,
        rightIcon: valid.last_name ? 'icons/checkmark.svg' : undefined,
      },
      {
        name: 'email',
        type: 'email',
        label: 'Email',
        placeholder: 'Enter email address',
        required: true,
        rightIcon: valid.email ? 'icons/checkmark.svg' : undefined,
        validation: {
          pattern: /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/,
          custom: (value: any) => {
            const stringValue = String(value || '');
            if (
              stringValue &&
              !/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(stringValue)
            ) {
              return 'Please enter a valid email address';
            }
            return null;
          },
        },
      },
      {
        name: 'phone',
        type: 'tel',
        label: 'Phone',
        placeholder: 'Enter phone number',
        required: true,
        rightIcon: valid.phone ? 'icons/checkmark.svg' : undefined,
        validation: {
          pattern: /^[\+]?[1-9][\d\s\-\(\)]{7,15}$/,
          custom: (value: any) => {
            const stringValue = String(value || '');
            if (
              stringValue &&
              !/^[\+]?[1-9][\d\s\-\(\)]{7,15}$/.test(stringValue.replace(/\s/g, ''))
            ) {
              return 'Please enter a valid phone number';
            }
            return null;
          },
        },
      },
      {
        name: 'id_type',
        type: 'dropdown',
        label: 'ID Type',
        placeholder: 'Select ID Type',
        required: true,
        options: idTypeOptions,
        rightIcon: valid.id_type ? 'icons/checkmark.svg' : undefined,
      },
      {
        name: 'id_number',
        type: 'text',
        label: 'ID Number',
        placeholder: formData.id_type === 'aadhar' ? 'XXXX XXXX XXXX' : 'ABCDE1234F',
        required: true,
        rightIcon: valid.id_number ? 'icons/checkmark.svg' : undefined,
        validation: {
          minLength: 5,
          custom: (value: any) => {
            const stringValue = String(value || '');
            if (stringValue && stringValue.length < 5) {
              return 'ID number must be at least 5 characters';
            }
            return null;
          },
        },
      },
    ],
    [
      valid.first_name,
      valid.last_name,
      valid.email,
      valid.phone,
      valid.id_type,
      valid.id_number,
      formData.id_type,
    ]
  );

  // No validation functions needed

  // All fields are always enabled - no validation
  const isFieldEnabled = useCallback((_fieldName: string): boolean => {
    return true; // Always enabled
  }, []);

  // Custom handlers for FormInput
  const handleFormInputChange = useCallback(
    (name: string, value: any) => {
      const syntheticEvent = {
        target: { name, value },
      } as React.ChangeEvent<HTMLInputElement | HTMLSelectElement>;
      handleInputChange(syntheticEvent);
    },
    [handleInputChange]
  );

  // Create custom components for inline use
  const hasErrors = Object.keys(errors).some(key => errors[key]);
  const ErrorSummaryComponent = useMemo(
    () =>
      !hasErrors ? null : (
        <div className='bg-danger-lightest border border-danger rounded-lg p-4'>
          <h3 className='text-lg font-medium text-danger mb-2'>Please fix the following errors:</h3>
          <ul className='list-disc list-inside space-y-1'>
            {Object.entries(errors).map(([field, error]) => {
              if (error) {
                const fieldLabels: Record<string, string> = {
                  first_name: 'First Name',
                  last_name: 'Last Name',
                  email: 'Email',
                  phone: 'Phone',
                  id_type: 'ID Type',
                  id_number: 'ID Number',
                  building_name: 'Meter Number',
                  property_type: 'Property Type',
                  move_in_date: 'Move-in Date',
                  account_type: 'Account Type',
                };

                return (
                  <li key={field} className='text-danger text-sm'>
                    <strong>{fieldLabels[field] || field}:</strong> {error}
                  </li>
                );
              }
              return null;
            })}
          </ul>
        </div>
      ),
    [errors, hasErrors]
  );

  const ConsumerInformationComponent = (
    <div className='flex flex-col gap-4'>
      <h2 className='text-xl font-semibold text-neutral-darker'>Consumer Information</h2>
      <Form
        inputs={formInputs}
        initialData={formData}
        errorMessages={errors}
        onSubmit={() => {}}
        onChange={updatedFormData => {
          // Handle form data changes - always update to ensure sync
          Object.entries(updatedFormData).forEach(([key, value]) => {
            handleFormInputChange(key, value);
          });
        }}
        layout='grid'
        gridLayout={{ gridRows: 3, gridColumns: 2 }}
        className='grid grid-cols-1 md:grid-cols-1 gap-4'
        showFormActions={false}
        showErrorsByDefault={false}
      />
    </div>
  );

  const MeterSearchComponent = useMemo(
    () => (
      <div className='space-y-4'>
        <div className='relative'>
          <label className='block text-sm font-medium text-neutral-darker mb-1'>
            Search Meter Number *
          </label>
          <Search
            value={buildingSearch}
            onChange={e => setBuildingSearch(e.target.value)}
            placeholder='Search for your meter number...'
            disabled={!isFieldEnabled('building')}
            error={errors.building_name || null}
            name='building_name'
            className={!isFieldEnabled('building') ? 'opacity-50 cursor-not-allowed' : ''}
          />
        </div>

        {/* Meter Options */}
        <div className='space-y-2 max-h-40 overflow-y-auto text-neutral-darker'>
          {meterOptions
            .filter(
              m =>
                m.name.toLowerCase().includes(buildingSearch.toLowerCase()) ||
                m.units.includes(buildingSearch)
            )
            .map(m => (
              <div
                key={m.name}
                onClick={() => isFieldEnabled('building') && handleBuildingSelect(m.name)}
                className={`p-4 border rounded-lg cursor-pointer transition-all bg-primary-lightest ${
                  selectedBuilding === m.name
                    ? 'border-primary bg-primary-lightest'
                    : 'border-primary-border'
                } ${!isFieldEnabled('building') ? 'cursor-not-allowed' : ''}`}
              >
                <div className='flex justify-between items-center'>
                  <div>
                    <div className='font-medium text-neutral-darker'>{m.name}</div>
                    <div className='text-sm text-neutral-darker'>Meter Number: {m.units}</div>
                  </div>
                  <div
                    className={`px-2 py-1 rounded-full text-xs font-medium ${
                      selectedBuilding === m.name
                        ? 'bg-primary text-white'
                        : m.type === 'Active'
                          ? 'bg-positive text-white'
                          : 'bg-neutral text-neutral-darker'
                    }`}
                  >
                    {selectedBuilding === m.name ? 'Assigned' : m.type}
                  </div>
                </div>
              </div>
            ))}
        </div>
      </div>
    ),
    [
      buildingSearch,
      isFieldEnabled,
      errors.building_name,
      valid.building_name,
      selectedBuilding,
      handleBuildingSelect,
    ]
  );

  const PropertyDetailsComponent = (
    <div className='flex flex-col gap-4'>
      <h2 className='text-xl font-semibold text-neutral-darker'>Property Details</h2>
      <Form
        inputs={[
          {
            name: 'property_type',
            type: 'dropdown',
            label: 'Property Type',
            placeholder: 'Select Property Type',
            required: true,
            options: propertyTypes,
            rightIcon: valid.property_type ? 'icons/checkmark.svg' : undefined,
          },
        ]}
        className='border-none p-0'
        layout='horizontal'
        gridLayout={{ gridRows: 1, gridColumns: 1 }}
        initialData={formData}
        errorMessages={errors}
        onSubmit={() => {}}
        padding='p-0'
        showErrorsByDefault={false}
        onChange={updatedFormData => {
          Object.entries(updatedFormData).forEach(([key, value]) => {
            handleFormInputChange(key, value);
          });
        }}
      />
    </div>
  );

  const MoveInDateComponent = (
    <div className='relative'>
      <Form
        inputs={[
          {
            name: 'move_in_date',
            type: 'calendar',
            label: 'Move-in Date',
            placeholder: 'Enter move-in date',
            required: true,
          },
          {
            name: 'account_type',
            type: 'dropdown',
            label: 'Account Type',
            placeholder: 'Select account type',
            required: true,
            options: [
              {
                value: 'residential',
                label: 'Residential',
              },
              {
                value: 'commercial',
                label: 'Commercial',
              },
              {
                value: 'industrial',
                label: 'Industrial',
              },
            ],
            rightIcon: valid.account_type ? 'icons/checkmark.svg' : undefined,
          },
        ]}
        initialData={formData}
        errorMessages={errors}
        padding='p-0'
        onSubmit={() => {}}
        showErrorsByDefault={false}
        onChange={updatedFormData => {
          Object.entries(updatedFormData).forEach(([key, value]) => {
            handleFormInputChange(key, value);
          });
        }}
        layout='horizontal'
        gridLayout={{ gridRows: 1, gridColumns: 2 }}
        className='border-none'
        showFormActions={false}
      />
    </div>
  );

  const ActionsComponent = useMemo(
    () => (
      <div className='flex justify-end gap-4'>
        <Button onClick={onNext} variant='primary' label='Next' />
      </div>
    ),
    [onNext]
  );

  return (
    <div className='bg-white rounded-2xl shadow-sm border border-primary-border p-6 md:px-8 md:py-6 space-y-8'>
      {ErrorSummaryComponent}
      {ConsumerInformationComponent}
      <div className='flex flex-col gap-4'>
        <h2 className='text-xl font-semibold text-neutral-darker flex flex-col gap-4 p-4 border border-primary-border rounded-3xl'>
          Asset/Property Details
          {MeterSearchComponent}
        </h2>
      </div>
      {PropertyDetailsComponent}
      {MoveInDateComponent}
      {ActionsComponent}
    </div>
  );
};

export default Step1;
