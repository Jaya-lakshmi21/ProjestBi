import React from 'react';
import PageC from '@/components/global/PageC';

const Modules: React.FC = () => {
  return (
    <div className=''>
      <PageC
        sections={[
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
                  title: 'Module',
                  showMenu: false,
                  showDropdown: false,
                },
              },
            ],
          },
        ]}
      />
    </div>
  );
};

export default Modules;

