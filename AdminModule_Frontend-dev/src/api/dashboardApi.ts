import axios from 'axios';
import { BACKEND_URL } from '../config';

// TypeScript interfaces for dashboard data
export interface DashboardStats {
  kpiCards: {
    totalSubApps: {
      value: string;
      thisMonth: number;
      percentageChange: string;
    };
    activeUsers: {
      current: number;
      last_month: number;
      difference: number;
      percentage_change: number;
    };
    dailyLogins: {
      current: number;
      last_month: number;
      difference: number;
      percentage_change: number;
    };
    issues: {
      current: number;
      last_month: number;
      difference: number;
      percentage_change: number;
    };
  };
  charts: {
    dailyLoginTrends: Array<{
      name: string;
      value: number;
    }>;
    appUsageDistribution: {
      xAxisData: string[];
      seriesData: Array<{
        name: string;
        data: number[];
      }>;
    };
  };
  recentApps: Array<{
    appIcon: string;
    appName: string;
    appId: string;
    subdomain: string;
    health: string;
    status: string;
    created: string;
    updated: string;
    company: string;
    website: string;
    category: string;
    modules: Array<{
      name: string;
      icon: string;
    }>;
    connectedApis: Array<{
      name: string;
      status: string;
    }>;
    meters: {
      total: number;
      active: number;
      inactive: number;
    };
    tickets: {
      count: number;
      icon: string;
    };
  }>;
  pagination: {
    currentPage: number;
    totalPages: number;
    totalApps: number;
    appsPerPage: number;
  };
}

// TypeScript interface for app usage data
export interface AppUsageData {
  xAxisData: string[];
  seriesData: Array<{
    name: string;
    data: number[];
  }>;
}

// API function to fetch dashboard stats
export const getSuperAdminDashboardStats = async (
  page: number = 1,
  limit: number = 6
): Promise<DashboardStats> => {
  try {
    const response = await axios.get(`${BACKEND_URL}/apps/dashboard/stats`, {
      params: { page, limit },
    });
    return response.data.data;
  } catch (error) {
    console.error('Error fetching dashboard stats:', error);
    throw error;
  }
};

// API function to fetch app usage statistics
export const getAppUsage = async (): Promise<AppUsageData> => {
  try {
    const response = await axios.get(`${BACKEND_URL}/apps/usage`);
    return response.data.data;
  } catch (error) {
    console.error('Error fetching app usage:', error);
    throw error;
  }
};
