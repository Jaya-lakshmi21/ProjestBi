import { useEffect, useMemo, useState } from 'react';
import PageC from '@/components/global/PageC';
import LoadingSpinner from '@/components/global/LoadingSpinner';
import { useNavigate, useParams } from 'react-router-dom';
import {
  getMaintenanceCopy,
  normalizeMaintenanceAssetType,
} from '@/utils/maintenance';
import { createMaintenanceData } from './maintenanceData';
import '@/styles/custom-scrollbars.css';

const ICON_COLOR_FILTER = 'invert(13%) sepia(29%) saturate(3204%) hue-rotate(199deg) brightness(89%) contrast(101%)';

export default function FieldOfficerDetail() {
  const navigate = useNavigate();
  const { assetType: assetTypeParam, officerId } = useParams();
  const assetType = normalizeMaintenanceAssetType(assetTypeParam);
  const copy = getMaintenanceCopy(assetType);

  const [maintenanceData, setMaintenanceData] = useState(() => createMaintenanceData(assetType));
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      setIsLoading(true);
      await new Promise(resolve => setTimeout(resolve, 600));
      setMaintenanceData(createMaintenanceData(assetType));
      setIsLoading(false);
    };
    fetchData();
  }, [assetType]);

  const officer = useMemo(() => {
    return maintenanceData.fieldOfficerData.find(off => off.employeeId === officerId) || maintenanceData.fieldOfficerData[0];
  }, [maintenanceData.fieldOfficerData, officerId]);

  if (!officer) {
    return (
      <PageC
        sections={[
          {
            layout: { type: 'grid', columns: 1 },
            components: [
              {
                name: 'PageHeader',
                props: {
                  title: 'Field Officer Details',
                  buttonsLabel: 'Back to Field Officers',
                  variant: 'secondary',
                  onClick: () => navigate(-1),
                },
              },
            ],
          },
        {
          layout: {
            type: 'column',
            className: 'bg-white rounded-3xl p-6 border border-primary-border',
            rows: [
              {
                layout: 'column',
                columns: [
                  {
                    name: 'Heading',
                    props: {
                      text: 'No officer data found.',
                      className: 'text-text-primary',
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

  if (isLoading) {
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
                  buttonsLabel: 'Back to Field Officers',
                  variant: 'secondary',
                  onClick: () => navigate(`${copy.basePath}`),
                },
              },
            ],
          },
          {
            layout: {
              type: 'column',
              className: 'bg-white dark:bg-primary-dark border border-primary-border dark:border-dark-border rounded-3xl p-10 flex justify-center',
              rows: [
                {
                  layout: 'column',
                  columns: [
                    {
                      name: 'Holder',
                      props: {
                        className: 'border-none flex justify-center',
                        children: <LoadingSpinner />,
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
                title: 'Field Officer Details',
                buttonsLabel: 'Back to Field Officers',
                variant: 'secondary',
                onClick: () => navigate(`${copy.basePath}`),
              },
            },
          ],
        },
        {
          layout: {
            type: 'grid',
            columns: 2,
            gap: 'gap-6',
            className: 'grid grid-cols-1 lg:grid-cols-[1fr_1.2fr] gap-6 p-4 items-stretch',
            rows: [
              {
                layout: 'column',
                className: 'bg-white dark:bg-primary-dark border border-primary-border dark:border-dark-border rounded-3xl overflow-hidden',
                columns: [
                  {
                    name: 'Holder',
                    props: {
                      title: 'Field Officer Information',
                      className: 'border-none rounded-t-3xl',
                      children: (
                        <div className="p-6 space-y-4">
                          <div>
                            <p className="text-lg font-semibold text-text-primary dark:text-white">{officer.officerName}</p>
                            <p className="text-sm text-text-secondary dark:text-text-secondary">Employee ID: {officer.employeeId}</p>
                          </div>
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            {[
                              { label: 'Phone Number', value: officer.phoneNumber, icon: 'icons/phone.svg' },
                              { label: 'Email', value: officer.email, icon: 'icons/email.svg' },
                              { label: 'Region / Circle / Substation', value: officer.regionArea, icon: 'icons/location.svg' },
                              { label: 'Last Active Time', value: officer.lastActiveTime, icon: 'icons/time-twenty-four.svg' },
                            ].map(info => (
                              <div key={info.label} className="flex items-start gap-3 p-3 rounded-2xl">
                                <img src={info.icon} alt={info.label} className="w-5 h-5 mt-0.5" style={{ filter: ICON_COLOR_FILTER }} />
                                <div className="flex flex-col gap-1">
                                  <span className="text-xs uppercase text-text-secondary">{info.label}</span>
                                  <span className="text-sm font-medium text-text-primary dark:text-white">{info.value}</span>
                                </div>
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
                className: 'bg-white dark:bg-primary-dark border border-primary-border dark:border-dark-border rounded-3xl overflow-hidden',
                columns: [
                  {
                    name: 'Holder',
                    props: {
                      title: 'Resolved Modems List',
                      className: 'border-none rounded-t-3xl',
                      children: (
                        <div className="p-6 space-y-4 max-h-[420px] overflow-y-auto pr-2 custom-scroll-transparent">
                          {officer.resolvedModems.map(modem => (
                            <div
                              key={modem.modemId + modem.resolvedAt}
                              className="border border-primary-border dark:border-dark-border rounded-2xl px-4 py-3 flex flex-col gap-2 bg-background-secondary/70 dark:bg-primary-dark-light"
                            >
                              <div className="flex items-center justify-between">
                                <span className="text-sm font-semibold text-text-primary dark:text-white flex items-center gap-2">
                                  <img src="icons/meter.svg" alt="Modem" className="w-4 h-4" style={{ filter: ICON_COLOR_FILTER }} />
                                  {modem.modemId}
                                </span>
                                <span className="text-xs px-2 py-1 rounded-full bg-positive-light text-positive">{modem.issueType}</span>
                              </div>
                              <div className="flex items-center gap-2 text-xs text-text-secondary">
                                <img src="icons/date.svg" alt="Resolved" className="w-4 h-4" style={{ filter: ICON_COLOR_FILTER }} />
                                Resolved: {modem.resolvedAt}
                              </div>
                              <div className="flex items-center gap-2 text-xs text-text-secondary">
                                <img src="icons/location.svg" alt="Location" className="w-4 h-4" style={{ filter: ICON_COLOR_FILTER }} />
                                Location: {modem.location}
                              </div>
                            </div>
                          ))}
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

