import PageC from '@/components/global/PageC';
import { useState, useEffect, useMemo } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  getMaintenanceCopy,
  normalizeMaintenanceAssetType,
} from '@/utils/maintenance';
import { createMaintenanceData } from './maintenanceData';

const getTableColumns = (idLabel: string) => [
  { key: 'sNo', label: 'S.No', spacing: 'px-1 py-1' },
  { key: 'modemSINo', label: idLabel, compact: 'tight' },
  { key: 'location', label: 'Location', compact: 'tight' },
  { key: 'issueType', label: 'Issue Type', compact: 'tight' },
  { key: 'priority', label: 'Priority', compact: 'tight' },
  { key: 'resolvedDate', label: 'Resolved Date', compact: 'tight' },
  { key: 'resolvedBy', label: 'Resolved By', compact: 'tight' },
];

export default function ResolvedIssues() {
  const navigate = useNavigate();
  const { assetType: assetTypeParam, issueId } = useParams();
  const assetType = normalizeMaintenanceAssetType(assetTypeParam);
  const copy = getMaintenanceCopy(assetType);
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [maintenanceData] = useState(() => createMaintenanceData(assetType));

  useEffect(() => {
    const fetchData = async () => {
      setIsLoading(true);
      await new Promise(resolve => setTimeout(resolve, 800));
      setIsLoading(false);
    };
    fetchData();
  }, [assetType]);

  // Get resolved issues from eventLog
  const resolvedIssues = useMemo(() => {
    const resolved = maintenanceData.eventLog
      .filter((issue: any) => issue.issueStatus === 'Resolved')
      .map((issue: any, index: number) => {
        // Get field officer data for resolved by
        const fieldOfficers = maintenanceData.fieldOfficerData || [];
        const resolvedOfficer = fieldOfficers[index % fieldOfficers.length]?.officerName || 'System';
        
        // Generate location data
        const locations = [
          'Building A - Floor 1',
          'Building B - Floor 2',
          'Building C - Floor 3',
          'Building D - Floor 1',
          'Building E - Floor 2',
        ];
        
        // Generate priority
        const priorities = ['High', 'Medium', 'Low'];
        
        return {
          ...issue,
          location: locations[index % locations.length],
          priority: priorities[index % priorities.length],
          resolvedDate: issue.dateTime,
          resolvedBy: resolvedOfficer,
        };
      });
    
    // Sort by date (most recent first)
    return resolved.sort((a: any, b: any) => {
      const dateA = new Date(a.resolvedDate);
      const dateB = new Date(b.resolvedDate);
      return dateB.getTime() - dateA.getTime();
    });
  }, [maintenanceData]);

  // If issueId is provided, show detail view
  const selectedIssue = issueId 
    ? resolvedIssues.find((issue: any) => issue.id === issueId)
    : null;

  const filteredIssues = resolvedIssues.filter((issue: any) => {
    if (!search) return true;
    return (
      issue.modemSINo?.toLowerCase().includes(search.toLowerCase()) ||
      issue.location?.toLowerCase().includes(search.toLowerCase()) ||
      issue.issueType?.toLowerCase().includes(search.toLowerCase()) ||
      issue.resolvedBy?.toLowerCase().includes(search.toLowerCase())
    );
  });

  // Table data for PageC
  const tableData = useMemo(() => {
    return filteredIssues.map((issue: any) => ({
      sNo: issue.sNo || issue.id,
      modemSINo: issue.modemSINo || issue.meterSINo || 'N/A',
      location: issue.location || 'N/A',
      issueType: issue.issueType || 'N/A',
      priority: issue.priority || 'N/A',
      resolvedDate: issue.resolvedDate || issue.dateTime || 'N/A',
      resolvedBy: issue.resolvedBy || 'N/A',
      id: issue.id,
    }));
  }, [filteredIssues]);

  if (selectedIssue) {
    // Detail view - similar to PendingIssues detail view but for resolved
    const modemInfoRows = [
      { label: 'Issue Type', value: selectedIssue.issueType, icon: 'icons/alert-triggered.svg' },
      { label: 'Status', value: selectedIssue.issueStatus, icon: 'icons/resolved.svg' },
      { label: 'Resolved Date', value: selectedIssue.resolvedDate, icon: 'icons/date.svg' },
      { label: 'Resolved By', value: selectedIssue.resolvedBy, icon: 'icons/user.svg' },
      { label: 'Location', value: selectedIssue.location, icon: 'icons/location.svg' },
      { label: 'Priority', value: selectedIssue.priority, icon: 'icons/priority.svg' },
    ];

    const sections: any[] = [
      {
        layout: {
          type: 'grid' as const,
          columns: 1,
          className: '',
        },
        components: [
          {
            name: 'PageHeader',
            props: {
              title: `Resolved Issue Details - ${selectedIssue.modemSINo || selectedIssue.meterSINo}`,
              buttonsLabel: 'Back to Resolved Issues',
              variant: 'secondary' as const,
              onClick: () => navigate(`/maintenance-application/${assetType}/resolved-issues`),
            },
          },
        ],
      },
      {
        layout: {
          type: 'grid' as const,
          columns: 2,
          gap: 'gap-6',
          className: 'grid grid-cols-1 lg:grid-cols-2 gap-6 p-4',
        },
        components: modemInfoRows.map((row) => ({
          name: 'Card',
          props: {
            title: row.label,
            value: row.value,
            icon: row.icon,
            bg: 'bg-stat-icon-gradient',
            className: 'transition-all duration-300 ease-in-out hover:shadow-lg transform hover:scale-[1.02]',
          },
        })),
      },
    ];

    return (
      <div className="animate-fadeIn">
        <PageC sections={sections} />
      </div>
    );
  }

  // List view
  const sections: any[] = [
    {
      layout: {
        type: 'grid' as const,
        columns: 1,
        className: '',
      },
      components: [
        {
          name: 'PageHeader',
          props: {
            title: 'Resolved Issues',
            // subtitle: `View all resolved ${copy.plural.toLowerCase()} issues`,
            buttonsLabel: 'Back to Dashboard',
            variant: 'secondary' as const,
            onClick: () => navigate(`/maintenance-application/${assetType}`),
          },
        },
      ],
    },
    {
      layout: {
        type: 'grid' as const,
        columns: 1,
        className: 'p-4 w-full',
      },
      components: [
        {
          name: 'Table',
          props: {
            data: tableData,
            columns: getTableColumns(copy.singular === 'Modem' ? 'Modem Serial No' : 'Meter Serial No'),
            searchable: false,
            sortable: true,
            pagination: true,
            rowsPerPageOptions: [5, 10, 15, 25],
            initialRowsPerPage: 10,
            loading: isLoading,
            onRowClick: (row: any) => {
              navigate(`/maintenance-application/${assetType}/resolved-issues/${row.id}`);
            },
            emptyMessage: `No resolved issues found for ${copy.plural.toLowerCase()}`,
            showHeader: true,
            headerTitle: 'Resolved Issues',
            enableHorizontalScroll: false,
            className: 'w-full [&_table]:border-separate [&_table]:border-spacing-y-2 [&_table]:border-spacing-x-0 [&_tbody_tr]:bg-white [&_tbody_tr]:dark:bg-primary-dark [&_tbody_tr]:border [&_tbody_tr]:border-primary-border [&_tbody_tr]:dark:border-dark-border [&_tbody_tr]:rounded-lg',
            rowClassName: 'cursor-pointer',
            onSearch: (term: string) => setSearch(term),
          },
        },
      ],
    },
  ];

  return (
    <div 
      className="animate-fadeIn"
      style={{
        animation: 'fadeIn 0.4s ease-in-out',
      }}
    >
      <PageC sections={sections} />
    </div>
  );
}

