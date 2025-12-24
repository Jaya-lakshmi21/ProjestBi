import React, { useEffect } from 'react';
import VersionManager from '@/utils/VersionController';

interface LoadingOverlayProps {
  message?: string;
  className?: string;
  version?: string;
}

const LoadingOverlay: React.FC<LoadingOverlayProps> = ({ 
  message = 'Loading...', 
  className = '',
  version: versionProp 
}) => {
  // Store component version from backend (using VersionManager)
  useEffect(() => {
    const componentName = "loading-overlay-component";
    const versionManager = VersionManager.getInstance();
    
    const versionToStore = versionProp || versionManager.getVersion(componentName) || "1.0.0";
    versionManager.registerComponent(componentName, versionToStore);
  }, [versionProp]);

  return (
    <div className={`fixed inset-0 w-full h-full bg-white bg-opacity-90 z-50 flex flex-col items-center justify-center ${className}`}>
      <div className='w-12 h-12 border-4 border-secondary border-t-primary rounded-full animate-spin mb-4'></div>
      {message && (
        <p className='text-gray-700 text-base font-medium'>{message}</p>
      )}
    </div>
  );
};

export default LoadingOverlay;

