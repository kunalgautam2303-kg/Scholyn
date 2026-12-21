import assert from "node:assert/strict";
import { test } from "node:test";
import { validatePilot, sendPilot } from "../assets/js/school-pilot-preview.js";

const good = { name: "Asha Example", school: "Example School", email: "asha@school.example", role: "principal", adult: "yes" };
const validate = changed => validatePilot(new Map(Object.entries({ ...good, ...changed })));
const payload = { requestId: "fixture-only" };
const online = () => true;
test("validates and normalizes only adult contact details", () => {
  assert.deepEqual(validate({ name: " Asha Example ", irrelevant: "ignored" }), { ok: true, data: { ...good, adult: true } });
});
test("blocked null, malformed, oversized and student data fields", () => {
  for (const [field,value] of Object.entries({ name: "x", school: "x".repeat(121), email: "invalid", role: "student", adult: "" })) {
    assert.deepEqual(validate({ [field]: value }), { ok: false, field });
  }
});
test("offline and unconfigured fail without a request", async () => {
  let calls = 0;
  assert.equal(await sendPilot(payload, { submit: async () => { calls += 1; }, online: () => false }), "offline");
  assert.equal(calls, 0);
  assert.equal(await sendPilot(payload, { online }), "unavailable");
});
test("only an explicit matching acknowledgement is successful", async () => {
  for (const reply of [null, {}, { accepted: true }, { accepted: true, requestId: "wrong" }, { accepted: "true", requestId: "fixture-only" }])
    assert.equal(await sendPilot(payload, { online, submit: async () => reply }), "unconfirmed");
  assert.equal(await sendPilot(payload, { online, submit: async () => ({ accepted: true, requestId: payload.requestId }) }), "accepted");
});
test("runtime errors and throttling do not report success", async () => {
  assert.equal(await sendPilot(payload, { online, submit: async () => { throw Error("fixture network failure"); } }), "unconfirmed");
  assert.equal(await sendPilot(payload, { online, submit: async () => ({ code: "rate_limited" }) }), "rate_limited");
  assert.equal(await sendPilot(payload, { online, submit: async () => ({ code: "unavailable" }) }), "unavailable");
});
