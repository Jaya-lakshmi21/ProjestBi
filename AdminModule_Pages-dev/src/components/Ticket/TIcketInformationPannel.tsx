import { Suspense } from 'react';
import PageC from '@/components/global/PageC';
import { formatTableDate } from '@/utils/dateFormat';

interface Ticket {
    id: number;
    ticketNumber: string;
    subject: string;
    status: string;
    customerName: string;
    category: string;
    priority: string;
    assignedTo: string;
    createdAt: string;
    lastUpdated: string;
    description: string;
    uid: string;
    location: string;
    email:string;
    unitNumber:string;
    meterId:string;
    mobile:string;
    connectionType:string;
    autoDateFormat?: boolean; // new prop for automatic date formatting
}

interface ActivityLogEntry {
  id: string | number;
  description: string;
  timestamp: string;
  status?: string;
  subText?: string;
  author?: string;
}

interface TicketInformationPannelProps {
  ticket: Ticket;
  activityLog?: ActivityLogEntry[];
  rightStatus?: {
    text: string;
    variant?: 'success' | 'warning' | 'error' | 'info' | 'default';
    onClick?: () => void;
  };
}

export default function TicketInformationPannel({
  ticket,
  activityLog = [],
  rightStatus,
}: TicketInformationPannelProps) {
  if (!ticket) {
    return <div>Loading Ticket Info...</div>;
  }

    return (
        <Suspense fallback={<div>Loading...</div>}>
            <PageC
                sections={[
                    {
                        layout: {
                            type: 'column',
                            className: 'w-full h-[760px] overflow-y-auto scrollbar-hide',
                        },
                        components: [
                            {
                                name: 'SummaryInfo',
                                span: { col: 2, row: 1 },
                                props: {
                                    title: 'Ticket Details',
                                    className: 'bg-background-secondary',
                                    data: {
                                        leftColumn: [
                                            { 
                                                label: 'Ticket ID', 
                                                value: `#${ticket.ticketNumber}` 
                                            },
                                            { 
                                                label: 'Subject',
                                                value: ticket.subject 
                                            },
                                            { 
                                                label: 'Created On', 
                                                value: ticket.autoDateFormat ? formatTableDate(ticket.createdAt) : new Date(ticket.createdAt).toLocaleString() 
                                            },
                                            { 
                                                label: 'Assigned To', 
                                                value: ticket.assignedTo 
                                            },
                                        ],
                                        rightColumn: [
                                            { 
                                                label: 'Ticket Type',
                                                value: ticket.category 
                                            },
                                            { 
                                                label: 'Created By', 
                                                value: ticket.customerName
                                             },
                                            { 
                                                label: 'Last Updated', 
                                                value: ticket.autoDateFormat ? formatTableDate(ticket.lastUpdated) : new Date(ticket.lastUpdated).toLocaleString() 
                                            },
                                        ],
                                    },
                                    rightStatus: rightStatus || {
                                        text: ticket.status,
                                        variant: 'default',
                                    },
                                },
                            },
                            {
                                name: 'SummaryInfo',
                                span: { col: 2, row: 1 },
                                props: {
                                    title: 'Unit Details',
                                    className: 'bg-background-secondary',
                                    data: {
                                        leftColumn: [
                                            { 
                                                label: 'Unit Name', 
                                                value: ticket.customerName 
                                            },
                                            { 
                                                label: 'UID', 
                                                value: ticket.uid 
                                            },
                                            { 
                                                label: 'Location', 
                                                value: ticket.location 
                                            },
                                            { 
                                                label: 'Email', 
                                                value: ticket.email 
                                            },
                                        ],
                                        rightColumn: [
                                            { 
                                                label: 'Unit Number', 
                                                value: ticket.unitNumber 
                                            },
                                            { 
                                                label: 'Meter ID', 
                                                value: ticket.meterId 
                                            },
                                            { 
                                                label: 'Connection Type', 
                                                value: ticket.connectionType 
                                            },
                                            { 
                                                label: 'Mobile', 
                                                value: ticket.mobile 
                                            },
                                        ],
                                    },
                                },
                            },
                            {
                                name: 'ActivityLog',
                                span: { col: 2, row: 1 },
                                props: {
                                    title: 'Activity Log',
                                    entries: activityLog,
                                    maxHeight: 'h-96',
                                },
                            },
                        ],
                    },
                ]}
            />
        </Suspense>
    );
} 