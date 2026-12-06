#!/usr/bin/env node

const originalArguments = process.argv.slice(2);
if (!originalArguments.includes("--check")) process.argv.push("--check");
await import("./build-institution-indexes.mjs");
