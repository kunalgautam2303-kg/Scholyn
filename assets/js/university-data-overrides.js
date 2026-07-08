"use strict";

(function applyUniversityDataOverrides() {
    const originalFetch = window.fetch.bind(window);
    const targetFiles = [
        "../data/universities.json",
        "../data/university-index.json",
        "../data/university-details.json"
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

        try {
            const response = await originalFetch("../data/institution-overrides.json", { cache: "no-store" });
            if (!response.ok) throw new Error(`Overrides failed with ${response.status}`);
            overrideCache = await response.json();
        } catch (error) {
            console.warn("Scholyn: institution overrides could not be read", error);
            overrideCache = { universities: [] };
        }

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
