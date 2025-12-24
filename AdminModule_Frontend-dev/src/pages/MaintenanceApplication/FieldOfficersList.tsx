import PageC from '@/components/global/PageC';
import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  getMaintenanceCopy,
  normalizeMaintenanceAssetType,
} from '@/utils/maintenance';
import { createMaintenanceData } from './maintenanceData';

const getFieldOfficerTableColumns = () => [
  { key: 'sNo', label: 'S.No', spacing: 'px-1 py-1' },
  { key: 'officerName', label: 'Officer Name', compact: 'tight' },
  { key: 'employeeId', label: 'Employee ID', compact: 'tight' },
  { key: 'regionArea', label: 'Region / Area', compact: 'tight' },
  { key: 'tasksAssigned', label: 'Assigned', compact: 'tight' },
  { key: 'tasksCompleted', label: 'Completed', compact: 'tight' },
  { key: 'pendingTasks', label: 'Pending', compact: 'tight' },
];

export default function FieldOfficersList() {
  const navigate = useNavigate();
  const { assetType: assetTypeParam } = useParams();
  const assetType = normalizeMaintenanceAssetType(assetTypeParam);
  const copy = getMaintenanceCopy(assetType);
  const [isLoading, setIsLoading] = useState(true);
  const [maintenanceData, setMaintenanceData] = useState(() => createMaintenanceData(assetType));
  const [officerSearch, setOfficerSearch] = useState('');

  useEffect(() => {
    const fetchData = async () => {
      setIsLoading(true);
      await new Promise(resolve => setTimeout(resolve, 600));
      setMaintenanceData(createMaintenanceData(assetType));
      setIsLoading(false);
    };
    fetchData();
  }, [assetType]);

  // Filter field officers
  const filteredFieldOfficers = maintenanceData.fieldOfficerData.filter(officer => {
    if (!officerSearch) return true;
    const searchLower = officerSearch.toLowerCase();
    return (
      officer.officerName.toLowerCase().includes(searchLower) ||
      officer.employeeId.toLowerCase().includes(searchLower) ||
      officer.regionArea.toLowerCase().includes(searchLower)
    );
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
                title: 'Field Officer Details',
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
            gap: 'gap-3',
            className: 'bg-white dark:bg-primary-dark border border-primary-border dark:border-dark-border rounded-3xl p-4 pt-4',
            rows: [
              {
                layout: 'grid',
                gridColumns: 1,
                className: 'pb-3',
                columns: [
                  {
                    name: 'Heading',
                    props: {
                      text: 'Field Officer Details',
                      level: 5,
                      size: 'base',
                      className:
                        'bg-[#f5f7fb] dark:bg-primary-dark-light text-text-primary dark:text-white font-semibold rounded-2xl px-4 py-4 border border-[#e5eaf6]',
                    },
                  },
                ],
              },
              // Search Section
              {
                layout: 'grid',
                gridColumns: 1,
                gap: 'gap-2',
                className: 'pb-0',
                columns: [
                  {
                    name: 'Search',
                    props: {
                      value: officerSearch,
                      onChange: (e: React.ChangeEvent<HTMLInputElement>) => {
                        setOfficerSearch(e.target.value);
                      },
                      placeholder: 'Search by Officer Name, Employee ID, or Region',
                      showShortcut: true,
                      className: 'w-full [&>input]:py-2 [&>input]:text-sm [&>input]:rounded-2xl [&>input]:bg-[#f5f7fb] [&>input]:border-none [&>div]:right-3',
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
                      data: filteredFieldOfficers,
                      columns: getFieldOfficerTableColumns().map(col => ({
                        ...col,
                        key: col.key,
                        render: col.key === 'pendingTasks'
                          ? (value: number) => (
                            <span
                              className={`px-2 py-1 rounded-full text-xs font-medium whitespace-nowrap ${
                                value > 5
                                  ? 'bg-warning-light text-warning'
                                  : value > 0
                                  ? 'bg-primary-light text-white'
                                  : 'bg-positive-light text-positive'
                              }`}
                            >
                              {value}
                            </span>
                          )
                          : col.key === 'tasksCompleted'
                          ? (value: number) => (
                            <span className="text-positive font-medium">{value}</span>
                          )
                          : undefined,
                      })),
                      searchable: false,
                      pagination: true,
                      rowsPerPageOptions: [5, 10, 15, 25],
                      initialRowsPerPage: 10,
                      emptyMessage: officerSearch
                        ? 'No officers found matching your search'
                        : 'No Field Officers Found',
                      showHeader: false,
                      isLoading: isLoading,
                      enableHorizontalScroll: false,
                      className: 'w-full',
                      actions: [
                        {
                          label: 'View Details',
                          icon: 'icons/eye.svg',
                          onClick: (row: any) => {
                            navigate(`${copy.basePath}/officer/${row.employeeId}`);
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

