const SOURCE_FAMILY_PRIORITY = Object.freeze({
  base: 0,
  unknown: 50,
  universities: 100,
  privateUniversities: 110,
  deemedUniversities: 120,
  institutes: 200,
  design: 300,
  fddi: 310,
  colleges: 350,
  medicalColleges: 400,
  lawColleges: 410,
  professionalInstitutions: 420
});

export function describeInstitutionSourceFile(fileName) {
  const normalized = String(fileName || "").toLowerCase();
  const batchMatch = normalized.match(/batch-(\d+)/);
  const batch = batchMatch ? Number(batchMatch[1]) : 0;

  if (normalized === "institution-overrides.json") {
    return { family: "base", priority: SOURCE_FAMILY_PRIORITY.base, batch };
  }
  if (normalized.includes("fddi-institutes")) {
    return { family: "fddi", priority: SOURCE_FAMILY_PRIORITY.fddi, batch };
  }
  if (normalized.includes("medical-colleges")) {
    return { family: "medicalColleges", priority: SOURCE_FAMILY_PRIORITY.medicalColleges, batch };
  }
  if (normalized.includes("law-colleges")) {
    return { family: "lawColleges", priority: SOURCE_FAMILY_PRIORITY.lawColleges, batch };
  }
  if (isProfessionalInstitutionFile(normalized)) {
    return { family: "professionalInstitutions", priority: SOURCE_FAMILY_PRIORITY.professionalInstitutions, batch };
  }
  if (normalized.includes("private-universities")) {
    return { family: "privateUniversities", priority: SOURCE_FAMILY_PRIORITY.privateUniversities, batch };
  }
  if (normalized.includes("deemed-universities")) {
    return { family: "deemedUniversities", priority: SOURCE_FAMILY_PRIORITY.deemedUniversities, batch };
  }
  if (normalized.includes("universities")) {
    return { family: "universities", priority: SOURCE_FAMILY_PRIORITY.universities, batch };
  }
  if (normalized.includes("institutes")) {
    return { family: "institutes", priority: SOURCE_FAMILY_PRIORITY.institutes, batch };
  }
  if (normalized.includes("design")) {
    return { family: "design", priority: SOURCE_FAMILY_PRIORITY.design, batch };
  }
  if (normalized.includes("colleges")) {
    return { family: "colleges", priority: SOURCE_FAMILY_PRIORITY.colleges, batch };
  }

  return { family: "unknown", priority: SOURCE_FAMILY_PRIORITY.unknown, batch };
}

export function sortInstitutionSourceFiles(first, second) {
  const firstDescriptor = describeInstitutionSourceFile(first);
  const secondDescriptor = describeInstitutionSourceFile(second);

  return firstDescriptor.priority - secondDescriptor.priority
    || firstDescriptor.batch - secondDescriptor.batch
    || String(first).localeCompare(String(second));
}

export function mergeInstitutionRecords(base = {}, update = {}) {
  const result = { ...base };

  for (const [key, updateValue] of Object.entries(update || {})) {
    const baseValue = base?.[key];

    if (Array.isArray(updateValue)) {
      result[key] = mergeUniqueArrays(Array.isArray(baseValue) ? baseValue : [], updateValue);
      continue;
    }

    if (isPlainObject(baseValue) && isPlainObject(updateValue)) {
      result[key] = mergeInstitutionRecords(baseValue, updateValue);
      continue;
    }

    if (!isEmptyValue(updateValue) || isEmptyValue(baseValue)) {
      result[key] = updateValue;
    }
  }

  return result;
}

export function mergeUniqueArrays(base = [], update = []) {
  const merged = [];
  const seen = new Set();

  for (const value of [...base, ...update]) {
    const key = stableValueKey(value);
    if (seen.has(key)) continue;
    seen.add(key);
    merged.push(value);
  }

  return merged;
}

export function resolveStableGeneratedAt(previousOutput, nextOutput, timestampPath, now = new Date().toISOString()) {
  const path = Array.isArray(timestampPath) ? timestampPath : [timestampPath];
  const previousTimestamp = getNestedValue(previousOutput, path);

  if (!previousOutput || !previousTimestamp) return now;

  const previousComparable = cloneJson(previousOutput);
  const nextComparable = cloneJson(nextOutput);
  deleteNestedValue(previousComparable, path);
  deleteNestedValue(nextComparable, path);

  return stableJsonStringify(previousComparable) === stableJsonStringify(nextComparable)
    ? previousTimestamp
    : now;
}

function stableJsonStringify(value) {
  return JSON.stringify(sortJsonValue(value));
}

function sortJsonValue(value) {
  if (Array.isArray(value)) return value.map(sortJsonValue);
  if (!isPlainObject(value)) return value;

  return Object.keys(value)
    .sort()
    .reduce((result, key) => {
      result[key] = sortJsonValue(value[key]);
      return result;
    }, {});
}

function isProfessionalInstitutionFile(fileName) {
  return [
    "pharmacy",
    "nursing",
    "dental",
    "architecture",
    "teacher-education",
    "technical-institutions",
    "agriculture-colleges"
  ].some(marker => fileName.includes(marker));
}

function stableValueKey(value) {
  if (isPlainObject(value)) {
    const sorted = Object.keys(value)
      .sort()
      .reduce((result, key) => {
        result[key] = value[key];
        return result;
      }, {});
    return `object:${JSON.stringify(sorted)}`;
  }

  return `${typeof value}:${JSON.stringify(value)}`;
}

function getNestedValue(value, path) {
  return path.reduce((current, key) => current?.[key], value);
}

function deleteNestedValue(value, path) {
  if (!value || !path.length) return;
  const parent = path.slice(0, -1).reduce((current, key) => current?.[key], value);
  if (parent && typeof parent === "object") delete parent[path.at(-1)];
}

function cloneJson(value) {
  return value == null ? value : JSON.parse(JSON.stringify(value));
}

function isEmptyValue(value) {
  return value === undefined || value === null || value === "";
}

function isPlainObject(value) {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}
