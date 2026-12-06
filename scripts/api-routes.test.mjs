import test from "node:test";
import assert from "node:assert/strict";
import { onRequest } from "../functions/api/[[path]].js";
import { createSession } from "../functions/_lib/auth.js";

const SESSION_SECRET = "test-session-secret";

class MockStatement {
  constructor(db, sql) {
    this.db = db;
    this.sql = sql.replace(/\\s+/g, " ").trim();
    this.values = [];
  }
  bind(...values) {
    this.values = values;
    return this;
  }
  async first() {
    this.db.reads.push({ sql: this.sql, values: this.values });
    if (this.sql.startsWith("SELECT COUNT(*) AS n FROM public_submission_attempts")) {
      return { n: this.db.submissionCount };
    }
    if (this.sql.startsWith("SELECT id,title FROM services WHERE id=? AND published=1")) {
      return this.db.service;
    }
    if (this.sql.startsWith("SELECT id, email, active FROM admins WHERE id = ? LIMIT 1")) {
      return this.values[0] === "admin-1"
        ? { id: "admin-1", email: "owner@example.test", active: 1 }
        : null;
    }
    if (this.sql === "SELECT value_json FROM settings WHERE key='profile'") {
      return this.db.profile ? { value_json: JSON.stringify(this.db.profile) } : null;
    }
    return null;
  }
  async all() {
    this.db.reads.push({ sql: this.sql, values: this.values });
    return { results: [] };
  }
  async run() {
    this.db.writes.push({ sql: this.sql, values: this.values });
    return { success: true, meta: { changes: 1 } };
  }
}

class MockD1 {
  constructor({ submissionCount = 0, service = { id: "svc-consult", title: "Jewellery consultation" }, profile = null } = {}) {
    this.submissionCount = submissionCount;
    this.service = service;
    this.profile = profile;
    this.reads = [];
    this.writes = [];
  }
  prepare(sql) {
    return new MockStatement(this, sql);
  }
}

function makeRequest(path, { method = "GET", body, headers = {} } = {}) {
  const requestHeaders = new Headers(headers);
  if (!requestHeaders.has("CF-Connecting-IP")) requestHeaders.set("CF-Connecting-IP", "192.0.2.10");
  if (body !== undefined && !requestHeaders.has("content-type")) {
    requestHeaders.set("content-type", "application/json");
  }
  return new Request("https://jeweller.test/api/" + path, {
    method,
    headers: requestHeaders,
    body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body)
  });
}

async function call(path, options = {}, db = new MockD1()) {
  const response = await onRequest({
    request: makeRequest(path, options),
    env: { DB: db, SESSION_SECRET }
  });
  return { response, payload: await response.json(), db };
}

const validBooking = {
  name: "Test Customer",
  phone: "9876543210",
  email: "customer@example.test",
  serviceId: "svc-consult",
  date: "2099-01-15",
  time: "11:30",
  message: "Please discuss a custom design."
};

test("cross-origin requests are rejected before database access", async () => {
  const db = new MockD1();
  const { response, payload } = await call(
    "public/profile",
    { headers: { Origin: "https://attacker.example" } },
    db
  );
  assert.equal(response.status, 403);
  assert.equal(payload.error.code, "ORIGIN_REJECTED");
  assert.equal(db.reads.length + db.writes.length, 0);
});

test("owner endpoints reject requests without a valid session", async () => {
  const { response, payload } = await call("admin/settings");
  assert.equal(response.status, 401);
  assert.equal(payload.error.code, "UNAUTHENTICATED");
});

test("malformed customer JSON returns 400 instead of 500", async () => {
  const { response, payload } = await call("bookings", {
    method: "POST",
    body: "{not-json"
  });
  assert.equal(response.status, 400);
  assert.equal(payload.error.code, "INVALID_JSON");
});

test("a missing required booking name returns a validation error", async () => {
  const { response, payload } = await call("bookings", {
    method: "POST",
    body: { ...validBooking, name: "   " }
  });
  assert.equal(response.status, 400);
  assert.equal(payload.error.code, "VALIDATION_ERROR");
  assert.match(payload.error.message, /Name is required/);
});

