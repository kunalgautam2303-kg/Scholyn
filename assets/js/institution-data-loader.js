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
        if (cache.has(baseUrl)) return cache.get(baseUrl);

        const pending = loadCanonicalDomains(baseUrl).catch(error => {
            cache.delete(baseUrl);
            throw error;
        });
        cache.set(baseUrl, pending);
        return pending;
    }

    async function loadCanonicalDomains(baseUrl) {
        const files = [
            "institutions.json",
            "programs.json",
            "verification.json",
            ...domainFiles.map(([file]) => file)
        ];
        const documents = await Promise.all(files.map(file => readJson(`${baseUrl}/${file}`)));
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
        return {
            universities: allInstitutions.filter(record => record.indexable !== false),
            internalOnlyUniversities: allInstitutions.filter(record => record.indexable === false)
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

    async function readJson(url) {
        const response = await fetch(url, { cache: "no-store" });
        if (!response.ok) throw new Error(`${url} failed with ${response.status}`);
        return response.json();
    }

    function clone(value) {
        return value == null ? value : JSON.parse(JSON.stringify(value));
    }
})();
