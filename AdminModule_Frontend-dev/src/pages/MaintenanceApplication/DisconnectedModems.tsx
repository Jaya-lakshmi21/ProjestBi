import PageC from '@/components/global/PageC';
import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  getMaintenanceCopy,
  normalizeMaintenanceAssetType,
} from '@/utils/maintenance';
import type { MaintenanceAssetType } from '@/utils/maintenance';

const buildDisconnectedAssets = (assetType: MaintenanceAssetType) => {
  const isMeter = assetType === 'meters';
  const typeLabel = isMeter ? 'Meter' : 'Modem';
  return [
    {
      id: '1',
      sNo: 1,
      modemSINo: isMeter ? 'MTR-1001' : 'X1244179',
      modemId: isMeter ? 'MTR-HYD-01' : 'MOD-001',
      location: 'Building A - Floor 1',
      lastConnected: '2024-01-15, 08:00 AM',
      disconnectDuration: '1 hour 30 min',
      disconnectReason: isMeter ? 'Breaker tripped' : 'Network signal loss',
      modemDetails: {
        type: `Smart ${typeLabel}`,
        connectivity: isMeter ? '3-Phase' : '4G',
        lastUpdate: '2024-01-15, 08:00 AM',
      },
      status: 'Disconnected',
    },
    {
      id: '2',
      sNo: 2,
      modemSINo: isMeter ? 'MTR-1002' : 'X1244180',
      modemId: isMeter ? 'MTR-HYD-02' : 'MOD-002',
      location: 'Building B - Floor 2',
      lastConnected: '2024-01-15, 07:30 AM',
      disconnectDuration: '2 hours',
      disconnectReason: isMeter ? 'Phase failure' : `${typeLabel} power failure`,
      modemDetails: {
        type: `Smart ${typeLabel}`,
        connectivity: isMeter ? '1-Phase' : 'WiFi',
        lastUpdate: '2024-01-15, 07:30 AM',
      },
      status: 'Disconnected',
    },
    {
      id: '3',
      sNo: 3,
      modemSINo: isMeter ? 'MTR-1003' : 'X1244181',
      modemId: isMeter ? 'MTR-HYD-03' : 'MOD-003',
      location: 'Building C - Floor 3',
      lastConnected: '2024-01-15, 06:00 AM',
      disconnectDuration: '3 hours 30 min',
      disconnectReason: isMeter ? 'Fuse damaged' : 'Wire disconnection',
      modemDetails: {
        type: `Smart ${typeLabel}`,
        connectivity: isMeter ? 'LT Grid' : '4G',
        lastUpdate: '2024-01-15, 06:00 AM',
      },
      status: 'Disconnected',
    },
  ];
};

const tableColumns = (idLabel: string) => [
  { key: 'sNo', label: 'S.No', spacing: 'px-1 py-1' },
  { key: 'modemSINo', label: idLabel, compact: 'tight' },
  { key: 'modemId', label: `${idLabel} Tag`, compact: 'tight' },
  { key: 'location', label: 'Location', compact: 'tight' },
  { key: 'lastConnected', label: 'Last Connected', compact: 'tight' },
  { key: 'disconnectDuration', label: 'Disconnect Duration', compact: 'tight' },
  { key: 'disconnectReason', label: 'Disconnect Reason', compact: 'tight' },
  { key: 'status', label: 'Status', compact: 'tight' },
];

