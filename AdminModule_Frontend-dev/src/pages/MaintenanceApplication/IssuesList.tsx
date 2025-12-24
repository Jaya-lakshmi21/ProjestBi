import PageC from '@/components/global/PageC';
import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  getMaintenanceCopy,
  normalizeMaintenanceAssetType,
  formatMaintenanceDate,
} from '@/utils/maintenance';
import type { MaintenanceAssetType } from '@/utils/maintenance';

const generatePendingIssues = (assetType: MaintenanceAssetType) => {
  const issueTypes =
    assetType === 'meters'
      ? ['Voltage Fluctuation', 'Phase Failure', 'Neutral Disturbance', 'Meter Reset', 'Power Outage', 'Hardware Malfunction']
      : ['Network Failure', 'Signal Drop', 'Wire Disconnection', 'Modem Reset', 'Power Outage', 'Hardware Malfunction'];
  const priorities = ['High', 'Medium', 'Low'];
  const locations = [
    'Building A - Floor 1',
    'Building A - Floor 2',
    'Building B - Floor 1',
    'Building B - Floor 2',
    'Building C - Floor 1',
    'Building C - Floor 2',
    'Building D - Floor 1',
    'Building D - Floor 2',
  ];
  const serials =
    assetType === 'meters'
      ? ['MTR-1001', 'MTR-1002', 'MTR-1003', 'MTR-1004', 'MTR-1005', 'MTR-1006', 'MTR-1007', 'MTR-1008']
      : ['X1244179', 'X1244180', 'X1244181', 'X1244182', 'X1244183', 'X1244184', 'X1244185', 'X1244186'];
  return Array.from({ length: 12 }, (_, i) => {
    const day = 1 + (i % 28);
    const monthIndex = i % 12;
    const hour = 9 + (i % 12);
    const minute = 30 + (i % 30);
    const second = 0 + (i % 60);
    const date = new Date(2025, monthIndex, day, hour, minute, second);

    return {
      id: String(i + 1),
      sNo: i + 1,
      modemSINo: serials[i % serials.length],
      communicationStatus: 'Non-Communicating',
      issueType: issueTypes[i % issueTypes.length],
      issueStatus: 'Pending',
      // Store as ISO string so it can be consistently formatted by formatMaintenanceDate
      dateTime: date.toISOString(),
      location: locations[i % locations.length],
      priority: priorities[i % priorities.length],
      rootCause: [
        assetType === 'meters' ? 'Voltage imbalance detected' : 'Network signal loss detected',
        'Physical wire damage',
        assetType === 'meters' ? 'Manual meter reset required' : 'Modem requires reset',
        'Power supply interruption',
        'Hardware component failure',
        'Configuration error',
      ][i % 6],
    };
  });
};

const tableColumns = (idLabel: string) => [
  { key: 'sNo', label: 'S.No', spacing: 'px-1 py-1' },
  { key: 'modemSINo', label: idLabel, compact: 'tight' },
  { key: 'location', label: 'Location', compact: 'tight' },
  { key: 'issueType', label: 'Issue Type', compact: 'tight' },
  { key: 'priority', label: 'Priority', compact: 'tight' },
  { key: 'issueStatus', label: 'Issue Status', compact: 'tight' },
  { key: 'dateTime', label: 'Date & Time', compact: 'tight' },
];

