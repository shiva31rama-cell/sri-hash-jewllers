import assert from "node:assert/strict";
import { chromium } from "playwright";

const BASE_URL = process.env.BASE_URL || "http://localhost:8788";
const SETUP_TOKEN = process.env.ADMIN_SETUP_TOKEN || "ci-only-owner-setup-token";
const OWNER_EMAIL = "integration-owner@example.test";
const OWNER_PASSWORD = "Integration-Test-Only-Password-2026";

async function waitForServer() {
  let lastError;
  for (let attempt = 0; attempt < 45; attempt += 1) {
    try {
      const response = await fetch(new URL("/api/health", BASE_URL));
      if (response.ok) {
        const payload = await response.json();
        assert.equal(payload.database, true, "Pages Functions should be connected to local D1.");
        return;
      }
      lastError = new Error("Health endpoint returned HTTP " + response.status);
    } catch (error) {
      lastError = error;
    }
    await new Promise(resolve => setTimeout(resolve, 1000));
  }
  throw new Error("Local Cloudflare Pages server did not become ready: " + String(lastError));
}

function istDatePlusDays(days) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).formatToParts(new Date());
  const current = Object.fromEntries(parts.map(part => [part.type, part.value]));
  const date = new Date(current.year + "-" + current.month + "-" + current.day + "T00:00:00Z");
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

async function expectApi(page, path, method, status) {
  const response = await page.waitForResponse(response =>
    new URL(response.url()).pathname === path && response.request().method() === method
  );
  assert.equal(response.status(), status, path + " should return HTTP " + status);
  return response;
}

