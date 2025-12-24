import React, { useEffect } from 'react';
import VersionManager from '@/utils/VersionController';

interface LoadingSpinnerProps {
  className?: string;
  version?: string;
}

const LoadingSpinner: React.FC<LoadingSpinnerProps> = ({ className = '', version: versionProp }) => {
  // Store component version from backend (using VersionManager)
  useEffect(() => {
    const componentName = "loading-spinner-component";
    const versionManager = VersionManager.getInstance();
    
    const versionToStore = versionProp || versionManager.getVersion(componentName) || "1.0.0";
    versionManager.registerComponent(componentName, versionToStore);
  }, [versionProp]);

  return (
    <div className={`flex justify-center items-center h-full w-full ${className}`}>
      <div className='w-10 h-10 border-4 border-secondary border-t-primary  rounded-full animate-spin'></div>
    </div>
  );
};

export default LoadingSpinner;
