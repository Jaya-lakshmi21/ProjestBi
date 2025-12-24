import React, { useState } from 'react';
import Page from '@/components/global/PageC';

const Analytics: React.FC = () => {
  const [selectedTimeRange, setSelectedTimeRange] = useState('Daily');
  const [selectedSociety, setSelectedSociety] = useState('');

  return (
    <div className='overflow-visible '>
      <Page
        style={{
          position: 'sticky',
          top: 0,
        }}
        sections={[
          {
            layout: {
              type: 'column',
              gap: 'gap-4',
              rows: [
                {
                  layout: 'column',
                  columns: [
                    {
                      name: 'PageHeader',
                      props: {
                        rightDropdowns: [
                          {
                            name: 'timeRange',
                            value: selectedTimeRange,
                            placeholder: 'Select time range',
                            onChange: (e: {
                              target: { name: string; value: string | string[] };
                            }) => {
                              setSelectedTimeRange(e.target.value as string);
                              console.log('Time range changed:', e.target.value);
                            },
                            options: [
                              { value: 'Last 7 Days', label: 'Last 7 Days' },
                              { value: 'Last 30 Days', label: 'Last 30 Days' },
                              { value: 'Last 90 Days', label: 'Last 90 Days' },
                              { value: 'Last 180 Days', label: 'Last 180 Days' },
                            ],
                            searchable: false,
                          },
                          {
                            name: 'society',
                            value: selectedSociety,
                            placeholder: 'All Societies',
                            onChange: (e: {
                              target: { name: string; value: string | string[] };
                            }) => {
                              setSelectedSociety(e.target.value as string);
                              console.log('Society changed:', e.target.value);
                            },
                            options: [
                              { value: 'sunset-gardens', label: 'Sunset Gardens' },
                              { value: 'green-valley', label: 'Green Valley' },
                              { value: 'royal-heights', label: 'Royal Heights' },
                              { value: 'palm-springs', label: 'Palm Springs' },
                            ],
                            searchable: true,
                          },
                        ],
                        buttons: [
                          {
                            label: 'Export',
                            variant: 'primary',
                            onClick: () => {},
                          },
                        ],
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
              columns: 4,
              gap: 'gap-4',
            },
            components: [
              {
                name: 'Card',
                props: {
                  title: 'Total Revenue',
                  value: '100',
                  icon: 'icons/user.svg',
                  loading: false,
                  bg: 'bg-stat-icon-gradient',
                  showTrend: false,
                  onValueClick: () => {},
                },
              },
              {
                name: 'Card',
                props: {
                  title: 'Average Occupancy',
                  value: '100',
                  icon: 'icons/user.svg',
                  loading: false,
                  bg: 'bg-stat-icon-gradient',
                  showTrend: false,
                  onValueClick: () => {},
                },
              },
              {
                name: 'Card',
                props: {
                  title: 'Total Units',
                  value: '100',
                  icon: 'icons/user.svg',
                  loading: false,
                  subtitle1: '710 occupied',
                  bg: 'bg-stat-icon-gradient',
                },
              },
              {
                name: 'Card',
                props: {
                  title: 'Active Societies',
                  value: '100',
                  subtitle1: 'of 4 total',
                  icon: 'icons/user.svg',
                  loading: false,
                  bg: 'bg-stat-icon-gradient',
                },
              },
            ],
          },
          {
            layout: {
              type: 'grid',
              columns: 1,
              gap: 'gap-4',
            },
            components: [
              {
                name: 'BarChart',
                props: {
                  title: 'Revenue by Month',
                  headerTitle: 'Monthly revenue and maintenance collection',
                  dateRange: 'Monthly',
                  showHeader: true,
                  ariaLabel: 'Monthly revenue and maintenance collection',
                  xAxisData: ['January', 'February', 'March'],
                  seriesData: [
                    {
                      name: 'Revenue',
                      data: [100, 200, 300],
                    },
                  ],
                  seriesColors: ['var(--color-primary)'],
                },
              },
            ],
          },
          {
            layout: {
              type: 'grid',
              columns: 2,
              gap: 'gap-4',
            },
            components: [
              {
                name: 'BarChart',
                props: {
                  title: 'Revenue by Month',
                  headerTitle: 'Monthly revenue and maintenance collection',
                  dateRange: 'Monthly',
                  showHeader: true,
                  ariaLabel: 'Monthly revenue and maintenance collection',
                  xAxisData: ['January', 'February', 'March'],
                  seriesData: [
                    {
                      name: 'Revenue',
                      data: [100, 200, 300],
                    },
                  ],
                  seriesColors: ['var(--color-primary)'],
                },
              },
              {
                name: 'LineChart',
                props: {
                  title: 'Daily Activity',
                  headerTitle: 'Daily activity trends',
                  dateRange: 'Daily',
                  showHeader: true,
                  ariaLabel: 'Daily activity trends',
                  xAxisData: ['January', 'February', 'March'],
                  data: [100, 200, 300],
                },
              },
            ],
          },
          {
            layout: {
              type: 'column',
              columns: 1,
              gap: 'gap-4',
            },
            components: [
              {
                name: 'Table',
                props: {
                  headerTitle: 'Society Performance',
                  dateRange: 'Daily',
                  showHeader: true,
                  selectable: true,
                  data: [{ month: 'January', revenue: 100 }],
                  columns: [
                    { key: 'society', label: 'Society' },
                    { key: 'type', label: 'Type' },
                    { key: 'status', label: 'Status' },
                    { key: 'occupancy', label: 'Occupancy' },
                    { key: 'monthlyRevenue', label: 'Monthly Revenue' },
                    { key: 'growth', label: 'Growth' },
                  ],
                },
              },
            ],
          },
          {
            layout: {
              type: 'grid',
              columns: 2,
              gap: 'gap-4',
            },
            components: [
              {
                name: 'PieRadiusChart',
                props: {
                  title: 'Revenue by Month',
                  headerTitle: 'Revenue Breakdown',
                  dateRange: 'Monthly',
                  showHeader: true,
                  data: [{ month: 'January', revenue: 100 }],
                },
                span: {
                  col: 1,
                },
              },
              {
                name: 'ActivityLog',
                props: {
                  title: 'Admin Activity',
                  showHeader: true,
                  maxHeight: 'h-76',
                  entries: [
                    {
                      id: 1,
                      description: 'New society added: Green Valley',
                      timestamp: new Date().toISOString(),
                      status: 'Completed',
                      author: 'Admin User',
                      autoDateFormat: true,
                    },
                    {
                      id: 2,
                      description: 'Updated occupancy rates for Royal Heights',
                      timestamp: new Date(Date.now() - 3600000).toISOString(),
                      status: 'In Progress',
                      author: 'Admin User',
                      autoDateFormat: true,
                    },
                    {
                      id: 3,
                      description: 'Generated monthly revenue report',
                      timestamp: new Date(Date.now() - 7200000).toISOString(),
                      status: 'Completed',
                      subText: 'Report includes all societies',
                      author: 'System',
                      autoDateFormat: true,
                    },
                  ],
                },
                span: {
                  col: 1,
                },
              },
            ],
          },
          {
            layout: {
              type: 'grid',
              columns: 3,
              gap: 'gap-4',
              className: 'p-4 border border-primary-border rounded-xl bg-background-secondary mb-4',
            },
            components: [
              {
                name: 'ModalHeader',
                props: {
                  title: 'Quick Insights',
                  subtitle: 'Add a new society to the system',
                  icon: 'icons/eye.svg',
                  iconBackground: 'bg-stat-icon-gradient',
                  iconSize: 'w-6 h-6',
                  iconSizeClassName: 'w-6 h-6',
                  iconPadding: 'p-4',
                  iconClassName: 'w-6 h-6 mt-1',
                  iconLightColor: 'var(--color-primary)',
                  className: 'flex-row items-start gap-2',
                },
                span: {
                  col: 3,
                },
              },
              {
                name: 'ModalHeader',
                props: {
                  title: 'High Occupancy Rate',
                  subtitle:
                    'Average occupancy across all societies is 92.2%, indicating strong demand and effective management.',
                  icon: 'icons/goal.svg',
                  className: 'flex-row items-start gap-2',
                  iconClassName: 'w-8 h-8 bg-secondary/80 p-1.5 icon:white rounded-full mt-1 ',
                },
                span: {
                  col: 1,
                },
              },
              {
                name: 'ModalHeader',
                props: {
                  title: 'Revenue Growth',
                  subtitle:
                    'Total revenue has grown by 12.5% this period, driven by increased occupancy and service fees.',
                  icon: 'icons/trending-up.svg',
                  className: 'flex-row items-start gap-2',
                  iconClassName: 'w-8 h-8 bg-primary/80 p-1.5 icon:white rounded-full mt-1 ',
                },
                span: {
                  col: 1,
                },
              },
              {
                name: 'ModalHeader',
                props: {
                  title: 'Attention Needed',
                  subtitle:
                    'Royal Heights shows declining growth (-2.1%). Consider reviewing pricing strategy and amenities.',
                  icon: 'icons/information.svg',
                  className: 'flex-row items-start gap-2',
                  iconClassName: 'w-8 h-8 bg-danger/80 p-1.5 icon:white rounded-full mt-1',
                },
                span: {
                  col: 1,
                },
              },
            ],
          },
        ]}
      />
    </div>
  );
};

export default Analytics;
