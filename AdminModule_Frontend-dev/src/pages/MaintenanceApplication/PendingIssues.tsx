import PageC from '@/components/global/PageC';
import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  getMaintenanceCopy,
  normalizeMaintenanceAssetType,
  formatMaintenanceDate,
} from '@/utils/maintenance';
import type { MaintenanceAssetType } from '@/utils/maintenance';

const ICON_FILTER =
  'brightness(0) saturate(100%) invert(15%) sepia(35%) saturate(3388%) hue-rotate(193deg) brightness(94%) contrast(93%)';

type ColoredIconProps = {
  src: string;
  alt: string;
  size?: number;
  className?: string;
};

const ColoredIcon: React.FC<ColoredIconProps> = ({ src, alt, size = 20, className = '' }) => (
  <img
    src={src}
    alt={alt}
    loading="lazy"
    className={className}
    style={{
      width: size,
      height: size,
      objectFit: 'contain',
      filter: ICON_FILTER,
    }}
  />
);

const buildPendingIssues = (assetType: MaintenanceAssetType) => {
  const serials =
    assetType === 'meters'
      ? ['MTR-1001', 'MTR-1002', 'MTR-1003']
      : ['X1244179', 'X1244180', 'X1244181'];
  const typeLabel = assetType === 'meters' ? 'Meter' : 'Modem';
  const connectivity = assetType === 'meters' ? ['3-Phase', '1-Phase', 'LT Grid'] : ['4G', 'WiFi', 'NB-IoT'];
  const organizations = ['Super Admin', 'City Power Corp.', 'EnerGrid Services', 'Urban Smart Power'];
  const circles = ['North Circle', 'South Circle', 'East Circle', 'West Circle'];
  const divisions = ['Division 1', 'Division 2', 'Division 3'];
  const subDivisions = ['Sub-Division A', 'Sub-Division B', 'Sub-Division C'];
  const sections = ['Section Alpha', 'Section Beta', 'Section Gamma'];
  const fieldOfficers = ['Anita Sharma', 'Ravi Kumar', 'Sanjay Rao'];

  return Array.from({ length: 3 }, (_, i) => ({
    id: String(i + 1),
    sNo: i + 1,
    modemSINo: serials[i % serials.length],
    communicationStatus: 'Non-Communicating',
    issueType:
      assetType === 'meters'
        ? ['Voltage Fluctuation', 'Phase Failure', 'Meter Reset'][i % 3]
        : ['Network Failure', 'Wire Disconnection', 'Modem Reset'][i % 3],
    issueStatus: ['Pending', 'In Progress', 'Pending'][i % 3],
    dateTime: '15 Jan 2025 09:30:00 AM',
    location: ['Building A - Floor 1', 'Building B - Floor 2', 'Building C - Floor 3'][i % 3],
    modemDetails: {
      type: `Smart ${typeLabel}`,
      connectivity: connectivity[i % connectivity.length],
      lastUpdate: ['15 Jan 2025 08:00:00 AM', '15 Jan 2025 07:30:00 AM', '15 Jan 2025 06:00:00 AM'][i % 3],
    },
    rootCause:
      assetType === 'meters'
        ? [
            'Voltage imbalance detected due to feeder fluctuations. Rebalance connected loads.',
            'Phase-B failure detected at upstream feeder. Inspect breaker.',
            'Manual reset required after firmware watchdog trigger.',
          ][i % 3]
        : [
            'Network signal loss detected at concentrator. Validate uplink strength.',
            'Physical wire damage noted near junction box. Replace damaged spur.',
            `${typeLabel} requires reset due to watchdog alert.`,
          ][i % 3],
    priority: ['High', 'Medium', 'Low'][i % 3],
    organization: organizations[i % organizations.length],
    circle: circles[i % circles.length],
    division: divisions[i % divisions.length],
    subDivision: subDivisions[i % subDivisions.length],
    section: sections[i % sections.length],
    meterLocation: `${['Building A', 'Building B', 'Building C'][i % 3]} Meter Room`,
    serialNumber: `SN-${200000 + i}`,
    signalStrength: `-${70 + i * 3} dBm`,
    simOperator: i % 2 === 0 ? 'Airtel' : 'Jio',
    powerSource: i % 2 === 0 ? 'AC Power' : 'Battery Backup',
    fieldOfficer: fieldOfficers[i % fieldOfficers.length],
  }));
};

