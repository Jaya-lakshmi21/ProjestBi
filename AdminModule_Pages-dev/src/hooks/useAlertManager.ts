import { useState, useMemo, useCallback } from 'react';
import type { AlertType, AlertCategoryType, AlertSeverityType } from '@/types/alertTypes';
import { getAlertType, getAlertsByCategory, getAlertsBySeverity } from '@/types/alertTypes';
import type { AlertStats, AlertFilter } from '@/utils/alertUtils';
import {
  processAlertStats,
  filterAlerts,
  getPriorityAlerts,
  getUrgentAlerts,
  formatAlertForDisplay,
  sortAlertsByPriority,
  isValidAlert,
} from '@/utils/alertUtils';

interface UseAlertManagerProps {
  alerts?: string[];
  initialFilter?: AlertFilter;
}

interface UseAlertManagerReturn {
  // Alert data
  alerts: string[];
  alertStats: AlertStats;

  // Filtering and sorting
  filteredAlerts: string[];
  priorityAlerts: string[];
  urgentAlerts: string[];

  // Filter state
  filter: AlertFilter;
  setFilter: (filter: AlertFilter) => void;
  clearFilter: () => void;

  // Alert utilities
  getAlertInfo: (tamperDescription: string) => AlertType | null;
  getAlertDisplayInfo: (tamperDescription: string) => ReturnType<typeof formatAlertForDisplay>;
  isValidAlert: (tamperDescription: string) => boolean;

  // Category and severity helpers
  getAlertsByCategory: (category: AlertCategoryType) => AlertType[];
  getAlertsBySeverity: (severity: AlertSeverityType) => AlertType[];

  // Alert actions
  addAlert: (tamperDescription: string) => void;
  removeAlert: (tamperDescription: string) => void;
  clearAllAlerts: () => void;

  // Statistics helpers
  getCriticalCount: () => number;
  getHighCount: () => number;
  getMediumCount: () => number;
  getLowCount: () => number;

  // Category counts
  getCategoryCount: (category: AlertCategoryType) => number;
  getSeverityCount: (severity: AlertSeverityType) => number;
}

export const useAlertManager = ({
  alerts: initialAlerts = [],
  initialFilter = {},
}: UseAlertManagerProps = {}): UseAlertManagerReturn => {
  // State management
  const [alerts, setAlerts] = useState<string[]>(initialAlerts);
  const [filter, setFilter] = useState<AlertFilter>(initialFilter);

  // Computed values
  const alertStats = useMemo(() => processAlertStats(alerts), [alerts]);

  const filteredAlerts = useMemo(() => {
    const filtered = filterAlerts(alerts, filter);
    return sortAlertsByPriority(filtered);
  }, [alerts, filter]);

  const priorityAlerts = useMemo(() => getPriorityAlerts(alerts), [alerts]);
  const urgentAlerts = useMemo(() => getUrgentAlerts(alerts), [alerts]);

  // Filter management
  const clearFilter = useCallback(() => {
    setFilter({});
  }, []);

  // Alert utilities
  const getAlertInfo = useCallback((tamperDescription: string): AlertType | null => {
    return getAlertType(tamperDescription);
  }, []);

  const getAlertDisplayInfo = useCallback((tamperDescription: string) => {
    return formatAlertForDisplay(tamperDescription);
  }, []);

  const isValidAlertType = useCallback((tamperDescription: string): boolean => {
    return isValidAlert(tamperDescription);
  }, []);

  // Category and severity helpers
  const getAlertsByCategoryHelper = useCallback((category: AlertCategoryType): AlertType[] => {
    return getAlertsByCategory(category);
  }, []);

  const getAlertsBySeverityHelper = useCallback((severity: AlertSeverityType): AlertType[] => {
    return getAlertsBySeverity(severity);
  }, []);

  // Alert actions
  const addAlert = useCallback(
    (tamperDescription: string) => {
      if (isValidAlert(tamperDescription) && !alerts.includes(tamperDescription)) {
        setAlerts(prev => [...prev, tamperDescription]);
      }
    },
    [alerts]
  );

  const removeAlert = useCallback((tamperDescription: string) => {
    setAlerts(prev => prev.filter(alert => alert !== tamperDescription));
  }, []);

  const clearAllAlerts = useCallback(() => {
    setAlerts([]);
  }, []);

  // Statistics helpers
  const getCriticalCount = useCallback(() => alertStats.criticalCount, [alertStats]);
  const getHighCount = useCallback(() => alertStats.highCount, [alertStats]);
  const getMediumCount = useCallback(() => alertStats.mediumCount, [alertStats]);
  const getLowCount = useCallback(() => alertStats.lowCount, [alertStats]);

  const getCategoryCount = useCallback(
    (category: AlertCategoryType): number => {
      return alertStats.byCategory[category] || 0;
    },
    [alertStats]
  );

  const getSeverityCount = useCallback(
    (severity: AlertSeverityType): number => {
      return alertStats.bySeverity[severity] || 0;
    },
    [alertStats]
  );

  return {
    // Alert data
    alerts,
    alertStats,

    // Filtering and sorting
    filteredAlerts,
    priorityAlerts,
    urgentAlerts,

    // Filter state
    filter,
    setFilter,
    clearFilter,

    // Alert utilities
    getAlertInfo,
    getAlertDisplayInfo,
    isValidAlert: isValidAlertType,

    // Category and severity helpers
    getAlertsByCategory: getAlertsByCategoryHelper,
    getAlertsBySeverity: getAlertsBySeverityHelper,

    // Alert actions
    addAlert,
    removeAlert,
    clearAllAlerts,

    // Statistics helpers
    getCriticalCount,
    getHighCount,
    getMediumCount,
    getLowCount,

    // Category counts
    getCategoryCount,
    getSeverityCount,
  };
};

export default useAlertManager;
