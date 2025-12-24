import React from 'react';

export interface InstructionBoxStyles {
  container?: string;
  icon?: string;
  title?: string;
  instruction?: string;
  infoKey?: string;
  infoValue?: string;
}

export interface InstructionBoxProps {
  title: string;
  instructions?: string[];
  infoItems?: Array<{ key: string; value: string }>;
  icon?: string;
  className?: InstructionBoxStyles;
}

const InstructionBox: React.FC<InstructionBoxProps> = ({
  title,
  instructions,
  infoItems,
  icon = 'icons/info.svg',
  className = {},
}) => {
  const styles: Required<InstructionBoxStyles> = {
    container: className.container || '',
    icon: className.icon || 'w-5 h-5',
    title: className.title || 'text-base font-semibold',
    instruction: className.instruction || 'text-sm',
    infoKey: className.infoKey || 'text-primary dark:text-white font-semibold',
    infoValue: className.infoValue || 'text-text-secondary dark:text-gray-300',
  };
  return (
    <div className={styles.container}>
      <div className='flex items-start gap-2'>
        {icon && (
          <img src={icon} alt='Information' className={`${styles.icon} flex-shrink-0 mt-0.5`} />
        )}
        <div className='flex-1'>
          <h3 className={`${styles.title} mb-2`}>{title}</h3>
          {infoItems && infoItems.length > 0 && (
            <div className='mb-3 space-y-1'>
              {infoItems.map((item, index) => (
                <div key={index}>
                  <span className={styles.infoKey}>{item.key}:</span>{' '}
                  <span className={styles.infoValue}>{item.value}</span>
                </div>
              ))}
            </div>
          )}
          {instructions && instructions.length > 0 && (
            <ul className='space-y-1 list-none pl-0'>
              {instructions.map((instruction, index) => (
                <li key={index} className={`${styles.instruction} flex items-start gap-2`}>
                  <span className='mt-1.5'>•</span>
                  <span>{instruction}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
};

export default InstructionBox;
