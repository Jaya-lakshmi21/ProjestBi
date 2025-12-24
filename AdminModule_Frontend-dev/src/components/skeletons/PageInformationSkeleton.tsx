interface PageInformationSkeletonProps {
  color?: string; // Optional color class for skeleton (e.g., 'bg-gray-200', 'bg-primary/20')
}

const PageInformationSkeleton = ({ color }: PageInformationSkeletonProps) => {
  const skeletonClass = color || 'skeleton-pulse';

  return (
    <div className='flex flex-col gap-1 w-full'>
      {/* Title Skeleton */}
      <div
        className={`${skeletonClass} w-32 h-7 md:w-28 md:h-6 sm:w-24 sm:h-5 rounded-lg`}
        aria-hidden='true'
      />
      {/* Value Skeleton */}
      <div
        className={`${skeletonClass} w-40 h-6 md:w-36 md:h-5 sm:w-32 sm:h-4 rounded-lg`}
        aria-hidden='true'
      />
    </div>
  );
};

export default PageInformationSkeleton;
