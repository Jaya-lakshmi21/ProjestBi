import { BACKEND_URL } from '../config';

export interface AppCreationResponse {
  success: boolean;
  message: string;
  nextSteps?: string[];
  data?: {
    id: number;
    name: string;
    subdomain: string;
    configuration: any;
    branding: any;
    adminSettings: any;
  };
}

export interface GeneratedApp {
  name: string;
  path: string;
  created: Date;
}

export interface GeneratedAppsResponse {
  apps: GeneratedApp[];
}

export class AppCreationAPI {
  static async createApp(formData: any, excelFile?: File | null): Promise<AppCreationResponse> {
    try {
      console.log('Creating app with data:', { BACKEND_URL }, formData);
      
      // If Excel file is provided, use FormData; otherwise use JSON
      let body: FormData | string;
      let headers: HeadersInit;

      if (excelFile) {
        // Use FormData for multipart/form-data
        const formDataObj = new FormData();
        
        // Append all form fields
        Object.keys(formData).forEach(key => {
          const value = formData[key];
          if (value !== null && value !== undefined) {
            if (Array.isArray(value)) {
              // Handle arrays - send as JSON string or multiple fields
              formDataObj.append(key, JSON.stringify(value));
            } else if (typeof value === 'object') {
              formDataObj.append(key, JSON.stringify(value));
            } else {
              formDataObj.append(key, String(value));
            }
          }
        });
        
        // Append Excel file
        formDataObj.append('locationsExcelFile', excelFile);
        
        body = formDataObj;
        // Don't set Content-Type header - browser will set it with boundary
        headers = {};
      } else {
        // Use JSON
        body = JSON.stringify(formData);
        headers = {
          'Content-Type': 'application/json',
        };
      }

      const response = await fetch(`${BACKEND_URL}/apps`, {
        method: 'POST',
        headers,
        body,
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || 'Failed to create app');
      }

      return await response.json();
    } catch (error) {
      console.error('Error creating app:', error);
      throw error;
    }
  }

  /**
   * Validates app name before creation
   */
  static async validateAppName(name: string, checkAvailability: boolean = false): Promise<{
    success: boolean;
    isValid: boolean;
    errors: string[];
    warnings: string[];
    suggestions?: string[];
    isAvailable?: boolean;
    message?: string;
  }> {
    try {
      const response = await fetch(`${BACKEND_URL}/apps/validate-name`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name,
          checkAvailability,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || 'Failed to validate app name');
      }

      return await response.json();
    } catch (error) {
      console.error('Error validating app name:', error);
      throw error;
    }
  }

  /**
   * Checks if app name is available
   */
  static async checkAppNameAvailability(name: string): Promise<boolean> {
    try {
      const response = await fetch(`${BACKEND_URL}/apps/check-availability`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ name }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || 'Failed to check availability');
      }

      const result = await response.json();
      return result.isAvailable;
    } catch (error) {
      console.error('Error checking app name availability:', error);
      throw error;
    }
  }

  static async getGeneratedApps(): Promise<GeneratedAppsResponse> {
    try {
      const response = await fetch(`${BACKEND_URL}/apps`);

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to fetch apps');
      }

      return await response.json();
    } catch (error) {
      console.error('Error fetching apps:', error);
      throw error;
    }
  }

  static async checkServerHealth(): Promise<boolean> {
    try {
      const response = await fetch(`${BACKEND_URL.replace('/api', '')}/health`);
      return response.ok;
    } catch (error) {
      console.error('Server health check failed:', error);
      return false;
    }
  }

  static async sendLoginCredentialsEmail({
    to,
    username,
    password,
  }: {
    to: string;
    username: string;
    password: string;
  }): Promise<{ message: string }> {
    try {
      const response = await fetch(`${BACKEND_URL}/send-credentials`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ to, username, password }),
      });
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to send credentials email');
      }
      return await response.json();
    } catch (error) {
      console.error('Error sending credentials email:', error);
      throw error;
    }
  }

  /**
   * Upload locations and location types from Excel file
   */
  static async uploadLocationsExcel(file: File): Promise<{
    success: boolean;
    message: string;
    data?: any;
  }> {
    try {
      const formData = new FormData();
      formData.append('file', file);

      const response = await fetch(`${BACKEND_URL}/apps/upload-locations-excel`, {
        method: 'POST',
        body: formData,
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || 'Failed to upload Excel file');
      }

      return await response.json();
    } catch (error) {
      console.error('Error uploading locations Excel:', error);
      throw error;
    }
  }
}
