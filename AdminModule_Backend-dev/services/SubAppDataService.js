/**
 * Service for transforming raw app data into sub-apps dashboard format
 * Handles business logic for metrics calculation
 */

import ExternalMetricsService from './ExternalMetricsService.js';

class SubAppDataService {
  /**
   * Transform raw app data into dashboard format
   * @param {Object} app - The app object from database
   * @param {Object} externalMetrics - Optional external metrics data (from API)
   */
  static async transformAppToSubAppData(app, externalMetrics = null) {
    // Project data for this app
    const projectCode = app.subdomain?.toUpperCase() || 'N/A';
    const projectName = app.name || 'Unknown Project';
    const logo = app.appBranding?.appLogo || null;

    // Fetch external metrics if not provided, otherwise use provided data
    let metricsData = externalMetrics;
    if (!metricsData) {
      metricsData = await ExternalMetricsService.fetchMetricsData(app);
    }

    // Use external API data if available, otherwise fallback to calculated/mock data
    // Check if metricsData exists and has the required structure
    const metersData = (metricsData && metricsData.meters) ? metricsData.meters : this.getFallbackMetersData(app);
    const serverDetailsData = (metricsData && metricsData.server_details) ? metricsData.server_details : this.getFallbackServerDetails(app);
    const performanceData = (metricsData && metricsData.performance) ? metricsData.performance : this.getFallbackPerformanceData(app);

    // Modules for this app
    const modulesList = app.appModules.map(module => module.moduleName);

    // Build response data for this app
    return {
      id: app.id,
      project: {
        project_code: projectCode,
        project_name: projectName,
        logo: logo,
      },
      meters: {
        total_meters: metersData.total_meters,
        non_communicating: metersData.non_communicating,
        meter_health_score: metersData.meter_health_score,
        meter_health_status_text: metersData.meter_health_status_text || this.getMeterHealthStatusText(metersData.meter_health_score),
      },
      server_details: {
        total_uptime_hours: serverDetailsData.total_uptime_hours,
        total_downtime_hours: serverDetailsData.total_downtime_hours,
        error_logs: serverDetailsData.error_logs,
        warnings: serverDetailsData.warnings,
      },
      performance: {
        loading_time_sec: performanceData.loading_time_sec,
        database_size_gb: performanceData.database_size_gb,
        total_requests: performanceData.total_requests,
        external_api_count: performanceData.external_api_count,
      },
      modules: {
        count: modulesList.length,
        list: modulesList,
      },
    };
  }

  /**
   * Get meter health status text based on score
   */
  static getMeterHealthStatusText(score) {
    if (score >= 95) return 'Excellent';
    if (score >= 85) return 'Good';
    if (score >= 70) return 'Fair';
    return 'Poor';
  }

  /**
   * Count error logs from audit logs
   */
  static countErrorLogs(auditLogs) {
    if (!auditLogs || auditLogs.length === 0) return 0;
    
    return auditLogs.filter(log => {
      const details = log.details || {};
      return details.error || details.failed || log.action === 'SUSPEND';
    }).length;
  }

  /**
   * Count warnings from deployments
   */
  static countWarnings(deployments) {
    if (!deployments || deployments.length === 0) return 0;
    
    return deployments.filter(dep => dep.status === 'FAILED').length;
  }

  /**
   * Transform array of apps to sub-apps data array
   * Fetches external metrics for all apps in parallel for better performance
   */
  static async transformAppsToSubAppsData(apps) {
    if (!apps || apps.length === 0) return [];
    
    // Fetch all external metrics in parallel
    const metricsMap = await ExternalMetricsService.fetchMetricsForMultipleApps(apps);
    
    // Transform each app with its corresponding metrics
    const transformPromises = apps.map(async (app) => {
      const externalMetrics = metricsMap.get(app.id) || null;
      return await this.transformAppToSubAppData(app, externalMetrics);
    });
    
    return await Promise.all(transformPromises);
  }

  /**
   * Fallback meters data (used when external API is unavailable)
   */
  static getFallbackMetersData(app) {
    const baseMeters = app.status === 'ACTIVE' ? 500 : 100;
    const totalMeters = baseMeters + Math.floor(Math.random() * 1500);
    const nonCommunicating = Math.floor(totalMeters * 0.015);
    const meterHealthScore = totalMeters > 0 
      ? Math.max(0, Math.min(100, 100 - (nonCommunicating / totalMeters) * 100))
      : 0;
    
    return {
      total_meters: totalMeters,
      non_communicating: nonCommunicating,
      meter_health_score: Math.round(meterHealthScore * 100) / 100,
      meter_health_status_text: this.getMeterHealthStatusText(meterHealthScore),
    };
  }

  /**
   * Fallback server details (used when external API is unavailable)
   */
  static getFallbackServerDetails(app) {
    const totalUptimeHours = app.status === 'ACTIVE' ? 32 : 0;
    const totalDowntimeHours = app.status === 'ACTIVE' ? 2 : 24;
    const errorLogs = this.countErrorLogs(app.appAuditLogs);
    const warnings = this.countWarnings(app.appDeployments);
    
    return {
      total_uptime_hours: totalUptimeHours,
      total_downtime_hours: totalDowntimeHours,
      error_logs: errorLogs,
      warnings: warnings,
    };
  }

  /**
   * Fallback performance data (used when external API is unavailable)
   */
  static getFallbackPerformanceData(app) {
    const loadingTimeSec = 1.4 + (Math.random() * 0.6);
    const databaseSizeGb = 2.4 + (Math.random() * 1.0);
    const totalRequests = 40000 + Math.floor(Math.random() * 10000);
    const externalApiCount = app.status === 'ACTIVE' ? 12 : 3;
    
    return {
      loading_time_sec: Math.round(loadingTimeSec * 100) / 100,
      database_size_gb: Math.round(databaseSizeGb * 100) / 100,
      total_requests: totalRequests,
      external_api_count: externalApiCount,
    };
  }
}

export default SubAppDataService;

