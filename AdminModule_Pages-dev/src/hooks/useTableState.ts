import { useState, useEffect, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';

interface TableState {
  currentPage: number;
  limit: number;
  searchQuery: string;
  isSearchFiltered: boolean;
}

interface UseTableStateReturn extends TableState {
  updatePage: (page: number) => void;
  updateLimit: (limit: number) => void;
  updateSearch: (search: string) => void;
  clearSearch: () => void;
  updateURL: (page: number, limit: number, search: string) => void;
}

export const useTableState = (defaultLimit: number = 10): UseTableStateReturn => {
  const [searchParams, setSearchParams] = useSearchParams();

  const [state, setState] = useState<TableState>({
    currentPage: 1,
    limit: defaultLimit,
    searchQuery: '',
    isSearchFiltered: false,
  });

  // Initialize state from URL parameters
  useEffect(() => {
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || defaultLimit.toString());
    const search = searchParams.get('search') || '';

    setState({
      currentPage: page,
      limit,
      searchQuery: search,
      isSearchFiltered: search.trim() !== '',
    });
  }, [defaultLimit, searchParams]);

  // Update URL when state changes
  const updateURL = useCallback(
    (page: number, limit: number, search: string) => {
      const newSearchParams = new URLSearchParams();

      // Only add parameters if they're not default values
      if (page > 1) newSearchParams.set('page', page.toString());
      if (limit !== defaultLimit) newSearchParams.set('limit', limit.toString());
      if (search.trim()) newSearchParams.set('search', search.trim());

      setSearchParams(newSearchParams, { replace: true });
    },
    [defaultLimit, setSearchParams]
  );

  // Update page
  const updatePage = useCallback(
    (page: number) => {
      setState(prev => ({ ...prev, currentPage: page }));
      updateURL(page, state.limit, state.searchQuery);
    },
    [state.limit, state.searchQuery, updateURL]
  );

  // Update limit
  const updateLimit = useCallback(
    (limit: number) => {
      setState(prev => ({ ...prev, limit, currentPage: 1 }));
      updateURL(1, limit, state.searchQuery);
    },
    [state.searchQuery, updateURL]
  );

  // Update search
  const updateSearch = useCallback(
    (search: string) => {
      setState(prev => ({
        ...prev,
        searchQuery: search,
        isSearchFiltered: search.trim() !== '',
        currentPage: 1, // Reset to page 1 when searching
      }));
      updateURL(1, state.limit, search);
    },
    [state.limit, updateURL]
  );

  // Clear search
  const clearSearch = useCallback(() => {
    setState(prev => ({
      ...prev,
      searchQuery: '',
      isSearchFiltered: false,
      currentPage: 1,
    }));
    updateURL(1, state.limit, '');
  }, [state.limit, updateURL]);

  return {
    ...state,
    updatePage,
    updateLimit,
    updateSearch,
    clearSearch,
    updateURL,
  };
};

export default useTableState;
