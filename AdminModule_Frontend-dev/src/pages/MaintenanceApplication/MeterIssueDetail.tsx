import PageC from '@/components/global/PageC';
import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  getMaintenanceCopy,
  normalizeMaintenanceAssetType,
  formatMaintenanceDate,
} from '@/utils/maintenance';
import type { MaintenanceAssetType } from '@/utils/maintenance';

const ICON_COLOR = '#163B7C';

type ColoredIconProps = {
  src: string;
  alt: string;
  size?: number;
  className?: string;
};

const ColoredIcon: React.FC<ColoredIconProps> = ({ src, alt, size = 20, className = '' }) => (
  <span
    role="img"
    aria-label={alt}
    className={`inline-flex ${className}`}
    style={{
      width: size,
      height: size,
      backgroundColor: ICON_COLOR,
      maskImage: `url(${src})`,
      WebkitMaskImage: `url(${src})`,
      maskRepeat: 'no-repeat',
      WebkitMaskRepeat: 'no-repeat',
      maskSize: 'contain',
      WebkitMaskSize: 'contain',
      maskPosition: 'center',
      WebkitMaskPosition: 'center',
    }}
  />
);

const buildIssueDataset = (assetType: MaintenanceAssetType) => {
  const statuses = ['Non-Communicating', 'Communicating'];
  const isMeter = assetType === 'meters';
  const issueTypes = isMeter
    ? ['Voltage Fluctuation', 'Phase Failure', 'Neutral Disturbance', 'Meter Reset']
    : ['Network Failure', 'Signal Drop', 'Wire Disconnection', 'Modem Reset'];
  const issueStatuses = ['Pending', 'Resolved', 'In Progress'];
  const deviceNumbers = isMeter
    ? ['MTR-1001', 'MTR-1002', 'MTR-1003', 'MTR-1004', 'MTR-1005']
    : ['X1244179', 'X1244180', 'X1244181', 'X1244182', 'X1244183'];
  const locations = [
    'Building A - Floor 1',
    'Building A - Floor 2',
    'Building B - Floor 1',
    'Building B - Floor 2',
    'Building C - Floor 1',
  ];
  const fieldOfficers = [
    'Anita Sharma',
    'Ravi Kumar',
    'Sanjay Rao',
    'Meera Pillai',
    'Deepak Chandra',
  ];
  const priorities = ['High', 'Medium', 'Low'];
  const organizations = ['Super Admin', 'City Power Corp.', 'EnerGrid Services', 'Urban Smart Power'];
  const circles = ['North Circle', 'South Circle', 'East Circle', 'West Circle'];
  const divisions = ['Division 1', 'Division 2', 'Division 3'];
  const subDivisions = ['Sub-Division A', 'Sub-Division B', 'Sub-Division C'];
  const sections = ['Section Alpha', 'Section Beta', 'Section Gamma'];
  const assignedTeams = ['Ops Crew 1', 'Ops Crew 2', 'Ops Crew 3', 'Ops Crew 4'];

  return Array.from({ length: 52 }, (_, i) => {
    const day = 1 + (i % 28);
    const monthIndex = i % 12;
    const hour = 9 + (i % 12);
    const minute = 30 + (i % 30);
    const second = 0 + (i % 60);
    const date = new Date(2025, monthIndex, day, hour, minute, second);
    const modemSINo = deviceNumbers[i % deviceNumbers.length];

    return {
      id: String(i + 1),
      modemSINo,
      communicationStatus: statuses[i % statuses.length],
      issueType: issueTypes[i % issueTypes.length],
      issueStatus: issueStatuses[i % issueStatuses.length],
      // Store as ISO string so it can be consistently formatted by formatMaintenanceDate
      dateTime: date.toISOString(),
      location: locations[i % locations.length],
      priority: priorities[i % priorities.length],
      modemDetails: {
        type: isMeter ? 'Smart Meter' : 'Smart Modem',
        connectivity: isMeter ? (i % 2 === 0 ? '3-Phase' : '1-Phase') : i % 2 === 0 ? '4G' : 'WiFi',
        lastUpdate: new Date(
          2025,
          monthIndex,
          day,
          8 + (i % 4),
          0 + (i % 30),
          0
        ).toISOString(),
      },
      rootCause: [
        isMeter
          ? 'Voltage imbalance detected due to feeder fluctuations. Rebalance connected loads to stabilise.'
          : 'Network signal loss observed at concentrator. Validate uplink strength and antenna alignment.',
        'Physical wire damage noted near junction box. Replace damaged spur and insulate joints.',
        isMeter ? 'Manual meter reset required after firmware watch-dog trigger.' : 'Modem reset recommended to clear watchdog alert.',
        'Power supply interruption recorded at upstream panel. Inspect feeder breaker health.',
        'Hardware component failure identified by self-diagnostics. Schedule module replacement.',
        'Configuration mismatch in phase mapping. Review SCADA template and re-sync device.',
      ][i % 6],
      fieldOfficer: fieldOfficers[i % fieldOfficers.length],
      assignedTeam: assignedTeams[i % assignedTeams.length],
      organization: organizations[i % organizations.length],
      circle: circles[i % circles.length],
      division: divisions[i % divisions.length],
      subDivision: subDivisions[i % subDivisions.length],
      section: sections[i % sections.length],
      meterLocation: `${locations[i % locations.length]} Meter Room`,
      serialNumber: `SN-${100000 + i}`,
      firmwareVersion: `v${1 + (i % 2)}.${2 + (i % 4)}.${3 + (i % 5)}`,
      simOperator: i % 2 === 0 ? 'Airtel' : 'Jio',
      powerSource: i % 3 === 0 ? 'AC Power' : 'Battery Backup',
    };
  });
};

