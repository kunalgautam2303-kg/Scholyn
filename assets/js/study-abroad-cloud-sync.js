/* Scholyn Study Abroad cloud persistence bridge */
"use strict";

(() => {
  const SHORTLIST_KEY = "scholynStudyAbroadShortlist.v1";
  const APPLICATION_KEY = "scholynStudyAbroadApplications.v1";
  const HYDRATED_KEY = "scholynStudyAbroadCloudHydrated.v1";
  let syncTimer = null;
  let servicePromise = null;

  document.addEventListener("DOMContentLoaded", () => {
    hydrateFromDashboard().catch(error => console.warn("Study Abroad cloud hydration skipped", error));
    document.addEventListener("click", event => {
      if (event.target.closest("[data-save-sa], #clearStudyAbroadShortlist, [data-delete-application]")) queueCloudSave();
    }, true);
    document.addEventListener("submit", event => {
      if (event.target?.id === "applicationFormV2") queueCloudSave();
    }, true);
  });

  function queueCloudSave() {
    clearTimeout(syncTimer);
    syncTimer = setTimeout(() => saveToDashboard().catch(error => console.warn("Study Abroad cloud save skipped", error)), 250);
  }

  async function getService() {
    if (servicePromise) return servicePromise;
    servicePromise = (async () => {
      for (let attempt = 0; attempt < 100; attempt += 1) {
        if (window.ScholynFirebase?.getCurrentSession && window.ScholynFirebase?.saveDashboardStore) return window.ScholynFirebase;
        await new Promise(resolve => setTimeout(resolve, 100));
      }
      return null;
    })();
    return servicePromise;
  }

  async function hydrateFromDashboard() {
    const service = await getService();
    if (!service) return;
    const session = await service.getCurrentSession().catch(() => null);
    if (!session?.uid) return;
    const store = await service.getDashboardStore().catch(() => null);
    const remote = store?.studyAbroadPlan;
    if (!remote) {
      await saveToDashboard(service, store);
      return;
    }

    const localShortlist = readList(SHORTLIST_KEY);
    const localApplications = readList(APPLICATION_KEY);
    const shortlist = mergeByKey(remote.shortlist, localShortlist, item => `${item.type || "item"}:${item.id || item.title || ""}`);
    const applications = mergeByKey(remote.applications, localApplications, item => item.id || `${item.university || ""}:${item.programme || ""}:${item.intake || ""}`);
    const changed = JSON.stringify(shortlist) !== JSON.stringify(localShortlist) || JSON.stringify(applications) !== JSON.stringify(localApplications);
    localStorage.setItem(SHORTLIST_KEY, JSON.stringify(shortlist));
    localStorage.setItem(APPLICATION_KEY, JSON.stringify(applications));
    await saveToDashboard(service, store);

    const hydrationKey = `${HYDRATED_KEY}.${session.uid}.${window.location.pathname}`;
    if (changed && sessionStorage.getItem(hydrationKey) !== "1") {
      sessionStorage.setItem(hydrationKey, "1");
      window.location.reload();
    }
  }

  async function saveToDashboard(existingService = null, existingStore = null) {
    const service = existingService || await getService();
    if (!service) return;
    const session = await service.getCurrentSession().catch(() => null);
    if (!session?.uid) return;
    const store = existingStore || await service.getDashboardStore().catch(() => ({})) || {};
    await service.saveDashboardStore({
      ...store,
      studyAbroadPlan: {
        shortlist: readList(SHORTLIST_KEY),
        applications: readList(APPLICATION_KEY),
        updatedAt: new Date().toISOString(),
        schemaVersion: 1
      }
    });
  }

  function readList(key) {
    try {
      const value = JSON.parse(localStorage.getItem(key) || "[]");
      return Array.isArray(value) ? value : [];
    } catch {
      return [];
    }
  }

  function mergeByKey(remoteValue, localValue, keyFn) {
    const map = new Map();
    [...(Array.isArray(remoteValue) ? remoteValue : []), ...(Array.isArray(localValue) ? localValue : [])].forEach(item => {
      const key = keyFn(item || {});
      if (key && key !== ":") map.set(key, item);
    });
    return [...map.values()].slice(-100);
  }
})();
