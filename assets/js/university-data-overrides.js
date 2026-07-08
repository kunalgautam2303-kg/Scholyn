"use strict";

(function applyUniversityDataOverrides() {
    const originalFetch = window.fetch.bind(window);
    const targetFiles = [
        "../data/universities.json",
        "../data/university-index.json",
        "../data/university-details.json"
    ];
    const overrideFiles = [
        "../data/institution-overrides.json",
        "../data/institution-overrides-design-batch-1.json",
        "../data/institution-overrides-design-batch-2.json",
        "../data/institution-overrides-design-batch-3.json",
        "../data/institution-overrides-design-batch-4.json",
        "../data/institution-overrides-design-batch-5.json",
        "../data/institution-overrides-design-batch-6.json"
    ];
    let overrideCache = null;

    window.fetch = async function scholynFetchWithInstitutionOverrides(input, init) {
        const url = typeof input === "string" ? input : input?.url || "";
        const shouldOverride = targetFiles.some(file => url.endsWith(file));

        if (!shouldOverride) {
            return originalFetch(input, init);
        }

        const [baseData, overrideData] = await Promise.all([
            readBaseJson(input, init),
            readOverrideJson()
        ]);

        const merged = mergeUniversityData(baseData, overrideData);
        return new Response(JSON.stringify(merged), {
            status: 200,
            headers: { "Content-Type": "application/json; charset=utf-8" }
        });
    };

    async function readBaseJson(input, init) {
        try {
            const response = await originalFetch(input, init);
            if (!response.ok) return { universities: [] };
            const text = await response.text();
            if (!text.trim()) return { universities: [] };
            const parsed = JSON.parse(text);
            return Array.isArray(parsed?.universities) ? parsed : { universities: [] };
        } catch (error) {
            console.warn("Scholyn: base university data could not be read", error);
            return { universities: [] };
        }
    }

    async function readOverrideJson() {
        if (overrideCache) return overrideCache;

        const merged = { universities: [] };

        for (const file of overrideFiles) {
            try {
                const response = await originalFetch(file, { cache: "no-store" });
                if (!response.ok) continue;
                const parsed = await response.json();
                if (Array.isArray(parsed?.universities)) {
                    merged.universities.push(...parsed.universities);
                }
            } catch (error) {
                console.warn(`Scholyn: institution override file could not be read: ${file}`, error);
            }
        }

        overrideCache = merged;
        return overrideCache;
    }

    function mergeUniversityData(baseData, overrideData) {
        const baseList = Array.isArray(baseData?.universities) ? baseData.universities : [];
        const overrideList = Array.isArray(overrideData?.universities) ? overrideData.universities : [];
        const byId = new Map();

        baseList.forEach(item => {
            if (item?.id) byId.set(item.id, item);
        });

        overrideList.forEach(item => {
            if (!item?.id) return;
            const existing = byId.get(item.id) || {};
            byId.set(item.id, deepMerge(existing, item));
        });

        const mergedList = Array.from(byId.values());
        return {
            ...baseData,
            universities: mergedList.sort((first, second) => {
                const firstPriority = overrideList.some(item => item.id === first.id) ? 0 : 1;
                const secondPriority = overrideList.some(item => item.id === second.id) ? 0 : 1;
                if (firstPriority !== secondPriority) return firstPriority - secondPriority;
                return String(first.name || "").localeCompare(String(second.name || ""));
            })
        };
    }

    function deepMerge(base, update) {
        const result = { ...base, ...update };

        Object.keys(update || {}).forEach(key => {
            const baseValue = base?.[key];
            const updateValue = update?.[key];

            if (Array.isArray(updateValue)) {
                result[key] = updateValue;
            } else if (isPlainObject(baseValue) && isPlainObject(updateValue)) {
                result[key] = deepMerge(baseValue, updateValue);
            }
        });

        return result;
    }

    function isPlainObject(value) {
        return value && typeof value === "object" && !Array.isArray(value);
    }
})();
