import { CheckboxInput } from '@components/Form';
import Form from '@components/Form/Form';
import type { FormInputConfig } from '@components/Form/types';
import Button from '@components/global/Button';
import DynamicIcon from '@components/global/DynamicIcon';
import Modal from '@components/global/Modal';
import Toggle from '@components/global/Toggle';
import { useEffect } from 'react';

interface SharedConsumer {
  first_name: string;
  last_name: string;
  email: string;
  phone: string;
  id_number: string;
  id_type: string;
  [key: string]: string;
}

interface UtilityOption {
  key: string;
  label: string;
  desc: string;
  icon: string;
  confirmed?: boolean;
}

interface Step2Props {
  selectedUtilities: string[];
  handleUtilityToggle: (key: string) => void;
  sharedMeter: boolean;
  setSharedMeter: (value: boolean) => void;
  gps: string;
  handleGetLocation: () => void;
  accountNumber: string;
  onNext: () => void;
  onBack: () => void;
  utilityOptions: UtilityOption[];
  customUtilities: UtilityOption[];
  sharedConsumers: SharedConsumer[];
  sharedConsumerErrors: any[];
  showAddModal: boolean;
  setShowAddModal: (value: boolean) => void;
  newUtility: { label: string; desc: string; icon: string };
  addSharedConsumer: () => void;
  removeSharedConsumer: (index: number) => void;
  updateSharedConsumer: (index: number, formData: any) => void;
  handleAddUtility: () => void;
  handleRemoveCustomUtility: (key: string) => void;
  handleUtilityModalChange: (formData: any) => void;
  idTypeOptions: Array<{ value: string; label: string }>;
}

