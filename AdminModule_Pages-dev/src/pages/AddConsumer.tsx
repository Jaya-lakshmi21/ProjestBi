import Page from '@/components/global/PageC';
import { useAuth } from '@context/AuthContext';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';

// Configuration data - centralized in parent
const idTypeOptions = [
  { value: 'aadhar', label: 'Aadhar Card' },
  { value: 'pan', label: 'PAN Card' },
  { value: 'passport', label: 'Passport' },
  { value: 'driver_license', label: "Driver's License" },
  { value: 'voter_id', label: 'Voter ID' },
];

const meterOptions = [
  { name: 'MTR001A', units: 'MTR001A', type: 'Active' },
  { name: 'MTR002B', units: 'MTR002B', type: 'Active' },
  { name: 'MTR003C', units: 'MTR003C', type: 'Active' },
  { name: 'MTR004D', units: 'MTR004D', type: 'Inactive' },
  { name: 'MTR005E', units: 'MTR005E', type: 'Active' },
];

const propertyTypes = [
  { value: 'residential', label: 'Residential' },
  { value: 'commercial', label: 'Commercial' },
  { value: 'industrial', label: 'Industrial' },
];

const utilityOptions = [
  {
    key: 'electric',
    label: 'Electricity',
    desc: 'Electricity consumption monitoring',
    icon: 'icons/electric.svg',
  },
  {
    key: 'water',
    label: 'Water',
    desc: 'Water usage tracking',
    icon: 'icons/water.svg',
  },
  {
    key: 'lpg',
    label: 'LPG',
    desc: 'Natural gas consumption',
    icon: 'icons/gas.svg',
  },
  {
    key: 'dg',
    label: 'DG',
    desc: 'Solar energy generation',
    icon: 'icons/solar.svg',
  },
];

// No validation - forms will work without constraints

// Step labels for the stepper
const stepLabels = [
  {
    label: 'Consumer & Property',
    sub: 'Provide all the details about the consumer and property',
  },
  {
    label: 'Meter & Location',
    sub: 'Provide the meter details and location details',
  },
  {
    label: 'Review & Submit',
    sub: 'Review all the details and submit the form',
  },
];

const initialFormState = {
  first_name: '',
  last_name: '',
  email: '',
  phone: '',
  id_type: '',
  id_number: '',
  building_name: '',
  property_type: '',
  move_in_date: '',
  account_type: '',
  uid: '',
};

