import React from 'react';
import Page from '@/components/global/PageC';

const CommercialDashboard: React.FC = () => {
  const handleGenerateReport = () => {
    console.log('Generate report clicked');
  };

  const occupancyData = [
    { value: 45, name: 'Occupied Units' },
    { value: 15, name: 'Vacant Units' },
    { value: 8, name: 'Reserved Units' },
  ];

  const revenueTrend = {
    xAxisData: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'],
    seriesData: [
      {
        name: 'Revenue',
        data: [120000, 135000, 142000, 158000, 165000, 172000],
      },
      {
        name: 'Maintenance',
        data: [25000, 28000, 30000, 32000, 35000, 38000],
      },
    ],
    seriesColors: ['var(--color-primary)', 'var(--color-secondary)'],
  };

  return (
    <Page
      sections={[
        {
          layout: {
            type: 'grid',
            columns: 1,
          },
          components: [
            {
              name: 'PageHeader',
              props: {
                title: 'Commercial Dashboard',
                subtitle: "Welcome back! Here's what's happening in your commercial society.",
                buttonsLabel: 'Generate Report',
                variant: 'primary',
                onClick: handleGenerateReport,
              },
            },
          ],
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
                title: 'Total Commercial Units',
                value: '68',
                icon: 'icons/Asset_managment.svg',
              },
            },
            {
              name: 'Card',
              props: {
                title: 'Occupied Units',
                value: '45',
                icon: 'icons/user.svg',
              },
            },
            {
              name: 'Card',
              props: {
                title: 'Total Tenants',
                value: '52',
                icon: 'icons/customer-service.svg',
              },
            },
            {
              name: 'Card',
              props: {
                title: 'Pending Payments',
                value: '₹2,45,000',
                icon: 'icons/bills.svg',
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
                title: 'Unit Occupancy',
                data: occupancyData,
                height: 370,
                showHeader: true,
                headerTitle: 'Distribution of occupied, vacant and reserved units',
                ariaLabel: 'Distribution of occupied, vacant and reserved units',
              },
            },
            {
              name: 'BarChart',
              props: {
                title: 'Revenue Trend',
                xAxisData: revenueTrend.xAxisData,
                seriesData: revenueTrend.seriesData,
                seriesColors: revenueTrend.seriesColors,
                height: 360,
                showLegendInteractions: true,
                showHeader: true,
                headerTitle: 'Monthly revenue and maintenance collection',
                ariaLabel: 'Monthly revenue and maintenance collection',
              },
            },
          ],
        },
      ]}
    />
  );
};

export default CommercialDashboard;
