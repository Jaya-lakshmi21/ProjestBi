import React, { useEffect, useRef, useState, type ChangeEvent } from 'react';

interface SearchResult {
  UID?: string;
  id?: string;
  UnitName?: string;
  name?: string;
  [key: string]: any;
}
interface SearchProps {
  value: string;
  onChange: (e: ChangeEvent<HTMLInputElement>) => void;
  placeholder?: string;
  onResultClick?: (result: SearchResult) => void;
  results?: SearchResult[];
  isLoading?: boolean;
  showShortcut?: boolean;
  className?: string;
  type?: string;
  disabled?: boolean;
  required?: boolean;
  error?: string | null;
  name?: string;
}

const Search: React.FC<SearchProps> = ({
  value,
  onChange,
  placeholder = 'Search',
  onResultClick,
  results = [],
  isLoading = false,
  showShortcut = true,
  className = '',
  type = 'text',
  disabled = false,
  required = false,
  error = null,
  name = 'search',
}) => {
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const [isSearching, setIsSearching] = useState(isLoading);
  const [errorState] = useState<string | null>(error);

  useEffect(() => {
    setIsSearching(isLoading);
  }, [isLoading]);

  const handleSearchChange = (e: ChangeEvent<HTMLInputElement>) => {
    onChange?.(e);
  };

  return (
    <div className={`relative w-full ${className}`}>
      <input
        ref={searchInputRef}
        type={type}
        name={name}
        value={value}
        onChange={handleSearchChange}
        placeholder={placeholder}
        className={`w-full py-3 pl-5 pr-4 border border-primary-border dark:border-dark-border rounded-full text-base text-text-secondary dark:text-surface placeholder-neutral dark:placeholder-neutral bg-white dark:bg-primary-dark ${
          errorState
            ? 'border-danger dark:border-danger'
            : 'border-primary-border dark:border-dark-border'
        } ${
          disabled
            ? 'bg-primary-lightest text-text-secondary dark:bg-primary-dark dark:text-neutral'
            : ''
        }`}
        disabled={disabled}
        required={required}
      />
      <div className='absolute inset-y-0 right-4 flex items-center'>
        {/* Search Icon / spinner*/}
        <span className='dark:text-surface'>
          {isSearching ? (
            <div className='w-4 h-4 border-t-transparent border-primary rounded-full animate-spin'></div>
          ) : (
            <img src='icons/search.svg' alt='search' className='w-4 h-7 ml-2 mr-2' />
          )}
        </span>

        {/*Keyboard shortcut*/}
        {showShortcut && (
          <div className='text-xs text-neutral hidden sm:flex gap-1 items-center'>
            <kbd className='bg-primary-lightest dark:bg-primary-dark-light px-1.5 py-0.5 rounded text-xs dark:text-subinfo'>
              Ctrl
            </kbd>
          </div>
        )}
      </div>
      {/* Search Results */}
      {results.length > 0 && (
        <div className='absolute z-10 mt-2 w-full border border-primary-border dark:border-dark-border  rounded-xl shadow-lg max-h-60 overflow-y-auto'>
          {results.map(result => (
            <div
              key={result.UID || result.id}
              className='px-4 py-2 text-sm hover:bg-primary-lightest dark:hover:bg-primary-dark-light cursor-pointer'
              onClick={() => onResultClick?.(result)}
            >
              <div className='dark:text-white'>{result.UID || result.id}</div>
              <div className='dark:text-white'>{result.UnitName || result.name}</div>
            </div>
          ))}
        </div>
      )}

      {/*Error message*/}
      {errorState && (
        <div className='absolute bottom-0 left-0 right-0 bg-danger-light border border-danger-light text-danger px-4 py-2 text-sm'>
          {errorState}
        </div>
      )}
    </div>
  );
};

export default Search;
