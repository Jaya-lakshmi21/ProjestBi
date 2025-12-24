import Step1 from '@/pages/AddConsumer/Step1';
import Step2 from '@/pages/AddConsumer/Step2';
import Step3 from '@/pages/AddConsumer/Step3';
import React from 'react';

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

interface ConsumerRegistrationStepsProps {
  // Current step control
  currentStep: number;

  // Step 1 props
  formData: any;
  errors: Record<string, string>;
  valid: Record<string, boolean>;
  focus: Record<string, boolean>;
  handleInputChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => void;
  buildingSearch: string;
  setBuildingSearch: (value: string) => void;
  selectedBuilding: string;
  handleBuildingSelect: (name: string) => void;
  isAdmin: boolean;
  navigate: any;
  idTypeOptions: Array<{ value: string; label: string }>;
  meterOptions: Array<{ name: string; units: string; type: string }>;
  propertyTypes: Array<{ value: string; label: string }>;

  // Step 2 props
  selectedUtilities: string[];
  handleUtilityToggle: (key: string) => void;
  sharedMeter: boolean;
  setSharedMeter: (value: boolean) => void;
  gps: string;
  handleGetLocation: () => void;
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

  // Step 3 props
  isSubmitting: boolean;

  // Navigation handlers
  onNext: () => void;
  onBack: () => void;
  onSubmit: (e: React.FormEvent) => void;
}

const ConsumerRegistrationSteps: React.FC<ConsumerRegistrationStepsProps> = ({
  currentStep,
  formData,
  errors,
  valid,
  focus,
  handleInputChange,
  buildingSearch,
  setBuildingSearch,
  selectedBuilding,
  handleBuildingSelect,
  isAdmin,
  navigate,
  idTypeOptions,
  meterOptions,
  propertyTypes,
  selectedUtilities,
  handleUtilityToggle,
  sharedMeter,
  setSharedMeter,
  gps,
  handleGetLocation,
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
  isSubmitting,
  onNext,
  onBack,
  onSubmit,
}) => {
  return (
    <form onSubmit={onSubmit} className='w-full'>
      {currentStep === 1 && (
        <Step1
          formData={formData}
          errors={errors}
          valid={valid}
          focus={focus}
          handleInputChange={handleInputChange}
          buildingSearch={buildingSearch}
          setBuildingSearch={setBuildingSearch}
          selectedBuilding={selectedBuilding}
          handleBuildingSelect={handleBuildingSelect}
          onNext={onNext}
          isAdmin={isAdmin}
          navigate={navigate}
          idTypeOptions={idTypeOptions}
          meterOptions={meterOptions}
          propertyTypes={propertyTypes}
        />
      )}

      {currentStep === 2 && (
        <Step2
          selectedUtilities={selectedUtilities}
          handleUtilityToggle={handleUtilityToggle}
          sharedMeter={sharedMeter}
          setSharedMeter={setSharedMeter}
          gps={gps}
          handleGetLocation={handleGetLocation}
          accountNumber={formData.uid}
          onNext={onNext}
          onBack={onBack}
          utilityOptions={utilityOptions}
          customUtilities={customUtilities}
          sharedConsumers={sharedConsumers}
          sharedConsumerErrors={sharedConsumerErrors}
          showAddModal={showAddModal}
          setShowAddModal={setShowAddModal}
          newUtility={newUtility}
          addSharedConsumer={addSharedConsumer}
          removeSharedConsumer={removeSharedConsumer}
          updateSharedConsumer={updateSharedConsumer}
          handleAddUtility={handleAddUtility}
          handleRemoveCustomUtility={handleRemoveCustomUtility}
          handleUtilityModalChange={handleUtilityModalChange}
          idTypeOptions={idTypeOptions}
        />
      )}

      {currentStep === 3 && (
        <Step3
          formData={formData}
          selectedUtilities={selectedUtilities}
          sharedMeter={sharedMeter}
          sharedConsumers={sharedConsumers}
          accountNumber={formData.uid}
          onBack={onBack}
          onSubmit={onSubmit}
          isSubmitting={isSubmitting}
          utilityOptions={[...utilityOptions, ...customUtilities]}
        />
      )}

      {errors.submit && (
        <div className='mt-4 p-4 bg-red-50 border border-red-200 rounded-md'>
          <p className='text-red-600'>{errors.submit}</p>
        </div>
      )}
    </form>
  );
};

export default ConsumerRegistrationSteps;