export default function DisconnectedModems() {
  const navigate = useNavigate();
  const { assetType: assetTypeParam, deviceId } = useParams();
  const assetType = normalizeMaintenanceAssetType(assetTypeParam);
  const copy = getMaintenanceCopy(assetType);
  const [isLoading, setIsLoading] = useState(true);
  const [disconnectedModems, setDisconnectedModems] = useState(() =>
    buildDisconnectedAssets(assetType)
  );
  const [search, setSearch] = useState('');

  useEffect(() => {
    const fetchData = async () => {
      setIsLoading(true);
      await new Promise(resolve => setTimeout(resolve, 1000));
      setDisconnectedModems(buildDisconnectedAssets(assetType));
      setIsLoading(false);
    };
    fetchData();
  }, [assetType]);

  const selectedModem = deviceId ? disconnectedModems.find(modem => modem.id === deviceId) : null;

  const filteredModems = disconnectedModems.filter(modem => {
    if (!search) return true;
    return (
      modem.modemSINo.toLowerCase().includes(search.toLowerCase()) ||
      modem.modemId.toLowerCase().includes(search.toLowerCase()) ||
      modem.location.toLowerCase().includes(search.toLowerCase())
    );
  });

  if (selectedModem) {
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
                  title: `${copy.disconnectedTitle} Details`,
                  buttonsLabel: copy.disconnectedTitle,
                  variant: 'secondary',
                  onClick: () => navigate(`${copy.basePath}/disconnected-devices`),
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
                  gap: 'gap-4',
                  className:
                    'bg-white dark:bg-primary-dark border border-primary-border dark:border-dark-border rounded-3xl',
                  columns: [
                    {
                      name: 'Holder',
                      props: {
                        title: `${copy.singular} Information`,
                        className: 'border-none rounded-t-3xl',
                      },
                    },
                    {
                      name: 'ApplicationCard',
                      props: {
                        title: selectedModem.modemId,
                        metrics: [
                          { label: copy.idLabel, value: selectedModem.modemSINo },
                          { label: 'Location', value: selectedModem.location },
                          { label: `${copy.singular} Type`, value: selectedModem.modemDetails.type },
                          { label: 'Connectivity', value: selectedModem.modemDetails.connectivity },
                        ],
                      },
                    },
                  ],
                },
                {
                  layout: 'column',
                  gap: 'gap-4',
                  className:
                    'bg-white dark:bg-primary-dark border border-primary-border dark:border-dark-border rounded-3xl',
                  columns: [
                    {
                      name: 'Holder',
                      props: {
                        title: 'Connection Status',
                        className: 'border-none rounded-t-3xl',
                      },
                    },
                    {
                      name: 'ApplicationCard',
                      props: {
                        metrics: [
                          {
                            label: 'Status',
                            value: selectedModem.status,
                            color: '#dc272c',
                          },
                          { label: 'Last Connected', value: selectedModem.lastConnected },
                          { label: 'Disconnect Duration', value: selectedModem.disconnectDuration },
                          { label: 'Disconnect Reason', value: selectedModem.disconnectReason },
                          { label: 'Last Update', value: selectedModem.modemDetails.lastUpdate },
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
                title: copy.disconnectedTitle,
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
            rows: [
              {
                layout: 'grid',
                gridColumns: 1,
                className: 'pb-4',
                columns: [
                  {
                    name: 'Table',
                    props: {
                      data: filteredModems,
                      columns: tableColumns(copy.idLabel).map(col => ({
                        ...col,
                        render:
                          col.key === 'status'
                            ? (value: string) => (
                                <span
                                  className={`px-2 py-1 rounded-full text-xs font-medium ${
                                    value === 'Connected'
                                      ? 'bg-positive-light text-positive'
                                      : 'bg-danger-light text-danger'
                                  }`}
                                >
                                  {value}
                                </span>
                              )
                            : undefined,
                      })),
                      searchable: true,
                      pagination: true,
                      rowsPerPageOptions: [5, 10, 15, 25],
                      search: true,
                      initialRowsPerPage: 10,
                      emptyMessage: search
                        ? `No ${copy.plural.toLowerCase()} found matching your search`
                        : `No Disconnected ${copy.plural} Found`,
                      showHeader: true,
                      headerTitle: `${copy.disconnectedTitle} ${
                        search ? `(${filteredModems.length} results)` : ''
                      }`,
                      isLoading: isLoading,
                      enableHorizontalScroll: true,
                      onSearch: (value: string) => setSearch(value),
                      onRowClick: (row: any) => {
                        navigate(`${copy.basePath}/disconnected-devices/${row.id}`);
                      },
                      showActions: true,
                      actions: [
                        {
                          label: 'View Details',
                          icon: '../../../public/icons/eye.svg',
                          onClick: (row: any) => {
                            navigate(`${copy.basePath}/disconnected-devices/${row.id}`);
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

