import type { MaintenanceAssetType } from '@/utils/maintenance';

export const createMaintenanceData = (assetType: MaintenanceAssetType) => {
  const isMeter = assetType === 'meters';
  const serialNumbers = isMeter
    ? ['MTR-1001', 'MTR-1002', 'MTR-1003', 'MTR-1004', 'MTR-1005']
    : ['X1244179', 'X1244180', 'X1244181', 'X1244182', 'X1244183'];
  const issueTypes = isMeter
    ? ['Voltage Fluctuation', 'Power Outage', 'Phase Failure', 'Meter Reset']
    : ['Network Failure', 'Signal Drop', 'Wire Disconnection', 'Modem Reset'];
  const issueStatuses = ['Pending', 'Resolved', 'In Progress'];
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  const eventLog = Array.from({ length: 52 }, (_, i) => {
    const day = String(1 + (i % 28)).padStart(2, '0');
    const monthIndex = i % 12;
    const month = months[monthIndex];
    const hour = String(9 + (i % 12)).padStart(2, '0');
    const minute = String(30 + (i % 30)).padStart(2, '0');
    const second = String(0 + (i % 60)).padStart(2, '0');
    const ampm = i % 2 === 0 ? 'AM' : 'PM';

    return {
      id: String(i + 1),
      sNo: i + 1,
      meterSINo: serialNumbers[i % serialNumbers.length],
      communicationStatus: i % 3 === 0 ? 'Non-Communicating' : 'Communicating',
      issueType: issueTypes[i % issueTypes.length],
      issueStatus: issueStatuses[i % issueStatuses.length],
      dateTime: `${day} ${month} 2025 ${hour}:${minute}:${second} ${ampm}`,
    };
  });

  const mapMarkers = [
    {
      id: '1',
      position: { lat: 17.4851, lng: 78.3672 },
      title: isMeter ? 'Meter Cluster - Hafeezpet' : 'Modem Cluster - Hafeezpet',
      status: 'Communicating',
      issueType: 'None',
      assetId: serialNumbers[0],
      feeders: isMeter ? 4 : 2,
      lastComm: '13 Nov 2025 03:00:46 AM',
      tamperAlert: {
        type: isMeter ? 'Neutral Disturbance' : 'Load Imbalance',
        description: isMeter ? 'Voltage fluctuation detected' : 'Load Imbalance',
        time: '12 Nov 2025 09:19:00 PM',
      },
    },
    {
      id: '2',
      position: { lat: 17.4504, lng: 78.3886 },
      title: isMeter ? 'Meter Cluster - Madhapur' : 'Modem Cluster - Madhapur',
      status: 'Communicating',
      issueType: 'None',
      assetId: serialNumbers[1],
      feeders: isMeter ? 5 : 3,
      lastComm: '13 Nov 2025 02:45:30 AM',
      tamperAlert: {
        type: isMeter ? 'Phase Imbalance' : 'Voltage Fluctuation',
        description: isMeter ? 'Phase-B overload' : 'Voltage Fluctuation',
        time: '11 Nov 2025 08:30:00 PM',
      },
    },
  ];

  // Generate Field Officer Data
  const locations = [
    'Building A - Floor 1',
    'Building B - Floor 2',
    'Building C - Floor 3',
    'Building D - Floor 1',
    'Building E - Floor 2',
  ];

  const fieldOfficers = [
    {
      name: 'Anita Sharma',
      employeeId: 'EMP-001',
      region: 'North Circle / Substation A / Zone 1',
      phoneNumber: '+91 98765 43210',
      email: 'anita.sharma@example.com',
    },
    {
      name: 'Ravi Kumar',
      employeeId: 'EMP-002',
      region: 'South Circle / Substation B / Zone 2',
      phoneNumber: '+91 91234 56780',
      email: 'ravi.kumar@example.com',
    },
    {
      name: 'Sanjay Rao',
      employeeId: 'EMP-003',
      region: 'East Circle / Substation C / Zone 3',
      phoneNumber: '+91 99876 54332',
      email: 'sanjay.rao@example.com',
    },
    {
      name: 'Meera Pillai',
      employeeId: 'EMP-004',
      region: 'West Circle / Substation D / Zone 4',
      phoneNumber: '+91 90909 80808',
      email: 'meera.pillai@example.com',
    },
    {
      name: 'Deepak Chandra',
      employeeId: 'EMP-005',
      region: 'Central Circle / Substation E / Zone 5',
      phoneNumber: '+91 90123 45678',
      email: 'deepak.chandra@example.com',
    },
    {
      name: 'Priya Singh',
      employeeId: 'EMP-006',
      region: 'North Circle / Substation F / Zone 1',
      phoneNumber: '+91 93456 78123',
      email: 'priya.singh@example.com',
    },
    {
      name: 'Vikram Patel',
      employeeId: 'EMP-007',
      region: 'South Circle / Substation G / Zone 2',
      phoneNumber: '+91 94567 81234',
      email: 'vikram.patel@example.com',
    },
    {
      name: 'Kavita Reddy',
      employeeId: 'EMP-008',
      region: 'East Circle / Substation H / Zone 3',
      phoneNumber: '+91 95678 12345',
      email: 'kavita.reddy@example.com',
    },
  ];

  const fieldOfficerData = fieldOfficers.map((officer, i) => {
    const tasksAssigned = 15 + (i % 10);
    const tasksCompleted = 8 + (i % 7);
    const pendingTasks = tasksAssigned - tasksCompleted;
    const resolvedModems = Array.from({ length: tasksCompleted }, (_, idx) => {
      const resolvedDay = String(1 + ((i + idx) % 28)).padStart(2, '0');
      const monthIndex = (i + idx) % 12;
      const month = months[monthIndex];
      const hour = String(10 + ((i + idx) % 8)).padStart(2, '0');
      const minute = String(5 + ((i + idx) % 55)).padStart(2, '0');
      const ampm = idx % 2 === 0 ? 'AM' : 'PM';
      return {
        modemId: serialNumbers[(i + idx) % serialNumbers.length],
        issueType: issueTypes[(i + idx) % issueTypes.length],
        resolvedAt: `${resolvedDay} ${month} 2025 ${hour}:${minute}:00 ${ampm}`,
        location: locations[(i + idx) % locations.length],
      };
    });

    return {
      id: String(i + 1),
      sNo: i + 1,
      officerName: officer.name,
      employeeId: officer.employeeId,
      regionArea: officer.region,
      phoneNumber: officer.phoneNumber,
      email: officer.email,
      lastActiveTime: `${String(8 + (i % 5)).padStart(2, '0')}:${String(10 + (i % 50)).padStart(2, '0')} ${i % 2 === 0 ? 'AM' : 'PM'}`,
      tasksAssigned,
      tasksCompleted,
      pendingTasks,
      resolvedModems,
    };
  });

  // Generate Modem Monitoring Dashboard Data
  const gridStations = ['Alpha', 'Beta', 'Gamma', 'Delta', 'Epsilon'];
  const sectors = Array.from({ length: 20 }, (_, i) => i + 1);
  const statuses = ['online', 'warning', 'offline', 'maintenance'];
  const officerNames = fieldOfficers.map(o => o.name);
  
  const modemMonitoringData = Array.from({ length: 8 }, (_, i) => {
    const status = statuses[i % statuses.length];
    const signalStrength = status === 'offline' ? 0 : status === 'warning' ? 38 + (i % 20) : 76 + (i % 20);
    const batteryLevel = status === 'offline' ? 12 + (i % 5) : status === 'warning' ? 35 + (i % 15) : 68 + (i % 25);
    const issuesCount = status === 'online' ? 0 : status === 'warning' ? 1 : status === 'offline' ? 2 + (i % 3) : 1;
    
    // Calculate last communication time
    const minutesAgo = status === 'offline' ? 120 + (i * 15) : status === 'warning' ? 15 + (i * 5) : 2 + (i % 10);
    const hoursAgo = Math.floor(minutesAgo / 60);
    const lastCommText = hoursAgo > 0 
      ? `${hoursAgo} hour${hoursAgo > 1 ? 's' : ''} ago`
      : `${minutesAgo} min ago`;
    
    const assignedOfficer = officerNames[i % officerNames.length];
    
    // Use the same serial number format as the Issue Status Filter table
    const modemId = serialNumbers[i % serialNumbers.length];
    
    // Generate occurred date & time similar to eventLog format
    const day = String(1 + (i % 28)).padStart(2, '0');
    const monthIndex = i % 12;
    const month = months[monthIndex];
    const hour = String(9 + (i % 12)).padStart(2, '0');
    const minute = String(30 + (i % 30)).padStart(2, '0');
    const second = String(0 + (i % 60)).padStart(2, '0');
    const ampm = i % 2 === 0 ? 'AM' : 'PM';
    const occurredDateTime = `${day} ${month} 2025 ${hour}:${minute}:${second} ${ampm}`;
    
    // Map status to issue status for filtering
    const issueStatusMap: { [key: string]: string } = {
      'online': 'Resolved',
      'warning': 'Pending',
      'offline': 'Pending',
      'maintenance': 'In Progress',
    };
    const issueStatus = issueStatusMap[status] || 'Pending';
    
    return {
      id: modemId,
      location: `Grid Station ${gridStations[i % gridStations.length]} - Sector ${sectors[i % sectors.length]}`,
      status,
      signal: signalStrength,
      lastCommunication: lastCommText,
      assignedOfficer: assignedOfficer,
      issues: issuesCount,
      battery: batteryLevel,
      occurredDateTime,
      issueStatus,
    };
  });

  return {
    communicationStatus: {
      communicating: isMeter ? 305 : 212,
      nonCommunicating: isMeter ? 18 : 23,
    },
    connectivityStatus: {
      connected: isMeter ? 280 : 182,
      disconnected: isMeter ? 21 : 47,
    },
    kpi: {
      totalScannedToday: isMeter ? 9 : 7,
      percentageChange: isMeter ? 6.1 : 5.2,
      totalPendingIssues: isMeter ? 15 : 12,
      requiresAttention: isMeter ? 9 : 12,
      averageResolutionTime: isMeter ? 2.1 : 2.5,
    },
    resolvedIssues: {
      weekly: [
        { date: 'Mon', value: 45 },
        { date: 'Tue', value: 52 },
        { date: 'Wed', value: 48 },
        { date: 'Thu', value: 61 },
        { date: 'Fri', value: 55 },
        { date: 'Sat', value: 32 },
        { date: 'Sun', value: 28 },
      ],
      monthly: [
        { date: 'Jan 2025', value: isMeter ? 165 : 155 },
        { date: 'Feb 2025', value: isMeter ? 172 : 162 },
        { date: 'Mar 2025', value: isMeter ? 175 : 165 },
        { date: 'Apr 2025', value: isMeter ? 178 : 168 },
        { date: 'May 2025', value: isMeter ? 185 : 175 },
        { date: 'Jun 2025', value: isMeter ? 180 : 170 },
        { date: 'Jul 2025', value: isMeter ? 195 : 188 },
        { date: 'Aug 2025', value: isMeter ? 205 : 198 },
        { date: 'Sep 2025', value: isMeter ? 212 : 205 },
        { date: 'Oct 2025', value: isMeter ? 220 : 210 },
        { date: 'Nov 2025', value: isMeter ? 215 : 205 },
      ],
    },
    assignedTasks: {
      weekly: [
        { date: 'Mon', value: 52 },
        { date: 'Tue', value: 58 },
        { date: 'Wed', value: 55 },
        { date: 'Thu', value: 65 },
        { date: 'Fri', value: 60 },
        { date: 'Sat', value: 35 },
        { date: 'Sun', value: 30 },
      ],
      monthly: [
        { date: 'Jan 2025', value: isMeter ? 480 : 420 },
        { date: 'Feb 2025', value: isMeter ? 500 : 440 },
        { date: 'Mar 2025', value: isMeter ? 510 : 450 },
        { date: 'Apr 2025', value: isMeter ? 530 : 470 },
        { date: 'May 2025', value: isMeter ? 550 : 490 },
        { date: 'Jun 2025', value: isMeter ? 520 : 450 },
        { date: 'Jul 2025', value: isMeter ? 580 : 520 },
        { date: 'Aug 2025', value: isMeter ? 550 : 480 },
        { date: 'Sep 2025', value: isMeter ? 650 : 610 },
        { date: 'Oct 2025', value: isMeter ? 680 : 630 },
        { date: 'Nov 2025', value: isMeter ? 660 : 600 },
      ],
    },
    eventLog,
    mapMarkers,
    fieldOfficerData,
    modemMonitoringData,
    fieldOfficerPerformance: {
      weekly: fieldOfficers.map((officer, i) => {
        // Create workload distribution with varying percentages
        const workloadValues = [27, 19, 21, 18, 15, 22, 20, 16]; // Total = 158
        return {
          name: officer.name.split(' ')[0] + ' ' + officer.name.split(' ')[1].charAt(0) + '.', // Format: "Anita S."
          tasksCompleted: 8 + (i % 7) + (i % 5), // Deterministic value based on index
          workload: workloadValues[i % workloadValues.length], // Workload percentage value
        };
      }),
      monthly: fieldOfficers.map((officer, i) => {
        // Create workload distribution with varying percentages
        const workloadValues = [27, 19, 21, 18, 15, 22, 20, 16]; // Total = 158
        return {
          name: officer.name.split(' ')[0] + ' ' + officer.name.split(' ')[1].charAt(0) + '.',
          tasksCompleted: 45 + (i % 15) + (i % 20), // Deterministic value based on index
          workload: workloadValues[i % workloadValues.length], // Workload percentage value
        };
      }),
    },
    averageResolutionTime: {
      weekly: [
        { date: 'W1', hours: 4.2 },
        { date: 'W2', hours: 3.8 },
        { date: 'W3', hours: 3.5 },
        { date: 'W4', hours: 3.2 },
        { date: 'W5', hours: 3.0 },
        { date: 'W6', hours: 2.8 },
        { date: 'W7', hours: 2.5 },
      ],
      monthly: [
        { date: 'Week 1', hours: isMeter ? 2.1 : 2.3 },
        { date: 'Week 2', hours: isMeter ? 1.9 : 2.1 },
        { date: 'Week 3', hours: isMeter ? 2.0 : 2.2 },
        { date: 'Week 4', hours: isMeter ? 2.2 : 2.4 },
      ],
    },
  };
};

export type MaintenanceDashboardData = ReturnType<typeof createMaintenanceData>;