test("valid booking creates a pending request without collecting payment", async () => {
  const { response, payload, db } = await call("bookings", {
    method: "POST",
    body: validBooking
  });
  assert.equal(response.status, 201);
  assert.equal(payload.ok, true);
  assert.equal(payload.status, "pending");
  assert.match(payload.reference, /^[A-Z0-9-]+$/);
  const insert = db.writes.find(item => item.sql.startsWith("INSERT INTO bookings"));
  assert.ok(insert, "booking row should be inserted");
  assert.equal(insert.values[2], "Test Customer");
  assert.equal(insert.values[7], "2099-01-15");
  assert.equal(insert.values[8], "11:30");
  assert.equal(insert.values[9], "Please discuss a custom design.");
  assert.match(payload.message, /No payment has been collected/);
});

test("booking submissions are rate limited before any booking is created", async () => {
  const db = new MockD1({ submissionCount: 8 });
  const { response, payload } = await call("bookings", {
    method: "POST",
    body: validBooking
  }, db);
  assert.equal(response.status, 429);
  assert.equal(payload.error.code, "RATE_LIMITED");
  assert.equal(db.writes.some(item => item.sql.startsWith("INSERT INTO bookings")), false);
});

test("feedback rejects ratings outside the 1-to-5 range", async () => {
  const { response, payload, db } = await call("feedback", {
    method: "POST",
    body: { rating: 6, message: "This feedback is long enough.", name: "Test Customer" }
  });
  assert.equal(response.status, 400);
  assert.equal(payload.error.code, "VALIDATION_ERROR");
  assert.equal(db.writes.some(item => item.sql.startsWith("INSERT INTO feedback")), false);
});

test("public profile does not expose private GST registration fields", async () => {
  const db = new MockD1({
    profile: {
      businessName: "SRI HASH Jewellers",
      gstin: "29ABCDE1234F1Z5",
      registeredBusinessName: "Private Legal Name",
      tradeName: "Private Trade Name",
      gstinPublic: false,
      gstRegistered: true,
      registeredAddress: "Private Registered Address",
      businessState: "Karnataka",
      businessStateCode: "29"
    }
  });
  const { response, payload } = await call("public/profile", {}, db);
  assert.equal(response.status, 200);
  assert.equal(payload.profile.gstin, "");
  assert.equal(payload.profile.registeredBusinessName, "");
  assert.equal(payload.profile.tradeName, "");
  assert.equal(payload.profile.registeredAddress, undefined);
  assert.equal(payload.profile.businessState, undefined);
  assert.equal(payload.profile.gstRegistered, undefined);
});



test("a signed owner session can create a catalogue product", async () => {
  const db = new MockD1();
  const session = await createSession("admin-1", SESSION_SECRET);
  const { response, payload } = await call("admin/products", {
    method: "POST",
    headers: { Cookie: session.cookie },
    body: {
      name: "Classic Gold Ring",
      category: "Rings",
      description: "Owner-approved reference design",
      sortOrder: 2,
      published: true
    }
  }, db);
  assert.equal(response.status, 201);
  assert.equal(payload.ok, true);
  const insert = db.writes.find(item => item.sql.startsWith("INSERT INTO products"));
  assert.ok(insert, "catalogue product should be inserted");
  assert.equal(insert.values[1], "Classic Gold Ring");
  assert.equal(insert.values[2], "Rings");
  assert.equal(insert.values[6], 1);
});

test("authenticated catalogue creation validates required fields", async () => {
  const db = new MockD1();
  const session = await createSession("admin-1", SESSION_SECRET);
  const { response, payload } = await call("admin/products", {
    method: "POST",
    headers: { Cookie: session.cookie },
    body: { name: " ", category: "Rings" }
  }, db);
  assert.equal(response.status, 400);
  assert.equal(payload.error.code, "VALIDATION_ERROR");
  assert.equal(db.writes.some(item => item.sql.startsWith("INSERT INTO products")), false);
});
