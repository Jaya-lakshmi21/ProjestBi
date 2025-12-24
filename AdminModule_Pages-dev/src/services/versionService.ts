// Mock component versions data (since we're not doing backend)
const MOCK_COMPONENT_VERSIONS = {
  "table-component": "1.0.0",
  "form-component": "1.0.0",
  "card-component": "1.0.0",
  "calendar-component": "1.0.0",
  "button-component": "1.0.0",
  "activity-log-component": "1.0.0",
  "date-picker-component": "1.0.0",
  "drag-drop-file-upload-component": "1.0.0",
  "dropdown-component": "1.0.0",
  "google-map-component": "1.0.0",
  "toggle-component": "1.0.0",
  "stepper-component": "1.0.0",
  "spinner-component": "1.0.0",
  "node-chart-component": "1.0.0",
  "logo-component": "1.0.0",
  "loading-spinner-component": "1.0.0",
  "holder-component": "1.0.0",
  "split-slideshow-component": "1.0.0"
};

/**
 * Fetch component versions from backend API
 * 
 * @route GET /api/component-versions
 * @returns {Promise<Object>} Component versions map
 * @example
 * // Response:
 * {
 *   "table-component": "1.0.0",
 *   "form-component": "1.0.0",
 *   "card-component": "1.0.0",
 *   "calendar-component": "1.0.0",
 *   "button-component": "1.0.0",
 *   "activity-log-component": "1.0.0",
 *   "date-picker-component": "1.0.0",
 *   "drag-drop-file-upload-component": "1.0.0",
 *   "dropdown-component": "1.0.0",
 *   "google-map-component": "1.0.0",
 *   "toggle-component": "1.0.0",
 *   "stepper-component": "1.0.0",
 *   "spinner-component": "1.0.0",
 *   "node-chart-component": "1.0.0",
 *   "logo-component": "1.0.0",
 *   "loading-spinner-component": "1.0.0",
 *   "holder-component": "1.0.0",
 *   "split-slideshow-component": "1.0.0"
 * }
 */
export async function fetchComponentVersions(): Promise<Record<string, string>> {
  try {
    // TODO: Replace with actual API call
    // const response = await fetch('/api/component-versions');
    // const data = await response.json();
    // return data;
    
    // Simulate API delay
    await new Promise(resolve => setTimeout(resolve, 500));
    
    // Return mock data for now
    return MOCK_COMPONENT_VERSIONS;
  } catch (err) {
    console.warn(" Failed to fetch component versions:", err);
    // Return empty object on error - VersionManager will handle fallback
    return {};
  }
}

// Keep for backward compatibility (deprecated - use VersionManager instead)
export async function loadComponentVersions() {
  const VersionManager = (await import('../utils/VersionController')).default;
  await VersionManager.getInstance().loadVersions();
}