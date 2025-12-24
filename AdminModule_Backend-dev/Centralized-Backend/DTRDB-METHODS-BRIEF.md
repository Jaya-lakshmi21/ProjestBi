# DTRDB.js Methods - Brief Reference

## All 50 Methods (Input → Output)

### HELPER METHODS

1. **`calculateSkip(page, pageSize)`**

   - Input: `page`, `pageSize`
   - Output: `number` (pagination offset)

2. **`buildLocationWhere(locationId)`**

   - Input: `locationId`
   - Output: `object` (where clause)

3. **`getTodayDateRange()`**

   - Input: none
   - Output: `{ today, startOfDay, endOfDay }`

4. **`extractCommunicationStatus(readingDate)`**

   - Input: `readingDate`
   - Output: `{ lastCommunication, communicationStatus }`

5. **`addSerialNumbers(data, skip)`**

   - Input: `data`, `skip`
   - Output: `Array` (data with slNo)

6. **`getEmptyPaginatedResult(page, pageSize)`**

   - Input: `page`, `pageSize`
   - Output: `{ data: [], total: 0, page, pageSize, totalPages: 0 }`

7. **`buildDTRSearchWhere(search)`**

   - Input: `search`
   - Output: `object` (where clause with OR conditions)

8. **`applyGenericSearchFilter(items, search, fields)`**

   - Input: `items`, `search`, `fields`
   - Output: `Array` (filtered items)

9. **`generateTrendPeriods(today, timeRange)`**

   - Input: `today`, `timeRange`
   - Output: `Array<{ period }>`

10. **`formatDateYMD(date)`**

    - Input: `date`
    - Output: `string` (YYYY-MM-DD)

11. **`formatDateYM(date)`**

    - Input: `date`
    - Output: `string` (YYYY-MM)

12. **`getDateFilterForTimeRange(now, timeRange)`**

    - Input: `now`, `timeRange`
    - Output: `{ tamperDatetime: { gte, lte } }`

13. **`cleanAlertType(alertType)`**

    - Input: `alertType`
    - Output: `string` (cleaned alert type)

14. **`filterNotificationsByPeriod(notifications, period, timeRange)`**

    - Input: `notifications`, `period`, `timeRange`
    - Output: `Array` (filtered notifications)

15. **`generateDummyTrendsData(periods)`**

    - Input: `periods`
    - Output: `Array` (dummy trend data)

16. **`fillMissingPeriodsWithZeros(periods, trendsData, alertTypes)`**

    - Input: `periods`, `trendsData`, `alertTypes`
    - Output: `Array` (complete trend data)

17. **`resolveMeterIds(dtrId, meterIdentifier)`**

    - Input: `dtrId`, `meterIdentifier`
    - Output: `Promise<Array<number>>` (meter IDs)

18. **`getEmptyInstantaneousStats(meterCount)`**

    - Input: `meterCount`
    - Output: `object` (empty stats)

19. **`formatValue(value, decimals)`**

    - Input: `value`, `decimals`
    - Output: `number` (formatted value)

20. **`findLatestReadingForDtr(dtr, latestReadingsArray)`**

    - Input: `dtr`, `latestReadingsArray`
    - Output: `string|null` (latest reading ISO timestamp)

21. **`formatCommunicationDisplay(lastCommunicationISO)`**
    - Input: `lastCommunicationISO`
    - Output: `{ communicationStatus, lastCommunicationDisplay }`

---

### CORE DATA METHODS

22. **`getMeterIdsForDTR(dtrId)`**

    - Input: `dtrId`
    - Output: `Promise<Array<number>>` (meter IDs)

23. **`getLatestReadingDatesMap(meterIds)`**

    - Input: `meterIds`
    - Output: `Promise<Map>` (meterId → readingDate)

24. **`getLatestReadingsForMeters(meterIds)`**

    - Input: `meterIds`
    - Output: `Promise<Array>` (latest readings with all parameters)

25. **`getPowerFailureTamperCode()`**

    - Input: none
    - Output: `Promise<number>` (power failure tamper code)

26. **`calculateDailyConsumption(meterIds, targetDate)`**

    - Input: `meterIds`, `targetDate`
    - Output: `Promise<{ totalKwh, totalKvah, totalKvarh, todayMap, yesterdayMap }>`

27. **`calculateMonthlyConsumption(meterIds, monthDate)`**

    - Input: `meterIds`, `monthDate`
    - Output: `Promise<{ totalKwh, totalKvah }>`