export default function MeterIssueDetail() {
  const navigate = useNavigate();
  const { assetType: assetTypeParam, assetId } = useParams();
  const assetType = normalizeMaintenanceAssetType(assetTypeParam);
  const copy = getMaintenanceCopy(assetType);
  const [selectedIssue, setSelectedIssue] = useState<any>(null);

  useEffect(() => {
    const fetchData = async () => {
      await new Promise(resolve => setTimeout(resolve, 800));

      const issues = buildIssueDataset(assetType);
      const issue = issues.find(issue => issue.modemSINo === (assetId || issues[0]?.modemSINo));
      setSelectedIssue(issue || issues[0]);
    };
    fetchData();
  }, [assetId, assetType]);

  // Helper function to calculate days pending
  const calculateDaysPending = (dateTime: string): number => {
    try {
      const date = new Date(dateTime);
      const now = new Date();
      const diffTime = now.getTime() - date.getTime();
      const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));
      return diffDays >= 0 ? diffDays : 0;
    } catch {
      return 0;
    }
  };

  // Pictorial Resolution Journey component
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

  if (!selectedIssue) {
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
                title: 'Issue Details',
                  buttonsLabel: 'Back to Event Log',
                  variant: 'secondary',
                onClick: () => navigate(copy.basePath),
                },
              },
            ],
          },
        ]}
      />
    );
  }

  const modemInfoRows = [
    { label: 'Organisation', value: selectedIssue.organization, icon: 'icons/dashboard.svg' },
    { label: 'Circle', value: selectedIssue.circle, icon: 'icons/Asset_managment.svg' },
    { label: 'Sub-Division', value: selectedIssue.subDivision, icon: 'icons/in-progess.svg' },
    { label: 'Meter Location', value: selectedIssue.meterLocation, icon: 'icons/location.svg' },
    { label: `${copy.singular} Type`, value: selectedIssue.modemDetails.type, icon: 'icons/meter.svg' },
    { label: 'Connectivity', value: selectedIssue.modemDetails.connectivity, icon: 'icons/connection.svg' },
    { label: 'Serial Number', value: selectedIssue.serialNumber, icon: 'icons/meter_managment.svg' },
    {
      label: 'Last Update',
      value: formatMaintenanceDate(selectedIssue.modemDetails.lastUpdate),
      icon: 'icons/date.svg',
    },
  ];

  const issueInfoRows = [
    { label: 'Issue Type', value: selectedIssue.issueType, icon: 'icons/eventAlert.svg' },
    { label: 'Assigned To', value: selectedIssue.fieldOfficer || 'Field Officer', icon: 'icons/user.svg' },
    {
      label: 'Occurred At',
      value: formatMaintenanceDate(selectedIssue.dateTime),
      icon: 'icons/date.svg',
    },
    {
      label: 'Days Pending',
      value: `${calculateDaysPending(selectedIssue.dateTime)} days`,
      icon: 'icons/calendar.svg',
    },
  ];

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
                title: `${copy.singular} Issue Details`,
                buttonsLabel: 'Back to Event Log',
                variant: 'secondary',
                onClick: () => navigate(copy.basePath),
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
                                <p className="text-sm text-text-secondary dark:text-text-secondary">{copy.idLabel}: {selectedIssue.modemSINo}</p>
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
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
                            {issueInfoRows.map(row => (
                              <div key={row.label} className="flex flex-col gap-2">
                                <div className="flex items-center gap-2">
                                  <ColoredIcon src={row.icon} alt={row.label} size={20} />
                                  <span className="text-sm font-medium text-text-primary dark:text-white">{row.label}</span>
                                </div>
                                <p className="text-sm text-text-secondary dark:text-text-secondary ml-7">{row.value}</p>
                              </div>
                            ))}
                          </div>
                          <div className="border-t border-primary-border dark:border-dark-border pt-6">
                            <h4 className="text-base font-bold text-text-primary dark:text-white mb-2">Root Cause Analysis</h4>
                            <p className="text-sm text-text-secondary dark:text-text-secondary leading-relaxed">
                              {selectedIssue.rootCause}
                            </p>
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

