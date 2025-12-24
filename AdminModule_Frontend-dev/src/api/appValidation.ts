import { BACKEND_URL } from '@/config';

export interface ValidationResponse {
  isAvailable: boolean;
  message?: string;
}

export class AppValidationAPI {
  /**
   * Check if app name is available
   */
  static async checkAppName(name: string): Promise<ValidationResponse> {
    try {
      const response = await fetch(`${BACKEND_URL}/apps/validate/name`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ name }),
      });

      if (response.ok) {
        return { isAvailable: true };
      } else {
        const errorData = await response.json();
        return { 
          isAvailable: false, 
          message: errorData.message || 'App name is not available' 
        };
      }
    } catch (error) {
      console.error('Error checking app name:', error);
      return { 
        isAvailable: false, 
        message: 'Error checking app name availability' 
      };
    }
  }

  /**
   * Check if subdomain is available
   */
  static async checkSubdomain(subdomain: string): Promise<ValidationResponse> {
    try {
      const response = await fetch(`${BACKEND_URL}/apps/validate/subdomain`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ subdomain }),
      });

      if (response.ok) {
        return { isAvailable: true };
      } else {
        const errorData = await response.json();
        return { 
          isAvailable: false, 
          message: errorData.message || 'Subdomain is not available' 
        };
      }
    } catch (error) {
      console.error('Error checking subdomain:', error);
      return { 
        isAvailable: false, 
        message: 'Error checking subdomain availability' 
      };
    }
  }

  /**
   * Check both name and subdomain availability
   */
  static async validateAppData(name: string, subdomain: string): Promise<{
    name: ValidationResponse;
    subdomain: ValidationResponse;
    isValid: boolean;
  }> {
    const [nameResult, subdomainResult] = await Promise.all([
      this.checkAppName(name),
      this.checkSubdomain(subdomain),
    ]);

    return {
      name: nameResult,
      subdomain: subdomainResult,
      isValid: nameResult.isAvailable && subdomainResult.isAvailable,
    };
  }
}

