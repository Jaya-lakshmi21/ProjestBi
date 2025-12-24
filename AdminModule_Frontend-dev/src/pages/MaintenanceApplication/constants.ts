export const issueStatusStyles: Record<
  string,
  { bg: string; text: string; border: string; iconBg: string; icon: string }
> = {
  Resolved: {
    bg: 'bg-green-50',
    text: 'text-green-700',
    border: 'border-green-100',
    iconBg: 'bg-green-100',
    icon: '../public/icons/resolved.svg',
  },
  Pending: {
    bg: 'bg-amber-50',
    text: 'text-amber-700',
    border: 'border-amber-100',
    iconBg: 'bg-amber-100',
    icon: '../public/icons/pending-payments.svg',
  },
  'In Progress': {
    bg: 'bg-blue-50',
    text: 'text-blue-700',
    border: 'border-blue-100',
    iconBg: 'bg-blue-100',
    icon: '../public/icons/in-progess.svg',
  },
};

