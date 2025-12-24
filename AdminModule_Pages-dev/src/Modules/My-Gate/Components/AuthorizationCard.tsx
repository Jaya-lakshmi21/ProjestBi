import React, { useState } from 'react';
import Button from '../../../components/global/Button';
import ColoredIcon from '../../../components/global/ColoredIcon';
import Modal from '../../../components/global/Modal';
import PdfViewer from '../../../components/global/PdfViewer';

export interface AuthorizationCardProps {
  // Header props
  name: string;
  role: string;
  email: string;
  mobile: string;
  status: string;
  statusBadgeColor?: string;

  // Profile Image props
  profileImageUrl?: string;
  profileImageAlt?: string;

  // Document props
  documentUrl?: string;
  documentName?: string;
  pdfUrl?: string;
  onViewDocument?: () => void;

  // Footer props
  username: string;
  block: string;
  unit: string;

  // Action buttons
  onApprove?: () => void;
  onReject?: () => void;
  approveButtonLabel?: string;
  rejectButtonLabel?: string;

  // Optional styling
  className?: string;
}

const AuthorizationCard: React.FC<AuthorizationCardProps> = ({
  name,
  role,
  email,
  mobile,
  status,
  statusBadgeColor = 'bg-blue-100 text-blue-600',
  profileImageUrl,
  profileImageAlt = 'Profile Image',
  documentName = 'View Document',
  pdfUrl,
  onViewDocument,
  username,
  block,
  unit,
  onApprove,
  onReject,
  approveButtonLabel = 'Approve',
  rejectButtonLabel = 'Reject',
  className = '',
}) => {
  const [isPdfModalOpen, setIsPdfModalOpen] = useState(false);

  const handleViewDocument = () => {
    if (pdfUrl) {
      setIsPdfModalOpen(true);
    }
    if (onViewDocument) {
      onViewDocument();
    }
  };

  const handleCloseModal = () => {
    setIsPdfModalOpen(false);
  };
  return (
    <div
      className={`bg-white dark:bg-primary-dark rounded-2xl shadow-lg border border-primary-border dark:border-primary-dark-light ${className}`}
    >
      {/* Header Section */}
      <div className='flex items-start justify-between p-6 border-b border-primary-border dark:border-primary-dark-light'>
        <div className='flex items-center gap-3'>
          <ColoredIcon src='icons/time.svg' alt='Clock' className='w-5 h-5' />
          <div className='flex flex-col'>
            <h3 className='text-lg font-bold text-text-primary dark:text-white'>{name}</h3>
            <div className='flex flex-wrap items-center gap-2 text-sm text-text-secondary dark:text-text-tertiary mt-1'>
              <span>Role: {role}</span>
              <span>•</span>
              <span>Email: {email}</span>
              <span>•</span>
              <span>Mobile: {mobile}</span>
            </div>
          </div>
        </div>
        <div
          className={`px-4 py-1.5 rounded-lg text-sm font-medium whitespace-nowrap ${statusBadgeColor} dark:bg-blue-900 dark:text-blue-200`}
        >
          {status}
        </div>
      </div>

      {/* Content Section - Two Side-by-Side Containers */}
      <div className='p-6 grid grid-cols-1 md:grid-cols-2 gap-4'>
        {/* Left Container - Profile Image */}
        <div className='bg-background-secondary dark:bg-primary-dark-light rounded-xl p-4'>
          <div className='flex items-center gap-2 mb-4'>
            <ColoredIcon src='icons/image.svg' alt='Profile Image' className='w-5 h-5' />
            <span className='text-sm font-medium text-text-primary dark:text-white'>
              Profile Image:
            </span>
          </div>
          <div className='flex justify-center items-center'>
            {profileImageUrl ? (
              <img
                src={profileImageUrl}
                alt={profileImageAlt}
                className='w-32 h-32 rounded-full object-cover border-4 border-white dark:border-primary-dark shadow-md'
              />
            ) : (
              <div className='w-32 h-32 rounded-full bg-primary-light dark:bg-primary-dark-light flex items-center justify-center border-4 border-white dark:border-primary-dark shadow-md'>
                <ColoredIcon
                  src='icons/user-profile.svg'
                  alt='Default Profile'
                  className='w-16 h-16'
                />
              </div>
            )}
          </div>
        </div>

        {/* Right Container - Uploaded Document */}
        <div className='bg-background-secondary dark:bg-primary-dark-light rounded-xl p-4'>
          <div className='flex items-center gap-2 mb-4'>
            <ColoredIcon src='icons/document.svg' alt='Document' className='w-5 h-5' />
            <span className='text-sm font-medium text-text-primary dark:text-white'>
              Uploaded Document:
            </span>
          </div>
          <div className='flex justify-center items-center'>
            <button
              onClick={handleViewDocument}
              className='flex items-center gap-2 px-6 py-3 bg-white dark:bg-primary-dark rounded-lg border border-primary-border dark:border-primary-dark-light hover:bg-background-secondary dark:hover:bg-primary-dark-light transition-colors duration-200 shadow-sm'
            >
              <ColoredIcon src='icons/document.svg' alt='Document' className='w-5 h-5' />
              <span className='text-sm font-medium text-text-primary dark:text-white'>
                {documentName}
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* Footer Section */}
      <div className='flex items-center justify-between p-6 border-t border-primary-border dark:border-primary-dark-light bg-background-secondary dark:bg-primary-dark-light rounded-b-2xl'>
        <div className='flex flex-wrap items-center gap-4 text-sm'>
          <div>
            <span className='text-text-secondary dark:text-text-tertiary'>Username:</span>
            <span className='ml-2 font-medium text-text-primary dark:text-white'>{username}</span>
          </div>
          <div>
            <span className='text-text-secondary dark:text-text-tertiary'>Block:</span>
            <span className='ml-2 font-medium text-text-primary dark:text-white'>{block}</span>
          </div>
          <div>
            <span className='text-text-secondary dark:text-text-tertiary'>Unit:</span>
            <span className='ml-2 font-medium text-text-primary dark:text-white'>{unit}</span>
          </div>
        </div>
        <div className='flex items-center gap-3'>
          <Button
            label={approveButtonLabel}
            variant='primary'
            onClick={onApprove}
            // icon={<ColoredIcon src='icons/check.svg' alt='Approve' className='w-4 h-4' />}
          />
          <Button
            label={rejectButtonLabel}
            variant='danger'
            onClick={onReject}
            // icon={
            //   <ColoredIcon
            //     src='icons/crossIcon.svg'
            //     alt='Reject'
            //     className='w-4 h-4'
            //   />
            // }
          />
        </div>
      </div>

      {/* PDF Viewer Modal */}
      {pdfUrl && (
        <Modal
          isOpen={isPdfModalOpen}
          onClose={handleCloseModal}
          title={documentName || 'Document Viewer'}
          size='5xl'
          showCloseIcon={true}
          backdropClosable={true}
          bodyContent={
            <PdfViewer
              pdfUrl={pdfUrl}
              title={documentName || 'Document Viewer'}
              style={{ height: 'calc(100vh - 200px)' }}
              onLoad={() => {
                console.log('PDF loaded successfully');
              }}
            
            />
          }
        />
      )}
    </div>
  );
};

export default AuthorizationCard;