const getTableColumns = (idLabel: string) => [
  { key: 'sNo', label: 'S.No', spacing: 'px-1 py-1' },
  { key: 'modemSINo', label: idLabel, compact: 'tight' },
  { key: 'location', label: 'Location', compact: 'tight' },
  { key: 'issueType', label: 'Issue Type', compact: 'tight' },
  { key: 'priority', label: 'Priority', compact: 'tight' },
  { key: 'issueStatus', label: 'Issue Status', compact: 'tight' },
  { key: 'dateTime', label: 'Date & Time', compact: 'tight' },
];

export default function PendingIssues() {
  const navigate = useNavigate();
  const { assetType: assetTypeParam, issueId } = useParams();
  const assetType = normalizeMaintenanceAssetType(assetTypeParam);
  const copy = getMaintenanceCopy(assetType);
  const [isLoading, setIsLoading] = useState(true);
  const [pendingIssues, setPendingIssues] = useState(() => buildPendingIssues(assetType));
  const [search, setSearch] = useState('');

  useEffect(() => {
    const fetchData = async () => {
      setIsLoading(true);
      await new Promise(resolve => setTimeout(resolve, 1000));
      setPendingIssues(buildPendingIssues(assetType));
      setIsLoading(false);
    };
    fetchData();
  }, [assetType]);

  // If issueId is provided, show detail view
  const selectedIssue = issueId 
    ? pendingIssues.find(issue => issue.id === issueId)
    : null;

  const filteredIssues = pendingIssues.filter(issue => {
    if (!search) return true;
    return (
      issue.modemSINo.toLowerCase().includes(search.toLowerCase()) ||
      issue.location.toLowerCase().includes(search.toLowerCase()) ||
      issue.issueType.toLowerCase().includes(search.toLowerCase())
    );
  });

  // Helper function to calculate days pending
  const calculateDaysPending = (dateTime: string): number => {
    try {
      // Parse date like "15 Jan 2025 09:30:00 AM"
      const date = new Date(dateTime);
      const now = new Date();
      const diffTime = now.getTime() - date.getTime();
      const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));
      return diffDays >= 0 ? diffDays : 0;
    } catch {
      return 0;
    }
  };

  // Pictorial Resolution Journey component - Optimized to prevent flickering
  const ResolutionJourney = React.memo(({ issueStatus }: { issueStatus: string }) => {
    const steps = React.useMemo(() => [
      { 
        icon: 'icons/alert-triggered.svg', 
        label: 'Issue Detected', 
        description: 'System detects communication loss',
        status: 'completed' as const,
      },
      { 
        icon: 'icons/dashboard.svg', 
        label: 'Diagnosis', 
        description: 'Root cause analysis',
        status: 'completed' as const,
      },
      { 
        icon: 'icons/Asset_managment.svg', 
        label: 'Repair', 
        description: 'Issue resolution in progress',
        status: issueStatus === 'In Progress' ? 'active' as const : issueStatus === 'Resolved' ? 'completed' as const : 'pending' as const,
      },
      { 
        icon: 'icons/resolved.svg', 
        label: 'Resolved', 
        description: 'Communication restored',
        status: issueStatus === 'Resolved' ? 'completed' as const : 'pending' as const,
      },
    ], [issueStatus]);

    return (
      <div className="w-full py-10 px-6 md:px-8">
        <div className="flex items-center justify-between w-full max-w-full">
          {steps.map((step, index) => {
            const isCompleted = step.status === 'completed';
            const isActive = step.status === 'active';
            
            return (
              <React.Fragment key={`journey-step-${index}-${step.status}`}>
                <div className="flex flex-col items-center gap-4 flex-1 min-w-[140px] max-w-[220px]">
                  <div className={`relative w-20 h-20 rounded-full flex items-center justify-center border-2 transition-all duration-200 ${
                    isCompleted 
                      ? 'bg-gradient-to-br from-green-100 to-green-200 border-green-400 shadow-lg' 
                      : isActive
                      ? 'bg-gradient-to-br from-blue-100 to-blue-200 border-blue-500 shadow-xl ring-4 ring-blue-200 ring-opacity-60'
                      : 'bg-background-secondary border-primary-border dark:bg-primary-dark-light dark:border-dark-border'
                  }`}>
                    <ColoredIcon
                      src={step.icon}
                      alt={step.label}
                      size={40}
                      className={`z-10 relative transition-opacity duration-200 ${isCompleted || isActive ? 'opacity-100' : 'opacity-40'}`}
                    />
                  </div>
                  <div className="text-center w-full px-2">
                    <p className={`text-base font-bold mb-1 ${
                      isCompleted 
                        ? 'text-green-600 dark:text-green-400' 
                        : isActive
                        ? 'text-blue-600 dark:text-blue-400'
                        : 'text-text-secondary dark:text-text-secondary'
                    }`}>
                      {step.label}
                    </p>
                    <p className="text-xs text-text-secondary leading-relaxed">{step.description}</p>
                  </div>
                </div>
                {index < steps.length - 1 && (
                  <div className="flex-1 h-1 bg-primary-border dark:bg-dark-border mx-3 md:mx-6 relative min-w-[40px] max-w-[120px]">
                    <div 
                      className={`absolute top-1/2 left-0 h-full transform -translate-y-1/2 transition-all duration-700 ease-out ${
                        isCompleted ? 'bg-gradient-to-r from-green-400 to-green-500' : 'bg-transparent'
                      }`}
                      style={{ width: isCompleted ? '100%' : '0%' }}
                    />
                  </div>
                )}
              </React.Fragment>
            );
          })}
        </div>
      </div>
    );
  });
  
  ResolutionJourney.displayName = 'ResolutionJourney';

  if (selectedIssue) {
    const modemInfoRows = [
      { label: 'Organisation', value: selectedIssue.organization, icon: 'icons/dashboard.svg' },
      { label: 'Circle', value: selectedIssue.circle, icon: 'icons/Asset_managment.svg' },
      { label: 'Division', value: selectedIssue.division, icon: 'icons/meter_managment.svg' },
      { label: 'Sub-Division', value: selectedIssue.subDivision, icon: 'icons/in-progess.svg' },
      { label: 'Section', value: selectedIssue.section, icon: 'icons/resolved.svg' },
      { label: 'Meter Location', value: selectedIssue.meterLocation, icon: 'icons/location.svg' },
      { label: `${copy.singular} Type`, value: selectedIssue.modemDetails.type, icon: 'icons/meter.svg' },
      { label: 'Connectivity', value: selectedIssue.modemDetails.connectivity, icon: 'icons/connection.svg' },
      { label: 'Serial Number', value: selectedIssue.serialNumber, icon: 'icons/meter_managment.svg' },
      // { label: 'Signal Strength', value: selectedIssue.signalStrength, icon: 'icons/connection.svg' },
      // { label: 'SIM Operator', value: selectedIssue.simOperator, icon: 'icons/eventAlert.svg' },
      // { label: 'Power Source', value: selectedIssue.powerSource, icon: 'icons/time-twenty-four.svg' },
      { label: 'Last Update', value: selectedIssue.modemDetails.lastUpdate, icon: 'icons/date.svg' },
      // { label: 'Location', value: selectedIssue.location, icon: 'icons/location.svg' },
    ];

    // Detail view for a specific issue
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
                title: copy.detailTitle,
                buttonsLabel: 'Back to Pending Issues',
                  variant: 'secondary',
                onClick: () => navigate(`${copy.basePath}/pending-issues`),
                },
              },
            ],
          },
          {
            layout: {
              type: 'grid',
              columns: 2,
              gap: 'gap-6',
              className: 'grid grid-cols-1 lg:grid-cols-2 gap-6 p-4',
              rows: [
                {
                  layout: 'column',
                  gap: 'gap-0',
                  className: 'bg-white dark:bg-primary-dark border border-primary-border dark:border-dark-border rounded-3xl overflow-hidden',
                  columns: [
                    {
                      name: 'Holder',
                      props: {
                        title: `${copy.singular} Information`,
                        className: 'border-none rounded-t-3xl',
                        children: (
                          <div className="p-6">
                            <div className="flex items-start justify-between mb-6">
                              <div>
                                <h3 className="text-xl font-bold text-text-primary dark:text-white mb-1">{selectedIssue.location}</h3>
                                <p className="text-sm text-text-secondary dark:text-text-secondary">
                                  {copy.idLabel}: {selectedIssue.modemSINo}
                                </p>
                              </div>
                            </div>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
                              {modemInfoRows.map(row => (
                                <div key={row.label} className="flex flex-col gap-2">
                                  <div className="flex items-center gap-2">
                                    <ColoredIcon src={row.icon} alt={row.label} size={20} />
                                    <span className="text-sm font-medium text-text-primary dark:text-white">{row.label}</span>
                                  </div>
                                  <p className="text-sm text-text-secondary dark:text-text-secondary ml-7">{row.value}</p>
                                </div>
                              ))}
                            </div>
                          </div>
                        ),
                      },
                    },
                  ],
                },
                {
                  layout: 'column',
                  gap: 'gap-0',
                  className: 'bg-white dark:bg-primary-dark border border-primary-border dark:border-dark-border rounded-3xl overflow-hidden',
                  columns: [
                    {
                      name: 'Holder',
                      props: {
                        title: 'Issue Information',
                        className: 'border-none rounded-t-3xl',
                        children: (
                          <div className="p-6">
                            <div className="flex items-start justify-between mb-6">
                              <div>
                                <h3 className="text-xl font-bold text-text-primary dark:text-white mb-1">{selectedIssue.location}</h3>
                                <p className="text-sm text-text-secondary dark:text-text-secondary">{copy.idLabel}: {selectedIssue.modemSINo}</p>
                              </div>
                              <div className={`px-3 py-1 rounded-lg text-xs font-semibold text-white uppercase ${
                                selectedIssue.priority === 'High' || selectedIssue.priority === 'CRITICAL' 
                                  ? 'bg-red-500' 
                                  : selectedIssue.priority === 'Medium' 
                                  ? 'bg-orange-500' 
                                  : 'bg-green-500'
                              }`}>
                                {selectedIssue.priority}
                              </div>
                            </div>
                            <div className="grid grid-cols-2 gap-6 mb-6">
                              <div className="flex flex-col gap-2">
                              <div className="flex items-center gap-2">
                                <ColoredIcon src="icons/location.svg" alt="Location" size={20} />
                                <span className="text-sm font-medium text-text-primary dark:text-white">Location</span>
                              </div>
                                <p className="text-sm text-text-secondary dark:text-text-secondary ml-7">{selectedIssue.location}</p>
                              </div>
                              <div className="flex flex-col gap-2">
                              <div className="flex items-center gap-2">
                                <ColoredIcon src="icons/eventAlert.svg" alt="Issue Type" size={20} />
                                <span className="text-sm font-medium text-text-primary dark:text-white">Issue Type</span>
                              </div>
                                <p className="text-sm text-text-secondary dark:text-text-secondary ml-7">{selectedIssue.issueType}</p>
                              </div>
                              <div className="flex flex-col gap-2">
                              <div className="flex items-center gap-2">
                                <ColoredIcon src="icons/user.svg" alt="Assigned By" size={20} />
                                <span className="text-sm font-medium text-text-primary dark:text-white">Assigned By</span>
                              </div>
                                <p className="text-sm text-text-secondary dark:text-text-secondary ml-7">
                                  Assigned by {selectedIssue.fieldOfficer || 'Field Officer'}
                                </p>
                              </div>
                              <div className="flex flex-col gap-2">
                              <div className="flex items-center gap-2">
                              <ColoredIcon src="icons/date.svg" alt="Occurred At" size={20} />
                              <span className="text-sm font-medium text-text-primary dark:text-white">Occurred At</span>
                              </div>
                                <p className="text-sm text-text-secondary dark:text-text-secondary ml-7">
                                  {formatMaintenanceDate(selectedIssue.dateTime)}
                                </p>
                              </div>
                              <div className="flex flex-col gap-2">
                              <div className="flex items-center gap-2">
                                <ColoredIcon src="icons/calendar.svg" alt="Days Pending" size={20} />
                                <span className="text-sm font-medium text-text-primary dark:text-white">Days Pending</span>
                              </div>
                                <p className="text-sm text-text-secondary dark:text-text-secondary ml-7">{calculateDaysPending(selectedIssue.dateTime)} days</p>
                              </div>
                            </div>
                            <div className="border-t border-primary-border dark:border-dark-border pt-6">
                              <h4 className="text-base font-bold text-text-primary dark:text-white mb-2">Root Cause Analysis</h4>
                              <p className="text-sm text-text-secondary dark:text-text-secondary leading-relaxed">{selectedIssue.rootCause}</p>
                            </div>
                          </div>
                        ),
                      },
                    },
                  ],
                },
              ],
            },
          },
          {
            layout: {
              type: 'grid',
              columns: 1,
              className: 'p-4 w-full',
              rows: [
                {
                  layout: 'column',
                  gap: 'gap-0',
                  className: 'bg-white dark:bg-primary-dark border border-primary-border dark:border-dark-border rounded-3xl overflow-hidden w-full',
                  columns: [
                    {
                      name: 'Holder',
                      props: {
                        title: 'Resolution Journey',
                        className: 'border-none rounded-t-3xl',
                        children: (
                          <div className="w-full">
                            <p className="text-sm text-text-secondary mb-6 px-4">Track the progress of issue resolution</p>
                            <div className="w-full">
                              <ResolutionJourney issueStatus={selectedIssue.issueStatus} />
                            </div>
                          </div>
                        ),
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

  // List view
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
                title: copy.pendingIssuesTitle,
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
            className: 'w-full',
            rows: [
              {
                layout: 'grid',
                gridColumns: 1,
                className: 'w-full',
                columns: [
                  {
                    name: 'Table',
                    props: {
                      data: filteredIssues,
                      columns: getTableColumns(copy.idLabel).map(col => ({
                        ...col,
                        render: col.key === 'communicationStatus'
                          ? (value: string) => (
                            <span
                              className={`px-2 py-1 rounded-full text-xs font-medium ${
                                value === 'Communicating'
                                  ? 'bg-positive-light text-positive'
                                  : 'bg-danger-light text-danger'
                              }`}
                            >
                              {value}
                            </span>
                          )
                          : col.key === 'issueStatus'
                          ? (value: string) => {
                              const statusColors: Record<string, string> = {
                                'Resolved': 'bg-positive-light text-positive',
                                'Pending': 'bg-warning-light text-warning',
                                'In Progress': 'bg-primary-light text-white',
                              };
                              return (
                                <span
                                  className={`px-2 py-1 rounded-full text-xs font-medium whitespace-nowrap ${
                                    statusColors[value] || 'bg-gray-light text-gray'
                                  }`}
                                >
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
                                  className={`px-2 py-1 rounded-full text-xs font-medium ${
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
                      searchable: true,
                      pagination: true,
                      rowsPerPageOptions: [5, 10, 15, 25],
                      search: true,
                      initialRowsPerPage: 10,
                      emptyMessage: search
                        ? 'No issues found matching your search'
                        : 'No Pending Issues Found',
                      showHeader: true,
                      headerTitle: `Pending Issues ${
                        search ? `(${filteredIssues.length} results)` : ''
                      }`,
                      isLoading: isLoading,
                      enableHorizontalScroll: false,
                      className: 'w-full',
                      onSearch: (value: string) => setSearch(value),
                      onRowClick: (row: any) => {
                        navigate(`${copy.basePath}/pending-issues/${row.id}`);
                      },
                      showActions: true,
                      actions: [
                        {
                          label: 'View Details',
                          icon: 'icons/eye.svg',
                          onClick: (row: any) => {
                            navigate(`${copy.basePath}/pending-issues/${row.id}`);
                          },
                        },
                      ],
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

