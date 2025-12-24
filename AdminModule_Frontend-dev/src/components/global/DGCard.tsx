import React, { useMemo, useState } from 'react';
import Card from '@/components/global/Card';
import Table, { type Column, type TableData } from '@/components/global/Table';
import { Squircle } from '@squircle-js/react';

interface ModuleInfo {
  name: string;
  version: string;
}

type ModuleTableRow = TableData & {
  id: string;
  sNo: number;
  moduleName: string;
  moduleVersion: string;
};

interface DGCardProps {
  logoSrc?: string;
  title?: string;
  subtitle?: string;
  totalMeters?: number;
  nonCommunicatingMeters?: number;
  meterHealthPercent?: number;
  meterHealthStatus?: string;
  totalUptime?: number;
  totalDownTime?: number;
  errorLogs?: number;
  warnings?: number;
  loadingTime?: string;
  databaseSize?: string;
  requestCount?: string;
  externalApis?: number;
  modulesUsedPlaceholder?: string;
  modules?: ModuleInfo[];
  onQuickAction?: () => void;
  onModuleUpdate?: (module: ModuleInfo) => void;
  onModuleMoveUp?: (module: ModuleInfo) => void;
  onModuleMoveDown?: (module: ModuleInfo) => void;
  moduleTableData?: TableData[];
  moduleTableColumns?: Column[];
}

