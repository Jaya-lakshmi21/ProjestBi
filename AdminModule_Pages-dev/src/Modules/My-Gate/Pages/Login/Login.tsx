
import Page from '@/components/global/PageC';

const MyGateLogin: React.FC = () => {


  return (
    <Page
      sections={[
        {
          layout: {
            type: 'grid',
            className: 'rounded-lg min-h-screen ',
            columns: 5,
            gap: 'gap-1',
            gridRows: 1,
            rows: [
              {
                layout: 'row',
                className: 'h-full p-4 bg-background-secondary',
                span: { col: 3, row: 1 },
                columns: [
                  {
                    name: 'LoginCard',
                    props: {
                      icon: 'icons/building.svg',
                      iconAlt: 'Commercial Icon',
                      iconColor: '#22c55e',
                      title: 'Commercial',
                      description:
                        'Access business portals, manage commercial properties, and handle enterprise operations.',
                      features: ['Property Management', 'Tenant Services', 'Business Analytics'],
                      buttonLabel: 'Enter Commercial Portal',
                      onButtonClick: () => {},
                    },
                  },
                ],
              },
              {
                layout: 'grid',
                className: 'rounded-lg h-full justify-betweens py-4 pr-4 bg-primary-lightest',
                span: { col: 2, row: 1 },
                gridColumns: 2,
                columns: [
                  {
                    name: 'LoginForm',
                    span: { col: 2, row: 1 },
                    props: {},
                  },
                  //   {
                  //     name: 'SectionHeader',
                  //     span: { col: 2, row: 1 },
                  //     props: {
                  //       title: 'Need Help? Contact Support',
                  //       titleLevel: 3,
                  //       titleSize: 'lg',
                  //       titleWeight: 'normal',
                  //       className: 'h-full items-end',
                  //       titleVariant: 'muted',
                  //       titleClassName: 'items-end',
                  //       titleParts: {
                  //         prefix: 'Need Help? ',
                  //         suffix: 'Contact Support',
                  //         suffixVariant: 'success',
                  //         suffixClassName: 'cursor-pointer',
                  //         suffixOnClick: () => {},
                  //       },
                  //       rightLabels: [
                  //         {
                  //           label: 'Terms of Service',
                  //           size: 'lg',
                  //           variant: 'success',
                  //           weight: 'normal',
                  //           className: 'cursor-pointer hover:opacity-80',
                  //           onClick: () => {
                  //             '';
                  //           },
                  //         },
                  //         {
                  //           label: 'Privacy Policy',
                  //           size: 'lg',
                  //           variant: 'success',
                  //           weight: 'normal',
                  //           className: 'cursor-pointer hover:opacity-80',
                  //           onClick: () => {
                  //             '';
                  //           },
                  //         },
                  //       ],
                  //     },
                  //   },
                ],
              },
            ],
          },
        },
      ]}
    />
  );
};

export default MyGateLogin;
