# Services Layer

This directory contains the business logic services for the GMR HT application.

## Philosophy

Services follow **YAGNI** (You Aren't Gonna Need It) and **Single Responsibility Principle**:

- Only core methods in services
- No convenience wrappers (keep in controllers where used)
- Database-driven, no hardcoded values
- Reusable across the application

## Architecture

Services are organized by domain:

### Core Services

1. **ConsumptionService** - Handles all consumption calculations (daily, monthly)
2. **BillingCalculationService** - Handles billing calculations and charge computations
3. **TariffService** - Manages tariff lookups and rate calculations
4. **WidgetService** - Aggregates data for dashboard widgets
5. **MeterConfigService** - Manages meter configurations and mappings
6. **CacheService** - Handles caching strategy for improved performance

### Utility Services

7. **PaginationService** - Common pagination utilities (moved to utils/Pagination.js)

---

## 📘 ConsumptionService Detailed Guide

### What It Does

**Calculates how much energy meters consumed between two dates.**

### Simple Formula

```
Consumption = Last Reading in Period - First Reading in Period
```

### How It Works (Step-by-Step)

```
Step 1: Check cache (for performance)
        ↓
Step 2: Get consumption source from database
        SELECT id, consumption_source FROM meters
        Result: Meter 14 uses 'kVAh_I'
        ↓
Step 3: Query snapshot_data with dynamic column
        SELECT meterId, snapshot_Time, kVAh_I
        FROM snapshot_data
        WHERE meterId = 14 AND snapshot_Time BETWEEN dates
        ↓
Step 4: Find first and last readings
        First reading: Jan 15 08:00 → 15000 kVAh
        Last reading:  Jan 21 18:00 → 18567.89 kVAh
        ↓
Step 5: Calculate consumption
        Consumption = 18567.89 - 15000 = 3567.89 kVAh
        ↓
Step 6: Return result + cache it
```

### Input/Output Example

**INPUT:**

```javascript
await service.calculate(
  '2024-01-15', // Start date
  '2024-01-21', // End date
  14 // Meter ID
);
```

**OUTPUT:**

```javascript
{
    startDate: '2024-01-15',
    endDate: '2024-01-21',
    totalConsumption: 3567.890,
    meterCount: 1,
    meters: [
        {
            meterId: 14,
            consumptionField: 'kVAh_I',     // Column used from DB
            consumption: 3567.890,
            firstReading: 15000.000,
            lastReading: 18567.890
        }
    ]
}
```

### Key Features

✅ **Database-Driven**: Reads `consumption_source` column from `meters` table to determine which snapshot field to use
✅ **Dynamic SQL**: Builds SELECT query based on what columns meters actually use
✅ **Flexible**: Works for any date range (day, week, month, year)
✅ **Multi-Meter**: Single meter, multiple meters, or all meters
✅ **Cached**: Smart caching (24h for historical, 5min for current)
✅ **Validated**: Filters invalid readings (negative or unrealistic values)

### Real Database Query Example

When you call:

```javascript
await service.calculate('2024-01-15', '2024-01-15', 14);
```

It generates:

```sql
SELECT meterId, snapshot_Time, kVAh_I
FROM snapshot_data
WHERE meterId = 14
  AND snapshot_Time >= '2024-01-15 00:00:00'
  AND snapshot_Time < '2024-01-16 00:00:00'
ORDER BY meterId, snapshot_Time;
```

Then calculates:

```
First reading: 15000 kVAh (at 08:30)
Last reading:  15500 kVAh (at 20:00)
Consumption = 15500 - 15000 = 500 kVAh
```

### Service Pattern

Each service:

- Has a single, clear responsibility
- Uses dependency injection for testability
- Returns consistent response formats
- Handles its own error cases
- Is stateless and reusable

### Usage Examples

```javascript
import { getServices } from './services/index.js';

// Get all services (singleton)
const services = getServices();

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// ConsumptionService - ONE method for everything!
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

// Single day, single meter
const daily = await services.consumption.calculate('2024-01-15', '2024-01-15', 14);

// Week, single meter
const weekly = await services.consumption.calculate('2024-01-15', '2024-01-21', 14);

// Month, multiple meters
const monthly = await services.consumption.calculate('2024-01-01', '2024-01-31', [14, 15, 16]);

// Any period, all meters
const yearly = await services.consumption.calculate('2024-01-01', '2024-12-31');

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// Batch processing (do in controller)
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

const dates = ['2024-01-15', '2024-01-16', '2024-01-17'];
const batch = await Promise.all(dates.map(date => services.consumption.calculate(date, date)));

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// Comparison (do in controller)
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

// Compare two months
const [dec, jan] = await Promise.all([
  services.consumption.calculate('2023-12-01', '2023-12-31', 14),
  services.consumption.calculate('2024-01-01', '2024-01-31', 14),
]);

const change = jan.totalConsumption - dec.totalConsumption;
const changePercent = ((change / dec.totalConsumption) * 100).toFixed(2);
```

---

## 🔐 Location-Based Filtering

All services support **location-based filtering** for role-based access control.

### How It Works

```javascript
// dashboardController.js
export const getDashboardData = async (req, res) => {
  const services = getServices();
  const { locationId } = req.user; // ✅ From auth middleware

  // Get meters for user's location only
  const sourceMap = await services.meterConfig.getConsumptionSourceMap(locationId);
  const sources = await services.meterConfig.getUniqueConsumptionSources(locationId);
  const stats = await services.meterConfig.getConsumptionSourceStats(locationId);

  // Get meter IDs for this location
  const meterIds = Array.from(sourceMap.keys());

  // Calculate consumption for location meters only
  const consumption = await services.consumption.calculate(
    '2024-01-15',
    '2024-01-15',
    meterIds // Only meters from user's location
  );

  res.json({ success: true, data: { consumption, stats } });
};
```

### Location Filtering in Action

```javascript
// Admin (no location restriction) - sees ALL meters
const allMeters = await services.meterConfig.getConsumptionSourceMap();
// Returns: Map { 14 → 'kVAh_I', 15 → 'kVAh_I', 16 → 'kVAh_E', ... }
// (50 meters from all locations)

// Operator (location 5) - sees only location 5 meters
const loc5Meters = await services.meterConfig.getConsumptionSourceMap(5);
// Returns: Map { 14 → 'kVAh_I', 15 → 'kVAh_I' }
// (only 2 meters from location 5)
```

### All MeterConfigService Methods Support locationId

```javascript
// Get consumption source for meter in specific location
const field = await service.getConsumptionSourceField(14, 5);

// Get all meters for a location
const map = await service.getConsumptionSourceMap(5);

// Get unique sources in a location
const sources = await service.getUniqueConsumptionSources(5);

// Get meters by source type in a location
const meters = await service.getMeterIdsBySource('kVAh_I', 5);

// Get statistics for a location
const stats = await service.getConsumptionSourceStats(5);
```

### SQL Generated

```sql
-- Without locationId (Admin - sees all)
SELECT id, consumption_source FROM meters
WHERE is_in_use = true AND status = 'ACTIVE'
AND consumption_source IS NOT NULL;

-- With locationId = 5 (Operator - sees only location 5)
SELECT id, consumption_source FROM meters
WHERE is_in_use = true AND status = 'ACTIVE'
AND consumption_source IS NOT NULL
AND location_id = 5;  -- ✅ Filtered by location
```

### Benefits

✅ **Security** - Users only see their location's data
✅ **Performance** - Smaller result sets for operators
✅ **Caching** - Location-specific cache keys prevent data leaks
✅ **Backward Compatible** - `locationId` is optional (defaults to null = all locations)
✅ **Simple API** - Just pass `locationId` from `req.user`

> 📖 **See `LOCATION_FILTERING_GUIDE.md` for detailed examples and scenarios**

## Benefits

- ✅ Better testability
- ✅ Improved maintainability
- ✅ Reduced coupling
- ✅ Easier to extend
- ✅ Better performance (with caching)
- ✅ Clear separation of concerns
- ✅ YAGNI principle (no unused abstractions)
