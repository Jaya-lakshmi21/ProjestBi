import React from 'react';

interface SimpleTextInputProps {
  type?: 'text' | 'email' | 'password' | 'number';
  placeholder?: string;
  value?: string;
  onChange?: (e: React.ChangeEvent<HTMLInputElement>) => void;
  className?: string;
  disabled?: boolean;
  required?: boolean;
  name?: string;
  id?: string;
  label?: string;
}

const InputText: React.FC<SimpleTextInputProps> = ({
  type = 'text',
  placeholder = '',
  value = '',
  onChange,
  className = '',
  disabled = false,
  required = false,
  name = '',
  id = '',
  label = '',
}) => {
  return (
    <div className={`w-full ${className}`}>
      {label && (
        <label
          htmlFor={id || name}
          className='block text-sm font-medium text-primary-dark dark:text-white mb-1'
        >
          {label}
          {required && <span className='text-red-500 ml-1'>*</span>}
        </label>
      )}
      <div className='relative'>
        <input
          type={type}
          id={id || name}
          name={name}
          value={value}
          placeholder={placeholder}
          onChange={onChange}
          disabled={disabled}
          required={required}
          className='w-full text-primary-dark dark:text-white px-4 py-3 rounded-full border border-primary-border dark:border-dark-border text-sm font-light bg-white dark:bg-primary-dark focus:outline-none placeholder-neutral dark:placeholder-neutral placeholder:font-normal disabled:opacity-50 disabled:cursor-not-allowed'
        />
      </div>
    </div>
  );
};

export default InputText;
