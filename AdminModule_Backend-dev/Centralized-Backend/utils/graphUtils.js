export function formatConsumptionGraphData(consumptionData, type = 'daily') {
    if (type === 'daily') {
        const { xAxisData, sums } = consumptionData.reduce(
            (acc, item) => {
                acc.xAxisData.push(item.consumption_date || item.date);
                const value = item.total_consumption || item.totalConsumption || item.sum || 0;
                acc.sums.push(value.toFixed(2));
                return acc;
            },
            { xAxisData: [], sums: [] }
        );
        return { xAxisData, sums };
    } else if (type === 'monthly') {
        const { xAxisData, sums } = consumptionData.reduce(
            (acc, item) => {
                acc.xAxisData.push(item.consumption_month || item.month);
                const value = item.total_consumption || item.totalConsumption || item.sum || 0;
                acc.sums.push(value.toFixed(2));
                return acc;
            },
            { xAxisData: [], sums: [] }
        );
        return { xAxisData, sums };
    }
    return { xAxisData: [], sums: [] };
}