import React, { useEffect } from 'react';
import VersionManager from '@/utils/VersionController';
interface DragDropFileUploadProps {
  id: string;
  name: string;
  label: string;
  preview?: string | null;
  selectedFile?: File | null;
  isDragOver?: boolean;
  onFileChange: (file: File | null) => void;
  onDragOver?: (e: React.DragEvent) => void;
  onDragLeave?: (e: React.DragEvent) => void;
  onDrop?: (e: React.DragEvent) => void;
  onChange?: (e: React.ChangeEvent<HTMLInputElement>) => void;
  accept?: string;
  browseLabel?: string;
  helperText?: string;
  onInvalidFile?: (message: string) => void;
  containerClassName?: string;
  imgClassName?: string;
  iconClassName?: string;
  inputClassName?: string;
  labelClassName?: string;
  previewOnClick?: () => void;
  downloadLink?: {
    text: string;
    icon?: string;
    onClick: () => void;
  };
  version?: string;
}

const DragDropFileUpload: React.FC<DragDropFileUploadProps> = ({
  id,
  name,
  label,
  preview,
  selectedFile,
  isDragOver = false,
  onFileChange,
  onDragOver,
  onDragLeave,
  onDrop,
  onChange,
  accept,
  browseLabel = 'browse',
  helperText = 'Supported file types',
  containerClassName = '',
  imgClassName = 'w-32 h-32 rounded-lg object-contain p-2',
  iconClassName = 'w-8 h-8 filter dark:invert opacity-60',
  inputClassName = 'hidden',
  labelClassName = 'block text-sm font-medium text-main dark:text-surface',
  previewOnClick,
  downloadLink,
  onInvalidFile,
  version: versionProp,
}) => {
  // Store component version from backend (using VersionManager)
  useEffect(() => {
    const componentName = "drag-drop-file-upload-component";
    const versionManager = VersionManager.getInstance();
    
    const versionToStore = versionProp || versionManager.getVersion(componentName) || "1.0.0";
    versionManager.registerComponent(componentName, versionToStore);
  }, [versionProp]);

  // Generate human-readable helper text from accept prop
  const getAcceptHelperText = (): string => {
    if (!accept) return helperText || 'Supports all file types — up to 50 MB';

    const acceptPatterns = accept.split(',').map(pattern => pattern.trim());

    const extensions = acceptPatterns
      .filter(pattern => pattern.startsWith('.'))
      .map(pattern => pattern.substring(1).toUpperCase())
      .join(', ');

    if (extensions) {
      return `Supports ${extensions} — up to 50 MB`;
    }

    // Fallback for MIME types
    const mimeTypes = acceptPatterns
      .map(pattern => {
        if (pattern.includes('image/')) return 'Images';
        if (pattern.includes('video/')) return 'Videos';
        if (pattern.includes('audio/')) return 'Audio';
        if (pattern.includes('application/pdf')) return 'PDF';
        if (pattern.includes('application/json')) return 'JSON';
        if (pattern.includes('application/xml') || pattern.includes('text/xml')) return 'XML';
        if (
          pattern.includes('application/vnd.ms-excel') ||
          pattern.includes('application/vnd.openxmlformats-officedocument.spreadsheetml')
        )
          return 'Excel';
        return pattern;
      })
      .join(', ');

    return `Supports ${mimeTypes} — up to 50 MB`;
  };

  // Validate file against accept prop
  const validateFile = (file: File): boolean => {
    if (!accept) return true; // If no accept prop, allow all files

    const acceptPatterns = accept.split(',').map(pattern => pattern.trim());
    const fileName = file.name.toLowerCase();
    const fileType = file.type.toLowerCase();

    return acceptPatterns.some(pattern => {
      // Handle extension patterns like .csv, .pdf, etc.
      if (pattern.startsWith('.')) {
        return fileName.endsWith(pattern.toLowerCase());
      }
      // Handle MIME type patterns like image/*, application/pdf, etc.
      if (pattern.includes('*')) {
        const regex = new RegExp('^' + pattern.replace('*', '.*') + '$');
        return regex.test(fileType);
      }
      // Handle exact MIME types
      return fileType === pattern.toLowerCase();
    });
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (validateFile(file)) {
        onFileChange(file);
      } else {
        // Clear the input
        e.target.value = '';
        const acceptedTypes = accept || 'all files';
        const errorMessage = `Invalid file type. Please select a file matching: ${acceptedTypes}`;
        onInvalidFile?.(errorMessage);
        alert(errorMessage);
      }
    }
    // Call the form's onChange if provided
    onChange?.(e);
  };

  // Helper function to check if file is an image
  const isImageFile = (file: File) => {
    return file.type.startsWith('image/');
  };

  // Helper function to get file icon based on file type
  const getFileIcon = (file: File) => {
    const extension = file.name.split('.').pop()?.toLowerCase();
    switch (extension) {
      case 'pdf':
        return 'icons/file-pdf.svg';
      case 'xlsx':
      case 'xls':
        return 'icons/file-excel.svg';
      case 'csv':
        return 'icons/file-csv.svg';
      case 'doc':
      case 'docx':
        return 'icons/file-word.svg';
      case 'ppt':
      case 'pptx':
        return 'icons/file-powerpoint.svg';
      case 'json':
        return 'icons/file-code.svg';
      case 'xml':
        return 'icons/file-code.svg';
      case 'cfg':
      case 'ini':
      case 'conf':
      case 'config':
        return 'icons/file-settings.svg';
      case 'png':
      case 'jpg':
      case 'jpeg':
      case 'gif':
      case 'bmp':
      case 'webp':
        return 'icons/file-image.svg';
      case 'svg':
        return 'icons/file-image.svg';
      default:
        return 'icons/file-generic.svg';
    }
  };

  // Helper function to format file size
  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  return (
    <div className='w-full flex flex-col gap-4'>
      <div className='flex items-center justify-between'>
        <label htmlFor={id} className={labelClassName}>
          {label}
        </label>
        {downloadLink && (
          <button
            type='button'
            onClick={downloadLink.onClick}
            className='flex items-center gap-2 text-secondary text-sm font-medium cursor-pointer transition-colors hover:text-secondary/80'
          >
            {downloadLink.icon && (
              <img src={`icons/${downloadLink.icon}.svg`} alt='Download' className='w-3 h-3' />
            )}
            {downloadLink.text}
          </button>
        )}
      </div>
      <div className='flex items-center gap-3'>
        <div
          className={`w-full border-2 border-dashed rounded-lg p-2 text-center transition-colors ${
            isDragOver
              ? 'border-primary bg-primary/5'
              : 'border-primary-border dark:border-dark-border hover:border-primary'
          } ${containerClassName}`}
          onDragOver={onDragOver}
          onDragLeave={onDragLeave}
          onDrop={onDrop}
        >
          <input
            type='file'
            id={id}
            name={name}
            accept={accept}
            onChange={handleInputChange}
            className={inputClassName}
          />
          <div className='flex flex-col items-center gap-2 p-4 bg-background-secondary'>
            {selectedFile ? (
              <div className='w-full flex flex-col items-center gap-3'>
                {isImageFile(selectedFile) && preview ? (
                  // Image file preview
                  <div
                    className='w-full h-full cursor-pointer flex items-center justify-center'
                    onClick={previewOnClick}
                  >
                    <img src={preview} alt='Preview' className={imgClassName} />
                  </div>
                ) : (
                  // Document file display
                  <div className='flex items-center gap-3 p-3 bg-surface dark:bg-dark-surface rounded-lg border border-primary-border dark:border-dark-border w-full'>
                    <img
                      src={getFileIcon(selectedFile)}
                      alt='File'
                      className='w-10 h-10 flex-shrink-0'
                    />
                    <div className='flex-1 min-w-0'>
                      <p className='text-sm font-medium text-main dark:text-surface truncate'>
                        {selectedFile.name}
                      </p>
                      <p className='text-xs text-secondary dark:text-neutral'>
                        {formatFileSize(selectedFile.size)}
                      </p>
                    </div>
                    <button
                      type='button'
                      onClick={() => {
                        // Clear the file
                        const input = document.getElementById(id) as HTMLInputElement;
                        if (input) {
                          input.value = '';
                          // Directly call onFileChange with null to clear the file
                          // This ensures the form state is updated
                          onFileChange(null);
                          // Also trigger change event for form onChange handlers
                          const event = new Event('change', { bubbles: true });
                          input.dispatchEvent(event);
                        }
                      }}
                      className='text-error hover:text-error/80 p-1'
                      title='Remove file'
                    >
                      <img src='icons/trash.svg' alt='Remove' className='w-4 h-4' />
                    </button>
                  </div>
                )}
                <p className='text-xs text-secondary dark:text-neutral text-center'>
                  Click to replace or drag new file • {getAcceptHelperText()}
                </p>
              </div>
            ) : (
              <>
                <img src='icons/cloud-upload-alt.svg' alt='Upload' className={iconClassName} />
                <p className='text-sm text-secondary dark:text-neutral'>
                  Drag & drop here, or{' '}
                  <label htmlFor={id} className='text-primary cursor-pointer hover:underline'>
                    click to {browseLabel}
                  </label>
                </p>
                <p className='text-xs text-secondary dark:text-neutral'>{getAcceptHelperText()}</p>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default DragDropFileUpload;
