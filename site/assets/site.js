const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const state = { profile: null, products: [], services: [], locations: [], gallery: [], category: "All", search: "" };
const visitorKey = (() => {
  const key = "shj_visitor_v1";
  try {
    let value = sessionStorage.getItem(key);
    if (!value) {
      value = crypto.randomUUID();
      sessionStorage.setItem(key, value);
    }
    return value;
  } catch {
    return crypto.randomUUID();
  }
})();

async function api(path, options = {}) {
  const response = await fetch(`/api/${path}`, {
    credentials: "same-origin",
    ...options,
    headers: { ...(options.body instanceof FormData ? {} : { "content-type": "application/json" }), ...(options.headers || {}) }
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload?.error?.message || "Something went wrong. Please try again.");
  return payload;
}
function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}
function phoneForLink(value) { return String(value || "").replace(/\D/g, ""); }
function showToast(message) {
  const toast = $("#toast");
  if (!toast) return;
  toast.textContent = message;
  toast.classList.add("show");
  window.setTimeout(() => toast.classList.remove("show"), 3200);
}
function setStatus(element, message, kind = "") {
  if (!element) return;
  element.textContent = message;
  element.className = `form-status ${kind}`.trim();
}
function track(eventType, path = location.pathname, productId = "") {
  api("analytics", {
    method: "POST",
    body: JSON.stringify({ visitorKey, eventType, path, productId })
  }).catch(() => {});
}
function formatPhone(phone) {
  const digits = phoneForLink(phone);
  if (digits.length === 10) return `+91 ${digits.slice(0,5)} ${digits.slice(5)}`;
  return phone || "";
}
function applyProfile(profile) {
  state.profile = profile;
  const name = profile.businessName || "SRI HASH Jewellers";
  document.title = `${name} | Jewellery, chosen with care`;
  $("#brand-name").textContent = name.toUpperCase().replace(/JEWELLERS?$/i, "").trim() || "SRI HASH";
  $("#footer-brand").textContent = $("#brand-name").textContent;
  $("#top-location").textContent = profile.address || "Bhimavaram, Andhra Pradesh";
  $("#top-hours").textContent = profile.hours || "Personal service · By appointment";
  $("#hero-description").textContent = profile.description || "";
  $("#footer-address").textContent = profile.address || "";
  $("#privacy-notice").textContent = profile.privacyNotice || "We use the details you submit only to respond to your enquiry, manage your appointment or review your feedback.";
  const primary = phoneForLink(profile.primaryPhone);
  $("#visit-phone").textContent = formatPhone(profile.primaryPhone);
  $("#call-link").href = primary ? `tel:+${primary.length === 10 ? "91" : ""}${primary}` : "#";
  const secondary = phoneForLink(profile.secondaryPhone);
  const secondaryLink = $("#secondary-call-link");
  secondaryLink.hidden = !secondary;
  if (secondary) {
    secondaryLink.href = `tel:+${secondary.length === 10 ? "91" : ""}${secondary}`;
    secondaryLink.textContent = `Alternate: ${formatPhone(profile.secondaryPhone)}`;
  }
  const socialLinks = [
    ["instagramUrl", "Instagram"], ["facebookUrl", "Facebook"], ["youtubeUrl", "YouTube"]
  ].filter(([key]) => profile[key]);
  $("#social-links").innerHTML = socialLinks.map(([key, label]) => `<a href="${escapeHtml(profile[key])}" target="_blank" rel="noopener noreferrer">${label} ↗</a>`).join("");
  $("#email-link").href = profile.email ? `mailto:${profile.email}` : "#";
  $("#visit-email").textContent = profile.email || "Email details to be updated";
  $("#whatsapp-link").href = profile.whatsappNumber ? `https://wa.me/${phoneForLink(profile.whatsappNumber)}` : "#";
  const review = $("#google-review-link");
  review.addEventListener("click", event => {
    if (!profile.googleReviewUrl) {
      event.preventDefault();
      showToast("The Google review link has not been added by the owner yet.");
      return;
    }
    track("google_review_click", "/#google-reviews");
  });
  if (profile.googleReviewUrl) {
    review.href = profile.googleReviewUrl;
    review.textContent = "Write a Google review ↗";
    review.setAttribute("aria-disabled", "false");
    review.classList.remove("button-light");
  }
  if (profile.gstinPublic && profile.gstin) {
    const legal = $("#business-legal");
    legal.hidden = false;
    legal.textContent = [profile.registeredBusinessName, profile.tradeName ? `Trade name: ${profile.tradeName}` : "", profile.businessAddress, profile.businessPincode ? `PIN: ${profile.businessPincode}` : "", `GSTIN: ${profile.gstin}`, profile.hallmarkDisclosure].filter(Boolean).join(" · ");
  }
}
function renderCategories() {
  const categories = ["All", ...new Set(state.products.map(product => product.category).filter(Boolean))];
  $("#category-list").innerHTML = categories.map(category => `<button class="category-chip ${state.category === category ? "active" : ""}" type="button" data-category="${escapeHtml(category)}">${escapeHtml(category === "All" ? "All designs" : category)}</button>`).join("");
  $$("#category-list [data-category]").forEach(button => button.addEventListener("click", () => {
    state.category = button.dataset.category;
    renderCategories();
    renderProducts();
  }));
}
function renderProducts() {
  const term = state.search.toLowerCase();
  const list = state.products.filter(product => (state.category === "All" || product.category === state.category) &&
    `${product.name} ${product.category} ${product.description}`.toLowerCase().includes(term));
  $("#catalog-count").textContent = `${list.length} design${list.length === 1 ? "" : "s"} shown`;
  $("#product-grid").innerHTML = list.length ? list.map((product, index) => `
    <article class="product-card">
      <div class="product-visual">
        ${product.imageUrl ? `<img src="${escapeHtml(product.imageUrl)}" alt="${escapeHtml(product.name)}" loading="lazy">` : `<div class="product-placeholder" aria-label="Product photo can be added by the owner"><span class="product-index">${String(index + 1).padStart(2, "0")} / SRI HASH</span><span class="placeholder-gem">✧</span></div>`}
      </div>
      <div class="product-info"><div class="product-meta"><span>${escapeHtml(product.category)}</span><span>REFERENCE DESIGN</span></div>
        <h3>${escapeHtml(product.name)}</h3><p>${escapeHtml(product.description || "Ask us about this design and current options.")}</p>
        <div class="product-actions"><button class="product-enquire" type="button" data-product="${escapeHtml(product.id)}">Enquire about this design <span>↗</span></button></div>
      </div>
    </article>`).join("") : '<div class="empty-state">No designs match that search. Try another term or choose a different category.</div>';
  $$("[data-product]").forEach(button => button.addEventListener("click", () => {
    const product = state.products.find(item => item.id === button.dataset.product);
    if (!product) return;
    track("product_interest", "/#collection", product.id);
    const serviceSelect = $("#booking-service");
    const preferred = state.services.find(service => /design|custom/i.test(service.title));
    if (serviceSelect && preferred) serviceSelect.value = preferred.id;
    const message = `Hello ${state.profile?.businessName || "SRI HASH Jewellers"}. I would like to enquire about the ${product.name} (${product.category}) reference design. Please share the current options and final specifications.`;
    const whatsapp = phoneForLink(state.profile?.whatsappNumber);
    if (whatsapp) window.open(`https://wa.me/${whatsapp}?text=${encodeURIComponent(message)}`, "_blank", "noopener,noreferrer");
    else {
      $("#booking").scrollIntoView({ behavior: "smooth" });
      showToast("Please request a consultation to discuss this design.");
    }
  }));
}
function renderServices() {
  const iconMap = { gem: "◇", layers: "▱", wrench: "⌁", "package-check": "□", star: "✧", sparkle: "✳", default: "✧" };
  $("#service-grid").innerHTML = state.services.length ? state.services.map((service, index) => `
    <article class="service-card"><span class="service-number">0${index + 1} / SERVICE</span><div class="service-icon" aria-hidden="true">${iconMap[service.icon] || iconMap.default}</div><h3>${escapeHtml(service.title)}</h3><p>${escapeHtml(service.description)}</p></article>
  `).join("") : '<p class="empty-state">Services will be updated soon. Contact us to discuss your requirements.</p>';
  $("#booking-service").innerHTML = '<option value="">Choose a service</option>' + state.services.map(service => `<option value="${escapeHtml(service.id)}">${escapeHtml(service.title)}</option>`).join("");
}
function renderGallery() {
  const section = $("#gallery");
  const host = $("#gallery-grid");
  if (!section || !host) return;
  section.hidden = !state.gallery.length;
  host.innerHTML = state.gallery.map(item => {
    const media = item.contentType?.startsWith("video/")
      ? `<video src="${escapeHtml(item.url)}" controls playsinline preload="metadata" aria-label="${escapeHtml(item.title || "SRI HASH gallery video")}"></video>`
      : `<img src="${escapeHtml(item.url)}" alt="${escapeHtml(item.title || "SRI HASH Jewellers gallery image")}" loading="lazy">`;
    return `<article class="gallery-item"><div class="gallery-media">${media}</div><div class="gallery-caption"><h3>${escapeHtml(item.title || "From SRI HASH Jewellers")}</h3><p>${escapeHtml(item.caption || "")}</p></div></article>`;
  }).join("");
}
function renderLocations() {
  const host = $("#location-grid");
  if (!host) return;
  host.innerHTML = state.locations.length ? state.locations.map((location, index) => {
    const mapUrl = location.mapUrl || (index === 0 ? state.profile?.mapUrl : "");
    return `
    <article class="location-card">
      <span class="visit-label">LOCATION 0${index + 1}</span>
      <h3>${escapeHtml(location.title)}</h3>
      <p>${escapeHtml(location.address || "Contact us for address details")}<br>${escapeHtml(location.hours || "")}${location.phone ? `<br>${escapeHtml(location.phone)}` : ""}</p>
      ${mapUrl ? `<a class="text-link" href="${escapeHtml(mapUrl)}" target="_blank" rel="noopener noreferrer">Open directions <span aria-hidden="true">↗</span></a>` : ""}
    </article>
  `;
  }).join("") : '<div class="empty-state">Location details will be updated by the business team.</div>';
  const main = state.locations[0];
  if (main?.phone && !state.profile?.primaryPhone) $("#visit-phone").textContent = main.phone;
}
function setMinBookingDate() {
  const date = $("#booking-date");
  if (!date) return;
  const today = new Date();
  const localDate = new Date(today.getTime() - today.getTimezoneOffset() * 60000).toISOString().slice(0,10);
  date.min = localDate;
  date.value = localDate;
}
async function submitBooking(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const button = $('button[type="submit"]', form);
  const status = $("#booking-status");
  const values = Object.fromEntries(new FormData(form).entries());
  button.disabled = true;
  button.firstElementChild.textContent = "Sending request…";
  setStatus(status, "");
  try {
    const result = await api("bookings", { method: "POST", body: JSON.stringify(values) });
    form.reset();
    setMinBookingDate();
    setStatus(status, `Request received. Your reference is ${result.reference}. The team will contact you to confirm the appointment. No payment has been collected.`, "success");
    track("page_view", "/booking/requested");
  } catch (error) {
    setStatus(status, error.message, "error");
  } finally {
    button.disabled = false;
    button.firstElementChild.textContent = "Send appointment request";
  }
}
async function submitFeedback(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const button = $('button[type="submit"]', form);
  const status = $("#feedback-status");
  const files = $("#feedback-files").files;
  if (files.length > 3) {
    setStatus(status, "Please attach no more than three photos.", "error");
    return;
  }
  const data = new FormData(form);
  button.disabled = true;
  button.firstElementChild.textContent = "Sending feedback…";
  setStatus(status, "");
  try {
    await api("feedback", { method: "POST", body: data });
    form.reset();
    setStatus(status, "Thank you. Your feedback has been sent privately to the business team.", "success");
  } catch (error) {
    setStatus(status, error.message, "error");
  } finally {
    button.disabled = false;
    button.firstElementChild.textContent = "Send private feedback";
  }
}
function setupNavigation() {
  const toggle = $("#menu-toggle"), nav = $("#main-nav");
  toggle.addEventListener("click", () => {
    const open = nav.classList.toggle("open");
    toggle.setAttribute("aria-expanded", String(open));
    toggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
  });
  $$("a", nav).forEach(link => link.addEventListener("click", () => {
    nav.classList.remove("open");
    toggle.setAttribute("aria-expanded", "false");
  }));
}
async function init() {
  $("#copyright-year").textContent = new Date().getFullYear();
  setupNavigation();
  setMinBookingDate();
  $("#catalog-search").addEventListener("input", event => {
    state.search = event.target.value.trim();
    renderProducts();
  });
  $("#booking-form").addEventListener("submit", submitBooking);
  $("#feedback-form").addEventListener("submit", submitFeedback);
  track("page_view", location.pathname);
  try {
    const [profile, products, services, locations, gallery] = await Promise.all([
      api("public/profile"), api("public/products"), api("public/services"), api("public/locations"), api("public/gallery")
    ]);
    applyProfile(profile.profile);
    state.products = products.products || [];
    state.services = services.services || [];
    state.locations = locations.locations || [];
    state.gallery = gallery.gallery || [];
    renderCategories();
    renderProducts();
    renderServices();
    renderLocations();
    renderGallery();
  } catch (error) {
    $("#product-grid").innerHTML = '<div class="empty-state">The collection is temporarily unavailable. Please contact the team directly.</div>';
    $("#service-grid").innerHTML = '<p class="empty-state">Services could not be loaded. Please contact the team.</p>';
    showToast(error.message);
  }
}
document.addEventListener("DOMContentLoaded", init);
