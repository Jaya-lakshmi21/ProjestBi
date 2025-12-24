import { useEffect, useRef, useState } from "react";
import ColoredIcon from "../global/ColoredIcon";

interface SearchResult {
  id?: string;
  name?: string; // Consumer Name
  consumerNumber?: string; // Consumer ID
  uid?: string; // UID
  idNumber?: string; // UID (AdminModule)
  meter?: string; // Meter Serial Number (from GMR backend)
  meters?: Array<{
    // Meter information
    serialNumber?: string; // Meter Serial Number
    meterNumber?: string;
  }>;
  [key: string]: any;
}

interface SearchInputProps {
  onSearch?: (query: string) => void;
  placeholder?: string;
  className?: string;
  showShortcut?: boolean;
  label?: string;
  searchResults?: SearchResult[];
  onResultClick?: (result: SearchResult) => void;
  isLoading?: boolean;
}

const Input = ({
  onSearch,
  placeholder = 'Search...',
  className = '',
  showShortcut = true,
  label = '',
  searchResults = [],
  onResultClick,
  isLoading = false,
}: SearchInputProps) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [searchValue, setSearchValue] = useState('');
  const [isSearching, setIsSearching] = useState(false);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, []);

  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setSearchValue(value);
    setIsSearching(value.length > 0);
    onSearch?.(value);
  };

  const handleResultClick = (result: SearchResult) => {
    onResultClick?.(result);
    setSearchValue('');
    setIsSearching(false);
    inputRef.current?.blur();
  };

  return (
    <div className={`relative ${className}`}>
      {label && (
        <label className='block text-sm font-medium text-primary-dark dark:text-white mb-1'>
          {label}
        </label>
      )}
      <div className='relative'>
        <input
          ref={inputRef}
          type='search'
          value={searchValue}
          placeholder={placeholder}
          className='w-full text-primary-dark dark:text-white pl-10 pr-3 py-3 rounded-full border border-primary-border dark:border-dark-border text-sm font-light bg-white dark:bg-primary-dark focus:outline-none placeholder-neutral dark:placeholder-neutral placeholder:font-normal'
          aria-label='Search'
          onChange={handleSearchChange}
        />

                {/* Left side - Search Icon */}
                <div className="absolute inset-y-0 left-3 flex items-center">
                    <span className="w-5 h-5 flex items-center justify-center">
                        {isLoading ? (
                            <div className="w-4 h-4 border-2 border-primary border-t-transparent rounded-full animate-spin"></div>
                        ) : (
                            <ColoredIcon
                                src="icons/search-icon.svg"
                                alt="Search"
                                className="h-4 w-4"
                            />
                        )}
                    </span>
                </div>

        {/* Right side - Keyboard shortcut when empty */}
        {!searchValue && showShortcut && (
          <div className='absolute inset-y-0 right-3 flex items-center'>
            <div className='flex items-center gap-1 text-sm'>
              <kbd className='px-2 text-primary-dark-light text-sm font-light bg-background-secondary dark:bg-primary-dark-light rounded dark:text-subinfo'>
                Ctrl
              </kbd>
              <span className='text-primary-dark dark:text-subinfo'>+</span>
              <kbd className='px-2 text-primary-dark text-sm font-light bg-background-secondary dark:bg-primary-dark-light rounded dark:text-subinfo'>
                K
              </kbd>
            </div>
          </div>
        )}

        {/* Search Results Dropdown */}
        {(isSearching || searchResults.length > 0) && (
          <div className='absolute z-50 mt-2 w-full bg-white dark:bg-primary-dark border border-primary-border dark:border-dark-border rounded-xl shadow-lg max-h-60 overflow-y-auto'>
            {isLoading ? (
              <div className='px-4 py-3 text-sm text-primary-dark dark:text-white flex items-center justify-center'>
                <div className='w-4 h-4 border-2 border-primary border-t-transparent rounded-full animate-spin mr-2'></div>
                Searching...
              </div>
            ) : searchResults.length > 0 ? (
              searchResults.map((result, index) => (
                <div
                  key={result.id || result.consumerNumber || result.uid || index}
                  className='px-4 py-3 text-sm hover:bg-primary-lightest dark:hover:bg-primary-dark-light cursor-pointer border-b border-primary-border dark:border-dark-border last:border-b-0'
                  onClick={() => handleResultClick(result)}
                >
                  <div className='font-medium text-primary-dark dark:text-white'>
                    {/* {result.idNumber && ` • UID: ${result.idNumber}`} */}
                    {result.consumerNumber || result.name || result.id || result.uid}
                    {/* {(result.meter || (result.meters?.length && result.meters.length > 0 && result.meters[0]?.serialNumber)) && ` • Meter: ${result.meter || result.meters?.[0]?.serialNumber}`} */}
                  </div>
                  <div className='text-xs text-neutral dark:text-subinfo mt-1'>
                    {result.name}
                    {result.uid && ` • UID: ${result.uid}`}
                  </div>
                </div>
              ))
            ) : searchValue.length > 0 ? (
              <div className='px-4 py-3 text-sm text-neutral dark:text-subinfo'>
                No results found for "{searchValue}"
              </div>
            ) : null}
          </div>
        )}
      </div>
    </div>
  );
};

export default Input;