28. **`buildTamperTypeMap(notifications)`**

    - Input: `notifications`
    - Output: `Promise<Map>` (tamperType → description)

29. **`extractUniqueAlertTypes(notifications, tamperTypeMap)`**
    - Input: `notifications`, `tamperTypeMap`
    - Output: `Array<string>` (unique alert types)

---

### PUBLIC API METHODS

30. **`getDTRTable({ page, pageSize, search, status, locationId })`**

    - Input: `page`, `pageSize`, `search`, `status`, `locationId`
    - Output: `Promise<{ data, total, page, pageSize }>`

31. **`updateDTRStatus(dtrId, status)`**

    - Input: `dtrId`, `status`
    - Output: `Promise<{ success, data, message, error? }>`

32. **`resolveDTRId(dtrId)`**

    - Input: `dtrId`
    - Output: `Promise<object>` (DTR record)

33. **`getFeedersForDTR(dtrId)`**

    - Input: `dtrId`
    - Output: `Promise<{ dtr, feeders }>`

34. **`getDTRAlerts(locationId)`**

    - Input: `locationId`
    - Output: `Promise<Array>` (tamper events)

35. **`getDTRAlertsTrends(locationId, timeRange)`**

    - Input: `locationId`, `timeRange`
    - Output: `Promise<Array>` (trend data by period)

36. **`getDTRsByHierarchyId(hierarchyId)`**

    - Input: `hierarchyId`
    - Output: `Promise<Array<number>>` (DTR IDs)

37. **`getMetersByHierarchyId(hierarchyId)`**

    - Input: `hierarchyId`
    - Output: `Promise<Array<number>>` (meter IDs)

38. **`getConsolidatedDTRStats(locationId, hierarchyid)`**

    - Input: `locationId`, `hierarchyid`
    - Output: `Promise<{ row1, row2 }>` (stats & consumption)

39. **`getFeederStats(dtrId)`**

    - Input: `dtrId`
    - Output: `Promise<object>` (feeder statistics)

40. **`getInstantaneousStats(dtrId, meterIdentifier)`**

    - Input: `dtrId`, `meterIdentifier`
    - Output: `Promise<object>` (instantaneous electrical readings)

41. **`getDTRConsumptionAnalytics(dtrId, period, meterIdentifier)`**

    - Input: `dtrId`, `period`, `meterIdentifier`
    - Output: `Promise<Array>` (consumption records)

42. **`getIndividualDTRAlerts(dtrId, page, pageSize)`**

    - Input: `dtrId`, `page`, `pageSize`
    - Output: `Promise<{ data, total, page, pageSize }>`

43. **`getKVAMetrics(dtrId, period, meterIdentifier)`**

    - Input: `dtrId`, `period`, `meterIdentifier`
    - Output: `Promise<object>` (KVA metrics & thresholds)

44. **`getHtFuseBlownStats(meterIds)`**

    - Input: `meterIds`
    - Output: `Promise<{ todayIncidents, activeIncidents, criticalIncidents, timestamp }>`

45. **`getTamperDescription(tamperType)`**

    - Input: `tamperType`
    - Output: `Promise<string>` (human-readable description)

46. **`buildLocationHierarchy(locationId)`**

    - Input: `locationId`
    - Output: `Promise<Array>` (location hierarchy tree)

47. **`getAllMetersData({ page, pageSize, search, locationId, hierarchyId })`**

    - Input: `page`, `pageSize`, `search`, `locationId`, `hierarchyId`
    - Output: `Promise<{ data, total, page, pageSize, totalPages }>`

48. **`getMetersByIdsDetailed(meterIds, page, pageSize)`**

    - Input: `meterIds`, `page`, `pageSize`
    - Output: `Promise<{ data, total, page, pageSize, totalPages }>`

49. **`getUnifiedWidgetData({ type, page, pageSize, search, locationId, hierarchyId, meterIds })` ⭐**

    - Input: `type`, `page`, `pageSize`, `search`, `locationId`, `hierarchyId`, `meterIds`
    - Output: `Promise<{ data, total, page, pageSize }>`
    - Note: Handles ALL 11 widget types

50. **`searchDTRs(searchQuery)`**
    - Input: `searchQuery`
    - Output: `Promise<Array>` (search results)

---

## Quick Format Reference

**Pattern:**

```
methodName(param1, param2, ...)
├─ Input: param1, param2, ...
└─ Output: return type
```

**Total Methods: 50**

- Helper: 21
- Core Data: 6
- Public API: 23
