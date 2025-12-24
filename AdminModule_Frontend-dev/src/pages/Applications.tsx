import { useNavigate } from 'react-router-dom';
import React from 'react';
import PageC from '@/components/global/PageC';

const Applications: React.FC = () => {
  const navigate = useNavigate();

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
                  title: 'Applications',
                  buttonsLabel: 'Create New App',
                  variant: 'primary',
                  onClick: () => navigate('/apps'),
                  showMenu: true,
                  showDropdown: true,
                  menuItems: [
                    { id: 'create-project', label: 'Create Project' },
                    { id: 'export', label: 'Export Report' },
                  ],
                  onMenuItemClick: (itemId: string) => {
                    switch (itemId) {
                      case 'create-project':
                        navigate('/apps');
                        break;
                      case 'export':
                        // Export functionality
                        break;
                    }
                  },
                },
              },
            ],
          },
        ]}
      />
    </div>
  );
};

export default Applications;

