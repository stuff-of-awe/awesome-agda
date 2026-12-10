#!/usr/bin/env bun
// SPDX-License-Identifier: MPL-2.0
// Configuration checks for the secret scanner caller
// (.github/workflows/secret-scanner.yml). They read the workflow file only;
// they do not invoke GitHub Actions or the remote scanner.
//
// Run from anywhere with:
//     bun tests/secret-scanner-workflow.js
// Exit 0 when every check passes, 1 when any fails.
// Needs only Bun (built-in YAML parser); no packages.

import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";

const WORKFLOW_PATH = join(dirname(import.meta.path), "..", ".github", "workflows", "secret-scanner.yml");

// Every scalar becomes text and an empty value becomes "", so the checks
// compare plain strings whatever YAML type a value would otherwise take
// (the GitHub Actions key `on` stays the string "on").
function asText(value) {
  if (value === null || value === undefined) return "";
  if (Array.isArray(value)) return value.map(asText);
  if (typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, asText(v)]));
  }
  return String(value);
}

function isMap(v) {
  return v !== null && typeof v === "object" && !Array.isArray(v);
}

function equal(a, b) {
  if (Array.isArray(a) || Array.isArray(b)) {
    return Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((x, i) => equal(x, b[i]));
  }
  if (isMap(a) || isMap(b)) {
    if (!isMap(a) || !isMap(b)) return false;
    const keys = Object.keys(a);
    return keys.length === Object.keys(b).length &&
      keys.every((key) => Object.hasOwn(b, key) && equal(a[key], b[key]));
  }
  return a === b;
}

function sameSet(a, b) {
  const left = new Set(a);
  const right = new Set(b);
  return left.size === right.size && [...left].every((value) => right.has(value));
}

const show = (v) => JSON.stringify(v);
function assert(ok, message) {
  if (!ok) throw new Error(message);
}
const assertEqual = (actual, expected) =>
  assert(equal(actual, expected), `${show(actual)} != ${show(expected)}`);
const assertIn = (member, container) =>
  assert(
    Array.isArray(container) ? container.some((x) => equal(x, member))
      : isMap(container) ? Object.hasOwn(container, member)
      : String(container).includes(member),
    `${show(member)} not found in ${show(container)}`,
  );
const assertNotIn = (member, container) =>
  assert(
    !(Array.isArray(container) ? container.some((x) => equal(x, member))
      : isMap(container) ? Object.hasOwn(container, member)
      : String(container).includes(member)),
    `${show(member)} unexpectedly found in ${show(container)}`,
  );
const get = (map, key, fallback) => (isMap(map) && Object.hasOwn(map, key) ? map[key] : fallback);

const tests = [];
const test = (name, fn) => tests.push([name, fn]);

let workflow;
try {
  workflow = asText(Bun.YAML.parse(readFileSync(WORKFLOW_PATH, "utf8")));
} catch (e) {
  console.error(`ERROR: cannot load ${WORKFLOW_PATH}: ${e.message}`);
  process.exit(1);
}

// ---------------------------------------------------------------------------
const SCANNER =
  "metadatastician/standards/.github/workflows/secret-scanner-reusable.yml" +
  "@b8f60511e76c9015d86990317162dce653c92fe1";
const scan = () => workflow.jobs.scan;

test("calls the reviewed reusable scanner", () => {
  assertEqual(scan().uses, SCANNER);
});

test("caller does not forward secrets", () => {
  // This also rejects a named secret mapping, not just "inherit".
  assertNotIn("secrets", scan());
});

test("caller grants only the scanner permission", () => {
  // A job-level permission block replaces the workflow-level block.
  const permissions = get(scan(), "permissions", get(workflow, "permissions"));
  assertEqual(permissions, { contents: "read" });
});

test("scanner still runs on pull requests and main pushes", () => {
  const triggers = workflow.on;
  assertIn("pull_request", triggers);
  assert(sameSet(triggers.push.branches, ["main", "master"]), `${show(triggers.push.branches)} != {main, master}`);
});
// ---------------------------------------------------------------------------

let failures = 0;
for (const [name, fn] of tests) {
  try {
    fn();
    console.log(`ok    ${name}`);
  } catch (e) {
    failures++;
    console.log(`FAIL  ${name}\n      ${e.message}`);
  }
}
console.log(`\nRan ${tests.length} checks: ${failures === 0 ? "OK" : `FAILED (failures=${failures})`}`);
process.exit(failures === 0 ? 0 : 1);
