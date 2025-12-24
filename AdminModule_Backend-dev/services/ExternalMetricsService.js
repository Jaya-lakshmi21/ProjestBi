/**
 * Service for fetching metrics data from external APIs
 * Handles API calls for meters, server details, and performance metrics
 */

class ExternalMetricsService {
  /**
   * Fetch metrics data from external API for a specific app
   * @param {Object} app - The app object with id, subdomain, etc.
   * @returns {Promise<Object>} Metrics data object
   */
  static async fetchMetricsData(app) {
    try {
      // Get API URL and key - priority: app-specific > environment variable
      const apiBaseUrl = app.metrics_api_url || process.env.EXTERNAL_METRICS_API_URL || '';
      const apiKey = app.metrics_api_key || process.env.EXTERNAL_METRICS_API_KEY || '';

      // If no API URL configured, return null to use fallback
      if (!apiBaseUrl) {
        return null;
      }

      // Build API endpoint - adjust based on your external API structure
      let endpoint;

      // Check if base URL already includes the endpoint path
      // If base URL contains /system-stats or /api/system-stats, it's likely the complete endpoint
      if (apiBaseUrl.includes('/system-stats') || apiBaseUrl.endsWith('/api')) {
        // Base URL already includes the endpoint path
        // Use it as-is (the API should handle app identification via headers/auth/subdomain)
        endpoint = apiBaseUrl;

        // Alternative: If your API needs app ID in the URL, uncomment one of these:
        // endpoint = `${apiBaseUrl}/${app.id}`;
        // endpoint = `${apiBaseUrl}?appId=${app.id}`;
        // endpoint = `${apiBaseUrl}?subdomain=${app.subdomain}`;
      } else {
        // Base URL is just the domain/base path, append the metrics endpoint
        endpoint = `${apiBaseUrl}/metrics/${app.id}`;
      }

      // Create abort controller for timeout
      const controller = new AbortController();
      const timeout = parseInt(process.env.EXTERNAL_METRICS_API_TIMEOUT || '5000', 10);
      const timeoutId = setTimeout(() => controller.abort(), timeout);

      // Make API request
      const response = await fetch(endpoint, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          // Use Authorization Bearer if API key is provided
          ...(apiKey && { Authorization: `Bearer ${apiKey}` }),
          // OR use X-API-Key header (uncomment if your API uses this instead)
          // ...(apiKey && { 'X-API-Key': apiKey }),
        },
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        const errorText = await response.text().catch(() => '');
        throw new Error(
          `External API returned status ${response.status} for ${endpoint}. Response: ${errorText.substring(0, 200)}`
        );
      }

      const data = await response.json();

      // Validate and return the data
      return this.validateAndFormatMetricsData(data, app);
    } catch (error) {
      // Log error for monitoring but don't break the request
      // The error will trigger fallback to mock data
      if (error.name !== 'AbortError') {
        // Only log non-timeout errors to avoid log spam
        console.error(
          `[ExternalMetricsService] Error fetching metrics for app ${app.id}:`,
          error.message
        );
      }
      // Return null to trigger fallback
      return null;
    }
  }

  /**
   * Validate and format metrics data from external API
   * Ensures data structure matches expected format
   */
  static validateAndFormatMetricsData(apiData, app) {
    // Extract data - handle nested structure like { success: true, data: { ... } }
    const data = apiData.data || apiData;

    // Extract meters, server_details, and performance objects
    const meters = data.meters || {};
    const serverDetails = data.server_details || data.serverDetails || {};
    const performance = data.performance || {};
    const activeUsers = data.active_users || {};
    const dailyLoginCount = data.daily_login_count || {};
    const activeTickets = data.active_tickets || {};

    // Return formatted data matching the expected structure
    return {
      meters: {
        total_meters: meters.total_meters ?? null,
        non_communicating: meters.non_communicating ?? null,
        meter_health_score: meters.meter_health_score ?? null,
        meter_health_status_text: meters.meter_health_status_text ?? null,
      },
      server_details: {
        total_uptime_hours: serverDetails.total_uptime_hours ?? null,
        total_downtime_hours: serverDetails.total_downtime_hours ?? null,
        error_logs: serverDetails.error_logs ?? null,
        warnings: serverDetails.warnings ?? null,
      },
      performance: {
        loading_time_sec: performance.loading_time_sec ?? null,
        database_size_gb: performance.database_size_gb ?? null,
        total_requests: performance.total_requests ?? null,
        external_api_count: performance.external_api_count ?? null,
      },
      active_users: {
        current: activeUsers.current ?? 0,
        last_month: activeUsers.last_month ?? 0,
        difference: activeUsers.difference ?? 0,
        percentage_change: activeUsers.percentage_change ?? 0,
      },
      daily_login_count: {
        current: dailyLoginCount.current ?? 0,
        last_month: dailyLoginCount.last_month ?? 0,
        difference: dailyLoginCount.difference ?? 0,
        percentage_change: dailyLoginCount.percentage_change ?? 0,
      },
      active_tickets: {
        current: activeTickets.current ?? 0,
        last_month: activeTickets.last_month ?? 0,
        difference: activeTickets.difference ?? 0,
        percentage_change: activeTickets.percentage_change ?? 0,
      },
    };
  }

  /**
   * Fetch metrics for multiple apps in parallel
   * @param {Array} apps - Array of app objects
   * @returns {Promise<Map>} Map of appId -> metrics data
   */
  static async fetchMetricsForMultipleApps(apps) {
    if (!apps || apps.length === 0) return new Map();

    // Fetch all metrics in parallel with Promise.allSettled to handle failures gracefully
    const metricsPromises = apps.map(async app => {
      const metrics = await this.fetchMetricsData(app);
      return { appId: app.id, metrics };
    });

    const results = await Promise.allSettled(metricsPromises);

    // Build map of appId -> metrics
    const metricsMap = new Map();
    results.forEach((result, index) => {
      if (result.status === 'fulfilled' && result.value.metrics) {
        metricsMap.set(result.value.appId, result.value.metrics);
      }
    });

    return metricsMap;
  }
}

export default ExternalMetricsService;
