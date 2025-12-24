import React, { useEffect, useRef, useState } from 'react';
export interface PdfViewerProps {
  pdfUrl?: string;
  title?: string;
  className?: string;
  style?: React.CSSProperties;
  onError?: (error: Error) => void;
  onLoad?: () => void;  
}

const PdfViewer: React.FC<PdfViewerProps> = ({
  pdfUrl = '',
  title = 'PDF Viewer',
  className = '',
  style,
  onError,
  onLoad,
}) => {
  const viewerRef = useRef<HTMLElement | null>(null);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);

  const isWebComponentAvailable =
    typeof customElements !== 'undefined' && customElements.get('pdf-viewer');

  useEffect(() => {
    if (!pdfUrl) {
      setHasError(true);
      setIsLoading(false);
      if (onError) {
        onError(new Error('PDF URL is not provided'));
      }
      return;
    }
    if (viewerRef.current && isWebComponentAvailable) {
      try {
        const element = viewerRef.current;
        element.setAttribute('src', pdfUrl);
        (element as any).src = pdfUrl;
        element.style.setProperty('--vertical-scrollbar-width', '15px');
        element.style.setProperty('--horizontal-scrollbar-width', '0px');
        setIsLoading(false);
        if (onLoad) {
          onLoad();
        }
      } catch (error) {
        setHasError(true);
        setIsLoading(false);
        if (onError) {
          onError(error as Error);
        }
      }
    }
  }, [pdfUrl, isWebComponentAvailable, onError, onLoad]);
  useEffect(() => {
    if (!isWebComponentAvailable && iframeRef.current && pdfUrl) {
      const iframe = iframeRef.current;
      setIsLoading(true);
      setHasError(false);
      const handleLoad = () => {
        setIsLoading(false);
        if (onLoad) {
          onLoad();
        }
      };
      const handleError = () => {
        setIsLoading(false);
        setHasError(true);
        if (onError) {
          onError(new Error('Failed to load PDF'));
        }
      };

      iframe.addEventListener('load', handleLoad);
      iframe.addEventListener('error', handleError);

      return () => {
        iframe.removeEventListener('load', handleLoad);
        iframe.removeEventListener('error', handleError);
      };
    }
  }, [isWebComponentAvailable, pdfUrl, onError, onLoad]);

  const PdfViewerElement = 'pdf-viewer' as any;

  const containerStyle: React.CSSProperties = {
    width: '100%',
    height: '100vh',
    position: 'relative',
    ...style,
  };
  if (hasError) {
    return (
      <div className={`flex items-center justify-center ${className}`} style={containerStyle}>
        <div className='text-center p-6'>
          <p className='text-red-600 dark:text-red-400 mb-2'>Failed to load PDF</p>
          <p className='text-sm text-gray-600 dark:text-gray-400'>
            {pdfUrl ? `Unable to load PDF from: ${pdfUrl}` : 'PDF URL is not provided'}
          </p>
        </div>
      </div>
    );
  }
  return (
    <div className={className} style={containerStyle}>
      {isLoading && (
        <div className='absolute inset-0 flex items-center justify-center bg-white dark:bg-gray-900 z-10'>
          <div className='text-center'>
            <div className='animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4'></div>
            <p className='text-gray-600 dark:text-gray-400'>Loading PDF...</p>
          </div>
        </div>
      )}
      {isWebComponentAvailable && (
        <PdfViewerElement
          ref={viewerRef}
          id='pdf-viewer'
          style={{
            width: '100%',
            height: '100vh',
            display: 'block',
            border: 'none',
          }}
        />
      )}
      {!isWebComponentAvailable && (
        <iframe
          ref={iframeRef}
          src={pdfUrl}
          style={{
            width: '100%',
            height: '100vh',
            border: 'none',
            display: 'block',
          }}
          title={title}
        />
      )}
    </div>
  );
};

export default PdfViewer;
