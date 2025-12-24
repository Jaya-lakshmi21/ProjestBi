class SearchService {
    static filterInMemory(data, searchTerm, searchFields) {
        console.log('🔍 filterInMemory - Input:', { 
            dataCount: data?.length, 
            searchTerm, 
            searchFields 
        });
        
        if (!data || !Array.isArray(data) || data.length === 0) {
            console.log('⚠️ filterInMemory - No data to filter');
            return [];
        }
        
        if (!searchTerm || !searchTerm.trim()) {
            console.log('⚠️ filterInMemory - No search term, returning all data');
            return data;
        }

        const trimmedSearch = String(searchTerm).trim().toLowerCase();

        const filtered = data.filter(item => {
            const matches = searchFields.some(field => {
                const fieldValue = this.getNestedValue(item, field);
                
                if (fieldValue === null || fieldValue === undefined) return false;
                
                const valueStr = String(fieldValue).toLowerCase();
                const isMatch = valueStr.includes(trimmedSearch);
                
                if (isMatch) {
                    console.log('✅ Match found in field:', field, '=', fieldValue);
                }
                
                return isMatch;
            });
            return matches;
        });
        
        console.log('📊 filterInMemory - Filtered results:', filtered.length);
        
        return filtered;
    }

    static getNestedValue(obj, path) {
        const keys = path.split('.');
        let value = obj;
        
        for (const key of keys) {
            if (value === null || value === undefined) return null;
            value = value[key];
        }
        
        return value;
    }

    static async buildDynamicSearch(searchTerm, modelName) {
        
        if (!searchTerm || !searchTerm.trim() || !modelName) {
            return {};
        }

        const trimmedSearch = String(searchTerm).trim();

        if (modelName === 'meters') {
            const whereClause = {
                OR: [
                    { meterNumber: { contains: trimmedSearch, mode: 'insensitive' } },
                    { serialNumber: { contains: trimmedSearch, mode: 'insensitive' } },
                    { manufacturer: { contains: trimmedSearch, mode: 'insensitive' } },
                    { model: { contains: trimmedSearch, mode: 'insensitive' } },
                    {
                        locations: {
                            name: { contains: trimmedSearch, mode: 'insensitive' }
                        }
                    },
                    {
                        locations: {
                            consumers: {
                                name: { contains: trimmedSearch, mode: 'insensitive' }
                            }
                        }
                    },
                    {
                        locations: {
                            consumers: {
                                consumerNumber: { contains: trimmedSearch, mode: 'insensitive' }
                            }
                        }
                    }
                ]
            };
            return whereClause;
        }

        if (modelName === 'consumers') {
            return {
                OR: [
                    { consumerNumber: { contains: trimmedSearch, mode: 'insensitive' } },
                    { name: { contains: trimmedSearch, mode: 'insensitive' } },
                    { uid: { contains: trimmedSearch, mode: 'insensitive' } },
                    { primaryPhone: { contains: trimmedSearch, mode: 'insensitive' } },
                    { email: { contains: trimmedSearch, mode: 'insensitive' } }
                ]
            };
        }

        if (modelName === 'dtrs') {
            return {
                OR: [
                    { dtrNumber: { contains: trimmedSearch, mode: 'insensitive' } },
                    { serialNumber: { contains: trimmedSearch, mode: 'insensitive' } },
                    { manufacturer: { contains: trimmedSearch, mode: 'insensitive' } },
                    { model: { contains: trimmedSearch, mode: 'insensitive' } }
                ]
            };
        }

        if (modelName === 'tickets') {
            return {
                OR: [
                    { ticketNumber: { contains: trimmedSearch, mode: 'insensitive' } },
                    { subject: { contains: trimmedSearch, mode: 'insensitive' } },
                    { description: { contains: trimmedSearch, mode: 'insensitive' } }
                ]
            };
        }

        if (modelName === 'bills') {
            return {
                OR: [
                    { billNumber: { contains: trimmedSearch, mode: 'insensitive' } }
                ]
            };
        }

        if (modelName === 'prepaid_accounts') {
            return {
                OR: [
                    { accountNumber: { contains: trimmedSearch, mode: 'insensitive' } }
                ]
            };
        }
        return {};
    }
}

export default SearchService;