const browser = await chromium.launch({ headless: true });
try {
  await waitForServer();

  const unauthenticated = await fetch(new URL("/api/admin/session", BASE_URL));
  assert.equal(unauthenticated.status, 401, "Owner API must reject an unauthenticated session.");

  const customer = await browser.newPage({
    viewport: { width: 1280, height: 900 },
    locale: "en-IN",
    timezoneId: "Asia/Kolkata"
  });
  const customerErrors = [];
  customer.on("pageerror", error => customerErrors.push(error.message));
  await customer.goto(BASE_URL + "/", { waitUntil: "networkidle" });
  await customer.locator('#main-nav a[href="#booking"]').click();
  await customer.locator("#booking").waitFor({ state: "visible" });
  await customer.locator("#booking-service").waitFor();
  assert.equal(new URL(customer.url()).hash, "#/booking", "Booking route mismatch. route=" + await customer.locator("body").getAttribute("data-customer-page") + "; errors=" + customerErrors.join(" | "));

  const bookingName = "Integration QA Customer";
  await customer.locator("#booking-form input[name='name']").fill(bookingName);
  await customer.locator("#booking-form input[name='phone']").fill("9876543210");
  await customer.locator("#booking-service").selectOption({ index: 1 });
  await customer.locator("#booking-date").fill(istDatePlusDays(7));
  await customer.locator("#booking-form select[name='time']").selectOption("11:30");
  await customer.locator("#booking-form input[type='checkbox']").check();
  const bookingResponse = expectApi(customer, "/api/bookings", "POST", 201);
  await customer.locator("#booking-form button[type='submit']").click();
  await bookingResponse;
  await customer.locator("#booking-status.success").waitFor();
  const bookingStatus = await customer.locator("#booking-status").textContent();
  assert.match(bookingStatus, /Request received\. Your reference is/i);
  assert.match(bookingStatus, /No payment has been collected/i);
  const reference = bookingStatus.match(/reference is ([A-Z0-9-]+)/i)?.[1];
  assert.ok(reference, "The customer should receive a booking reference.");

  await customer.locator('.footer-links a[href="#feedback"]').click();
  await customer.locator("#feedback").waitFor({ state: "visible" });
  assert.equal(new URL(customer.url()).hash, "#/feedback", "Feedback should open as an in-app feature route.");
  const feedbackMessage = "Integration test feedback from the customer flow.";
  await customer.locator("#feedback-form input[name='rating'][value='5']").check({ force: true });
  await customer.locator("#feedback-form textarea[name='message']").fill(feedbackMessage);
  const feedbackResponse = expectApi(customer, "/api/feedback", "POST", 201);
  await customer.locator("#feedback-form button[type='submit']").click();
  await feedbackResponse;
  await customer.locator("#feedback-status.success").waitFor();
  assert.match(await customer.locator("#feedback-status").textContent(), /sent privately/i);
  assert.deepEqual(customerErrors, [], "Customer page should not raise JavaScript errors.");

  const owner = await browser.newPage({
    viewport: { width: 1280, height: 900 },
    locale: "en-IN",
    timezoneId: "Asia/Kolkata"
  });
  const ownerErrors = [];
  owner.on("pageerror", error => ownerErrors.push(error.message));
  await owner.goto(BASE_URL + "/admin/", { waitUntil: "networkidle" });
  await owner.locator("#auth-form").waitFor();
  await owner.locator("#auth-switch").click();
  await owner.locator("#auth-form input[name='setupToken']").fill(SETUP_TOKEN);
  await owner.locator("#auth-form input[name='email']").fill(OWNER_EMAIL);
  await owner.locator("#auth-form input[name='password']").fill(OWNER_PASSWORD);
  const setupResponse = expectApi(owner, "/api/admin/setup", "POST", 201);
  await owner.locator("#auth-form button[type='submit']").click();
  await setupResponse;
  await owner.locator("#page-content .page-head h1").waitFor();
  assert.match(await owner.locator("#page-content .page-head h1").textContent(), /Good to see you/i);

  // Confirm the owner session survives a full page reload.
  await owner.reload({ waitUntil: "networkidle" });
  await owner.locator("#page-content .page-head h1").waitFor();
  assert.match(await owner.locator("#page-content .page-head h1").textContent(), /Good to see you/i);

  // Read and confirm the actual appointment created through the customer form.
  await owner.locator(".side-nav [data-page='bookings']").click();
  await owner.locator("#booking-rows").getByText(bookingName).waitFor();
  const bookingRow = owner.locator("#booking-rows tr").filter({ hasText: bookingName });
  assert.equal(await bookingRow.count(), 1);
  await bookingRow.locator("[data-booking-edit]").click();
  await owner.locator("#edit-book-status").selectOption("confirmed");
  await owner.locator("#edit-book-note").fill("Confirmed during local integration QA.");
  const bookingPatch = expectApi(owner, "/api/admin/bookings/" + (await owner.locator("[data-booking-edit]").getAttribute("data-booking-edit")), "PATCH", 200);
  await owner.locator("#save-booking").click();
  await bookingPatch;
  const confirmedRow = owner.locator("#booking-rows tr").filter({ hasText: bookingName });
  await confirmedRow.locator(".pill.confirmed").waitFor();
  assert.match(await confirmedRow.textContent(), /confirmed/i);

  // Verify private customer feedback is visible to the owner and can be reviewed.
  await owner.locator(".side-nav [data-page='feedback']").click();
  const feedbackCard = owner.locator("#feedback-list .review-card").filter({ hasText: feedbackMessage });
  await feedbackCard.waitFor();
  const feedbackStatus = feedbackCard.locator("[data-feedback-status]");
  const feedbackId = await feedbackStatus.getAttribute("data-feedback-status");
  const feedbackPatch = expectApi(owner, "/api/admin/feedback/" + feedbackId, "PATCH", 200);
  await feedbackStatus.selectOption("reviewed");
  await feedbackPatch;
  const storedFeedback = await owner.request.get(BASE_URL + "/api/admin/feedback");
  assert.equal(storedFeedback.status(), 200);
  const storedFeedbackPayload = await storedFeedback.json();
  assert.equal(storedFeedbackPayload.feedback.find(item => item.id === feedbackId)?.status, "reviewed");

  // Create and edit a catalogue item through the owner UI and real Pages Function endpoints.
  const mediaRefresh = owner.waitForResponse(r => new URL(r.url()).pathname === "/api/admin/media" && r.request().method() === "GET");
  await owner.locator(".side-nav [data-page='products']").click();
  await mediaRefresh;
  await owner.locator("#product-form").waitFor();
  await owner.waitForTimeout(100);
  const productName = "Integration QA Gold Pendant";
  await owner.locator("#product-form input[name='name']").fill(productName);
  await owner.locator("#product-form input[name='category']").fill("QA Designs");
  await owner.locator("#product-form textarea[name='description']").fill("Temporary integration-test catalogue item.");
  const createProduct = expectApi(owner, "/api/admin/products", "POST", 201);
  await owner.locator("#product-form button[type='submit']").click();
  await createProduct;
  const productRow = owner.locator(".item-list .list-item").filter({ hasText: productName });
  await productRow.waitFor();
  await productRow.locator("[data-edit-product]").click();
  await owner.locator("#product-form input[name='name']").fill(productName + " Edited");
  const productId = await owner.locator("#product-form input[name='id']").inputValue();
  assert.ok(productId, "Editing an existing product should populate its ID.");
  const updateProduct = expectApi(owner, "/api/admin/products/" + productId, "PUT", 200);
  await owner.locator("#product-form button[type='submit']").click();
  await updateProduct;
  await owner.locator(".item-list .list-item").getByText(productName + " Edited").waitFor();

  // Confirm the edited product is actually public through the public catalogue API.
  const publicProductsResponse = await owner.request.get(
    BASE_URL + "/api/public/products?q=" + encodeURIComponent(productName + " Edited")
  );
  assert.equal(publicProductsResponse.status(), 200);
  const publicProducts = await publicProductsResponse.json();
  assert.ok(publicProducts.products.some(item => item.id === productId && item.name === productName + " Edited"));

  // Exercise sign-out and normal owner sign-in, not only first-time setup.
  await owner.locator("#logout-button").click();
  await owner.locator("#auth-form").waitFor();
  await owner.locator("#auth-form input[name='email']").fill(OWNER_EMAIL);
  await owner.locator("#auth-form input[name='password']").fill(OWNER_PASSWORD);
  const loginResponse = expectApi(owner, "/api/admin/login", "POST", 200);
  await owner.locator("#auth-form button[type='submit']").click();
  await loginResponse;
  await owner.locator("#page-content .page-head h1").waitFor();
  const authenticatedSession = await owner.request.get(BASE_URL + "/api/admin/session");
  assert.equal(authenticatedSession.status(), 200, "Owner sign-in should establish an authenticated session.");
  await owner.locator(".side-nav [data-page='dashboard']").click();
  await owner.locator("#page-content .page-head h1").waitFor();
  assert.match(await owner.locator("#page-content .page-head h1").textContent(), /Good to see you/i);
  assert.deepEqual(ownerErrors, [], "Owner page should not raise JavaScript errors.");

  console.log(JSON.stringify({
    result: "PAGES_D1_INTEGRATION_PASS",
    checks: [
      "local D1 health and migrations",
      "unauthenticated owner API rejection",
      "customer appointment submission",
      "customer private feedback submission",
      "one-time owner account setup",
      "owner session persistence after reload",
      "owner appointment confirmation",
      "owner feedback review",
      "owner catalogue create and edit",
      "public catalogue visibility after edit",
      "owner logout and sign-in"
    ],
    bookingReference: reference,
    feedbackId,
    productId
  }, null, 2));
} finally {
  await browser.close();
}
