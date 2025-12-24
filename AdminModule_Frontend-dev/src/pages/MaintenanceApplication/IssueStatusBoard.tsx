import PageC from '@/components/global/PageC';
import Table from '@/components/global/Table';
import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  getMaintenanceCopy,
  normalizeMaintenanceAssetType,
  formatMaintenanceDate,
} from '@/utils/maintenance';
import { createMaintenanceData } from './maintenanceData';
import { issueStatusStyles } from './constants';

type IssueStatusFilter = 'All' | 'Pending' | 'Resolved' | 'In Progress';

export default function IssueStatusBoard() {
  const navigate = useNavigate();
  const { assetType: assetTypeParam } = useParams();
  const assetType = normalizeMaintenanceAssetType(assetTypeParam);
  const copy = getMaintenanceCopy(assetType);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedFilter, setSelectedFilter] = useState<IssueStatusFilter>('Pending');
  const [maintenanceData, setMaintenanceData] = useState(() => createMaintenanceData(assetType));

  useEffect(() => {
    const fetchData = async () => {
      setIsLoading(true);
      await new Promise(resolve => setTimeout(resolve, 600));
      setMaintenanceData(createMaintenanceData(assetType));
      setIsLoading(false);
    };
    fetchData();
  }, [assetType]);

  const issueStatusCounts = useMemo(
    () => ({
      pending: maintenanceData.eventLog.filter(e => e.issueStatus === 'Pending').length,
      resolved: maintenanceData.eventLog.filter(e => e.issueStatus === 'Resolved').length,
      inProgress: maintenanceData.eventLog.filter(e => e.issueStatus === 'In Progress').length,
    }),
    [maintenanceData.eventLog]
  );

  const filteredIssues = useMemo(() => {
    return maintenanceData.eventLog.filter(issue => issue.issueStatus === selectedFilter);
  }, [maintenanceData.eventLog, selectedFilter]);

  const issueTableData = useMemo(
    () =>
      filteredIssues.map((issue, index) => ({
        ...issue,
        sNo: index + 1,
      })),
    [filteredIssues]
  );

  const handleViewIssueDetails = (issue: (typeof maintenanceData.eventLog)[number]) => {
    navigate(`${copy.basePath}/issues/${issue.meterSINo}`);
  };

  const filterButtons = [
    { label: `Pending (${issueStatusCounts.pending})`, value: 'Pending' as IssueStatusFilter },
    { label: `Resolved (${issueStatusCounts.resolved})`, value: 'Resolved' as IssueStatusFilter },
    { label: `In Progress (${issueStatusCounts.inProgress})`, value: 'In Progress' as IssueStatusFilter },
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
                title: 'Issue Status Filter',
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
                layout: 'column',
                gap: 'gap-0',
                className: 'bg-white dark:bg-primary-dark border border-primary-border dark:border-dark-border rounded-3xl p-6 shadow-lg',
                columns: [
                  {
                    name: 'Holder',
                    props: {
                      className: 'border-none p-0',
                      children: (
                        <div className="w-full">
                          <div className="flex flex-wrap gap-3 mb-6">
                            {filterButtons.map(button => (
                              <button
                                key={button.value}
                                onClick={() => setSelectedFilter(button.value)}
                                className={`px-4 py-2 rounded-full text-sm font-medium transition-all duration-200 ${
                                  selectedFilter === button.value
                                    ? 'bg-secondary text-white shadow-md'
                                    : 'bg-white dark:bg-primary-dark text-neutral-darker dark:text-white border border-primary-border dark:border-dark-border hover:bg-background-secondary dark:hover:bg-primary-dark-light'
                                }`}
                              >
                                {button.label}
                              </button>
                            ))}
                          </div>

                          <Table
                            data={issueTableData}
                            columns={[
                              { key: 'sNo', label: 'S.No', compact: 'tight' },
                              { key: 'meterSINo', label: copy.serialLabel, compact: 'tight' },
                              {
                                key: 'communicationStatus',
                                label: 'Communication Status',
                                render: value => (
                                  <span
                                    className={`px-2 py-1 rounded-full text-xs font-medium whitespace-nowrap ${
                                      value === 'Communicating'
                                        ? 'bg-positive-light text-positive'
                                        : 'bg-danger-light text-danger'
                                    }`}
                                  >
                                    {value}
                                  </span>
                                ),
                              },
                              { key: 'issueType', label: 'Issue Type', compact: 'tight' },
                              {
                                key: 'issueStatus',
                                label: 'Issue Status',
                                render: value => {
                                  const styles =
                                    issueStatusStyles[value as string] || {
                                      bg: 'bg-gray-50',
                                      text: 'text-gray-700',
                                      border: 'border-gray-200',
                                      iconBg: 'bg-gray-100',
                                      icon: 'icons/progress.svg',
                                    };
                                  return (
                                    <span
                                      className={`inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-medium border ${styles.bg} ${styles.text} ${styles.border}`}
                                    >
                                      <span className={`w-5 h-5 rounded-full flex items-center justify-center ${styles.iconBg}`}>
                                        <img src={styles.icon} alt={`${value} icon`} className="w-3 h-3" />
                                      </span>
                                      {value as string}
                                    </span>
                                  );
                                },
                              },
                              {
                                key: 'dateTime',
                                label: 'Occurred Date & Time',
                                render: value => formatMaintenanceDate(String(value)),
                              },
                            ]}
                            pagination
                            rowsPerPageOptions={[10, 20, 30, 40]}
                            initialRowsPerPage={10}
                            emptyMessage="No issues found"
                            loading={isLoading}
                            className="w-full"
                            actions={[
                              {
                                label: 'View Details',
                                icon: 'icons/eye.svg',
                                onClick: (row: any) => handleViewIssueDetails(row),
                              },
                            ]}
                            showActions
                          />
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

