#!/usr/bin/env node

console.warn("scripts/build-universities-master.mjs is a compatibility entrypoint; canonical data now builds through scripts/build-institution-indexes.mjs.");
await import("./build-institution-indexes.mjs");