export default function IssuesList() {
  const navigate = useNavigate();
  const { assetType: assetTypeParam } = useParams();
  const assetType = normalizeMaintenanceAssetType(assetTypeParam);
  const copy = getMaintenanceCopy(assetType);
  const [isLoading, setIsLoading] = useState(true);
  const [pendingIssues, setPendingIssues] = useState(() => generatePendingIssues(assetType));
  const [search, setSearch] = useState('');
  const [issueTypeFilter, setIssueTypeFilter] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('');
  const [dateRange, setDateRange] = useState({ start: '2025-01-01', end: '2025-12-31' });

  useEffect(() => {
    const fetchData = async () => {
      setIsLoading(true);
      await new Promise(resolve => setTimeout(resolve, 800));
      setPendingIssues(generatePendingIssues(assetType));
      setIsLoading(false);
    };
    fetchData();
  }, [assetType]);

  // Get unique issue types and priorities for filters
  const issueTypes = Array.from(new Set(pendingIssues.map(e => e.issueType)));
  const priorities = Array.from(new Set(pendingIssues.map(e => e.priority)));

  // Filter issues
  const filteredIssues = pendingIssues.filter(issue => {
    const searchLower = search.toLowerCase();
    const matchesSearch = !search || 
      issue.modemSINo.toLowerCase().includes(searchLower) ||
      issue.location.toLowerCase().includes(searchLower) ||
      issue.issueType.toLowerCase().includes(searchLower);
    const matchesIssueType = !issueTypeFilter || issue.issueType === issueTypeFilter;
    const matchesPriority = !priorityFilter || issue.priority === priorityFilter;
    return matchesSearch && matchesIssueType && matchesPriority;
  });

  return (
    <PageC
      sections={[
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
                title: `${copy.issueListTitle} List`,
                buttonsLabel: 'Back to Dashboard',
                variant: 'secondary',
                onClick: () => navigate(copy.basePath),
              },
            },
          ],
        },
        {
          layout: {
            type: 'column',
            gap: 'gap-4',
            className: 'bg-white dark:bg-primary-dark border border-primary-border dark:border-dark-border rounded-3xl p-4',
            rows: [
              {
                layout: 'grid',
                gridColumns: 1,
                className: 'pb-4',
                columns: [
                  {
                    name: 'Holder',
                    props: {
                      title: 'Pending Issues',
                      subtitle: `${filteredIssues.length} issue${filteredIssues.length !== 1 ? 's' : ''} found`,
                      className: 'border-none pb-2',
                    },
                  },
                ],
              },
              {
                layout: 'grid',
                gridColumns: 4,
                gap: 'gap-4',
                className: 'pb-4 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4',
                columns: [
                  {
                    name: 'Search',
                    props: {
                      value: search,
                      onChange: (e: React.ChangeEvent<HTMLInputElement>) => {
                        setSearch(e.target.value);
                      },
                      placeholder: `Search By ${copy.idLabel}, Location`,
                      showShortcut: true,
                      className: 'w-full',
                    },
                  },
                  {
                    name: 'Calendar',
                    props: {
                      value: `${dateRange.start} - ${dateRange.end}`,
                      onChange: () => {},
                      placeholder: 'Select Date Range',
                      selectionMode: 'range',
                      startDate: dateRange.start,
                      endDate: dateRange.end,
                      onRangeChange: (start: string, end: string) => {
                        setDateRange({ start, end });
                      },
                      className: 'w-full',
                    },
                  },
                  {
                    name: 'Dropdown',
                    props: {
                      name: 'issueType',
                      value: issueTypeFilter || '',
                      onChange: (e: React.ChangeEvent<HTMLSelectElement>) => {
                        setIssueTypeFilter(e.target.value);
                      },
                      options: [
                        { value: '', label: 'All Issue Types' },
                        ...issueTypes.map(type => ({ value: type, label: type })),
                      ],
                      placeholder: 'All Issue Types',
                      className: 'w-full',
                    },
                  },
                  {
                    name: 'Dropdown',
                    props: {
                      name: 'priority',
                      value: priorityFilter || '',
                      onChange: (e: React.ChangeEvent<HTMLSelectElement>) => {
                        setPriorityFilter(e.target.value);
                      },
                      options: [
                        { value: '', label: 'All Priorities' },
                        ...priorities.map(priority => ({ value: priority, label: priority })),
                      ],
                      placeholder: 'All Priorities',
                      className: 'w-full',
                    },
                  },
                ],
              },
              {
                layout: 'grid',
                gridColumns: 1,
                className: '',
                columns: [
                  {
                    name: 'Table',
                    props: {
                      data: filteredIssues,
                      columns: tableColumns(copy.idLabel).map(col => ({
                        ...col,
                        render: col.key === 'communicationStatus'
                          ? (value: string) => (
                            <span
                              className={`px-2 py-1 rounded-full text-xs font-medium whitespace-nowrap ${
                                value === 'Communicating'
                                  ? 'bg-positive-light text-positive'
                                  : 'bg-danger-light text-danger'
                              }`}
                            >
                              {value === 'Communicating' ? 'Communicating' : 'Non-Communicating'}
                            </span>
                          )
                          : col.key === 'issueStatus'
                          ? (value: string) => {
                              const normalizedValue = value === 'In Process' ? 'In Progress' : value;
                              const statusStyles: Record<string, { badgeClass: string; icon: string }> = {
                                'Resolved': {
                                  badgeClass: 'bg-positive-light text-positive',
                                  icon: 'icons/resolved.svg',
                                },
                                'Pending': {
                                  badgeClass: 'bg-warning-light text-warning',
                                  icon: 'icons/pending-payments.svg',
                                },
                                'In Progress': {
                                  badgeClass: 'bg-primary-light text-white',
                                  icon: 'icons/in-progess.svg',
                                },
                              };
                              const statusStyle = statusStyles[normalizedValue] || {
                                badgeClass: 'bg-gray-light text-gray',
                                icon: '',
                              };
                              return (
                                <span
                                  className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium whitespace-nowrap ${statusStyle.badgeClass}`}
                                >
                                  {statusStyle.icon ? (
                                    <img
                                      src={statusStyle.icon}
                                      alt={`${value} icon`}
                                      className="w-4 h-4"
                                    />
                                  ) : null}
                                  {value}
                                </span>
                              );
                            }
                          : col.key === 'priority'
                          ? (value: string) => {
                              const priorityColors: Record<string, string> = {
                                'High': 'bg-danger-light text-danger',
                                'Medium': 'bg-warning-light text-warning',
                                'Low': 'bg-positive-light text-positive',
                              };
                              return (
                                <span
                                  className={`px-2 py-1 rounded-full text-xs font-medium whitespace-nowrap ${
                                    priorityColors[value] || 'bg-gray-light text-gray'
                                  }`}
                                >
                                  {value}
                                </span>
                              );
                            }
                          : col.key === 'dateTime'
                          ? (value: string) => (
                              <span className="whitespace-nowrap">{formatMaintenanceDate(value)}</span>
                            )
                          : undefined,
                      })),
                      searchable: false,
                      pagination: true,
                      rowsPerPageOptions: [5, 10, 15, 25],
                      initialRowsPerPage: 10,
                      emptyMessage: search || issueTypeFilter || priorityFilter
                        ? 'No issues found matching your filters'
                        : 'No Pending Issues Found',
                      showHeader: false,
                      isLoading: isLoading,
                      enableHorizontalScroll: false,
                      className: 'w-full',
                      actions: [
                        {
                          label: 'View',
                          icon: 'icons/eye.svg',
                          onClick: (row: any) => {
                            navigate(`${copy.basePath}/pending-issues/${row.id}`);
                          },
                        },
                      ],
                      showActions: true,
                    },
                  },
                ],
              },
            ],
          },
        },
      ]}
    />
  );
}