const DGCard: React.FC<DGCardProps> = ({
  logoSrc,
  title,
  subtitle,
  totalMeters,
  nonCommunicatingMeters,
  meterHealthPercent,
  meterHealthStatus,
  totalUptime,
  totalDownTime,
  errorLogs,
  warnings,
  loadingTime,
  databaseSize,
  requestCount,
  externalApis,
  modulesUsedPlaceholder,
  modules,
  onQuickAction,
  onModuleUpdate,
  onModuleMoveUp,
  onModuleMoveDown,
  moduleTableData,
  moduleTableColumns,
}) => {
  const [isModulesViewActive, setIsModulesViewActive] = useState(false);

  const formatNumber = (value?: number, options?: Intl.NumberFormatOptions) => {
    if (value === undefined || value === null) return '--';
    return value.toLocaleString('en-IN', options);
  };

  const formatValue = (value?: string | number) => (value !== undefined && value !== null ? value : '--');
  const displayTitle = title || '—';
  const displaySubtitle = subtitle || '';
  const moduleList = modules || [];
  const moduleCount = moduleList.length || moduleTableData?.length || 0;
  const modulesEmptyMessage = modulesUsedPlaceholder || 'Module information is not available for this sub-app.';
  const memoizedModules = useMemo(
    () =>
      moduleList.map(item => ({
        ...item,
        version: item.version || '1.0.0',
      })),
    [moduleList]
  );

  const defaultModuleTableData = useMemo<ModuleTableRow[]>(
    () =>
      memoizedModules.map((module, index) => ({
        id: `${module.name}-${module.version}-${index}`,
        sNo: index + 1,
        moduleName: module.name,
        moduleVersion: module.version,
      })),
    [memoizedModules]
  );

  const resolvedModuleTableData = useMemo<TableData[]>(
    () => (moduleTableData && moduleTableData.length > 0 ? moduleTableData : defaultModuleTableData),
    [moduleTableData, defaultModuleTableData]
  );

  const defaultModuleTableColumns = useMemo<Column[]>(
    () => [
      {
        key: 'sNo',
        label: 'Sl No.',
        align: 'center',
        compact: 'tight',
        render: value => (value !== undefined && value !== null ? value : '--'),
      },
      {
        key: 'moduleName',
        label: 'Module',
        valueClassName: 'text-[#0B2854] font-semibold',
        render: value => (value ? String(value) : '--'),
      },
      {
        key: 'moduleVersion',
        label: 'Version',
        render: value => (value ? String(value) : '--'),
      },
      {
        key: 'actions',
        label: 'Actions',
        align: 'center',
        spacing: 'sm',
        render: (_value, row) => {
          const moduleRow = row as ModuleTableRow;
          const moduleInfo: ModuleInfo = {
            name: moduleRow.moduleName,
            version: moduleRow.moduleVersion,
          };
          return (
            <div className='flex items-center justify-center gap-1'>
              <button
                type='button'
                onClick={() => onModuleMoveUp?.(moduleInfo) || onModuleUpdate?.(moduleInfo)}
                className='w-8 h-8 rounded-full border border-[#163B7C] cursor-pointer flex items-center justify-center'
                aria-label='Move up'
              >
                <img src='icons/up-arrow.svg' alt='Move up' className='w-5 h-5' />
              </button>
              <button
                type='button'
                onClick={() => onModuleMoveDown?.(moduleInfo) || onModuleUpdate?.(moduleInfo)}
                className='w-8 h-8 rounded-full border border-[#163B7C] cursor-pointer flex items-center justify-center'
                aria-label='Move down'
              >
                <img src='icons/down-arrow.svg' alt='Move down' className='w-5 h-5' />
              </button>
            </div>
          );
        },
      },
    ],
    [onModuleUpdate, onModuleMoveUp, onModuleMoveDown]
  );

  const resolvedModuleTableColumns = moduleTableColumns?.length ? moduleTableColumns : defaultModuleTableColumns;

  const handleModulesClick = () => {
    setIsModulesViewActive(true);
  };

  const handleBackToOverview = () => {
    setIsModulesViewActive(false);
  };

  const primaryStats = [
    {
      id: 'meters',
      title: 'Total Meters',
      value: formatNumber(totalMeters),
      icon: 'icons/meters.svg',
      subtitle1: `${formatValue(nonCommunicatingMeters)} Non-Communicating`,
    },
    {
      id: 'health',
      title: 'Meters Health',
      value: meterHealthPercent || '--',
      icon: 'icons/health.svg',
      subtitle1: meterHealthStatus || '--',
    },
  ];

  const serverDetailsItems = [
    { label: 'Total Uptime', value: totalUptime !== undefined && totalUptime !== null ? `${formatNumber(totalUptime)} Hours` : '--' },
    { label: 'Total Down Time', value: totalDownTime !== undefined && totalDownTime !== null ? `${formatNumber(totalDownTime)} Hours` : '--' },
    { label: 'Error Logs', value: formatNumber(errorLogs) },
    { label: 'Warnings', value: formatNumber(warnings) },
  ];

  const performanceMetricsItems = [
    { label: 'Loading Time', value: formatValue(loadingTime) },
    { label: 'Database Size', value: formatValue(databaseSize) },
    { label: 'No. Of Requests', value: formatValue(requestCount) },
    { label: 'External APIs', value: formatNumber(externalApis) },
  ];

  return (
    <div className='relative [perspective:2000px]'>
      <div
        className={`relative transition-transform duration-500 [transform-style:preserve-3d] ${
          isModulesViewActive ? '[transform:rotateY(180deg)]' : '[transform:rotateY(0deg)]'
        }`}
      >
        <Squircle
          cornerRadius={24}
          cornerSmoothing={1}
          className='bg-[#F5F8FC] p-6 text-text-primary space-y-6 min-h-[520px] [backface-visibility:hidden]'
        >
          <div className='flex items-start justify-between'>
            <div className='flex items-center gap-3'>
              <div className='w-16 h-16 rounded-[5px] border border-[#55B56C] bg-[#FFFFFF] flex items-center justify-center overflow-hidden'>
                {logoSrc ? (
                  <img src={logoSrc} alt={`${displayTitle} logo`} className='w-10 h-10 object-contain' loading='lazy' />
                ) : (
                  <span className='text-lg font-semibold text-[#163B7C]'>{displayTitle.charAt(0)}</span>
                )}
              </div>
              <div>
                <p className='text-2xl font-semibold text-primary'>{displayTitle}</p>
                {displaySubtitle && <p className='text-sm text-[#64748B]'>{displaySubtitle}</p>}
              </div>
            </div>
            <div className='flex items-center gap-2'>
              <button
                type='button'
                onClick={handleModulesClick}
                className='bg-[#E6F4E9] cursor-pointer rounded-full px-3 py-1.5 flex items-center justify-center transition-transform duration-200 active:scale-95'
              >
                <span className='text-lg font-medium text-secondary'>Modules({moduleCount})</span>
              </button>
              <button type='button' onClick={onQuickAction} className='cursor-pointer'>
                <img src='icons/navigation.svg' alt='navigation' className='w-[18px] h-[18px]' />
              </button>
            </div>
          </div>
          <div className='grid grid-cols-1 sm:grid-cols-2 gap-4'>
            {primaryStats.map(stat => (
              <Card
                key={stat.id}
                title={stat.title}
                value={stat.value}
                icon={stat.icon}
                subtitle1={stat.subtitle1}
                bg='bg-stat-icon-gradient'
                iconClassName='w-6 h-6'
                titleFontSize='text-lg font-medium'
                infoContent={stat.id === 'health' ? 'Excellent - 95 and above\nGood - 90 and above\nPoor - 90 and below' : undefined}
              />
            ))}
          </div>

          <Squircle cornerRadius={24} cornerSmoothing={1} className='bg-white p-6 space-y-5'>
            <div>
              <p className='text-xl font-bold text-[#151516] mb-4'>Server Details</p>
              <div className='grid grid-cols-2 gap-5'>
                {serverDetailsItems.map(item => (
                  <div key={item.label} className='flex flex-col gap-1'>
                    <p className='font-medium text-base leading-none tracking-normal capitalize'>{item.label}</p>
                    <p className='text-lg font-bold text-[#163B7C]'>{item.value}</p>
                  </div>
                ))}
              </div>
            </div>
            <div>
              <p className='text-xl font-bold text-[#151516] mb-4'>Performance Metrics</p>
              <div className='grid grid-cols-2 gap-5'>
                {performanceMetricsItems.map(item => (
                  <div key={item.label} className='flex flex-col gap-1'>
                    <p className='font-medium text-base leading-none tracking-normal capitalize'>{item.label}</p>
                    <p className='text-lg font-bold text-[#163B7C]'>{item.value}</p>
                  </div>
                ))}
              </div>
            </div>
          </Squircle>
        </Squircle>

        <Squircle
          cornerRadius={24}
          cornerSmoothing={1}
          className='bg-[#F5F8FC] p-6 text-text-primary space-y-6 min-h-[520px] absolute inset-0 [backface-visibility:hidden] [transform:rotateY(180deg)]'
        >
          <div className='flex items-center justify-between'>
            <div>
              <p className='text-3xl font-semibold text-[#163B7C]'>{displayTitle} Modules</p>
            </div>
            <button
              type='button'
              onClick={handleBackToOverview}
              className='px-5 py-2.5 rounded-full border border-[#163B7C] text-[#163B7C] font-semibold hover:bg-[#163B7C] hover:text-white transition-colors cursor-pointer'
            >
              Back
            </button>
          </div>
          <div className='flex-1 w-full'>
            {resolvedModuleTableData.length > 0 ? (
                <Table
                  data={resolvedModuleTableData}
                  columns={resolvedModuleTableColumns}
                  sortable={false}
                  searchable={false}
                  pagination={true}
                  showActions={false}
                  showHeader={false}
                  className='gap-0'
                  emptyMessage={modulesEmptyMessage}
                />
            ) : (
              <div className='h-full flex items-center justify-center rounded-2xl border border-dashed border-[#CBD5F5] bg-white/70 text-center text-sm text-[#7C8AA0]'>
                {modulesEmptyMessage}
              </div>
            )}
          </div>
        </Squircle>
      </div>
    </div>
  );
};

export default DGCard;