const AddConsumer = () => {
  const navigate = useNavigate();
  const { user } = useAuth();

  // Helper function to check if user is admin
  const isAdmin = () => user?.role?.toLowerCase().includes('admin') || false;

  const [currentStep, setCurrentStep] = useState(1);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [buildingSearch, setBuildingSearch] = useState('');
  const [selectedBuilding, setSelectedBuilding] = useState('');
  const [selectedUtilities, setSelectedUtilities] = useState(['electric']);
  const [sharedMeter, setSharedMeter] = useState(false);
  const [gps, setGps] = useState('');

  // Shared consumers state (managed in parent)
  const [sharedConsumers, setSharedConsumers] = useState([
    {
      first_name: '',
      last_name: '',
      email: '',
      phone: '',
      id_number: '',
      id_type: '',
    },
  ]);

  const [sharedConsumerErrors, setSharedConsumerErrors] = useState([
    {
      first_name: '',
      last_name: '',
      email: '',
      phone: '',
      id_number: '',
      id_type: '',
    },
  ]);

  // Custom utilities state (managed in parent)
  const [customUtilities, setCustomUtilities] = useState<any[]>([]);
  const [showAddModal, setShowAddModal] = useState(false);
  const [newUtility, setNewUtility] = useState({
    label: '',
    desc: '',
    icon: 'icons/custom-utility.svg',
  });

  // Form state management
  const [formData, setFormData] = useState(initialFormState);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [focus, _setFocus] = useState<Record<string, boolean>>({});
  const [valid, setValid] = useState<Record<string, boolean>>({});

  // Auto-select electric utility on mount
  useEffect(() => {
    if (!selectedUtilities.includes('electric')) {
      setSelectedUtilities(prev => [...prev, 'electric']);
    }
  }, []);

  // Clear all errors on mount
  useEffect(() => {
    setErrors({});
  }, []);

  // Simple form handler
  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;

    setFormData(prev => ({
      ...prev,
      [name]: value,
    }));

    // Clear error for this specific field only
    setErrors(prev => {
      const newErrors = { ...prev };
      delete newErrors[name];
      return newErrors;
    });

    // Update valid state based on value
    const isValid = Boolean(value && value.toString().trim() !== '');
    setValid(prev => ({
      ...prev,
      [name]: isValid,
    }));
  };

  // const setFieldFocus = (field: string, focused: boolean) => {
  //     setFocus((prev) => ({
  //         ...prev,
  //         [field]: focused,
  //     }));
  // };

  const handleNext = () => {
    // Validate based on current step
    const newErrors: Record<string, string> = {};

    if (currentStep === 1) {
      // Validate Step 1 fields
      const requiredFields = getRequiredFieldsForStep(1);

      requiredFields.forEach(field => {
        const value = (formData as any)[field];

        // Check if field is empty
        if (!value || value.toString().trim() === '') {
          newErrors[field] = `${getFieldLabel(field)} is required`;
          return;
        }

        // Validate format based on field type
        const stringValue = value.toString();

        if (field === 'email') {
          const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
          if (!emailRegex.test(stringValue)) {
            newErrors[field] = 'Please enter a valid email address';
          }
        }

        if (field === 'phone') {
          const phoneRegex = /^[\+]?[1-9][\d\s\-\(\)]{7,15}$/;
          if (!phoneRegex.test(stringValue.replace(/\s/g, ''))) {
            newErrors[field] = 'Please enter a valid phone number';
          }
        }

        if (field === 'id_number') {
          if (stringValue.length < 5) {
            newErrors[field] = 'ID number must be at least 5 characters';
          }
        }
      });
    } else if (currentStep === 2) {
      // Validate Step 2 - check if at least one utility is selected
      if (selectedUtilities.length === 0) {
        newErrors['utilities'] = 'Please select at least one utility';
      }
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    // Clear errors if validation passed
    setErrors({});

    // Generate UID for step 1
    if (currentStep === 1) {
      const uid = `CON-${Date.now()}`;
      setFormData(prev => ({
        ...prev,
        uid: uid,
      }));
    }

    // Log all data when moving to Step 3
    if (currentStep === 2) {
      console.log('=== MOVING TO STEP 3 - ALL FORM DATA ===');
      console.log('Form Data:', formData);
      console.log('Selected Utilities:', selectedUtilities);
      console.log('Shared Meter:', sharedMeter);
      console.log('Shared Consumers:', sharedConsumers);
      console.log('GPS Location:', gps);
      console.log('Custom Utilities:', customUtilities);
      console.log('======================================');
    }

    setCurrentStep(prev => prev + 1);
  };

  // Helper function to get required fields for each step
  const getRequiredFieldsForStep = (step: number): string[] => {
    switch (step) {
      case 1:
        return [
          'first_name',
          'last_name',
          'email',
          'phone',
          'id_type',
          'id_number',
          'building_name',
          'property_type',
          'move_in_date',
          'account_type',
        ];
      case 2:
        return ['selectedUtilities'];
      default:
        return [];
    }
  };

  // Helper function to get field labels
  const getFieldLabel = (field: string): string => {
    const labels: Record<string, string> = {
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
      selectedUtilities: 'Utilities',
    };
    return labels[field] || field;
  };

  const handleBack = () => {
    setCurrentStep(prev => prev - 1);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);

    // Log all the final data before submission
    console.log('=== SUBMITTING CONSUMER DATA ===');
    console.log('Form Data:', formData);
    console.log('Selected Utilities:', selectedUtilities);
    console.log('Shared Meter:', sharedMeter);
    console.log('Shared Consumers:', sharedConsumers);
    console.log('GPS Location:', gps);
    console.log('Custom Utilities:', customUtilities);
    console.log('================================');

    // Simulate API call
    setTimeout(() => {
      // Consumer created successfully - navigate to consumers page
      navigate('/consumers');
      setIsSubmitting(false);
    }, 1000);
  };

  const handleBuildingSelect = (name: string) => {
    setSelectedBuilding(name);
    setBuildingSearch(name);
    setFormData(prev => ({
      ...prev,
      building_name: name,
    }));

    // Clear error for this field only
    setErrors(prev => {
      const newErrors = { ...prev };
      delete newErrors.building_name;
      return newErrors;
    });

    setValid(prev => ({
      ...prev,
      building_name: true,
    }));
  };

  const handleUtilityToggle = (key: string) => {
    setSelectedUtilities(prev =>
      prev.includes(key) ? prev.filter(k => k !== key) : [...prev, key]
    );
  };

  const handleGetLocation = () => {
    setGps('17.385044, 78.486671');
  };

  const addSharedConsumer = () => {
    setSharedConsumers(prev => [
      ...prev,
      {
        first_name: '',
        last_name: '',
        email: '',
        phone: '',
        id_number: '',
        id_type: '',
      },
    ]);
    setSharedConsumerErrors(prev => [
      ...prev,
      {
        first_name: '',
        last_name: '',
        email: '',
        phone: '',
        id_number: '',
        id_type: '',
      },
    ]);
  };

  const removeSharedConsumer = (index: number) => {
    setSharedConsumers(prev => prev.filter((_, i) => i !== index));
    setSharedConsumerErrors(prev => prev.filter((_, i) => i !== index));
  };

  const updateSharedConsumer = (index: number, formData: any) => {
    setSharedConsumers(prev => prev.map((c, i) => (i === index ? { ...c, ...formData } : c)));
  };

  // Custom utility handlers
  const handleAddUtility = () => {
    // Validate that both fields are filled
    if (!newUtility.label || !newUtility.label.trim()) {
      console.log('Utility name is required');
      return; // Silently return if label is missing
    }
    if (!newUtility.desc || !newUtility.desc.trim()) {
      console.log('Utility description is required');
      return; // Silently return if description is missing
    }

    // Add the custom utility
    const newUtilityData = {
      ...newUtility,
      key: `custom_${Date.now()}`,
      confirmed: true,
    };

    console.log('Adding custom utility:', newUtilityData);

    setCustomUtilities(prev => [...prev, newUtilityData]);

    // Reset form and close modal
    setNewUtility({
      label: '',
      desc: '',
      icon: 'icons/custom-utility.svg',
    });
    setShowAddModal(false);

    console.log('Custom utility added successfully');
  };

  const handleRemoveCustomUtility = (key: string) => {
    setCustomUtilities(prev => prev.filter(util => util.key !== key));
  };

  const handleUtilityModalChange = (formData: any) => {
    setNewUtility(prev => ({ ...prev, ...formData }));
  };

  // Prepare stepper steps data
  const stepperSteps = stepLabels.map((step, idx) => ({
    label: step.label,
    description: step.sub,
    isActive: idx === currentStep - 1,
    isCompleted: idx < currentStep - 1,
  }));

  return (
    <Page
      sections={[
        {
          layout: {
            type: 'column',
            gap: 'gap-4',
            rows: [
              {
                layout: 'row',
                columns: [
                  {
                    name: 'PageHeader',
                    props: {
                      title: 'Add Consumer',
                      backButton: true,
                      buttonsLabel: 'Cancel',
                      variant: 'secondary',
                      size: 'medium',
                      subtitle: '',
                      onBackClick: () => navigate('/'),
                      backButtonText: 'Back to Dashboard',
                      onClick: () => navigate('/consumers'),
                    },
                  },
                ],
              },
              {
                layout: 'row',
                gridColumns: 2,
                gap: 'gap-4',
                className: 'items-start',
                columns: [
                  {
                    name: 'Stepper',
                    props: {
                      steps: stepperSteps,
                      className: 'w-full lg:w-auto lg:min-w-fit lg:max-w-md flex-shrink-0',
                    },
                    span: { row: 1, col: 1 },
                  },
                  {
                    name: 'ConsumerRegistrationSteps',
                    props: {
                      currentStep: currentStep,
                      formData: formData,
                      errors: errors,
                      valid: valid,
                      focus: focus,
                      handleInputChange: handleInputChange,
                      buildingSearch: buildingSearch,
                      setBuildingSearch: setBuildingSearch,
                      selectedBuilding: selectedBuilding,
                      handleBuildingSelect: handleBuildingSelect,
                      isAdmin: isAdmin(),
                      navigate: navigate,
                      idTypeOptions: idTypeOptions,
                      meterOptions: meterOptions,
                      propertyTypes: propertyTypes,
                      selectedUtilities: selectedUtilities,
                      handleUtilityToggle: handleUtilityToggle,
                      sharedMeter: sharedMeter,
                      setSharedMeter: setSharedMeter,
                      gps: gps,
                      handleGetLocation: handleGetLocation,
                      utilityOptions: utilityOptions,
                      customUtilities: customUtilities,
                      sharedConsumers: sharedConsumers,
                      sharedConsumerErrors: sharedConsumerErrors,
                      showAddModal: showAddModal,
                      setShowAddModal: setShowAddModal,
                      newUtility: newUtility,
                      addSharedConsumer: addSharedConsumer,
                      removeSharedConsumer: removeSharedConsumer,
                      updateSharedConsumer: updateSharedConsumer,
                      handleAddUtility: handleAddUtility,
                      handleRemoveCustomUtility: handleRemoveCustomUtility,
                      handleUtilityModalChange: handleUtilityModalChange,
                      isSubmitting: isSubmitting,
                      onNext: handleNext,
                      onBack: handleBack,
                      onSubmit: handleSubmit,
                    },
                  },
                ],
              },
            ],
          },
        },
      ]}
      sectionWrapperClassName='min-h-screen flex flex-col gap-4'
    />
  );
};

export default AddConsumer;
