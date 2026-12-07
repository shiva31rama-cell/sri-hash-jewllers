const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
function readSavedDesigns() {
  try { const value=JSON.parse(localStorage.getItem("sri-hash-saved-designs")||"[]");return Array.isArray(value)?[...new Set(value.filter(id=>typeof id==="string"))].slice(0,100):[]; }
  catch { return []; }
}
const state = { profile: null, products: [], services: [], locations: [], gallery: [], category: "All", search: "", savedIds: readSavedDesigns(), showSaved: false };
let visitorKey = "";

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
function iconSvg(name, className = "ui-icon") {
  return `<svg class="${className}" aria-hidden="true" focusable="false"><use href="/assets/icons.svg#icon-${name}"></use></svg>`;
}
function phoneForLink(value) { return String(value || "").replace(/\D/g, ""); }
function updateSavedFilter() {
  const button=$("#saved-filter"),count=$("#saved-count");
  if(button){button.setAttribute("aria-pressed",String(state.showSaved));button.classList.toggle("active",state.showSaved);}
  if(count)count.textContent=String(state.savedIds.length);
}
function saveDesign(id) {
  const exists=state.savedIds.includes(id);
  const next=exists?state.savedIds.filter(savedId=>savedId!==id):[...state.savedIds,id].slice(-100);
  try{localStorage.setItem("sri-hash-saved-designs",JSON.stringify(next));state.savedIds=next;renderProducts();updateSavedFilter();showToast(exists?"Design removed from your saved list.":"Design saved on this device.");}
  catch{showToast("This browser could not save the design. Check its local storage settings.");}
}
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
  if (!visitorKey) return;
  api("analytics", {
    method: "POST",
    body: JSON.stringify({ visitorKey, eventType, path, productId })
  }).catch(() => {});
}
function createVisitorKey() {
  const key = "shj_visitor_v1";
  try {
    let value = sessionStorage.getItem(key);
    if (!value) {
      value = crypto.randomUUID();
      sessionStorage.setItem(key, value);
    }
    return value;
  } catch {
    return "";
  }
}
function setupAnalyticsConsent() {
  const banner = $("#analytics-consent");
  if (!banner) return;
  let consent = "";
  try { consent = localStorage.getItem("shj_analytics_consent") || ""; } catch {}
  visitorKey = consent === "yes" ? createVisitorKey() : "";
  banner.hidden = consent === "yes" || consent === "no";
  $("#analytics-accept")?.addEventListener("click", () => {
    try { localStorage.setItem("shj_analytics_consent", "yes"); } catch {}
    visitorKey = createVisitorKey();
    banner.hidden = true;
      showToast("Optional anonymous session counting is enabled.");
  });
  $("#analytics-decline")?.addEventListener("click", () => {
    try { localStorage.setItem("shj_analytics_consent", "no"); sessionStorage.removeItem("shj_visitor_v1"); } catch {}
    visitorKey = "";
    banner.hidden = true;
    showToast("Optional analytics has been declined.");
  });
  $("#privacy-settings")?.addEventListener("click", () => {
    try { localStorage.removeItem("shj_analytics_consent"); sessionStorage.removeItem("shj_visitor_v1"); } catch {}
    visitorKey = "";
    banner.hidden = false;
    banner.scrollIntoView({behavior:"smooth",block:"end"});
  });
}
function formatPhone(phone) {
  const digits = phoneForLink(phone);
  if (digits.length === 10) return `+91 ${digits.slice(0,5)} ${digits.slice(5)}`;
  return phone || "";
}
function applyProfile(profile) {
  state.profile = profile;
  const rateInput = $("#public-gold-rate");
  const rateNote = $("#public-gold-rate-note");
  if (rateInput && profile.publicGoldEstimatorEnabled && Number(profile.goldRate24k999) > 0) {
    rateInput.value = String(profile.goldRate24k999);
    if (rateNote) rateNote.textContent = "Reference 24K / 999 rate published by SRI HASH. Last updated: " + (profile.goldRateUpdatedAt || "date not recorded") + ". Please confirm the rate before purchase.";
  }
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
  updateSavedFilter();
  $$("#category-list [data-category]").forEach(button => button.addEventListener("click", () => {
    state.category = button.dataset.category;
    renderCategories();
    renderProducts();
  }));
}
function enquireProduct(product) {
  if (!product) return;
  track("product_interest", "/#collection", product.id);
  const serviceSelect = $("#booking-service");
  const preferred = state.services.find(service => /design|custom/i.test(service.title));
  if (serviceSelect && preferred) serviceSelect.value = preferred.id;
  const message = `Hello ${state.profile?.businessName || "SRI HASH Jewellers"}. I would like to enquire about the ${product.name} (${product.category}) reference design. Please share the current options and final specifications.`;
  const whatsapp = phoneForLink(state.profile?.whatsappNumber);
  if (whatsapp) window.open(`https://wa.me/${whatsapp}?text=${encodeURIComponent(message)}`, "_blank", "noopener,noreferrer");
  else {
    $("#design-dialog")?.close();
    navigateCustomer("booking");
    showToast("Please request a consultation to discuss this design.");
  }
}
function openDesignDetails(id) {
  const product = state.products.find(item => item.id === id);
  const dialog = $("#design-dialog");
  const host = $("#design-dialog-content");
  if (!product || !dialog || !host) return;
  const saved = state.savedIds.includes(product.id);
  const visual = product.imageUrl
    ? `<img class="design-detail-image" src="${escapeHtml(product.imageUrl)}" alt="${escapeHtml(product.name)}">`
    : `<div class="design-detail-placeholder">${iconSvg("image")}<span>Owner-approved product photo will appear here.</span></div>`;
  host.innerHTML = `
    <div class="design-detail-layout">
      <div class="design-detail-visual">${visual}</div>
      <div class="design-detail-copy">
        <span class="design-detail-category">${escapeHtml(product.category)} · REFERENCE DESIGN</span>
        <h2 id="design-dialog-title">${escapeHtml(product.name)}</h2>
        <p>${escapeHtml(product.description || "Ask the team about this design and current options.")}</p>
        <div class="design-detail-note">This is a reference design. Current availability, metal, purity, weight, specifications and final price must be confirmed with the business.</div>
        <div class="design-detail-actions">
          <button class="button button-dark" type="button" id="design-detail-enquire">Enquire about this design <span aria-hidden="true">↗</span></button>
          <button class="save-design" type="button" id="design-detail-save" aria-pressed="${String(saved)}">${iconSvg("heart")}<span>${saved ? "Saved" : "Save design"}</span></button>
        </div>
      </div>
    </div>`;
  $("#design-detail-enquire").addEventListener("click", () => enquireProduct(product));
  $("#design-detail-save").addEventListener("click", () => {
    saveDesign(product.id);
    const isSaved = state.savedIds.includes(product.id);
    const button = $("#design-detail-save");
    button.setAttribute("aria-pressed", String(isSaved));
    button.querySelector("span").textContent = isSaved ? "Saved" : "Save design";
  });
  if (!dialog.open) dialog.showModal();
}
function renderProducts() {
  const term = state.search.toLowerCase();
  const list = state.products.filter(product =>
    (state.category === "All" || product.category === state.category) &&
    `${product.name} ${product.category} ${product.description}`.toLowerCase().includes(term) &&
    (!state.showSaved || state.savedIds.includes(product.id))
  );
  $("#catalog-count").textContent = state.showSaved
    ? `${list.length} saved design${list.length === 1 ? "" : "s"} on this device`
    : `${list.length} design${list.length === 1 ? "" : "s"} shown`;
  const empty = state.showSaved
    ? "You have not saved any designs yet. Tap Save on a design to keep it in this list on this device."
    : "No designs match that search. Try another term or choose a different category.";
  $("#product-grid").innerHTML = list.length ? list.map(product => {
    const saved = state.savedIds.includes(product.id);
    return `
    <article class="product-card">
      <button class="product-card-open" type="button" data-details="${escapeHtml(product.id)}" aria-label="View details for ${escapeHtml(product.name)}">
        <span class="product-visual">
          ${product.imageUrl ? `<img src="${escapeHtml(product.imageUrl)}" alt="" loading="lazy">` : `<span class="product-placeholder" aria-label="Owner photo has not been added"><span class="placeholder-label">PHOTO TO BE ADDED</span>${iconSvg("image", "placeholder-icon")}</span>`}
        </span>
        <span class="product-info">
          <span class="product-meta"><span>${escapeHtml(product.category)}</span><span>REFERENCE DESIGN</span></span>
          <span class="product-title">${escapeHtml(product.name)}</span>
          <span class="product-description">${escapeHtml(product.description || "Ask us about this design and current options.")}</span>
          <span class="product-view-hint">View design details <span aria-hidden="true">↗</span></span>
        </span>
      </button>
      <div class="product-card-footer">
        <button class="save-design" type="button" data-save="${escapeHtml(product.id)}" aria-pressed="${String(saved)}" aria-label="${saved ? "Remove saved design" : "Save design"}">${iconSvg("heart")}<span>${saved ? "Saved" : "Save"}</span></button>
      </div>
    </article>`;
  }).join("") : `<div class="empty-state">${empty}</div>`;
  const productGrid = $("#product-grid");
  $$("[data-save]", productGrid).forEach(button => button.addEventListener("click", () => saveDesign(button.dataset.save)));
  $$("[data-details]", productGrid).forEach(button => button.addEventListener("click", () => openDesignDetails(button.dataset.details)));
}
function renderServices() {
  const iconMap = {gem:"gem",layers:"layers",wrench:"tool","package-check":"package",star:"star",sparkle:"sparkles",default:"sparkles"};
  $("#service-grid").innerHTML = state.services.length ? state.services.map((service, index) => `
    <article class="service-card"><span class="service-number">0${index + 1} / SERVICE</span><div class="service-icon" aria-hidden="true">${iconSvg(iconMap[service.icon] || iconMap.default)}</div><h3>${escapeHtml(service.title)}</h3><p>${escapeHtml(service.description)}</p></article>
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
  const files = $("#feedback-files")?.files || [];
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
function submitPublicGoldEstimate(event) {
  event.preventDefault();
  const result = $("#public-gold-result");
  try {
    const calculation = window.SriHashGoldMath.calculateEstimate({
      weight: $("#public-gold-weight").value,
      touch: $("#public-gold-touch").value === "custom" ? $("#public-custom-touch").value : $("#public-gold-touch").value,
      rate: $("#public-gold-rate").value,
      makingPerGram: $("#public-making-charge").value,
      wastagePercent: $("#public-wastage").value
    });
    const currency = value => new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR",maximumFractionDigits:2}).format(value);
    $("#public-estimated-total").textContent = currency(calculation.estimatedTotal);
    $("#public-fine-content").textContent = calculation.fineGoldContent.toFixed(3) + " g";
    $("#public-base-value").textContent = currency(calculation.baseGoldValue);
    $("#public-wastage-value").textContent = currency(calculation.wastageValue);
    $("#public-making-value").textContent = currency(calculation.makingValue);
    $("#public-total-value").textContent = currency(calculation.estimatedTotal);
    const published = Boolean(state.profile?.publicGoldEstimatorEnabled && Number(state.profile.goldRate24k999) > 0);
    $("#public-gold-rate-updated").textContent = published
      ? "Reference rate published by SRI HASH. Last updated: " + (state.profile.goldRateUpdatedAt || "not recorded") + ". This is not a confirmed sale price."
      : "You entered the reference rate. It has not been independently verified by SRI HASH.";
    result.classList.add("calculated");
  } catch (error) {
    $("#public-estimated-total").textContent = "Check the inputs";
    $("#public-gold-rate-updated").textContent = error.message;
    result.classList.remove("calculated");
  }
}
const CUSTOMER_ROUTE_VIEWS = {
  home: [".hero", ".intro-strip"],
  designs: ["#collection", "#gallery"],
  gold: ["#gold-estimator", "#gold-quality"],
  services: ["#services"],
  booking: ["#booking"],
  brand: ["#brand-promotion", "#about"],
  feedback: ["#feedback"],
  visit: ["#google-reviews", "#visit"]
};
const CUSTOMER_ROUTE_ALIASES = {
  home: "home",
  collection: "designs",
  gallery: "designs",
  "gold-estimator": "gold",
  "gold-quality": "gold",
  services: "services",
  booking: "booking",
  "brand-promotion": "brand",
  about: "brand",
  feedback: "feedback",
  "google-reviews": "visit",
  visit: "visit"
};
let activeCustomerRoute = "home";
function routeForCustomerHash(value) {
  const raw = String(value || "").replace(/^#/, "").replace(/^[/]+/, "");
  return CUSTOMER_ROUTE_ALIASES[raw] || (CUSTOMER_ROUTE_VIEWS[raw] ? raw : null);
}
function customerRouteFromLocation() {
  return routeForCustomerHash(location.hash) || "home";
}
function navigateCustomer(page, options = {}) {
  const route = CUSTOMER_ROUTE_VIEWS[page] ? page : "home";
  const canonicalHash = "#/" + route;
  if (location.hash !== canonicalHash) {
    if (options.updateHistory === false || options.replace) history.replaceState({ customerPage: route }, "", canonicalHash);
    else history.pushState({ customerPage: route }, "", canonicalHash);
  }
  activeCustomerRoute = route;
  const main = $("#home");
  const visible = new Set(CUSTOMER_ROUTE_VIEWS[route].map(selector => $(selector, main)).filter(Boolean));
  [...main.children].forEach(child => { child.hidden = !visible.has(child); });
  document.body.dataset.customerPage = route;
  $$('a[href^="#"]').forEach(link => {
    const targetRoute = routeForCustomerHash(link.getAttribute("href"));
    if (targetRoute === route) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  });
  const nav = $("#main-nav"), toggle = $("#menu-toggle");
  nav?.classList.remove("open");
  toggle?.setAttribute("aria-expanded", "false");
  toggle?.setAttribute("aria-label", "Open menu");
  document.documentElement.style.scrollBehavior = "auto";
  window.scrollTo(0, 0);
  requestAnimationFrame(() => document.documentElement.style.removeProperty("scroll-behavior"));
  if (visitorKey) track("page_view", "/" + route);
}
function setupCustomerRouting() {
  document.addEventListener("click", event => {
    const target = event.target;
    const link = target?.closest?.('a[href^="#"]');
    if (!link) return;
    const route = routeForCustomerHash(link.getAttribute("href"));
    if (!route) return;
    event.preventDefault();
    navigateCustomer(route);
  }, true);
  window.addEventListener("popstate", () => {
    const route = customerRouteFromLocation();
    if (route !== activeCustomerRoute) navigateCustomer(route, { updateHistory: false });
  });
  window.addEventListener("hashchange", () => {
    const route = customerRouteFromLocation();
    if (route !== activeCustomerRoute) navigateCustomer(route, { updateHistory: false });
  });
  navigateCustomer(customerRouteFromLocation(), { replace: true });
}
function setupNavigation() {
  const savedTheme = localStorage.getItem("sri-hash-public-theme") || "light";
  document.documentElement.dataset.theme = savedTheme;
  $("#public-theme-toggle")?.addEventListener("click", () => {
    const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    localStorage.setItem("sri-hash-public-theme", next);
  });
  const toggle = $("#menu-toggle"), nav = $("#main-nav");
  toggle?.addEventListener("click", () => {
    const open = nav.classList.toggle("open");
    toggle.setAttribute("aria-expanded", String(open));
    toggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
  });
  $$("a", nav).forEach(link => link.addEventListener("click", () => {
    nav.classList.remove("open");
    toggle?.setAttribute("aria-expanded", "false");
  }));
}
async function init() {
  $("#copyright-year").textContent = new Date().getFullYear();
  setupAnalyticsConsent();
  setupNavigation();
  setupCustomerRouting();
  setMinBookingDate();
  $("#public-gold-form")?.addEventListener("submit", submitPublicGoldEstimate);
  $("#public-gold-touch")?.addEventListener("change", () => { const custom=$("#public-custom-touch-wrap"); if(custom) custom.style.display=$("#public-gold-touch").value==="custom"?"grid":"none"; });
  ["#public-gold-weight","#public-gold-touch","#public-custom-touch","#public-gold-rate","#public-making-charge","#public-wastage"].forEach(selector => {
    $(selector)?.addEventListener("input", () => {
      if ($("#public-gold-result")?.classList.contains("calculated")) {
        const form = $("#public-gold-form");
        if (form) submitPublicGoldEstimate({ preventDefault() {} });
      }
    });
  });
  $("#catalog-search").addEventListener("input", event => {
    state.search = event.target.value.trim();
    renderProducts();
  });
  $("#saved-filter")?.addEventListener("click", () => {
    state.showSaved = !state.showSaved;
    updateSavedFilter();
    renderProducts();
  });
  $("#design-dialog-close")?.addEventListener("click", () => $("#design-dialog")?.close());
  $("#design-dialog")?.addEventListener("click", event => {
    if (event.target === $("#design-dialog")) $("#design-dialog").close();
  });
  $("#booking-form").addEventListener("submit", submitBooking);
  $("#feedback-form").addEventListener("submit", submitFeedback);
  updateSavedFilter();
  track("page_view", "/" + activeCustomerRoute);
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