const Step2: React.FC<Step2Props> = ({
  selectedUtilities,
  handleUtilityToggle,
  sharedMeter,
  setSharedMeter,
  gps,
  handleGetLocation,
  accountNumber: _accountNumber,
  onNext,
  onBack,
  utilityOptions,
  customUtilities,
  sharedConsumers,
  sharedConsumerErrors,
  showAddModal,
  setShowAddModal,
  newUtility,
  addSharedConsumer,
  removeSharedConsumer,
  updateSharedConsumer,
  handleAddUtility,
  handleRemoveCustomUtility,
  handleUtilityModalChange,
  idTypeOptions,
}) => {
  useEffect(() => {
    if (!selectedUtilities.includes('electric')) {
      handleUtilityToggle('electric');
    }
  }, []);

  // Form configuration for shared consumer
  const sharedConsumerFormConfig: FormInputConfig[] = [
    {
      name: 'first_name',
      type: 'text',
      label: 'First Name',
      placeholder: 'First Name',
      required: true,
      col: 1,
      row: 1,
    },
    {
      name: 'last_name',
      type: 'text',
      label: 'Last Name',
      placeholder: 'Last Name',
      required: true,
      col: 2,
      row: 1,
    },
    {
      name: 'email',
      type: 'email',
      label: 'Email',
      placeholder: 'Email',
      required: true,
      col: 1,
      row: 2,
    },
    {
      name: 'phone',
      type: 'tel',
      label: 'Phone',
      placeholder: 'Phone',
      required: true,
      col: 2,
      row: 2,
    },
    {
      name: 'id_number',
      type: 'text',
      label: 'ID Number',
      placeholder: 'ID Number',
      required: true,
      col: 1,
      row: 3,
    },
    {
      name: 'id_type',
      type: 'select',
      label: 'ID Type',
      placeholder: 'Select ID Type',
      required: true,
      options: idTypeOptions,
      col: 2,
      row: 3,
    },
  ];

  const allUtilities = [...utilityOptions, ...customUtilities];

  return (
    <div className='bg-white rounded-2xl shadow-sm border border-primary-border p-6 md:p-8 flex flex-col gap-4 '>
      {/* Header */}
      <div className='flex items-center justify-between'>
        <h2 className='text-xl font-semibold text-neutral-darker'>Meter & Location Setup</h2>
        {customUtilities.length < 3 && (
          <span
            onClick={() => setShowAddModal(true)}
            className='cursor-pointer bg-primary-lightest rounded-full p-3 border-1 border-primary-border'
          >
            <img src='icons/plus.svg' alt='Add' className='w-4 h-4' />
          </span>
        )}
      </div>

      {/* Utility Selection */}
      <div className='m-0 flex flex-col gap-2'>
        <label className='block text-sm font-medium text-neutral-darker'>Utility Selection</label>
        <div className='grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4'>
          {allUtilities.map(opt => (
            <div
              key={opt.key}
              className={`relative cursor-pointer transition-all duration-200 border-2 rounded-2xl p-4 ${
                selectedUtilities.includes(opt.key)
                  ? 'border-secondary  bg-white  cursor-default  '
                  : ' border-primary-border bg-primary-lightest  '
              }`}
              onClick={() => handleUtilityToggle(opt.key)}
            >
              {/* Remove button for custom utilities */}
              {opt.key.startsWith('custom_') && (
                <button
                  className='absolute top-2 right-2 w-6 h-6 bg-danger text-white rounded-full flex items-center justify-center hover:bg-danger-alt transition-colors z-10'
                  onClick={(e: React.MouseEvent) => {
                    e.stopPropagation();
                    handleRemoveCustomUtility(opt.key);
                  }}
                >
                  <img src='icons/close.svg' alt='Remove' className='w-3 h-3' />
                </button>
              )}

              {/* Checkbox */}
              <div className='absolute top-3 left-3'>
                <CheckboxInput
                  id={`utility-${opt.key}`}
                  name={`utility-${opt.key}`}
                  value={selectedUtilities.includes(opt.key)}
                  onChange={e => {
                    e.stopPropagation();
                    handleUtilityToggle(opt.key);
                  }}
                  label=''
                  className=''
                />
              </div>

              {/* Icon */}
              <div className='flex justify-center mb-3 mt-2'>
                <div
                  className={`w-8 h-8 rounded-lg flex items-center justify-center ${
                    selectedUtilities.includes(opt.key)
                      ? '' // Light background when selected
                      : '' // Secondary background when unselected
                  }`}
                >
                  <DynamicIcon
                    src={opt.icon}
                    color={
                      selectedUtilities.includes(opt.key)
                        ? 'secondary' // Primary color when selected
                        : 'neutral' // Neutral color when unselected
                    }
                    className='w-6 h-6'
                    alt={opt.label}
                    fallbackToMask={true}
                  />
                </div>
              </div>

              {/* Content */}
              <div className='text-center'>
                <h3 className='font-semibold text-neutral-darker'>{opt.label}</h3>
                <p className='text-xs text-secondary'>{opt.desc}</p>
              </div>

              {/* Selected indicator */}
              {selectedUtilities.includes(opt.key) && (
                <div className='absolute top-3 right-3'>
                  <img src='icons/checkmark.svg' alt='Selected' className='w-4 h-4 text-primary' />
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      <div className='flex flex-col gap-4'>
        {/* GPS Location */}
        <div className='m-0 flex flex-col gap-2'>
          <label className='block text-sm font-medium text-neutral-darker'>GPS Location</label>
          <div className='flex space-x-2'>
            <input
              type='text'
              value={gps}
              onChange={() => {}}
              placeholder='Enter GPS coordinates or click Get Location'
              className='flex-1 px-3 py-2 border border-primary-border rounded-md bg-white text-neutral-darker focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent'
              readOnly
            />
            <Button label='Get Location' onClick={handleGetLocation} variant='outline' />
          </div>
        </div>

        {/* Shared Meter Toggle */}
        <div className='flex items-center justify-between p-4 bg-background-secondary rounded-lg'>
          <div>
            <h3 className='text-lg font-medium text-neutral-darker'>Shared Meter</h3>
            <p className='text-sm text-secondary'>
              Enable if this meter is shared with other consumers
            </p>
          </div>
          <div className='flex items-center space-x-3'>
            <Toggle checked={sharedMeter} onChange={setSharedMeter} />

            {sharedMeter && (
              <span
                onClick={addSharedConsumer}
                className='cursor-pointer bg-green-500 hover:bg-green-600 text-white rounded-full p-2 transition-colors'
              >
                <img src='icons/plus.svg' alt='Add' className='w-4 h-4' />
              </span>
            )}
          </div>
        </div>

        {/* Shared Consumers Forms */}
        {sharedMeter && (
          <div className='m-0'>
            <div className='p-4 bg-primary-lightest border border-primary-border rounded-lg'>
              <p className='text-sm text-primary'>
                <strong>Note:</strong> Shared meter billing will be calculated based on unit square
                footage and occupancy. Contact management for specific details.
              </p>
            </div>

            {sharedConsumers.map((consumer, index) => (
              <div key={index} className='bg-white border border-primary-border rounded-lg p-6'>
                <div className='flex items-center justify-between mb-4'>
                  <h3 className='text-lg font-medium text-neutral-darker'>
                    Shared Consumer {index + 1}
                  </h3>
                  {index > 0 && (
                    <Button
                      icon={<img src='icons/close.svg' alt='Remove' className='w-3 h-3' />}
                      onClick={() => removeSharedConsumer(index)}
                      variant='danger'
                      size='small'
                    />
                  )}
                </div>

                <Form
                  inputs={sharedConsumerFormConfig}
                  initialData={consumer}
                  errorMessages={sharedConsumerErrors[index]}
                  gridLayout={{
                    gridRows: 3,
                    gridColumns: 2,
                    gap: 'gap-4',
                  }}
                  showFormActions={false}
                  formBackground=''
                  padding='p-0'
                  border='none'
                  onSubmit={() => {}}
                  onChange={formData => {
                    updateSharedConsumer(index, formData);
                  }}
                />
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Other Charges Section */}
      <div className='flex flex-col gap-2'>
        <h2 className='text-xl font-semibold text-neutral-darker'>Other Chargers</h2>
        <div className='grid grid-cols-1 md:grid-cols-2 gap-4'>
          {/* Maintenance Charges */}
          <div className='bg-white border border-primary-border rounded-lg p-6'>
            <div className='flex items-start space-x-4'>
              <div className='flex-shrink-0'>
                <img
                  src='icons/maintenance.svg'
                  alt='Maintenance'
                  className='w-8 h-8 text-neutral'
                />
              </div>
              <div className='flex-1'>
                <h3 className='text-lg font-semibold text-neutral-darker mb-2'>
                  Maintenance Charges
                </h3>
                <p className='text-sm text-secondary mb-3'>
                  Scheduled maintenance checks to ensure optimal performance
                </p>
                <div className='flex items-center space-x-2'>
                  <span className='inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-success-lightest text-success'>
                    Active
                  </span>
                  <span className='text-sm text-secondary'>Every 3 months</span>
                </div>
              </div>
            </div>
          </div>

          {/* Safety Inspection */}
          <div className='bg-white border border-primary-border rounded-lg p-6'>
            <div className='flex items-start space-x-4'>
              <div className='flex-shrink-0'>
                <img src='icons/inspection.svg' alt='Inspection' className='w-8 h-8 text-neutral' />
              </div>
              <div className='flex-1'>
                <h3 className='text-lg font-semibold text-neutral-darker mb-2'>
                  Safety Inspection
                </h3>
                <p className='text-sm text-secondary mb-3'>
                  Comprehensive safety checks and compliance verification
                </p>
                <div className='flex items-center space-x-2'>
                  <span className='inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-warning-lightest text-warning'>
                    Pending
                  </span>
                  <span className='text-sm text-secondary'>Every 6 months</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Actions */}
      <div className='flex justify-between pt-6'>
        <Button label='Previous' variant='outline' onClick={onBack} />
        <Button label='Next' variant='primary' onClick={onNext} />
      </div>

      {/* Add Utility Modal */}
      <Modal
        isOpen={showAddModal}
        onClose={() => {
          // Reset form when closing
          handleUtilityModalChange({ label: '', desc: '' });
          setShowAddModal(false);
        }}
        title='Add New Utility'
        size='md'
        showForm={true}
        formFields={[
          {
            name: 'label',
            type: 'text',
            label: 'Utility Name',
            placeholder: 'Enter utility name',
            required: false, // Remove required to avoid browser alerts
            col: 1,
            row: 1,
          },
          {
            name: 'desc',
            type: 'text',
            label: 'Description',
            placeholder: 'Enter utility description',
            required: false, // Remove required to avoid browser alerts
            col: 1,
            row: 2,
          },
        ]}
        formInitialData={newUtility}
        onSave={formData => {
          handleUtilityModalChange(formData);
          handleAddUtility();
        }}
        saveButtonLabel='Add Utility'
        cancelButtonLabel='Cancel'
        gridLayout={{
          gridRows: 2,
          gridColumns: 1,
          gap: 'gap-4',
        }}
      />
    </div>
  );
};

export default Step2;
