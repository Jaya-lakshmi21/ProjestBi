import { registerComponentVersion, getComponentVersion, getAllComponentVersions } from './versionRegistry.ts';

interface VersionManagerConfig {
  cacheTTL?: number; // Cache time-to-live in milliseconds (default: 5 minutes)
  enableDiffLogging?: boolean; // Enable version change logging (default: dev mode only)
}

class VersionManager {
  private static instance: VersionManager;
  private cache: Record<string, string> = {};
  private cacheExpiry: number = 0;
  private cacheTTL: number = 5 * 60 * 1000; // 5 minutes default
  private loadingPromise: Promise<void> | null = null;
  private enableDiffLogging: boolean = process.env.NODE_ENV === 'development';
  private lastVersions: Record<string, string> = {};

  private constructor(config: VersionManagerConfig = {}) {
    this.cacheTTL = config.cacheTTL || 5 * 60 * 1000;
    this.enableDiffLogging = config.enableDiffLogging ?? this.enableDiffLogging;
  }

  static getInstance(config?: VersionManagerConfig): VersionManager {
    if (!VersionManager.instance) {
      VersionManager.instance = new VersionManager(config);
    }
    return VersionManager.instance;
  }

  /**
   * Load component versions from backend
   * @param forceRefresh - Force refresh even if cache is valid
   */
  async loadVersions(forceRefresh: boolean = false): Promise<void> {
    // Prevent concurrent loads
    if (this.loadingPromise && !forceRefresh) {
      return this.loadingPromise;
    }

    // Check cache expiry
    if (!forceRefresh && Date.now() < this.cacheExpiry) {
      if (this.enableDiffLogging) {
        console.log(' Using cached component versions');
      }
      return Promise.resolve();
    }

    this.loadingPromise = this.fetchAndRegister();
    await this.loadingPromise;
    this.loadingPromise = null;
  }

  /**
   * Fetch versions from backend and register them
   */
  private async fetchAndRegister(): Promise<void> {
    try {
      // Import dynamically to avoid circular dependencies
      const { fetchComponentVersions } = await import('../services/versionService.ts');
      
      const versions = await fetchComponentVersions();
      
      // Log version changes if enabled
      if (this.enableDiffLogging && Object.keys(this.lastVersions).length > 0) {
        this.logVersionDiff(this.lastVersions, versions);
      }
      
      // Register all versions
      Object.entries(versions).forEach(([name, version]) => {
        registerComponentVersion(name, version);
        this.cache[name] = version;
      });
      
      // Update cache expiry
      this.cacheExpiry = Date.now() + this.cacheTTL;
      this.lastVersions = { ...versions };
      
      if (this.enableDiffLogging) {
        console.log(' Loaded component versions:', versions);
      }
    } catch (err) {
      console.warn(' Failed to load component versions:', err);
      // Use cached versions if available
      if (Object.keys(this.cache).length > 0) {
        console.log(' Using cached versions as fallback');
      }
    }
  }

  /**
   * Log version differences for debugging
   */
  private logVersionDiff(oldVersions: Record<string, string>, newVersions: Record<string, string>): void {
    const changes: Array<{ name: string; old: string; new: string }> = [];
    
    Object.keys(newVersions).forEach(name => {
      if (oldVersions[name] !== newVersions[name]) {
        changes.push({
          name,
          old: oldVersions[name] || 'N/A',
          new: newVersions[name]
        });
      }
    });

    if (changes.length > 0) {
      console.group(' Component Version Changes');
      changes.forEach(({ name, old, new: newVersion }) => {
        console.log(`  ${name}: ${old} → ${newVersion}`);
      });
      console.groupEnd();
    }
  }

  /**
   * Get version for a specific component
   * @param name - Component name
   * @param defaultValue - Default version if not found
   */
  getVersion(name: string, defaultValue: string = "0.0.0"): string {
    return getComponentVersion(name) || this.cache[name] || defaultValue;
  }

  /**
   * Get all component versions
   */
  getAllVersions(): Record<string, string> {
    return getAllComponentVersions();
  }

  /**
   * Register a component version (for self-registration)
   * @param name - Component name
   * @param version - Version string
   */
  registerComponent(name: string, version: string): void {
    registerComponentVersion(name, version);
    this.cache[name] = version;
  }

  /**
   * Check if cache is valid
   */
  isCacheValid(): boolean {
    return Date.now() < this.cacheExpiry;
  }

  /**
   * Clear cache and force refresh
   */
  async refresh(): Promise<void> {
    this.cacheExpiry = 0;
    await this.loadVersions(true);
  }
}

export default VersionManager;

