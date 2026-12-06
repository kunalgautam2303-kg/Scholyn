"use strict";

(function attachCanonicalInstitutionLoader() {
    const cache = new Map();
    const domainFiles = [
        ["admissions.json", "admissions", ["admissionsWebsite", "admissionsWebsiteLabel", "admissionProcess", "entranceExams", "admissionProfile"]],
        ["fees.json", "fees", ["feeSource"]],
        ["placements.json", "placements", ["placement"]],
        ["accreditation.json", "accreditation", ["accreditation"]],
        ["rankings.json", "rankings", ["ranking", "rankings"]],
        ["facilities.json", "facilities", ["facilities"]],
        ["contacts.json", "contacts", ["contact"]],
        ["scholarships.json", "scholarships", ["scholarships"]],
        ["hostels.json", "hostels", ["hostel"]],
        ["social-links.json", "socialLinks", ["socialLinks"]]
    ];
    const identityFields = [
        "id",
        "name",
        "aliases",
        "type",
        "category",
        "officialWebsite",
        "officialWebsiteLabel",
        "summary",
        "indexable",
        "aisheCode",
        "coaInstitutionCode",
        "affiliatingUniversity",
        "coaDirectorySerial",
        "abvmuRegistrySerial",
        "abvmuCollegeCode",
        "supersededBy",
        "migrationReason",
        "operationalNote"
    ];
    const verificationFields = [
        "officialWebsiteVerificationStatus",
        "sourceUrl",
        "sourceLabel",
        "sourceCategory",
        "source",
        "registrySource",
        "regulatorSourceUrl",
        "regulatorSources",
        "lastVerifiedAt",
        "lastReviewed",
        "nextReviewAt",
        "reviewStatus",
        "verificationStatus",
        "officialLinks"
    ];

    window.ScholynInstitutionData = Object.freeze({
        load
    });

    function load(options = {}) {
        const baseUrl = String(options.baseUrl || "data/institutions").replace(/\/+$/, "");
        const publicationIndexUrl = String(options.publicationIndexUrl || derivePublicationIndexUrl(baseUrl));
        const cacheKey = `${baseUrl}|${publicationIndexUrl}`;
        if (cache.has(cacheKey)) return cache.get(cacheKey);

        const pending = loadCanonicalDomains(baseUrl, publicationIndexUrl).catch(error => {
            cache.delete(cacheKey);
            throw error;
        });
        cache.set(cacheKey, pending);
        return pending;
    }

    async function loadCanonicalDomains(baseUrl, publicationIndexUrl) {
        const files = [
            "institutions.json",
            "programs.json",
            "verification.json",
            ...domainFiles.map(([file]) => file)
        ];
        const [documents, publicationIndex] = await Promise.all([
            Promise.all(files.map(file => readJson(`${baseUrl}/${file}`))),
            readOptionalJson(publicationIndexUrl)
        ]);
        const [identityDocument, programDocument, verificationDocument, ...domainDocuments] = documents;
        const byId = new Map((identityDocument.institutions || []).map(record => [
            record.id,
            restoreIdentity(record)
        ]));

        restorePrograms(byId, programDocument);

        domainFiles.forEach(([, collection, fields], index) => {
            for (const record of domainDocuments[index]?.[collection] || []) {
                const institution = byId.get(record.institutionId);
                if (!institution) continue;
                fields.forEach(field => {
                    if (record[field] !== undefined) institution[field] = clone(record[field]);
                });
            }
        });

        for (const verification of verificationDocument.verifications || []) {
            if (verification.dataset !== "institutions") continue;
            const institution = byId.get(verification.institutionId);
            if (!institution) continue;
            verificationFields.forEach(field => {
                if (verification.legacyFields?.[field] !== undefined) {
                    institution[field] = clone(verification.legacyFields[field]);
                }
            });
        }

        const allInstitutions = Array.from(byId.values()).sort((first, second) =>
            String(first.name || "").localeCompare(String(second.name || ""))
            || String(first.id || "").localeCompare(String(second.id || ""))
        );
        const publishedIds = new Set((publicationIndex?.records || []).map(record => String(record?.id || "")).filter(Boolean));
        const publishedAisheCodes = new Set((publicationIndex?.records || []).map(record => String(record?.aisheCode || "").toUpperCase()).filter(Boolean));
        const isPublished = record => record.indexable !== false
            && (publishedIds.has(String(record.id || "")) || publishedAisheCodes.has(String(record.aisheCode || "").toUpperCase()));

        return {
            universities: allInstitutions.filter(isPublished),
            internalOnlyUniversities: allInstitutions.filter(record => !isPublished(record)),
            publicationStatus: {
                mode: publicationIndex?.status || "programme-verified-public-only",
                publicationIndexLoaded: Boolean(publicationIndex),
                publicCount: allInstitutions.filter(isPublished).length,
                sourceCount: allInstitutions.length
            }
        };
    }

    function restoreIdentity(record) {
        const institution = {};
        identityFields.forEach(field => {
            if (record[field] !== undefined) institution[field] = clone(record[field]);
        });
        ["city", "state", "country"].forEach(field => {
            if (record.location?.[field] !== undefined) institution[field] = record.location[field];
        });
        return institution;
    }

    function restorePrograms(byId, document) {
        const programsByInstitution = new Map();
        for (const record of document.programs || []) {
            const programs = programsByInstitution.get(record.institutionId) || [];
            programs.push(record);
            programsByInstitution.set(record.institutionId, programs);
        }
        for (const [institutionId, records] of programsByInstitution.entries()) {
            const institution = byId.get(institutionId);
            if (!institution) continue;
            institution.programs = records
                .sort((first, second) => first.order - second.order)
                .map(record => record.legacyValueType === "string"
                    ? record.name
                    : {
                        ...(record.name !== undefined ? { name: record.name } : {}),
                        ...clone(record.details || {})
                    });
        }
        for (const mapping of document.streamMappings || []) {
            const institution = byId.get(mapping.institutionId);
            if (institution) institution.streams = clone(mapping.streams || []);
        }
    }

    function derivePublicationIndexUrl(baseUrl) {
        const replaced = String(baseUrl).replace(/data\/institutions$/i, "data/generated/institutions/publication-index.json");
        return replaced === baseUrl
            ? "data/generated/institutions/publication-index.json"
            : replaced;
    }

    async function readJson(url) {
        const response = await fetch(url, { cache: "no-store" });
        if (!response.ok) throw new Error(`${url} failed with ${response.status}`);
        return response.json();
    }

    async function readOptionalJson(url) {
        try {
            const response = await fetch(url, { cache: "no-store" });
            if (!response.ok) return null;
            return response.json();
        } catch {
            return null;
        }
    }

    function clone(value) {
        return value == null ? value : JSON.parse(JSON.stringify(value));
    }
})();