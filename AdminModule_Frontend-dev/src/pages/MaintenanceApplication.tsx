import PageC, { type SectionConfig } from '@/components/global/PageC';
import { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { useNavigate, useParams, useLocation } from 'react-router-dom';
import { createPortal } from 'react-dom';
import {
  getMaintenanceCopy,
  normalizeMaintenanceAssetType,
  formatMaintenanceDate,
} from '@/utils/maintenance';
import {
  createMaintenanceData,
  type MaintenanceDashboardData,
} from './MaintenanceApplication/maintenanceData';

const DEVICE_CARD_CONTAINER_CLASS = 'w-[374px] h-[152px]';
const DEVICE_CARD_CONTENT_CLASS =
  'flex justify-between items-start px-5 py-3 dark:border-dark-border bg-white dark:bg-primary-dark h-[112px]';
const DEVICE_CARD_FOOTER_CLASS =
  'flex justify-between items-center px-4 py-1.5 bg-background-secondary dark:bg-primary-dark h-[40px]';

// LocalStorage key for persisting modem assignments
const MODEM_ASSIGNMENTS_STORAGE_KEY = 'maintenance_modem_assignments';

// Shared dummy data constants for consistency
const SHARED_FIELD_OFFICERS_COUNT = 8;
const SHARED_ASSIGNED_OFFICER = { id: 1, name: 'Priya Singh', role: 'Field Officer' };

export default function MaintenanceApplication() {
  const navigate = useNavigate();
  const location = useLocation();
  const { assetType: assetTypeParam } = useParams();

  // Extract assetType from URL path if not in params
  // Check if pathname contains /meters or /modems
  const pathnameAssetType = useMemo(() => {
    if (location.pathname.includes('/meters')) {
      return 'meters';
    }
    if (location.pathname.includes('/modems')) {
      return 'modems';
    }
    return null;
  }, [location.pathname]);

  // Use pathname-based assetType if available, otherwise fall back to params
  const assetType = normalizeMaintenanceAssetType(pathnameAssetType || assetTypeParam);
  const copy = getMaintenanceCopy(assetType);
  const [isLoading, setIsLoading] = useState(true);
  const [maintenanceData, setMaintenanceData] = useState<MaintenanceDashboardData>(() =>
    createMaintenanceData(assetType)
  );
  const [selectedTimeRange, setSelectedTimeRange] = useState<'Daily' | 'Weekly' | 'Monthly'>(
    'Daily'
  );
  // Separate time range states for Device Maintenance module charts
  const [selectedTimeRangePieChart] = useState<'Weekly' | 'Monthly'>('Weekly');
  const [selectedTimeRangeAverageTime, _setSelectedTimeRangeAverageTime] = useState<
    'Daily' | 'Monthly'
  >('Daily');
  const [selectedTimeRangeDailyTasks, setSelectedTimeRangeDailyTasks] = useState<
    'Weekly' | 'Monthly'
  >('Weekly');
  const [openDropdownRow, setOpenDropdownRow] = useState<string | null>(null);
  const [dropdownPosition, setDropdownPosition] = useState<{ x: number; y: number } | null>(null);
  const dropdownRefs = useRef<{ [key: string]: HTMLButtonElement | null }>({});
  const dropdownMenuRef = useRef<HTMLDivElement | null>(null);
  const closeTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const [isViewModalOpen, setIsViewModalOpen] = useState(false);
  const [selectedModemForView, setSelectedModemForView] = useState<any>(null);
  const [isSchedulePanelOpen, setIsSchedulePanelOpen] = useState(false);
  const [selectedModemForSchedule, setSelectedModemForSchedule] = useState<any>(null);
  const [scheduleForm, setScheduleForm] = useState({
    maintenanceDate: '',
    maintenanceTime: '',
    maintenanceType: '',
    priorityLevel: '',
    assignedOfficer: '',
    notes: '',
  });
  const [modemAssignments, setModemAssignments] = useState<Record<string, string>>({});
  const [assignmentsInitialized, setAssignmentsInitialized] = useState(false);
  const [scheduleWarning, setScheduleWarning] = useState('');
  const [maintenanceHistoryPage, setMaintenanceHistoryPage] = useState(1);
  const [fieldOfficerSearchQuery, setFieldOfficerSearchQuery] = useState('');
  const [isFieldOfficerDropdownOpen, setIsFieldOfficerDropdownOpen] = useState(false);
  const fieldOfficerDropdownRef = useRef<HTMLDivElement>(null);

  // Save assignments to localStorage whenever they change (but not during initial load)
  useEffect(() => {
    if (assignmentsInitialized && Object.keys(modemAssignments).length >= 0) {
      try {
        localStorage.setItem(MODEM_ASSIGNMENTS_STORAGE_KEY, JSON.stringify(modemAssignments));
      } catch (error) {
        console.error('Error saving assignments to localStorage:', error);
      }
    }
  }, [modemAssignments, assignmentsInitialized]);

  // Simulate API call
  useEffect(() => {
    const fetchData = async () => {
      setIsLoading(true);
      await new Promise(resolve => setTimeout(resolve, 1000));
      const data = createMaintenanceData(assetType);
      setMaintenanceData(data);
      if (!assignmentsInitialized) {
        // Load saved assignments from localStorage first
        let savedAssignments: Record<string, string> = {};
        try {
          const saved = localStorage.getItem(MODEM_ASSIGNMENTS_STORAGE_KEY);
          if (saved) {
            const parsed = JSON.parse(saved);
            if (parsed && typeof parsed === 'object') {
              savedAssignments = parsed;
            }
          }
        } catch (error) {
          console.error('Error loading saved assignments:', error);
        }

        // Create initial assignments (only for modems not in saved assignments)
        const initialAssignments: Record<string, string> = { ...savedAssignments };
        data.modemMonitoringData.forEach((modem: any, index: number) => {
          const modemKey = String(modem.id || modem.sNo || index);
          // Only set initial assignment if not already saved in localStorage
          if (!initialAssignments[modemKey]) {
            const logEntry: any = data.eventLog.find(
              (event: any) => String(event.meterSINo) === String(modem.id)
            );
            // Use shared assigned officer as default for consistency
            const baseAssignee =
              logEntry?.assignedTo || modem.assignedOfficer || SHARED_ASSIGNED_OFFICER.name;
            const shouldUnassign = index % 3 === 0;
            initialAssignments[modemKey] = shouldUnassign ? '' : baseAssignee;
          }
        });
        setModemAssignments(initialAssignments);
        setAssignmentsInitialized(true);
      }
      setIsLoading(false);
    };
    fetchData();
  }, [assetType, assignmentsInitialized]);

  // Close field officer dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        fieldOfficerDropdownRef.current &&
        !fieldOfficerDropdownRef.current.contains(event.target as Node)
      ) {
        setIsFieldOfficerDropdownOpen(false);
      }
    };

    if (isFieldOfficerDropdownOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      return () => {
        document.removeEventListener('mousedown', handleClickOutside);
      };
    }
  }, [isFieldOfficerDropdownOpen]);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (openDropdownRow) {
        const buttonRef = dropdownRefs.current[openDropdownRow];
        const menuRef = dropdownMenuRef.current;
        const target = event.target as Node;

        if (buttonRef && !buttonRef.contains(target) && menuRef && !menuRef.contains(target)) {
          setOpenDropdownRow(null);
          setDropdownPosition(null);
        }
      }
    };

    if (openDropdownRow) {
      document.addEventListener('mousedown', handleClickOutside);
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [openDropdownRow]);

  // Filter event log data
  const totalConnections =
    maintenanceData.connectivityStatus.connected + maintenanceData.connectivityStatus.disconnected;

  // Lookup map for modem data
  const modemLookup = useMemo(() => {
    const map = new Map<string, any>();
    maintenanceData.modemMonitoringData.forEach((modem: any) => {
      if (modem.id) {
        map.set(String(modem.id), modem);
      }
    });
    return map;
  }, [maintenanceData]);

  // Issue events for pending & in-progress statuses
  const relevantIssueEvents = useMemo(
    () =>
      maintenanceData.eventLog.filter((event: any) =>
        ['Pending', 'In Progress'].includes(event.issueStatus)
      ),
    [maintenanceData]
  );

  const modemsForTable = useMemo(() => {
    // Get list of officer names for fallback assignment
    const officerNames = maintenanceData.fieldOfficerData.map((o: any) => o.officerName);

    return relevantIssueEvents.map((event: any, index: number) => {
      const modem = modemLookup.get(String(event.meterSINo)) || {};
      const assignmentKey = String(modem.id || event.meterSINo);
      // Resolve assigned officer - never show "Unassigned", always assign a default officer
      let resolvedOfficer =
        modemAssignments[assignmentKey] || modem.assignedOfficer || event.assignedTo || '';

      // If no officer assigned, assign one from the list (round-robin based on index)
      if (!resolvedOfficer && officerNames.length > 0) {
        resolvedOfficer = officerNames[index % officerNames.length];
      }

      // Final fallback to shared officer if still empty
      if (!resolvedOfficer) {
        resolvedOfficer = SHARED_ASSIGNED_OFFICER.name;
      }

      return {
        ...modem,
        id: modem.id || event.meterSINo,
        occurredDateTime: modem.occurredDateTime || event.dateTime,
        status: modem.status || event.issueType || modem.errorCode,
        signal: modem.signal ?? event.signal ?? 0,
        lastCommunication: modem.lastCommunication || event.dateTime,
        assignedOfficer: resolvedOfficer, // Store the resolved officer
        issues: (modem.issues ?? 1) || 1,
        issueType: event.issueType || getIssueInfo(modem)?.issueType || 'Network Issue',
        battery: modem.battery ?? event.battery ?? 0,
        issueStatusLabel: event.issueStatus,
      };
    });
  }, [relevantIssueEvents, modemLookup, modemAssignments, maintenanceData.fieldOfficerData]);

  // Calculate issue status counts
  const issueStatusCounts = {
    pending: relevantIssueEvents.filter(e => e.issueStatus === 'Pending').length,
    resolved: maintenanceData.eventLog.filter(e => e.issueStatus === 'Resolved').length,
    inProgress: relevantIssueEvents.filter(e => e.issueStatus === 'In Progress').length,
  };

  // Calculate today's tasks based on non-communicating modems
  // Assigned value should match total non-communicating value
  const assignedTasks = maintenanceData.connectivityStatus.disconnected;

  // Calculate completed tasks (dummy data: 3-10% of assigned, but at least 0)
  // This ensures some variation but keeps it realistic
  const completedTasks = Math.max(
    0,
    Math.floor(assignedTasks * (0.03 + (assignedTasks % 10) * 0.007))
  );

  // Non-communicating value = Assigned - Completed
  // Example: If assigned = 47 and completed = 5, then non-communicating = 42
  const todaysNonCommunicating = Math.max(0, assignedTasks - completedTasks);

  // Helper function to get signal color
  const getSignalColor = (signal: number) => {
    if (signal >= 70) return 'text-positive';
    if (signal >= 40) return 'text-warning';
    return 'text-danger';
  };

  // Get resolved issues and assigned tasks data based on selected time range
  // Memoize to prevent unnecessary recalculations
  // For Daily view, use weekly data but show as daily
  const resolvedIssuesData = useMemo(() => {
    if (selectedTimeRange === 'Daily') {
      return maintenanceData.resolvedIssues.weekly;
    }
    return selectedTimeRange === 'Weekly'
      ? maintenanceData.resolvedIssues.weekly
      : maintenanceData.resolvedIssues.monthly;
  }, [maintenanceData.resolvedIssues, selectedTimeRange]);

  const assignedTasksData = useMemo(() => {
    if (selectedTimeRange === 'Daily') {
      return maintenanceData.assignedTasks.weekly;
    }
    return selectedTimeRange === 'Weekly'
      ? maintenanceData.assignedTasks.weekly
      : maintenanceData.assignedTasks.monthly;
  }, [maintenanceData.assignedTasks, selectedTimeRange]);

  // Transform data for bar chart with both Resolved and Assigned series
  const barChartData = useMemo(() => {
    const totalResolved = resolvedIssuesData.reduce((sum, d) => sum + d.value, 0);
    return {
      xAxisData: resolvedIssuesData.map(d => d.date),
      seriesData: [
        {
          name: 'Resolved',
          data: resolvedIssuesData.map(d => d.value),
        },
        {
          name: 'Assigned',
          data: assignedTasksData.map(d => d.value),
        },
      ],
      seriesColors: ['#163B7C', '#55b56c'], // Dark blue for Resolved, Green for Assigned
      totalValue: totalResolved,
    };
  }, [resolvedIssuesData, assignedTasksData]);

  // Separate data source for Tasks Resolved graph (Weekly/Monthly view)
  const tasksResolvedResolvedData = useMemo(() => {
    return selectedTimeRangeDailyTasks === 'Weekly'
      ? maintenanceData.resolvedIssues.weekly
      : maintenanceData.resolvedIssues.monthly;
  }, [maintenanceData.resolvedIssues, selectedTimeRangeDailyTasks]);

  const tasksResolvedAssignedData = useMemo(() => {
    return selectedTimeRangeDailyTasks === 'Weekly'
      ? maintenanceData.assignedTasks.weekly
      : maintenanceData.assignedTasks.monthly;
  }, [maintenanceData.assignedTasks, selectedTimeRangeDailyTasks]);

  // Transform data for Tasks Resolved graph
  const tasksResolvedChartData = useMemo(() => {
    const totalResolved = tasksResolvedResolvedData.reduce((sum, d) => sum + d.value, 0);
    return {
      xAxisData: tasksResolvedResolvedData.map(d => d.date),
      seriesData: [
        {
          name: 'Resolved',
          data: tasksResolvedResolvedData.map(d => d.value),
        },
        {
          name: 'Assigned',
          data: tasksResolvedAssignedData.map(d => d.value),
        },
      ],
      seriesColors: ['#163B7C', '#55b56c'], // Dark blue for Resolved, Green for Assigned
      totalValue: totalResolved,
    };
  }, [tasksResolvedResolvedData, tasksResolvedAssignedData]);

  // Field Officer Performance and Average Time data (only for Device Maintenance)
  // Use separate time range states for each chart and memoize to prevent unnecessary updates
  const fieldOfficerPerformanceData = useMemo(() => {
    return selectedTimeRangePieChart === 'Weekly'
      ? maintenanceData.fieldOfficerPerformance.weekly
      : maintenanceData.fieldOfficerPerformance.monthly;
  }, [maintenanceData.fieldOfficerPerformance, selectedTimeRangePieChart]);

  const averageTimeData = useMemo(() => {
    return selectedTimeRangeAverageTime === 'Daily'
      ? maintenanceData.averageResolutionTime.weekly
      : maintenanceData.averageResolutionTime.monthly;
  }, [maintenanceData.averageResolutionTime, selectedTimeRangeAverageTime]);

  // Transform field officer performance data for pie chart (workload distribution)
  const fieldOfficerPieChartData = useMemo(() => {
    return fieldOfficerPerformanceData.map(d => ({
      name: d.name,
      value: d.workload || d.tasksCompleted, // Use workload value for pie chart
    }));
  }, [fieldOfficerPerformanceData]);

  // Memoize arrays separately to ensure stable references
  // Transform X-axis data: Map W1-W7 to Mon-Sun for weekly view
  const averageTimeXAxisData = useMemo(() => {
    const dayNames = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    return averageTimeData.map(d => {
      // If date starts with 'W' (like 'W1', 'W2'), map to day names
      if (d.date && d.date.startsWith('W')) {
        const weekNum = parseInt(d.date.substring(1)) - 1; // W1 -> 0, W2 -> 1, etc.
        return dayNames[weekNum % dayNames.length] || d.date;
      }
      // Otherwise return the date as-is (for monthly view)
      return d.date;
    });
  }, [averageTimeData]);

  const averageTimeSeriesData = useMemo(() => {
    return [
      {
        name: 'Average Time (Hours)',
        data: averageTimeData.map(d => d.hours),
        color: '#55b56c',
      },
    ];
  }, [averageTimeData]);

  const averageTimeChartData = useMemo(() => {
    return {
      xAxisData: averageTimeXAxisData,
      seriesData: averageTimeSeriesData,
    };
  }, [averageTimeXAxisData, averageTimeSeriesData]);

  // Stable handlers for time range changes to prevent unnecessary re-renders
  const handleMainBarChartTimeRangeChange = useCallback((range: string) => {
    setSelectedTimeRange(range as 'Daily' | 'Weekly' | 'Monthly');
  }, []);

  // const handleAverageTimeChartTimeRangeChange = useCallback((range: string) => {
  //   setSelectedTimeRangeAverageTime(range as 'Daily' | 'Monthly');
  // }, []);

  // Custom Y-axis formatter for hours: converts hours to "30 min", "1 hour", "2 hour", etc.
  const formatHoursForYAxis = useCallback((value: number): string => {
    // Round to nearest 0.5 for display
    const rounded = Math.round(value * 2) / 2;

    // Check if value is a half hour (0.5, 1.5, 2.5, etc.)
    if (rounded % 1 === 0.5) {
      const hours = Math.floor(rounded);
      if (hours === 0) {
        return '30 min';
      }
      return `${hours}.5 hour`;
    }
    // For whole hours
    if (rounded === 0) {
      return '0';
    }
    if (rounded === 1) {
      return '1 hour';
    }
    return `${Math.round(rounded)} hour`;
  }, []);

  // Memoize pie chart props to prevent unnecessary re-renders
  const pieChartProps = useMemo(
    () => ({
      data: fieldOfficerPieChartData,
      height: '350px',
      showHeader: true,
      headerTitle: 'Officer Workload Distribution',
      showDownloadButton: true,
      isLoading: isLoading,
      availableTimeRanges: [],
      prependTimeRangeInTitle: false,
      enableAnimation: true,
      tooltipFormatter: '{b}: {c} ({d}%)',
      useDynamicColors: true,
      colorPalette: 'brand' as const,
      donutChart: true,
      enableStrictMemoization: true, // Only for Device Maintenance module
      holderClassName:
        'h-full [&>div:first-child]:!h-[81px] [&>div:first-child]:!min-h-[81px] [&>div:first-child]:!max-h-[81px] [&>div:first-child]:overflow-visible',
      holderContentPadding: 'px-4 pt-10 pb-0',
    }),
    [fieldOfficerPieChartData, isLoading]
  );

  // Custom tooltip formatter for the bar chart
  const customTooltipFormatter = (
    params: Array<{
      axisValue: string;
      color: string;
      seriesName: string;
      value: number;
    }>
  ) => {
    const dayName = params[0].axisValue; // e.g., "Mon", "Tue", etc.
    const resolvedParam = params.find(p => p.seriesName === 'Resolved');
    const assignedParam = params.find(p => p.seriesName === 'Assigned');

    const resolvedValue = resolvedParam?.value || 0;
    const assignedValue = assignedParam?.value || 0;

    return `
      <div style="padding: 10px 14px; font-family: sans-serif; background: white; border-radius: 8px;">
        <div style="font-size: 16px; font-weight: 600; color: #1f2937; margin-bottom: 10px; line-height: 1.2;">
          ${dayName}
        </div>
        <div style="font-size: 14px; margin-bottom: 6px; line-height: 1.4;">
          <span style="color: #163B7C; font-weight: 500;">Resolved</span><span style="color: #1f2937;"> : ${resolvedValue}</span>
        </div>
        <div style="font-size: 13px; line-height: 1.4;">
          <span style="color: #55b56c; font-weight: 500;">Assigned</span><span style="color: #1f2937;"> : ${assignedValue}</span>
        </div>
      </div>
    `;
  };

  // Get Google Maps API Key from config or environment
  // Try multiple possible environment variable names
  const googleMapsApiKey =
    import.meta.env.VITE_GOOGLE_MAPS_API_KEY || import.meta.env.REACT_APP_GOOGLE_MAPS_API_KEY || '';

  // Hyderabad coordinates for map center (between Hafeezpet and Madhapur)
  const hyderabadCenter = { lat: 17.4678, lng: 78.3779 };

  // Debug: Log API key status (without exposing the actual key)
  useEffect(() => {
    if (googleMapsApiKey) {
      console.log('✅ Google Maps API Key found:', googleMapsApiKey.substring(0, 10) + '...');
    } else {
      console.warn(
        '⚠️ Google Maps API Key not found. Please add VITE_GOOGLE_MAPS_API_KEY to your .env file'
      );
    }
  }, [googleMapsApiKey]);

  const fieldOfficerOptions = useMemo(
    () => maintenanceData.fieldOfficerData.map((officer: any) => officer.officerName),
    [maintenanceData]
  );

  // Filter field officers based on search query
  const filteredFieldOfficers = useMemo(() => {
    if (!fieldOfficerSearchQuery.trim()) {
      return fieldOfficerOptions;
    }
    const query = fieldOfficerSearchQuery.toLowerCase();
    return fieldOfficerOptions.filter(officer => officer.toLowerCase().includes(query));
  }, [fieldOfficerOptions, fieldOfficerSearchQuery]);
  const maintenanceTypeOptions = [
    'Signal Optimization',
    'Hardware Replacement',
    'Firmware Update',
    'Battery Replacement',
  ];
  const priorityLevelOptions = ['Critical', 'High', 'Medium', 'Low'];

  const handleScheduleInputChange = (field: string, value: string) => {
    setScheduleForm(prev => ({
      ...prev,
      [field]: value,
    }));
  };

  const handleScheduleSubmit = () => {
    if (!selectedModemForSchedule) return;
    const key = String(selectedModemForSchedule.id || selectedModemForSchedule.sNo);
    if (!scheduleForm.assignedOfficer) {
      alert('Please select a field officer before rescheduling.');
      return;
    }
    // Allow rescheduling - update the assignment
    setModemAssignments(prev => {
      const updated = {
        ...prev,
        [key]: scheduleForm.assignedOfficer,
      };
      // Save to localStorage immediately
      try {
        localStorage.setItem(MODEM_ASSIGNMENTS_STORAGE_KEY, JSON.stringify(updated));
      } catch (error) {
        console.error('Error saving assignments to localStorage:', error);
      }
      return updated;
    });
    setScheduleWarning(''); // Clear any warnings
    console.log('Reschedule maintenance payload:', {
      modemId: selectedModemForSchedule?.id,
      ...scheduleForm,
    });
    setIsSchedulePanelOpen(false);
    setSelectedModemForSchedule(null);
  };

  const handleOpenSchedulePanel = (modem: any) => {
    const key = String(modem?.id || modem?.sNo);
    const preAssignedOfficer =
      key && modemAssignments[key] ? modemAssignments[key] : modem?.assignedOfficer || '';
    // Clear warning since admin can reschedule
    setScheduleWarning('');
    // Reset search query
    setFieldOfficerSearchQuery('');
    setIsFieldOfficerDropdownOpen(false);
    const info = getScheduleInfo(modem);
    const fallbackDate = new Date();
    const fallbackDateValue = fallbackDate.toISOString().split('T')[0];
    const fallbackTimeValue = `${String(fallbackDate.getHours()).padStart(2, '0')}:${String(
      fallbackDate.getMinutes()
    ).padStart(2, '0')}`;
    setSelectedModemForSchedule(modem);
    setScheduleForm({
      maintenanceDate: info?.scheduledDateValue || fallbackDateValue,
      maintenanceTime: info?.scheduledTimeValue || fallbackTimeValue,
      maintenanceType: info?.maintenanceType || maintenanceTypeOptions[0],
      priorityLevel: info?.priority || priorityLevelOptions[2],
      assignedOfficer:
        preAssignedOfficer ||
        info?.technician ||
        modem?.assignedOfficer ||
        fieldOfficerOptions[0] ||
        'Field Response Team',
      notes: '',
    });
    setIsSchedulePanelOpen(true);
  };

  // Use modemsForTable to get the exact row data that matches the table display
  const currentRow = openDropdownRow
    ? modemsForTable.find(m => String(m.id || '') === String(openDropdownRow))
    : null;

  // Helper function to get modem information for the modal
  // Uses the exact data from the table row to ensure 100% match
  const getModemInfo = (modem: any) => {
    if (!modem) return null;

    // Use the modem ID directly from the table row (this is the Modem SI No)
    const modemId = modem.id || 'N/A';

    // Find matching field officer using the assignedOfficer from table row
    const officer = maintenanceData.fieldOfficerData.find(
      (o: any) => o.officerName === modem.assignedOfficer
    );

    // Extract location details - try to parse from location or use defaults
    let building = 'Building A';
    let floor = 'Floor 1';
    if (modem.location) {
      // Try to extract building and floor from location string
      // Format could be "Grid Station X - Sector Y" or "Building A - Floor 1"
      const locationParts = modem.location.split(' - ');
      if (locationParts.length >= 2) {
        // If it contains "Building" or "Floor", use it directly
        if (locationParts[0].includes('Building') || locationParts[1].includes('Floor')) {
          building = locationParts[0];
          floor = locationParts[1];
        } else {
          // Otherwise, use default format
          building = 'Building A';
          floor = 'Floor 1';
        }
      }
    }

    // Calculate installed date (assuming installed 6 months before last update or use a default)
    let installedDate = 'Jan 1, 2024 8:00 AM';
    if (modem.occurredDateTime) {
      try {
        const dateStr = modem.occurredDateTime;
        const dateMatch = dateStr.match(/(\d{2}) (\w{3}) (\d{4})/);
        if (dateMatch) {
          const [, day, month, year] = dateMatch;
          const monthMap: { [key: string]: string } = {
            Jan: '01',
            Feb: '02',
            Mar: '03',
            Apr: '04',
            May: '05',
            Jun: '06',
            Jul: '07',
            Aug: '08',
            Sep: '09',
            Oct: '10',
            Nov: '11',
            Dec: '12',
          };
          const occurredDate = new Date(`${year}-${monthMap[month] || '01'}-${day}`);
          // Set installed date to 6 months before occurred date
          const installed = new Date(occurredDate);
          installed.setMonth(installed.getMonth() - 6);
          installedDate = formatMaintenanceDate(installed.toISOString());
        }
      } catch (e) {
        installedDate = 'Jan 1, 2024 8:00 AM';
      }
    }

    // Generate version number based on modem ID (for consistency)
    const versionNumbers = ['3.2.1', '3.1.5', '3.0.8', '2.9.4', '2.8.2'];
    const versionIndex = (modemId || '').length % versionNumbers.length;
    const version = versionNumbers[versionIndex];

    const simProviders = ['Jio 4G', 'Airtel 4G'];
    const provider = simProviders[Math.abs((modemId || '').length) % simProviders.length];

    // Generate consistent dummy SIM number based on modem ID (use the same ID from table)
    const simNumber = `SIM-${String(modemId || '')
      .slice(-8)
      .padStart(8, '0')}`;
    // Modem Serial Number should match the Modem SI No from table (use the same ID)
    const modemSrNum = modemId; // Use the exact modem ID from table as Modem Serial Number

    return {
      modemId: modemId,
      modemSrNum: modemSrNum, // Modem Serial Number - matches Modem SI No from table
      simNumber: simNumber, // SIM Number
      location: `${building} - ${floor}`,
      organisation: 'Super Admin',
      subDivision: 'Sub-Division A',
      version: `FW: v${version}`,
      circle: officer?.regionArea?.split(' / ')[0] || 'North Circle',
      meterLocation: `${building} - ${floor} Modem Room`,
      connectivity: provider,
      lastUpdate: formatMaintenanceDate(modem.occurredDateTime || ''),
      installedDate: installedDate,
      signalStrength: modem.signal || 0,
      batteryLevel: modem.battery || 0,
    };
  };

  // Helper function to get issue information for the modal
  // Uses the exact data from the table row to ensure 100% match
  const getIssueInfo = (modem: any) => {
    if (!modem) return null;

    // Find matching event log entry
    const eventLogEntry = maintenanceData.eventLog.find((e: any) => e.meterSINo === modem.id);

    // Extract location details - same logic as getModemInfo
    let building = 'Building A';
    let floor = 'Floor 1';
    if (modem.location) {
      const locationParts = modem.location.split(' - ');
      if (locationParts.length >= 2) {
        if (locationParts[0].includes('Building') || locationParts[1].includes('Floor')) {
          building = locationParts[0];
          floor = locationParts[1];
        } else {
          building = 'Building A';
          floor = 'Floor 1';
        }
      }
    }

    // Calculate days pending - improved date parsing
    let daysPending = 0;
    if (modem.occurredDateTime) {
      try {
        // Parse date format: "01 Jan 2025 9:30:00 AM"
        const dateStr = modem.occurredDateTime;
        const dateMatch = dateStr.match(/(\d{2}) (\w{3}) (\d{4})/);
        if (dateMatch) {
          const [, day, month, year] = dateMatch;
          const monthMap: { [key: string]: string } = {
            Jan: '01',
            Feb: '02',
            Mar: '03',
            Apr: '04',
            May: '05',
            Jun: '06',
            Jul: '07',
            Aug: '08',
            Sep: '09',
            Oct: '10',
            Nov: '11',
            Dec: '12',
          };
          const occurredDate = new Date(`${year}-${monthMap[month] || '01'}-${day}`);
          const today = new Date();
          today.setHours(0, 0, 0, 0);
          occurredDate.setHours(0, 0, 0, 0);
          daysPending = Math.floor(
            (today.getTime() - occurredDate.getTime()) / (1000 * 60 * 60 * 24)
          );
          daysPending = daysPending > 0 ? daysPending : 0;
        }
      } catch (e) {
        daysPending = 0;
      }
    }

    // Use the assignedOfficer from the table row to ensure 100% match
    const assignedOfficer = modem.assignedOfficer || SHARED_ASSIGNED_OFFICER.name;

    return {
      modemId: modem.id || 'N/A',
      location: `${building} - ${floor}`,
      priority: modem.issues > 0 ? 'HIGH' : 'LOW',
      issueType: modem.issueType || eventLogEntry?.issueType || 'Network Failure',
      occurredAt: formatMaintenanceDate(modem.occurredDateTime || ''),
      assignedTo: assignedOfficer, // Use assignedOfficer from table row for exact match
      daysPending: daysPending,
      rootCause:
        'Network signal loss observed at concentrator. Validate uplink strength and antenna alignment.',
    };
  };

  // Helper function to get maintenance history - Only 5 most recent completed tasks
  // This shows completed maintenance tasks with different officers who completed them
  // Data structure is backend-ready for easy integration
  const getMaintenanceHistory = (modem: any) => {
    if (!modem) return [];

    // Maintenance task types that can be completed
    const maintenanceTypes = [
      'Firmware Update',
      'Signal Optimization',
      'Hardware Inspection',
      'Battery Replacement',
      'Network Configuration',
      'Antenna Alignment',
      'Power Supply Check',
      'Data Sync Verification',
      'Cable Replacement',
      'Modem Reset',
    ];

    // Different field officers who can complete tasks (using actual field officer names from data)
    const fieldOfficers = maintenanceData.fieldOfficerData.map((o: any) => o.officerName);
    // Fallback officers if fieldOfficerData is empty
    const fallbackOfficers = [
      'Priya Singh',
      'Ravi Kumar',
      'Sanjay Rao',
      'Anita Sharma',
      'Meera Pillai',
      'Deepak Chandra',
      'Vikram Patel',
      'Kavita Reddy',
    ];
    const officers = fieldOfficers.length > 0 ? fieldOfficers : fallbackOfficers;

    // Generate 15 completed maintenance tasks for pagination (5 per page = 3 pages)
    // Each task is completed by a different officer (rotating through officers)
    const historyRows = [];
    const baseDate = new Date(); // Start from today
    const completedStatus = 'Resolved'; // Only show resolved tasks
    const totalTasks = 15; // Total completed tasks for pagination

    for (let i = 0; i < totalTasks; i++) {
      const date = new Date(baseDate);
      // Spread dates: most recent is today, then going back in time
      // Days ago: 0, 3, 7, 12, 18, 25, 33, 42, 52, 63, 75, 88, 102, 117, 133
      const daysAgo =
        i === 0
          ? 0
          : i === 1
            ? 3
            : i === 2
              ? 7
              : i === 3
                ? 12
                : i === 4
                  ? 18
                  : i === 5
                    ? 25
                    : i === 6
                      ? 33
                      : i === 7
                        ? 42
                        : i === 8
                          ? 52
                          : i === 9
                            ? 63
                            : i === 10
                              ? 75
                              : i === 11
                                ? 88
                                : i === 12
                                  ? 102
                                  : i === 13
                                    ? 117
                                    : 133;
      date.setDate(date.getDate() - daysAgo);

      // Format date as "DD MMM YYYY HH:MM"
      const day = String(date.getDate()).padStart(2, '0');
      const monthNames = [
        'Jan',
        'Feb',
        'Mar',
        'Apr',
        'May',
        'Jun',
        'Jul',
        'Aug',
        'Sep',
        'Oct',
        'Nov',
        'Dec',
      ];
      const month = monthNames[date.getMonth()];
      const year = date.getFullYear();
      const hours = String(9 + (i % 8)).padStart(2, '0'); // Vary hours between 9-16
      const minutes = String(15 + (i % 45)).padStart(2, '0'); // Vary minutes

      // Rotate through different officers for each task
      const officerIndex = i % officers.length;
      const performedBy = officers[officerIndex];

      // Rotate through different maintenance types
      const typeIndex = i % maintenanceTypes.length;
      const maintenanceType = maintenanceTypes[typeIndex];

      historyRows.push({
        id: i + 1,
        title: maintenanceType,
        performedBy: performedBy, // Different officer for each task
        completedDate: `${day} ${month} ${year} ${hours}:${minutes}`, // Formatted date
        status: completedStatus, // Only completed tasks
        // Backend-ready structure:
        // - id: unique identifier
        // - title: maintenance type/task name
        // - performedBy: field officer name who completed the task
        // - completedDate: when the task was completed
        // - status: always "Completed" for this view
      });
    }

    // Return sorted by most recent first (already sorted since we go backwards from today)
    return historyRows;
  };

  const getScheduleInfo = (modem: any) => {
    if (!modem) return null;

    const eventLogEntry: any = maintenanceData.eventLog.find(
      (e: any) => String(e.meterSINo) === String(modem.id || modem.sNo)
    );

    const scheduledDateRaw =
      eventLogEntry?.scheduledDate ||
      eventLogEntry?.dateTime ||
      modem.occurredDateTime ||
      new Date().toISOString();

    const scheduledDate = formatMaintenanceDate(scheduledDateRaw);
    const scheduledDateObj = new Date(scheduledDateRaw);
    const scheduledDateValue = scheduledDateObj.toISOString().split('T')[0];
    const scheduledTimeValue = `${String(scheduledDateObj.getHours()).padStart(2, '0')}:${String(
      scheduledDateObj.getMinutes()
    ).padStart(2, '0')}`;
    const maintenanceWindow = eventLogEntry?.maintenanceWindow || '09:00 AM - 11:00 AM';

    const maintenanceType = eventLogEntry?.issueType || 'Signal Optimization';
    const priority =
      eventLogEntry?.priority ||
      (eventLogEntry?.issueStatus === 'In Progress' || (modem.issues || 0) <= 2
        ? 'Medium'
        : 'High');

    const technician = eventLogEntry?.assignedTo || modem.assignedOfficer || 'Field Response Team';
    const contactNumber = '+91 98450 12345';
    const location = modem.location || 'Building A - Floor 1';

    const checklist = [
      {
        id: 1,
        title: 'Inspect antenna alignment',
        detail: 'Adjust concentrator orientation',
        status: 'Pending',
      },
      {
        id: 2,
        title: 'Replace surge protector',
        detail: 'Install 16kA inline protector',
        status: 'Pending',
      },
      { id: 3, title: 'Firmware update', detail: 'Apply FW v3.2.4 patch', status: 'Ready' },
    ];

    const resources = [
      { id: 1, name: 'Hybrid connector kit', quantity: '1 set' },
      { id: 2, name: 'High gain antenna', quantity: '1 unit' },
      { id: 3, name: 'Cat-6 patch cable', quantity: '25 m' },
    ];

    const updates = [
      { id: 1, label: 'Ticket created', time: 'Today • 08:00 AM' },
      { id: 2, label: 'Technician assigned', time: 'Today • 08:05 AM' },
      { id: 3, label: 'Parts picked up', time: 'Today • 08:30 AM' },
    ];

    return {
      scheduledDate,
      scheduledDateValue,
      scheduledTimeValue,
      maintenanceWindow,
      maintenanceType,
      priority,
      technician,
      contactNumber,
      location,
      checklist,
      resources,
      updates,
    };
  };

  return (
    <>
      <PageC
        sections={[
          // Header section
          {
            layout: {
              type: 'grid',
              columns: 1,
              className: '',
            },
            components: [
              {
                name: 'PageHeader',
                props: {
                  title: copy.dashboardTitle,
                  showMenu: false,
                },
              },
            ],
          },
          // Cards Section - 4 cards in a row
          {
            layout: {
              type: 'grid' as const,
              columns: 4,
              gap: 'gap-4',
              className: 'p-4 bg-[#F5F7FB] dark:bg-primary-dark rounded-3xl',
            },
            components: [
              {
                name: 'Card',
                props: {
                  title: `Non-Communicating`,
                  value: String(maintenanceData.connectivityStatus.disconnected),
                  icon: 'icons/meter_managment.svg',
                  subtitle1: `${totalConnections} ${copy.singular} Commissioned`,
                  subtitle2: '',
                  bg: 'bg-stat-icon-gradient',
                  loading: isLoading,
                  containerClassName: DEVICE_CARD_CONTAINER_CLASS,
                  contentClassName: DEVICE_CARD_CONTENT_CLASS,
                  footerClassName: DEVICE_CARD_FOOTER_CLASS,
                },
              },
              {
                name: 'Card',
                props: {
                  title: 'Active Field Officers',
                  value: 6,
                  icon: 'icons/dashboard.svg',
                  subtitle1: `${SHARED_FIELD_OFFICERS_COUNT} Total Field Officers`,
                  subtitle2: '',
                  bg: 'bg-stat-icon-gradient',
                  loading: isLoading,
                  onValueClick: () => navigate(`${copy.basePath}/field-officers`),
                  containerClassName: DEVICE_CARD_CONTAINER_CLASS,
                  contentClassName: DEVICE_CARD_CONTENT_CLASS,
                  footerClassName: DEVICE_CARD_FOOTER_CLASS,
                },
              },
              {
                name: 'Card',
                props: {
                  title: 'Average Resolution Time ',
                  value: 2.5,
                  icon: 'icons/alert-triggered.svg',
                  subtitle1: `${issueStatusCounts.resolved} Resolved`,
                  // subtitle2: `${issuesResolvedThisWeek} Issues Resolved This Week`,
                  bg: 'bg-stat-icon-gradient',
                  loading: isLoading,
                  containerClassName: `${DEVICE_CARD_CONTAINER_CLASS} cursor-pointer`,
                  contentClassName: DEVICE_CARD_CONTENT_CLASS,
                  footerClassName: `${DEVICE_CARD_FOOTER_CLASS} !justify-between`,
                  onValueClick: () => navigate(`${copy.basePath}/resolved-issues`),
                },
              },
              {
                name: 'Card',
                props: {
                  title: 'Most Frequent Error',
                  value: String(todaysNonCommunicating),
                  icon: 'icons/in-progess.svg',
                  subtitle1: `Power Failure`,
                  // subtitle2: `${completedTasks} Completed`,
                  bg: 'bg-stat-icon-gradient',
                  loading: isLoading,
                  containerClassName: DEVICE_CARD_CONTAINER_CLASS,
                  contentClassName: DEVICE_CARD_CONTENT_CLASS,
                  footerClassName: `${DEVICE_CARD_FOOTER_CLASS} !justify-between`,
                },
              },
              // {
              //   name: 'Card',
              //   props: {
              //     title: 'Active Maintenance Tasks',
              //     value: String(SHARED_ACTIVE_MAINTENANCE_TASKS),
              //     icon: 'icons/in-progess.svg',
              //     subtitle1: 'Currently Active Tasks',
              //     subtitle2: '',
              //     bg: 'bg-stat-icon-gradient',
              //     loading: isLoading,
              //           containerClassName: DEVICE_CARD_CONTAINER_CLASS,
              //           contentClassName: DEVICE_CARD_CONTENT_CLASS,
              //           footerClassName: DEVICE_CARD_FOOTER_CLASS,
              //         },
              //        },
            ],
          },
          // Analytics Section - Three charts in one row (Device Maintenance only)
          ...((assetType !== 'meters'
            ? [
                {
                  layout: {
                    type: 'grid' as const,
                    columns: 3,
                    gap: 'gap-6',
                    className: 'grid grid-cols-1 lg:grid-cols-3 gap-6 p-4 items-stretch',
                  },
                  components: [
                    {
                      name: 'PieChart',
                      props: pieChartProps,
                    },
                    {
                      name: 'BarChart',
                      props: {
                        xAxisData: tasksResolvedChartData.xAxisData,
                        seriesData: tasksResolvedChartData.seriesData,
                        seriesColors: tasksResolvedChartData.seriesColors,
                        height: '400px',
                        showHeader: true,
                        headerTitle: 'Tasks Resolved',
                        showDownloadButton: false,
                        isLoading: isLoading,
                        showLegendWithPercentage: false,
                        prependTimeRangeInTitle: true,
                        showDateRangeInTitle: false,
                        availableTimeRanges: ['Weekly', 'Monthly'],
                        initialTimeRange: selectedTimeRangeDailyTasks,
                        onTimeRangeChange: (range: string) =>
                          setSelectedTimeRangeDailyTasks(range as 'Weekly' | 'Monthly'),
                        customTooltipFormatter: customTooltipFormatter,
                        showTimeRangeInTooltip: false,
                        holderClassName:
                          'h-full [&>div:first-child]:!h-[81px] [&>div:first-child]:!min-h-[81px] [&>div:first-child]:!max-h-[81px] [&>div:first-child]:overflow-hidden',
                        holderContentPadding: 'px-4 pt-4 pb-0',
                      },
                    },
                    {
                      name: 'LineChart',
                      props: {
                        xAxisData: averageTimeChartData.xAxisData,
                        seriesData: averageTimeChartData.seriesData,
                        height: '400px',
                        showHeader: true,
                        headerTitle: 'Average Resolution Time',
                        showDownloadButton: false,
                        isLoading: isLoading,
                        yAxisFormatter: formatHoursForYAxis,
                        availableTimeRanges: [],
                        prependTimeRangeInTitle: false,
                        showLegend: false,
                        holderClassName:
                          'h-full [&>div:first-child]:!h-[81px] [&>div:first-child]:!min-h-[81px] [&>div:first-child]:!max-h-[81px] [&>div:first-child]:overflow-hidden',
                        holderContentPadding: 'px-4 pt-4 pb-0',
                      },
                    },
                  ],
                },
              ]
            : [
                // Bar Chart Section - Full width below cards (for meters)
                {
                  layout: {
                    type: 'grid' as const,
                    columns: 1,
                    className: 'p-4',
                  },
                  components: [
                    {
                      name: 'BarChart',
                      props: {
                        xAxisData: barChartData.xAxisData,
                        seriesData: barChartData.seriesData,
                        seriesColors: barChartData.seriesColors,
                        height: '400px',
                        showHeader: true,
                        headerTitle: 'Tasks Resolved',
                        showDownloadButton: true,
                        isLoading: isLoading,
                        showLegendWithPercentage: false,
                        availableTimeRanges: ['Weekly', 'Monthly'],
                        initialTimeRange: selectedTimeRange,
                        onTimeRangeChange: handleMainBarChartTimeRangeChange,
                        customTooltipFormatter: customTooltipFormatter,
                        showTimeRangeInTooltip: false,
                        holderClassName: '',
                        holderContentPadding: 'px-4 pt-4 pb-0',
                      },
                    },
                  ],
                },
              ]) as SectionConfig[]),
          // Map Section - Below charts (Device Maintenance only)
          ...((assetType !== 'meters'
            ? [
                {
                  layout: {
                    type: 'grid',
                    columns: 1,
                    className: 'p-4',
                    rows: [
                      {
                        layout: 'column',
                        gap: 'gap-0',
                        className:
                          'bg-white dark:bg-primary-dark border border-primary-border dark:border-dark-border rounded-3xl overflow-hidden',
                        columns: [
                          {
                            name: 'Holder',
                            props: {
                              title: `${copy.plural} Location Map`,
                              subtitle: `View all ${copy.plural.toLowerCase()} and their status on the map`,
                              className: 'border-none rounded-t-3xl !pb-0 !mb-0',
                              contentPadding: 'p-0',
                            },
                          },
                          {
                            name: 'MaintenanceMap',
                            props: {
                              apiKey: googleMapsApiKey,
                              center: hyderabadCenter,
                              zoom: 13,
                              entityLabel: copy.singular,
                              markers: maintenanceData.mapMarkers.map(m => ({
                                id: m.id,
                                position: m.position,
                                title: m.title,
                                status: m.status,
                                issueType: m.issueType,
                                modemNumber: (m as any).assetId,
                                feeders: (m as any).feeders,
                                lastComm: (m as any).lastComm,
                                tamperAlert: (m as any).tamperAlert,
                              })),
                            },
                          },
                        ],
                      },
                    ],
                  },
                },
              ]
            : [
                // Map Section (for meters)
                {
                  layout: {
                    type: 'grid',
                    columns: 1,
                    className: 'p-4',
                    rows: [
                      {
                        layout: 'column',
                        gap: 'gap-0',
                        className:
                          'bg-white dark:bg-primary-dark border border-primary-border dark:border-dark-border rounded-3xl overflow-hidden',
                        columns: [
                          {
                            name: 'Holder',
                            props: {
                              title: `${copy.plural} Location Map`,
                              subtitle: `View all ${copy.plural.toLowerCase()} and their status on the map`,
                              className: 'border-none rounded-t-3xl !pb-0 !mb-0',
                              contentPadding: 'p-0',
                            },
                          },
                          {
                            name: 'MaintenanceMap',
                            props: {
                              apiKey: googleMapsApiKey,
                              center: hyderabadCenter,
                              zoom: 13,
                              entityLabel: copy.singular,
                              markers: maintenanceData.mapMarkers.map(m => ({
                                id: m.id,
                                position: m.position,
                                title: m.title,
                                status: m.status,
                                issueType: m.issueType,
                                modemNumber: (m as any).assetId,
                                feeders: (m as any).feeders,
                                lastComm: (m as any).lastComm,
                                tamperAlert: (m as any).tamperAlert,
                              })),
                            },
                          },
                        ],
                      },
                    ],
                  },
                },
              ]) as SectionConfig[]),
          // Modem Monitoring Dashboard Table Section
          {
            layout: {
              type: 'grid' as const,
              columns: 1,
              className: 'p-4',
              rows: [
                {
                  layout: 'column' as const,
                  gap: 'gap-0',
                  className:
                    'bg-white dark:bg-primary-dark border border-primary-border dark:border-dark-border rounded-3xl overflow-hidden w-full',
                  columns: [
                    {
                      name: 'Table',
                      props: {
                        data: modemsForTable.map((modem, index) => ({
                          ...modem,
                          sNo: index + 1,
                        })),
                        columns: [
                          { key: 'sNo', label: 'S.No', compact: 'tight' },
                          { key: 'id', label: 'Modem SI No', compact: 'tight' },
                          {
                            key: 'status',
                            label: 'Error Code',
                            compact: 'tight',
                            render: (value: string | number | boolean | null | undefined) => {
                              const status = String(value || '');
                              // Map status to error codes
                              const getErrorCode = (status: string) => {
                                switch (status.toLowerCase()) {
                                  case 'online':
                                    return '200';
                                  case 'warning':
                                    return '101';
                                  case 'offline':
                                    return '112';
                                  case 'maintenance':
                                    return '105';
                                  default:
                                    return '101';
                                }
                              };
                              const errorCode = getErrorCode(status);
                              return (
                                <span className='text-xs font-medium text-text-primary dark:text-white'>
                                  {errorCode}
                                </span>
                              );
                            },
                          },
                          {
                            key: 'issueType',
                            label: 'Error Type',
                            compact: 'tight',
                            render: (value: string | number | boolean | null | undefined) => (
                              <span className='text-sm font-medium text-text-primary dark:text-white'>
                                {String(value || 'Network Issue')}
                              </span>
                            ),
                          },
                          {
                            key: 'occurredDateTime',
                            label: 'Occurred On',
                            compact: 'tight',
                            render: (value: string | number | boolean | null | undefined) => (
                              <span className='text-sm text-text-secondary'>
                                {formatMaintenanceDate(String(value || ''))}
                              </span>
                            ),
                          },
                          {
                            key: 'lastCommunication',
                            label: 'Duration',
                            compact: 'tight',
                            render: (value: string | number | boolean | null | undefined) => (
                              <span className='text-sm text-text-secondary'>
                                {String(value || '')}
                              </span>
                            ),
                          },
                          {
                            key: 'signal',
                            label: 'Signal Strength',
                            compact: 'tight',
                            align: 'center',
                            render: (value: string | number | boolean | null | undefined) => {
                              const signalStrength = Number(value) || 0;

                              // Determine which icon to use based on signal strength
                              const getSignalIcon = (strength: number) => {
                                if (strength >= 70) return 'Signal-Strong.svg';
                                if (strength >= 40) return 'Signal-Moderate.svg';
                                return 'Signal-Weak.svg';
                              };

                              const iconSrc = getSignalIcon(signalStrength);
                              const clipId = `signal-clip-${Math.random().toString(36).slice(2, 11)}`;

                              // For weak signal, we need to show same as moderate (2 lines) but with red color
                              if (signalStrength > 0 && signalStrength < 40) {
                                // Use inline SVG for weak signal - show 2 lines like moderate but with red color
                                return (
                                  <div className='flex items-center justify-center w-full'>
                                    <svg
                                      width='24'
                                      height='24'
                                      viewBox='0 0 24 24'
                                      fill='none'
                                      xmlns='http://www.w3.org/2000/svg'
                                      className='mx-auto'
                                    >
                                      <g clipPath={`url(#${clipId})`}>
                                        {/* Center dot - red for weak signal */}
                                        <path
                                          d='M11.9945 9.78748C13.0727 9.78748 13.9539 10.6687 13.9539 11.7469C13.9539 12.825 13.0727 13.7062 11.9945 13.7062C10.9164 13.7062 10.0352 12.825 10.0352 11.7469C10.0352 10.6687 10.9164 9.78748 11.9945 9.78748Z'
                                          fill='#ef4444'
                                        />
                                        {/* Inner arc (first signal line) - red for weak signal */}
                                        <path
                                          d='M9.21953 14.5265C7.69141 12.9984 7.69141 10.5046 9.21953 8.97651L7.13828 6.89526C4.46172 9.57183 4.46172 13.9265 7.13828 16.6031L9.21953 14.5218V14.5265Z'
                                          fill='#ef4444'
                                        />
                                        {/* Middle arc (second signal line) - red for weak signal */}
                                        <path
                                          d='M18.8617 11.7515C18.8617 9.9187 18.1445 8.18901 16.8508 6.89526L14.7695 8.97651C15.5148 9.72183 15.918 10.7015 15.918 11.7515C15.918 12.8015 15.5055 13.7812 14.7695 14.5265L16.8508 16.6078C18.1445 15.314 18.8617 13.589 18.8617 11.7515Z'
                                          fill='#ef4444'
                                        />
                                        {/* Outer arcs (third signal line) - gray (inactive) for weak signal */}
                                        <path
                                          d='M5.75586 17.9906C2.31523 14.55 2.31523 8.94844 5.75586 5.50312L3.66523 3.42188C-0.914453 8.01094 -0.914453 15.4875 3.66523 20.0766L5.74648 17.9953L5.75586 17.9859V17.9906Z'
                                          fill='#F7F7F7'
                                        />
                                        <path
                                          d='M20.3254 3.42651L18.2441 5.50776C21.6848 8.94839 21.6848 14.55 18.2441 17.9953L20.3254 20.0765C24.9145 15.4875 24.9145 8.02495 20.3254 3.4312V3.42651Z'
                                          fill='#F7F7F7'
                                        />
                                      </g>
                                      <defs>
                                        <clipPath id={clipId}>
                                          <rect width='24' height='24' fill='white' />
                                        </clipPath>
                                      </defs>
                                    </svg>
                                  </div>
                                );
                              }

                              // For moderate signal, show 2 lines like weak but with orange color
                              if (signalStrength >= 40 && signalStrength < 70) {
                                return (
                                  <div className='flex items-center justify-center w-full'>
                                    <svg
                                      width='24'
                                      height='24'
                                      viewBox='0 0 24 24'
                                      fill='none'
                                      xmlns='http://www.w3.org/2000/svg'
                                      className='mx-auto'
                                    >
                                      <g clipPath={`url(#${clipId})`}>
                                        {/* Center dot - orange for moderate signal */}
                                        <path
                                          d='M11.9945 9.78748C13.0727 9.78748 13.9539 10.6687 13.9539 11.7469C13.9539 12.825 13.0727 13.7062 11.9945 13.7062C10.9164 13.7062 10.0352 12.825 10.0352 11.7469C10.0352 10.6687 10.9164 9.78748 11.9945 9.78748Z'
                                          fill='#ED8C22'
                                        />
                                        {/* Inner arc (first signal line) - orange for moderate signal */}
                                        <path
                                          d='M9.21953 14.5265C7.69141 12.9984 7.69141 10.5046 9.21953 8.97651L7.13828 6.89526C4.46172 9.57183 4.46172 13.9265 7.13828 16.6031L9.21953 14.5218V14.5265Z'
                                          fill='#ED8C22'
                                        />
                                        {/* Middle arc (second signal line) - orange for moderate signal */}
                                        <path
                                          d='M18.8617 11.7515C18.8617 9.9187 18.1445 8.18901 16.8508 6.89526L14.7695 8.97651C15.5148 9.72183 15.918 10.7015 15.918 11.7515C15.918 12.8015 15.5055 13.7812 14.7695 14.5265L16.8508 16.6078C18.1445 15.314 18.8617 13.589 18.8617 11.7515Z'
                                          fill='#ED8C22'
                                        />
                                        {/* Outer arcs (third signal line) - gray (inactive) for moderate signal */}
                                        <path
                                          d='M5.75586 17.9906C2.31523 14.55 2.31523 8.94844 5.75586 5.50312L3.66523 3.42188C-0.914453 8.01094 -0.914453 15.4875 3.66523 20.0766L5.74648 17.9953L5.75586 17.9859V17.9906Z'
                                          fill='#F7F7F7'
                                        />
                                        <path
                                          d='M20.3254 3.42651L18.2441 5.50776C21.6848 8.94839 21.6848 14.55 18.2441 17.9953L20.3254 20.0765C24.9145 15.4875 24.9145 8.02495 20.3254 3.4312V3.42651Z'
                                          fill='#F7F7F7'
                                        />
                                      </g>
                                      <defs>
                                        <clipPath id={clipId}>
                                          <rect width='24' height='24' fill='white' />
                                        </clipPath>
                                      </defs>
                                    </svg>
                                  </div>
                                );
                              }

                              // For strong signal, use the SVG file directly
                              return (
                                <div className='flex items-center justify-center w-full'>
                                  <img
                                    src={`icons/${iconSrc}`}
                                    alt='Signal Strength'
                                    className='w-6 h-6 mx-auto'
                                  />
                                </div>
                              );
                            },
                          },
                          {
                            key: 'assignedOfficer',
                            label: 'Assigned To',
                            compact: 'tight',
                            render: (value: string | number | boolean | null | undefined) => {
                              const officerName =
                                typeof value === 'string'
                                  ? value
                                  : typeof value === 'object' && value !== null && 'name' in value
                                    ? (value as { name: string }).name
                                    : '';
                              // Never show "Unassigned" - always display a name
                              // The value should already have a name from modemsForTable logic
                              return (
                                <span className='text-sm text-text-primary dark:text-white'>
                                  {officerName || SHARED_ASSIGNED_OFFICER.name}
                                </span>
                              );
                            },
                          },
                          {
                            key: 'issueStatusLabel',
                            label: 'Status',
                            compact: 'tight',
                            render: (value: string | number | boolean | null | undefined) => {
                              const statusText = String(value || 'Pending');
                              const badgeClass =
                                statusText === 'In Progress'
                                  ? 'bg-warning-light text-warning'
                                  : 'bg-danger-light text-danger';
                              return (
                                <span
                                  className={`px-3 py-1 rounded-full text-xs font-medium ${badgeClass}`}
                                >
                                  {statusText}
                                </span>
                              );
                            },
                          },
                          {
                            key: 'actions',
                            label: 'Actions',
                            compact: 'tight',
                            render: (
                              _value: string | number | boolean | null | undefined,
                              row: any
                            ) => {
                              const rowId = row.id || String(row.sNo);

                              return (
                                <div className='relative'>
                                  <button
                                    ref={el => {
                                      dropdownRefs.current[rowId] = el;
                                    }}
                                    onMouseEnter={e => {
                                      e.stopPropagation();
                                      const button = e.currentTarget;
                                      const rect = button.getBoundingClientRect();
                                      setOpenDropdownRow(rowId);
                                      setDropdownPosition({
                                        x: rect.right - 180,
                                        y: rect.bottom + 4,
                                      });
                                    }}
                                    onMouseLeave={() => {
                                      // Clear any existing timeout
                                      if (closeTimeoutRef.current) {
                                        clearTimeout(closeTimeoutRef.current);
                                      }

                                      // Close dropdown after a small delay to allow movement to dropdown
                                      closeTimeoutRef.current = setTimeout(() => {
                                        const dropdown = dropdownMenuRef.current;
                                        // Check if dropdown is being hovered
                                        if (!dropdown || !dropdown.matches(':hover')) {
                                          setOpenDropdownRow(null);
                                          setDropdownPosition(null);
                                        }
                                        closeTimeoutRef.current = null;
                                      }, 150);
                                    }}
                                    className='cursor-pointer border-2 border-primary-border hover:border-background-secondary hover:bg-transparent w-8 h-8 rounded-full bg-background-secondary flex items-center justify-center transition-all duration-200'
                                    title='Actions'
                                  >
                                    <img src='icons/eye.svg' alt='Actions' className='w-4 h-4' />
                                  </button>
                                </div>
                              );
                            },
                          },
                        ],
                        searchable: false,
                        pagination: true,
                        rowsPerPageOptions: [5, 10, 15, 25],
                        initialRowsPerPage: 10,
                        emptyMessage: 'No modems found',
                        showHeader: true,
                        headerTitle: 'Modem Performance',
                        isLoading: isLoading,
                        enableHorizontalScroll: false,
                        className: 'w-full',
                        showActions: false,
                      },
                    },
                  ],
                },
              ],
            },
          },
        ]}
      />
      {openDropdownRow &&
        dropdownPosition &&
        currentRow &&
        createPortal(
          <div
            ref={dropdownMenuRef}
            onMouseEnter={() => {
              // Clear any pending close timeout
              if (closeTimeoutRef.current) {
                clearTimeout(closeTimeoutRef.current);
                closeTimeoutRef.current = null;
              }
              // Keep dropdown open when hovering over it
              if (openDropdownRow) {
                setOpenDropdownRow(openDropdownRow);
              }
            }}
            onMouseLeave={() => {
              // Close dropdown when mouse leaves
              setOpenDropdownRow(null);
              setDropdownPosition(null);
            }}
            className='fixed z-[9999] bg-white dark:bg-primary-dark border border-primary-border dark:border-dark-border rounded-lg shadow-lg min-w-[180px] py-2 animate-fadeIn'
            style={{
              left: `${dropdownPosition.x}px`,
              top: `${dropdownPosition.y}px`,
            }}
          >
            <button
              onClick={e => {
                e.stopPropagation();
                setSelectedModemForView(currentRow);
                setIsViewModalOpen(true);
                setOpenDropdownRow(null);
                setDropdownPosition(null);
              }}
              className='w-full px-4 py-3 text-left text-sm text-text-primary dark:text-white hover:bg-background-secondary dark:hover:bg-primary-dark-light flex items-center gap-3 transition-colors'
            >
              <img src='..icons/eye.svg' alt='View Details' className='w-4 h-4' />
              <span>View Details</span>
            </button>
            <button
              onClick={e => {
                e.stopPropagation();
                setOpenDropdownRow(null);
                setDropdownPosition(null);
                handleOpenSchedulePanel(currentRow);
              }}
              className='w-full px-4 py-3 text-left text-sm text-text-primary dark:text-white hover:bg-background-secondary dark:hover:bg-primary-dark-light flex items-center gap-3 transition-colors'
            >
              <img src='icons/maintenance.svg' alt='Reschedule Maintenance' className='w-4 h-4' />
              <span>Reschedule Maintenance</span>
            </button>
          </div>,
          document.body
        )}
      {/* Right Side Panel for Schedule Maintenance */}
      {isSchedulePanelOpen && selectedModemForSchedule && (
        <>
          <div
            className={`fixed inset-0 bg-black/50 backdrop-blur-sm z-40 transition-opacity duration-300 ${
              isSchedulePanelOpen ? 'opacity-100' : 'opacity-0'
            }`}
            onClick={() => {
              setIsSchedulePanelOpen(false);
              setSelectedModemForSchedule(null);
            }}
          />
          <div
            className={`fixed top-0 right-0 h-full w-full max-w-xl shadow-2xl transform transition-transform duration-300 ease-in-out z-50 bg-gray-50 dark:bg-gray-900 ${
              isSchedulePanelOpen ? 'translate-x-0' : 'translate-x-full'
            }`}
          >
            <div className='flex flex-col h-full bg-white dark:bg-primary-dark'>
              <div className='flex items-center justify-between p-6 border-b border-primary-border dark:border-dark-border bg-white dark:bg-primary-dark sticky top-0 z-10'>
                <h2 className='text-xl font-bold text-text-primary dark:text-white'>
                  Reassign Officers
                </h2>
                <button
                  onClick={() => {
                    setIsSchedulePanelOpen(false);
                    setSelectedModemForSchedule(null);
                  }}
                  className='p-2 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-full transition-colors duration-200 cursor-pointer'
                  aria-label='Close panel'
                >
                  <svg
                    width='20'
                    height='20'
                    viewBox='0 0 24 24'
                    fill='none'
                    stroke='currentColor'
                    strokeWidth='2'
                    strokeLinecap='round'
                    strokeLinejoin='round'
                    className='text-text-secondary'
                  >
                    <line x1='18' y1='6' x2='6' y2='18'></line>
                    <line x1='6' y1='6' x2='18' y2='18'></line>
                  </svg>
                </button>
              </div>

              <div className='flex-1 overflow-y-auto p-8 bg-gray-50/70 dark:bg-primary-dark'>
                {(() => {
                  const scheduleInfo = getScheduleInfo(selectedModemForSchedule);
                  const modemInfo = getModemInfo(selectedModemForSchedule);
                  const issueInfo = getIssueInfo(selectedModemForSchedule);

                  if (!scheduleInfo) {
                    return (
                      <div className='h-full flex items-center justify-center text-text-secondary'>
                        Unable to load schedule details.
                      </div>
                    );
                  }

                  return (
                    <div className='flex flex-col gap-6'>
                      <div className='bg-white dark:bg-primary-dark border border-primary-border dark:border-dark-border rounded-3xl p-6 shadow-sm space-y-4'>
                        <div className='rounded-2xl border border-primary-border/70 dark:border-dark-border/70 bg-primary/5 dark:bg-primary/10 p-4'>
                          <p className='text-2xs uppercase tracking-wide text-text-secondary font-semibold mb-2'>
                            Modem Information
                          </p>
                          <p className='text-lg font-bold text-text-primary dark:text-white'>
                            {modemInfo?.modemId || selectedModemForSchedule?.id}
                          </p>
                          <p className='text-xs text-text-secondary'>{issueInfo?.location}</p>
                          <div className='flex items-center gap-2 mt-2'>
                            {(() => {
                              // Get error code based on modem status
                              const getErrorCode = (status: string) => {
                                switch (status?.toLowerCase()) {
                                  case 'online':
                                    return '200';
                                  case 'warning':
                                    return '101';
                                  case 'offline':
                                    return '112';
                                  case 'maintenance':
                                    return '105';
                                  default:
                                    return '101';
                                }
                              };
                              const modemStatus = selectedModemForSchedule?.status || 'warning';
                              const errorCode = getErrorCode(modemStatus);
                              return (
                                <span className='px-0 py-0.5 rounded-full text-xs font-semibold bg-background-secondary dark:bg-primary-dark-light text-text-primary dark:text-white'>
                                  Error Code : {errorCode}
                                </span>
                              );
                            })()}
                            <span className='text-xs text-text-secondary'>
                              Signal{' '}
                              {modemInfo?.signalStrength ?? selectedModemForSchedule?.signal ?? 0}%
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className='bg-white dark:bg-primary-dark border border-primary-border dark:border-dark-border rounded-3xl p-6 shadow-sm space-y-6'>
                        <div className='grid grid-cols-1 md:grid-cols-2 gap-4'>
                          <div>
                            <label className='text-xs font-semibold text-text-secondary mb-1 block'>
                              Maintenance Date <span className='text-danger'>*</span>
                            </label>
                            <input
                              type='date'
                              value={scheduleForm.maintenanceDate}
                              onChange={e =>
                                handleScheduleInputChange('maintenanceDate', e.target.value)
                              }
                              className='w-full rounded-lg border border-primary-border dark:border-dark-border bg-transparent px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40'
                            />
                          </div>
                          <div>
                            <label className='text-xs font-semibold text-text-secondary mb-1 block'>
                              Time <span className='text-danger'>*</span>
                            </label>
                            <input
                              type='time'
                              value={scheduleForm.maintenanceTime}
                              onChange={e =>
                                handleScheduleInputChange('maintenanceTime', e.target.value)
                              }
                              className='w-full rounded-lg border border-primary-border dark:border-dark-border bg-transparent px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40'
                            />
                          </div>
                        </div>

                        <div className='grid grid-cols-1 md:grid-cols-2 gap-4'>
                          <div>
                            <label className='text-xs font-semibold text-text-secondary mb-1 block'>
                              Maintenance Type <span className='text-danger'>*</span>
                            </label>
                            <select
                              value={scheduleForm.maintenanceType}
                              onChange={e =>
                                handleScheduleInputChange('maintenanceType', e.target.value)
                              }
                              className='w-full rounded-lg border border-primary-border dark:border-dark-border bg-transparent px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40'
                            >
                              {maintenanceTypeOptions.map(type => (
                                <option key={type} value={type}>
                                  {type}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div>
                            <label className='text-xs font-semibold text-text-secondary mb-1 block'>
                              Priority Level <span className='text-danger'>*</span>
                            </label>
                            <select
                              value={scheduleForm.priorityLevel}
                              onChange={e =>
                                handleScheduleInputChange('priorityLevel', e.target.value)
                              }
                              className='w-full rounded-lg border border-primary-border dark:border-dark-border bg-transparent px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40'
                            >
                              {priorityLevelOptions.map(level => (
                                <option key={level} value={level}>
                                  {level}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>

                        <div ref={fieldOfficerDropdownRef} className='relative'>
                          <label className='text-xs font-semibold text-text-secondary mb-1 block'>
                            Assign Field Officer <span className='text-danger'>*</span>
                          </label>
                          <div className='relative'>
                            <input
                              type='text'
                              value={
                                isFieldOfficerDropdownOpen
                                  ? fieldOfficerSearchQuery
                                  : scheduleForm.assignedOfficer || ''
                              }
                              onChange={e => {
                                setFieldOfficerSearchQuery(e.target.value);
                                setIsFieldOfficerDropdownOpen(true);
                              }}
                              onFocus={() => {
                                setFieldOfficerSearchQuery('');
                                setIsFieldOfficerDropdownOpen(true);
                              }}
                              placeholder='Search or select field officer...'
                              className='w-full rounded-lg border border-primary-border dark:border-dark-border bg-transparent px-3 py-2 pr-10 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40'
                            />
                            <button
                              type='button'
                              onClick={() =>
                                setIsFieldOfficerDropdownOpen(!isFieldOfficerDropdownOpen)
                              }
                              className='absolute right-2 top-1/2 -translate-y-1/2 p-1 hover:bg-gray-100 dark:hover:bg-gray-800 rounded'
                            >
                              <svg
                                width='16'
                                height='16'
                                viewBox='0 0 24 24'
                                fill='none'
                                stroke='currentColor'
                                strokeWidth='2'
                                className={`text-text-secondary transition-transform ${isFieldOfficerDropdownOpen ? 'rotate-180' : ''}`}
                              >
                                <polyline points='6 9 12 15 18 9'></polyline>
                              </svg>
                            </button>
                          </div>
                          {isFieldOfficerDropdownOpen && (
                            <div className='absolute z-50 w-full mt-1 bg-white dark:bg-primary-dark border border-primary-border dark:border-dark-border rounded-lg shadow-lg max-h-60 overflow-y-auto'>
                              {filteredFieldOfficers.length > 0 ? (
                                filteredFieldOfficers.map(officer => (
                                  <button
                                    key={officer}
                                    type='button'
                                    onClick={() => {
                                      handleScheduleInputChange('assignedOfficer', officer);
                                      setFieldOfficerSearchQuery('');
                                      setIsFieldOfficerDropdownOpen(false);
                                    }}
                                    className={`w-full text-left px-3 py-2 text-sm hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors ${
                                      scheduleForm.assignedOfficer === officer
                                        ? 'bg-primary/10 text-primary font-semibold'
                                        : 'text-text-primary dark:text-white'
                                    }`}
                                  >
                                    {officer}
                                  </button>
                                ))
                              ) : (
                                <div className='px-3 py-2 text-sm text-text-secondary text-center'>
                                  No field officers found
                                </div>
                              )}
                            </div>
                          )}
                        </div>

                        <div>
                          <label className='text-xs font-semibold text-text-secondary mb-1 block'>
                            Additional Notes
                          </label>
                          <textarea
                            rows={4}
                            value={scheduleForm.notes}
                            onChange={e => handleScheduleInputChange('notes', e.target.value)}
                            placeholder='Enter any additional notes or special instructions for the maintenance task...'
                            className='w-full rounded-lg border border-primary-border dark:border-dark-border bg-transparent px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40'
                          />
                        </div>

                        {scheduleWarning && (
                          <div className='rounded-xl border border-danger/40 bg-danger/10 text-danger text-sm px-4 py-3'>
                            {scheduleWarning}
                          </div>
                        )}

                        <div className='flex flex-col sm:flex-row sm:justify-end gap-3 pt-4 border-t border-primary-border dark:border-dark-border'>
                          <button
                            type='button'
                            onClick={() => {
                              setIsSchedulePanelOpen(false);
                              setSelectedModemForSchedule(null);
                            }}
                            className='px-6 py-3 rounded-lg border border-primary-border dark:border-dark-border text-text-primary dark:text-white font-medium hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors'
                          >
                            Cancel
                          </button>
                          <button
                            type='button'
                            onClick={handleScheduleSubmit}
                            disabled={Boolean(scheduleWarning) || !scheduleForm.assignedOfficer}
                            className={`px-6 py-3 rounded-lg font-semibold shadow-sm transition-colors ${
                              scheduleWarning || !scheduleForm.assignedOfficer
                                ? 'bg-gray-300 text-gray-500 cursor-not-allowed'
                                : 'bg-primary text-white hover:bg-primary/90'
                            }`}
                          >
                            Assign
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })()}
              </div>
            </div>
          </div>
        </>
      )}
      {/* Right Side Panel for Modem Details */}
      {isViewModalOpen && selectedModemForView && (
        <>
          {/* Backdrop */}
          <div
            className={`fixed inset-0 bg-black/50 backdrop-blur-sm z-40 transition-opacity duration-300 ${
              isViewModalOpen ? 'opacity-100' : 'opacity-0'
            }`}
            onClick={() => {
              setIsViewModalOpen(false);
              setSelectedModemForView(null);
            }}
          />
          {/* Right Side Panel */}
          <div
            className={`fixed top-0 right-0 h-full w-full max-w-[38rem] shadow-2xl transform transition-transform duration-300 ease-in-out z-50 bg-gray-50 dark:bg-gray-900 ${
              isViewModalOpen ? 'translate-x-0' : 'translate-x-full'
            }`}
          >
            <div className='flex flex-col h-full bg-white dark:bg-primary-dark'>
              {/* Panel Header */}
              <div className='flex items-center justify-between p-6 border-b border-primary-border dark:border-dark-border bg-white dark:bg-primary-dark sticky top-0 z-10'>
                <h2 className='text-xl font-bold text-text-primary dark:text-white'>
                  Modem Details
                </h2>
                <button
                  onClick={() => {
                    setIsViewModalOpen(false);
                    setSelectedModemForView(null);
                  }}
                  className='p-2 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-full transition-colors duration-200 cursor-pointer'
                  aria-label='Close panel'
                >
                  <svg
                    width='20'
                    height='20'
                    viewBox='0 0 24 24'
                    fill='none'
                    stroke='currentColor'
                    strokeWidth='2'
                    strokeLinecap='round'
                    strokeLinejoin='round'
                    className='text-text-secondary'
                  >
                    <line x1='18' y1='6' x2='6' y2='18'></line>
                    <line x1='6' y1='6' x2='18' y2='18'></line>
                  </svg>
                </button>
              </div>

              {/* Panel Content */}
              <div className='flex-1 overflow-y-auto p-8'>
                <div className='flex flex-col gap-6'>
                  {/* Merged Information Display - No Card Styling */}
                  <div className='space-y-6'>
                    {/* Header Section */}
                    <div className='mb-6 pb-4 border-b border-primary-border dark:border-dark-border'>
                      <h4 className='text-xl font-bold text-text-primary dark:text-white mb-1.5'>
                        Modem Sl No:{' '}
                        {getModemInfo(selectedModemForView)?.modemSrNum ||
                          getIssueInfo(selectedModemForView)?.modemId ||
                          'N/A'}
                      </h4>
                      <p className='text-sm text-text-secondary font-medium'>
                        {getIssueInfo(selectedModemForView)?.location ||
                          getModemInfo(selectedModemForView)?.location}
                      </p>
                      {getModemInfo(selectedModemForView)?.installedDate && (
                        <p className='text-sm text-text-secondary font-medium'>
                          Installed: {getModemInfo(selectedModemForView)?.installedDate}
                        </p>
                      )}
                    </div>

                    <div className='mb-6 pb-6 border-b border-primary-border dark:border-dark-border bg-gray-50 dark:bg-gray-900 border border-primary-border dark:border-dark-border rounded-2xl p-5 space-y-6'>
                      <div className='grid grid-cols-2 gap-5'>
                        <div className='flex items-start gap-3 group'>
                          <div className='p-2'>
                            <img
                              src='icons/alert-triggered.svg'
                              alt='Error Type'
                              className='w-5 h-5 flex-shrink-0 opacity-70'
                            />
                          </div>
                          <div className='flex-1 min-w-0'>
                            <p className='text-xs text-text-secondary mb-1.5 font-medium uppercase tracking-wide'>
                              Error Type
                            </p>
                            <p className='text-sm font-semibold text-warning dark:text-warning truncate'>
                              {getIssueInfo(selectedModemForView)?.issueType}
                            </p>
                          </div>
                        </div>
                        <div className='flex items-start gap-3 group'>
                          <div className='p-2'>
                            <img
                              src='icons/user.svg'
                              alt='Assigned To'
                              className='w-5 h-5 flex-shrink-0 opacity-70'
                            />
                          </div>
                          <div className='flex-1 min-w-0'>
                            <p className='text-xs text-text-secondary mb-1.5 font-medium uppercase tracking-wide'>
                              Assigned To
                            </p>
                            <p className='text-sm font-semibold text-text-primary dark:text-white truncate'>
                              {getIssueInfo(selectedModemForView)?.assignedTo}
                            </p>
                          </div>
                        </div>
                        <div className='flex items-start gap-3 group'>
                          <div className='p-2'>
                            <img
                              src='icons/date.svg'
                              alt='Occurred On'
                              className='w-5 h-5 flex-shrink-0 opacity-70'
                            />
                          </div>
                          <div className='flex-1 min-w-0'>
                            <p className='text-xs text-text-secondary mb-1.5 font-medium uppercase tracking-wide'>
                              Occurred On
                            </p>
                            <p className='text-sm font-semibold text-text-primary dark:text-white truncate'>
                              {getIssueInfo(selectedModemForView)?.occurredAt}
                            </p>
                          </div>
                        </div>
                        <div className='flex items-start gap-3 group'>
                          <div className='p-2'>
                            <img
                              src='icons/date.svg'
                              alt='Duration'
                              className='w-5 h-5 flex-shrink-0 opacity-70'
                            />
                          </div>
                          <div className='flex-1 min-w-0'>
                            <p className='text-xs text-text-secondary mb-1.5 font-medium uppercase tracking-wide'>
                              Duration
                            </p>
                            <p className='text-sm font-semibold text-text-primary dark:text-white truncate'>
                              {getIssueInfo(selectedModemForView)?.daysPending} days
                            </p>
                          </div>
                        </div>
                      </div>
                      <div className='pt-4 border-t border-primary-border/60 dark:border-dark-border/60'>
                        <div className='flex items-center gap-2 mb-3'>
                          <img
                            src='icons/signal.svg'
                            alt='Signal Strength'
                            className='w-5 h-5 flex-shrink-0 opacity-70'
                          />
                          <span className='text-sm text-text-secondary font-medium'>
                            Signal Strength
                          </span>
                          <span
                            className={`text-sm font-semibold ml-auto ${getSignalColor(getModemInfo(selectedModemForView)?.signalStrength || 0)}`}
                          >
                            {getModemInfo(selectedModemForView)?.signalStrength || 0}
                          </span>
                        </div>
                        <div className='w-full h-2 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden'>
                          <div
                            className={`h-full transition-all duration-500 ${
                              (getModemInfo(selectedModemForView)?.signalStrength || 0) >= 70
                                ? 'bg-positive'
                                : (getModemInfo(selectedModemForView)?.signalStrength || 0) >= 40
                                  ? 'bg-warning'
                                  : 'bg-danger'
                            }`}
                            style={{
                              width: `${getModemInfo(selectedModemForView)?.signalStrength || 0}%`,
                            }}
                          />
                        </div>
                      </div>
                    </div>

                    {/* Modem Details Grid */}
                    <div className='grid grid-cols-2 gap-5 mb-6'>
                      <div className='flex items-start gap-3 group'>
                        <div className='p-2'>
                          <img
                            src='icons/server.svg'
                            alt='Organisation'
                            className='w-5 h-5 flex-shrink-0 opacity-70'
                          />
                        </div>
                        <div className='flex-1 min-w-0'>
                          <p className='text-xs text-text-secondary mb-1.5 font-medium uppercase tracking-wide'>
                            Organisation
                          </p>
                          <p className='text-sm font-semibold text-text-primary dark:text-white truncate'>
                            {getModemInfo(selectedModemForView)?.organisation}
                          </p>
                        </div>
                      </div>
                      <div className='flex items-start gap-3 group'>
                        <div className='p-2'>
                          <img
                            src='icons/settings.svg'
                            alt='Circle'
                            className='w-5 h-5 flex-shrink-0 opacity-70'
                          />
                        </div>
                        <div className='flex-1 min-w-0'>
                          <p className='text-xs text-text-secondary mb-1.5 font-medium uppercase tracking-wide'>
                            Circle
                          </p>
                          <p className='text-sm font-semibold text-text-primary dark:text-white truncate'>
                            {getModemInfo(selectedModemForView)?.circle}
                          </p>
                        </div>
                      </div>
                      <div className='flex items-start gap-3 group'>
                        <div className='p-2'>
                          <img
                            src='icons/settings.svg'
                            alt='Sub-Division'
                            className='w-5 h-5 flex-shrink-0 opacity-70'
                          />
                        </div>
                        <div className='flex-1 min-w-0'>
                          <p className='text-xs text-text-secondary mb-1.5 font-medium uppercase tracking-wide'>
                            Sub-Division
                          </p>
                          <p className='text-sm font-semibold text-text-primary dark:text-white truncate'>
                            {getModemInfo(selectedModemForView)?.subDivision}
                          </p>
                        </div>
                      </div>
                      <div className='flex items-start gap-3 group'>
                        <div className='p-2'>
                          <img
                            src='icons/location.svg'
                            alt='Modem Location'
                            className='w-5 h-5 flex-shrink-0 opacity-70'
                          />
                        </div>
                        <div className='flex-1 min-w-0'>
                          <p className='text-xs text-text-secondary mb-1.5 font-medium uppercase tracking-wide'>
                            Modem Location
                          </p>
                          <p className='text-sm font-semibold text-text-primary dark:text-white truncate'>
                            {getModemInfo(selectedModemForView)?.meterLocation}
                          </p>
                        </div>
                      </div>
                      <div className='flex items-start gap-3 group'>
                        <div className='p-2'>
                          <img
                            src='icons/meter-bolt.svg'
                            alt='Version'
                            className='w-5 h-5 flex-shrink-0 opacity-70'
                          />
                        </div>
                        <div className='flex-1 min-w-0'>
                          <p className='text-xs text-text-secondary mb-1.5 font-medium uppercase tracking-wide'>
                            Version
                          </p>
                          <p className='text-sm font-semibold text-text-primary dark:text-white truncate'>
                            {getModemInfo(selectedModemForView)?.version}
                          </p>
                        </div>
                      </div>
                      <div className='flex items-start gap-3 group'>
                        <div className='p-2'>
                          <img
                            src='icons/signal.svg'
                            alt='Connectivity'
                            className='w-5 h-5 flex-shrink-0 opacity-70'
                          />
                        </div>
                        <div className='flex-1 min-w-0'>
                          <p className='text-xs text-text-secondary mb-1.5 font-medium uppercase tracking-wide'>
                            Connectivity
                          </p>
                          <p className='text-sm font-semibold text-text-primary dark:text-white truncate'>
                            {getModemInfo(selectedModemForView)?.connectivity}
                          </p>
                        </div>
                      </div>
                      <div className='flex items-start gap-3 group'>
                        <div className='p-2'>
                          <img
                            src='icons/sms.svg'
                            alt='SIM Number'
                            className='w-5 h-5 flex-shrink-0 opacity-70'
                          />
                        </div>
                        <div className='flex-1 min-w-0'>
                          <p className='text-xs text-text-secondary mb-1.5 font-medium uppercase tracking-wide'>
                            SIM Number
                          </p>
                          <p className='text-sm font-semibold text-text-primary dark:text-white truncate'>
                            {getModemInfo(selectedModemForView)?.simNumber || 'N/A'}
                          </p>
                        </div>
                      </div>
                      <div className='flex items-start gap-3 group'>
                        <div className='p-2'>
                          <img
                            src='icons/date.svg'
                            alt='Last Update'
                            className='w-5 h-5 flex-shrink-0 opacity-70'
                          />
                        </div>
                        <div className='flex-1 min-w-0'>
                          <p className='text-xs text-text-secondary mb-1.5 font-medium uppercase tracking-wide'>
                            Last Update
                          </p>
                          <p className='text-sm font-semibold text-text-primary dark:text-white truncate'>
                            {getModemInfo(selectedModemForView)?.lastUpdate}
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* Root Cause Analysis */}
                    <div className='bg-gray-50 dark:bg-gray-800 rounded-xl p-4 border border-primary-border dark:border-dark-border'>
                      <p className='text-xs text-text-secondary mb-3 font-semibold uppercase tracking-wide'>
                        Root Cause Analysis
                      </p>
                      <p className='text-sm text-text-primary dark:text-white leading-relaxed'>
                        {getIssueInfo(selectedModemForView)?.rootCause}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Maintenance History Section - Added gap between sections */}
                <div className='mt-6'>
                  <div className='bg-white dark:bg-primary-dark border border-primary-border dark:border-dark-border rounded-3xl overflow-hidden shadow-sm'>
                    <div className='px-6 py-5 border-b border-primary-border dark:border-dark-border bg-gray-50 dark:bg-gray-800'>
                      <h3 className='text-lg font-semibold text-text-primary dark:text-white'>
                        Maintenance History
                      </h3>
                    </div>
                    <div className='p-6'>
                      {(() => {
                        const maintenanceHistoryData = getMaintenanceHistory(selectedModemForView);

                        // Show message if no completed maintenance history
                        if (maintenanceHistoryData.length === 0) {
                          return (
                            <div className='text-center py-8'>
                              <p className='text-sm text-text-secondary'>
                                No completed maintenance history available for this modem.
                              </p>
                            </div>
                          );
                        }

                        // Pagination: 5 items per page
                        const itemsPerPage = 5;
                        const totalPages = Math.ceil(maintenanceHistoryData.length / itemsPerPage);
                        const startIndex = (maintenanceHistoryPage - 1) * itemsPerPage;
                        const endIndex = startIndex + itemsPerPage;
                        const paginatedData = maintenanceHistoryData.slice(startIndex, endIndex);

                        return (
                          <>
                            <div className='flex flex-col gap-4 mb-6'>
                              {paginatedData.map(item => (
                                <div
                                  key={item.id}
                                  className='bg-white dark:bg-primary-dark border border-primary-border dark:border-dark-border rounded-xl p-4 shadow-sm hover:shadow-md transition-shadow duration-200'
                                >
                                  <div className='flex items-start justify-between mb-3'>
                                    <h4 className='text-sm font-semibold text-text-primary dark:text-white flex-1'>
                                      {item.title}
                                    </h4>
                                    <span className='px-2 py-1 bg-positive text-white text-xs font-medium rounded-full whitespace-nowrap ml-2'>
                                      {item.status}
                                    </span>
                                  </div>
                                  <div className='space-y-2'>
                                    <div className='flex items-center gap-2 text-xs text-text-secondary'>
                                      <img
                                        src='icons/date.svg'
                                        alt='Date'
                                        className='w-4 h-4 opacity-70'
                                      />
                                      <span className='font-medium text-text-primary dark:text-white'>
                                        {item.completedDate}
                                      </span>
                                    </div>
                                  </div>
                                </div>
                              ))}
                            </div>

                            {/* Footer Section - Always show when there's data */}
                            <div className='pt-4 border-t border-primary-border dark:border-dark-border'>
                              <div className='flex items-center justify-between'>
                                <div className='flex flex-col gap-1'>
                                  <div className='text-sm text-text-secondary'>
                                    Showing {startIndex + 1} to{' '}
                                    {Math.min(endIndex, maintenanceHistoryData.length)}
                                  </div>
                                  <div className='text-sm text-text-secondary'>
                                    Total completed : {maintenanceHistoryData.length}
                                  </div>
                                </div>
                                {/* Pagination Controls - Only show when multiple pages */}
                                {totalPages > 1 && (
                                  <div className='flex items-center gap-2'>
                                    <button
                                      onClick={() =>
                                        setMaintenanceHistoryPage(prev => Math.max(1, prev - 1))
                                      }
                                      disabled={maintenanceHistoryPage === 1}
                                      className={`px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                                        maintenanceHistoryPage === 1
                                          ? 'bg-gray-200 dark:bg-gray-700 text-gray-400 dark:text-gray-500 cursor-not-allowed'
                                          : 'bg-background-secondary dark:bg-primary-dark-light text-text-primary dark:text-white hover:bg-gray-200 dark:hover:bg-gray-700'
                                      }`}
                                    >
                                      Previous
                                    </button>
                                    <div className='flex items-center gap-1'>
                                      {Array.from({ length: totalPages }, (_, i) => i + 1).map(
                                        page => (
                                          <button
                                            key={page}
                                            onClick={() => setMaintenanceHistoryPage(page)}
                                            className={`w-8 h-8 rounded-lg text-sm font-medium transition-colors ${
                                              maintenanceHistoryPage === page
                                                ? 'bg-primary text-white'
                                                : 'bg-background-secondary dark:bg-primary-dark-light text-text-primary dark:text-white hover:bg-gray-200 dark:hover:bg-gray-700'
                                            }`}
                                          >
                                            {page}
                                          </button>
                                        )
                                      )}
                                    </div>
                                    <button
                                      onClick={() =>
                                        setMaintenanceHistoryPage(prev =>
                                          Math.min(totalPages, prev + 1)
                                        )
                                      }
                                      disabled={maintenanceHistoryPage === totalPages}
                                      className={`px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                                        maintenanceHistoryPage === totalPages
                                          ? 'bg-gray-200 dark:bg-gray-700 text-gray-400 dark:text-gray-500 cursor-not-allowed'
                                          : 'bg-background-secondary dark:bg-primary-dark-light text-text-primary dark:text-white hover:bg-gray-200 dark:hover:bg-gray-700'
                                      }`}
                                    >
                                      Next
                                    </button>
                                  </div>
                                )}
                              </div>
                            </div>
                          </>
                        );
                      })()}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </>
      )}
    </>
  );
}
