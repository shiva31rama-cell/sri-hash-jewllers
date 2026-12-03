const $ = (selector, root=document) => root.querySelector(selector);
const $$ = (selector, root=document) => [...root.querySelectorAll(selector)];
const fallbackSettings = {
  brandName:"SRI HASH Jewellers",tagline:"Crafted around your choice",
  description:"Explore jewellery ideas, ask questions and discuss what you are looking for directly with our team.",
  phone:"8309535451",alternatePhone:"8500004309",email:"srihash9801@gmail.com",
  serviceArea:"Bhimavaram, Andhra Pradesh",mapQuery:"Bhimavaram, Andhra Pradesh",
  openingHours:"Daily, 8:00 AM – 9:00 PM",heroTitle:"Jewellery that feels like yours.",
  heroDescription:"Thoughtful guidance, personal choices, and a simpler way to discuss the jewellery you have in mind."
};
let state = {settings:fallbackSettings,products:[],services:[],locations:[],feedback:[],category:"All"};
const viewedProducts = new Set();

function escapeHtml(value="") {
  return String(value).replace(/[&<>"']/g, char => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char]));
}
function safeExternalUrl(value) {
  try { const url=new URL(value); return ["http:","https:"].includes(url.protocol) ? url.href : ""; } catch { return ""; }
}
function phoneDigits(value) { return String(value||"").replace(/\D/g,""); }
function showToast(message) {
  const toast=$("#toast"); if(!toast) return;
  toast.textContent=message; toast.classList.add("show");
  clearTimeout(showToast.timer); showToast.timer=setTimeout(()=>toast.classList.remove("show"),2800);
}
async function postTrack(event,target="") {
  let visitorId="";
  try {
    if(localStorage.getItem("shj_analytics_consent")!=="yes") return;
    visitorId=localStorage.getItem("shj_visitor_id")||crypto.randomUUID();
    localStorage.setItem("shj_visitor_id",visitorId);
  } catch { return; }
  try { await fetch("/api/track",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({event,target,visitorId})}); } catch {}
}
function setText(selector,value) { const el=$(selector); if(el && value) el.textContent=value; }
function applySettings(settings) {
  const s={...fallbackSettings,...settings}; state.settings=s;
  document.title=`${s.brandName} — ${s.tagline || "Jewellery that feels like yours"}`;
  setText("#brandName",s.brandName.replace(/\s*Jewellers?$/i,"").toUpperCase());
  setText("#topArea",s.serviceArea || "Personal jewellery service");
  setText("#topHours",s.openingHours || "Contact us for details");
  setText("#heroTitle",s.heroTitle || "Jewellery that feels like yours.");
  setText("#heroDescription",s.heroDescription || s.description);
  setText("#heroArea",s.serviceArea ? `Serving ${s.serviceArea}` : "Personal service, thoughtfully delivered");
  setText("#businessDescription",s.description);
  setText("#contactArea",s.shopAddress || s.serviceArea);
  setText("#contactHours",s.openingHours);
  setText("#footerTagline",s.tagline || "Jewellery that feels like yours.");
  const publicRate=$("#publicGoldRate");
  if(publicRate && s.publicGoldEstimatorEnabled && Number(s.goldRate24k999)>0) {publicRate.value=String(s.goldRate24k999);$("#publicRateNote").textContent="Reference 24K (999) rate published by SRI HASH. Last updated: "+(s.goldRateUpdatedAt||"date not provided")+". Verify the rate before making a purchase.";}
  setText("#year",String(new Date().getFullYear()));
  const alternatePhone=phoneDigits(s.alternatePhone);
  const alternateWrap=$("#alternatePhoneWrap");
  if(alternateWrap && alternatePhone){alternateWrap.hidden=false;const alt=$("#alternatePhoneLink");alt.href="tel:"+(s.alternatePhone.startsWith("+")?alternatePhone:"91"+alternatePhone);alt.textContent=s.alternatePhone.startsWith("+")?s.alternatePhone:"+91 "+s.alternatePhone;}
  const phone=phoneDigits(s.phone);
  if(phone) {
    const formatted = s.phone.startsWith("+") ? s.phone : "+91 " + s.phone;
    const link=$("#contactPhone"); link.href="tel:"+ (s.phone.startsWith("+")?phone:"91"+phone); link.textContent=formatted;
    $("#floatingWhatsApp").href="https://wa.me/"+(phone.length===10?"91":"")+phone;
  }
  if(s.email) { const email=$("#contactEmail"); email.href="mailto:"+s.email; email.textContent=s.email; }
  if(s.announcement) { const a=$("#announcement"); a.hidden=false; a.textContent=s.announcement; }
  const review=safeExternalUrl(s.googleReviewUrl);
  if(review) { const link=$("#googleReviewLink"); link.href=review; link.hidden=false; link.addEventListener("click",()=>postTrack("google_review_click")); }
  const mapQuery=s.mapQuery || s.shopAddress || s.serviceArea;
  const directions=$("#directionsLink");
  if(mapQuery) directions.href="https://www.google.com/maps/search/?api=1&query="+encodeURIComponent(mapQuery);
  const map=$("#mapWrap");
  if(mapQuery) {
    const src="https://maps.google.com/maps?q="+encodeURIComponent(mapQuery)+"&output=embed";
    map.innerHTML=`<iframe title="Map showing ${escapeHtml(mapQuery)}" src="${src}" loading="lazy" referrerpolicy="no-referrer-when-downgrade" allowfullscreen></iframe>`;
  } else { map.innerHTML='<div class="map-placeholder">The business location will be added here by the owner.</div>'; }
  const socials=[["Instagram",s.instagramUrl],["Facebook",s.facebookUrl],["YouTube",s.youtubeUrl]].filter(item=>safeExternalUrl(item[1]));
  $("#socialLinks").innerHTML=socials.map(([label,url])=>`<a href="${safeExternalUrl(url)}" target="_blank" rel="noopener noreferrer">${label} ↗</a>`).join("");
  const legal=$("#legalDetails");
  if(s.registeredBusinessName || s.gstin || s.postalCode) {
    legal.hidden=false;
    legal.innerHTML=[s.registeredBusinessName?'<strong>Registered business name:</strong> '+escapeHtml(s.registeredBusinessName):"",s.gstin?'<strong>GSTIN:</strong> '+escapeHtml(s.gstin):"",s.postalCode?'<strong>Postal PIN:</strong> '+escapeHtml(s.postalCode):""].filter(Boolean).join(" &nbsp;·&nbsp; ");
  }
}
function productVisual(product) {
  const src=safeExternalUrl(product.imageUrl) || (String(product.imageUrl||"").startsWith("/")?product.imageUrl:"");
  if(src && product.mediaType==="video") return `<video src="${escapeHtml(src)}" controls muted playsinline preload="none"></video>`;
  if(src) return `<img src="${escapeHtml(src)}" alt="${escapeHtml(product.name)}" loading="lazy">`;
  return '<div class="product-placeholder"><div class="placeholder-ring">S</div></div>';
}
function renderFilters() {
  const categories=["All",...new Set(state.products.map(p=>p.category).filter(Boolean))];
  $("#catalogFilters").innerHTML=categories.map(c=>`<button type="button" class="filter-chip ${state.category===c?"active":""}" data-category="${escapeHtml(c)}">${escapeHtml(c)}</button>`).join("");
  $$("#catalogFilters [data-category]").forEach(button=>button.addEventListener("click",()=>{
    state.category=button.dataset.category; renderFilters(); renderProducts(); postTrack("catalogue_filter",state.category);
  }));
}
function renderProducts() {
  const products=state.products.filter(p=>p.status!=="archived" && (state.category==="All"||p.category===state.category));
  const grid=$("#productGrid");
  if(!products.length) {
    grid.innerHTML='<div class="loading-card">Our catalogue is being prepared. Please contact us to discuss your jewellery requirement, or check back soon.</div>';
    return;
  }
  grid.innerHTML=products.map((p,index)=>`<article class="product-card">
    <div class="product-media">${productVisual(p)}<span class="product-meta">${escapeHtml(p.category||"Design")}</span></div>
    <div class="product-info"><span class="product-category">DESIGN ${String(index+1).padStart(2,"0")}</span><h3>${escapeHtml(p.name)}</h3><p>${escapeHtml(p.description || "Ask our team about this design.")}</p>
    <div class="product-footer"><span class="product-label">${escapeHtml(p.priceLabel || "Details on enquiry")}</span><button type="button" class="product-enquire" data-enquire="${escapeHtml(p.id)}">ENQUIRE <span>↗</span></button></div></div></article>`).join("");
  if ("IntersectionObserver" in window) {
    const observer = new IntersectionObserver(entries=>entries.forEach(entry=>{
      if(entry.isIntersecting){const productId=entry.target.dataset.productView;if(productId&&!viewedProducts.has(productId)){viewedProducts.add(productId);postTrack("product_view",productId);}observer.unobserve(entry.target);}
    }),{threshold:0.35});
    $("#productGrid [data-product-view]").forEach(card=>{if(!viewedProducts.has(card.dataset.productView))observer.observe(card);});
  } else {
    $("#productGrid [data-product-view]").forEach(card=>{const productId=card.dataset.productView;if(!viewedProducts.has(productId)){viewedProducts.add(productId);postTrack("product_view",productId);}});
  }
  $("#productGrid [data-enquire]").forEach(button=>button.addEventListener("click",()=>{
    const product=products.find(p=>p.id===button.dataset.enquire);
    const phone=phoneDigits(state.settings.phone || fallbackSettings.phone);
    const message=`Hello ${state.settings.brandName}. I would like to enquire about ${product.name} (${product.category}). Please share the available options and specifications.`;
    window.open("https://wa.me/"+(phone.length===10?"91":"")+phone+"?text="+encodeURIComponent(message),"_blank","noopener,noreferrer");
    postTrack("whatsapp_click",product.id);
  }));
}
function renderServices() {
  const grid=$("#serviceGrid");
  const services=state.services.filter(s=>s.status!=="archived");
  if(!services.length) { grid.innerHTML='<div class="service-empty">Service information will be updated here by the SRI HASH team. Contact us to discuss your requirement.</div>'; }
  else grid.innerHTML=services.map((service,index)=>`<article class="service-card"><span class="service-index">0${index+1} / SERVICE</span><h3>${escapeHtml(service.name)}</h3><p>${escapeHtml(service.description)}</p></article>`).join("");
  const select=$("#bookingService");
  select.innerHTML='<option value="">Choose a service</option>'+services.map(s=>`<option value="${escapeHtml(s.id)}" data-name="${escapeHtml(s.name)}">${escapeHtml(s.name)}</option>`).join("")+'<option value="general">General enquiry / consultation</option>';
}
function renderLocations() {
  const grid=$("#locationGrid");
  const locations=(state.locations||[]).filter(location=>location.status!=="archived");
  if(!grid)return;
  grid.hidden=!locations.length;
  if(!locations.length){grid.innerHTML="";return;}
  grid.innerHTML=locations.map(location=>{
    const mapUrl=safeExternalUrl(location.mapUrl) || (location.address ? "https://www.google.com/maps/search/?api=1&query="+encodeURIComponent(location.address) : "");
    return `<article class="location-card"><span class="product-category">SRI HASH · LOCATION</span><h3>${escapeHtml(location.label)}</h3>${location.address?`<p>${escapeHtml(location.address)}</p>`:""}${location.hours?`<small>${escapeHtml(location.hours)}</small>`:""}<div>${location.phone?`<a href="tel:${escapeHtml(phoneDigits(location.phone))}">Call location ↗</a>`:""}${mapUrl?`<a href="${escapeHtml(mapUrl)}" target="_blank" rel="noopener">Directions ↗</a>`:""}</div></article>`;
  }).join("");
}
function renderFeedback() {
  const wall=$("#feedbackWall"), items=state.feedback||[];
  if(!items.length) { wall.hidden=true; return; }
  wall.hidden=false;
  wall.innerHTML=items.map(item=>`<article class="feedback-quote"><div class="stars">${"★".repeat(Number(item.rating)||0)}${"☆".repeat(5-(Number(item.rating)||0))}</div><p>“${escapeHtml(item.message)}”</p>${item.media_url?`<img src="${escapeHtml(item.media_url)}" alt="Customer-shared feedback image" loading="lazy" style="max-width:100%;max-height:180px;object-fit:cover">`:""}<small>${escapeHtml(item.customer_name||"Customer")} · Shared feedback</small></article>`).join("");
}
async function loadPublicData() {
  try {
    const response=await fetch("/api/public",{headers:{"accept":"application/json"}});
    if(!response.ok) throw new Error("Data service unavailable");
    const data=await response.json();
    applySettings(data.settings||fallbackSettings);
    state.products=data.products||[]; state.services=data.services||[]; state.locations=data.locations||[]; state.feedback=data.feedback||[];
  } catch(error) {
    applySettings(fallbackSettings);
    showToast("Live business information is not connected yet.");
  }
  renderFilters(); renderProducts(); renderServices(); renderLocations(); renderFeedback();
}
function localToday() {
  const now=new Date(); const local=new Date(now.getTime()-now.getTimezoneOffset()*60000);
  return local.toISOString().slice(0,10);
}
async function handleBooking(event) {
  event.preventDefault();
  const form=event.currentTarget, button=$("button[type=submit]",form), message=$("#bookingMessage");
  const data=Object.fromEntries(new FormData(form).entries());
  const selected=$("#bookingService").selectedOptions[0];
  data.serviceName=selected?.dataset.name || (data.serviceId==="general"?"General enquiry / consultation":"");
  button.disabled=true; button.textContent="Sending request…"; message.textContent="";
  postTrack("booking_start",data.serviceId);
  try {
    const response=await fetch("/api/booking",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(data)});
    const result=await response.json();
    if(!response.ok) throw new Error(result.error||"Could not send your request.");
    message.className="form-message";
    message.textContent=`Request received. Your reference is ${result.bookingCode}. Our team will contact you to confirm availability.`;
    form.reset(); $("#bookingDate").min=localToday();
    showToast("Appointment request sent.");
  } catch(error) {
    message.className="form-message error"; message.textContent=error.message;
  } finally { button.disabled=false; button.innerHTML='Send appointment request <span>↗</span>'; }
}
async function handleFeedback(event) {
  event.preventDefault();
  const form=event.currentTarget, button=$("button[type=submit]",form), message=$("#feedbackMessage");
  const data=new FormData(form); button.disabled=true; button.textContent="Submitting…"; message.textContent="";
  try {
    const response=await fetch("/api/feedback",{method:"POST",body:data});
    const result=await response.json();
    if(!response.ok) throw new Error(result.error||"Could not submit feedback.");
    message.className="form-message"; message.textContent=result.message||"Thank you for your feedback.";
    form.reset(); showToast("Feedback sent for review.");
  } catch(error) { message.className="form-message error"; message.textContent=error.message; }
  finally { button.disabled=false; button.innerHTML='Submit feedback <span>↗</span>'; }
}
function calculatePublicGold(event) {
  event?.preventDefault();
  const result=$("#publicGoldResult");
  try {
    const calculation=window.GoldMath.calculateEstimate({
      weight:$("#publicGoldWeight").value,
      touch:$("#publicGoldTouch").value,
      rate:$("#publicGoldRate").value,
      makingPerGram:$("#publicMakingPerGram").value,
      wastagePercent:$("#publicWastage").value,
      gstRegistered:Boolean(state.settings.gstRegistered)
    });
    const rupees=value=>new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR",maximumFractionDigits:2}).format(value);
    $("#publicEstimateTotal").textContent=rupees(calculation.total);
    $("#publicFineContent").textContent=calculation.fineGoldContent.toFixed(3)+" g";
    $("#publicBaseValue").textContent=rupees(calculation.baseGoldValue);
    $("#publicWastageValue").textContent=rupees(calculation.wastageValue);
    $("#publicMakingValue").textContent=rupees(calculation.makingValue);
    $("#publicGstRow").hidden=!calculation.gstRate;
    $("#publicGstValue").textContent=rupees(calculation.gstAmount);
    $("#publicTotalValue").textContent=rupees(calculation.total);
    $("#publicRateUpdated").textContent=state.settings.publicGoldEstimatorEnabled?"Reference rate published by SRI HASH. Last update: "+(state.settings.goldRateUpdatedAt||"not recorded")+".":"You entered the reference rate; it has not been independently verified by SRI HASH.";
    result.classList.add("calculated");
    postTrack("gold_estimate");
  } catch(error) {
    $("#publicEstimateTotal").textContent="Check inputs";
    $("#publicRateUpdated").textContent=error.message;
    result.classList.remove("calculated");
  }
}
function initAnalyticsConsent() {
  const banner=$("#analyticsConsent");
  const preference=(()=>{try{return localStorage.getItem("shj_analytics_consent");}catch{return "no-storage";}})();
  banner.hidden=preference==="yes"||preference==="no";
  $("#acceptAnalytics").addEventListener("click",()=>{
    try{localStorage.setItem("shj_analytics_consent","yes");localStorage.setItem("shj_visitor_id",crypto.randomUUID());}catch{}
    banner.hidden=true;postTrack("visitor_consent",location.pathname);showToast("Anonymous browser counting enabled.");
  });
  $("#declineAnalytics").addEventListener("click",()=>{
    try{localStorage.setItem("shj_analytics_consent","no");localStorage.removeItem("shj_visitor_id");}catch{}
    banner.hidden=true;showToast("Optional analytics declined.");
  });
  $("#changeAnalyticsConsent").addEventListener("click",()=>{
    try{localStorage.removeItem("shj_analytics_consent");localStorage.removeItem("shj_visitor_id");}catch{}
    banner.hidden=false;banner.scrollIntoView({behavior:"smooth",block:"end"});
  });
}
function initInteractions() {
  initAnalyticsConsent();
  const menu=$("#menuToggle"), nav=$("#mainNav");
  menu.addEventListener("click",()=>{const open=nav.classList.toggle("open");menu.setAttribute("aria-expanded",String(open));});
  $$("#mainNav a").forEach(link=>link.addEventListener("click",()=>{nav.classList.remove("open");menu.setAttribute("aria-expanded","false");}));
  $("#bookingForm").addEventListener("submit",handleBooking);
  $("#publicGoldForm").addEventListener("submit",calculatePublicGold);
  ["#publicGoldWeight","#publicGoldTouch","#publicGoldRate","#publicMakingPerGram","#publicWastage"].forEach(selector=>$(selector).addEventListener("input",()=>calculatePublicGold()));
  $("#bookingDate").min=localToday();
  $("#feedbackForm").addEventListener("submit",handleFeedback);
  $("#openFeedback").addEventListener("click",()=>{$("#feedbackPanel").hidden=false;$("#feedbackPanel").scrollIntoView({behavior:"smooth",block:"start"});});
  $("#closeFeedback").addEventListener("click",()=>{$("#feedbackPanel").hidden=true;});
  $("#bookingForm").addEventListener("submit",()=>postTrack("booking_start"));
  $("#floatingWhatsApp").addEventListener("click",()=>postTrack("whatsapp_click","floating"));
  $("#directionsLink").addEventListener("click",()=>postTrack("map_click"));
}
initInteractions();
loadPublicData();
postTrack("page_view",location.pathname);
