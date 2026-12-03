const $ = (selector,root=document)=>root.querySelector(selector);
const $$ = (selector,root=document)=>[...root.querySelectorAll(selector)];
let data={settings:{},products:[],services:[],locations:[],bookings:[],feedback:[]};
let currentTab="overview";
let googleReviewsLoaded=false;
function esc(value=""){return String(value).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
function toast(message){const el=$("#adminToast");el.textContent=message;el.classList.add("show");clearTimeout(toast.timer);toast.timer=setTimeout(()=>el.classList.remove("show"),2600);}
async function api(path,options={}) {
  const response=await fetch("/api/"+path,{credentials:"same-origin",...options,headers:{...(options.body instanceof FormData?{}:{"content-type":"application/json"}),...(options.headers||{})}});
  const result=await response.json().catch(()=>({error:"Unexpected server response."}));
  if(!response.ok) throw new Error(result.error||"Request failed.");
  return result;
}
function setTab(tab) {
  currentTab=tab;
  $$(".tab-panel").forEach(panel=>panel.classList.toggle("active",panel.id==="tab-"+tab));
  $$(".side-link").forEach(button=>button.classList.toggle("active",button.dataset.tab===tab));
  $("#pageTitle").textContent=tab==="analytics"?"Reports":tab==="settings"?"Business settings":tab==="feedback"?"Feedback & reviews":tab.charAt(0).toUpperCase()+tab.slice(1);
  $("#sidebar").classList.remove("open");
  if(tab==="feedback" && !googleReviewsLoaded) loadGoogleReviews();
  if(tab==="gold") {loadGoldBills();updateGoldTaxControls();updatePublishedRateSummary();calculateAdminGold();}
}
function formDataObject(form){return Object.fromEntries(new FormData(form).entries());}
function csvDownload(name,rows) {
  const quote=v=>'"'+String(v??"").replace(/"/g,'""')+'"';
  const csv=rows.map(row=>row.map(quote).join(",")).join("\r\n");
  const blob=new Blob(["\uFEFF"+csv],{type:"text/csv;charset=utf-8"});
  const url=URL.createObjectURL(blob); const a=document.createElement("a");a.href=url;a.download=name;a.click();URL.revokeObjectURL(url);
}
function formatDate(value){if(!value)return "—";const d=new Date(value.includes("T")?value:value+"T00:00:00");return Number.isNaN(d.getTime())?value:d.toLocaleDateString("en-IN",{day:"2-digit",month:"short",year:"numeric"});}
function safePhone(value){return String(value||"").replace(/\D/g,"");}
async function loadData() {
  const result=await api("admin/data");
  data=result;
  renderOverview();renderProducts();renderServices();renderLocations();renderBookings();renderFeedback();populateSettings();
  $("#bookingBadge").style.display=data.bookings.some(b=>b.status==="pending")?"block":"none";
  $("#feedbackBadge").style.display=data.feedback.some(f=>f.status==="pending")?"block":"none";
}
function renderOverview() {
  api("admin/overview").then(summary=>{
    $("#statGrid").innerHTML=[
      ["Website page views",summary.pageViews,"Aggregate page views"],
      ["Unique browsers",summary.uniqueBrowsers,"Opt-in estimate, not people"],
      ["Catalogue items",summary.products,"All saved catalogue entries"],
      ["Booking requests",summary.bookings,"All submitted requests"],
      ["Awaiting attention",summary.openBookings+summary.pendingFeedback,"Open bookings + feedback"]
    ].map(([title,value,note])=>`<article class="stat-card"><span>${esc(title)}</span><strong>${Number(value)||0}</strong><small>${esc(note)}</small></article>`).join("");
    $("#recentBookings").innerHTML=summary.recentBookings.length?summary.recentBookings.map(b=>`<div class="list-row"><div><strong>${esc(b.customer_name)} · ${esc(b.service_name)}</strong><small>${esc(b.booking_code)} · ${formatDate(b.preferred_date)}</small></div><span class="status-pill ${esc(b.status)}">${esc(b.status.replaceAll("_"," "))}</span></div>`).join(""):'<div class="empty-state">No booking requests yet.</div>';
    const names=new Map(data.products.map(p=>[p.id,p.name]));
    $("#topProducts").innerHTML=summary.topProducts.length?summary.topProducts.map(p=>`<div class="list-row"><div><strong>${esc(names.get(p.product_id)||"Removed catalogue item")}</strong><small>Product detail views</small></div><span class="row-value">${Number(p.views)||0} views</span></div>`).join(""):'<div class="empty-state">Product views will appear after customers visit catalogue items.</div>';
  }).catch(()=>$("#statGrid").innerHTML='<div class="empty-state">Could not load overview metrics.</div>');
}
function openEditor(id){const panel=$("#"+id);panel.hidden=false;panel.scrollIntoView({behavior:"smooth",block:"start"});}
function closeEditor(id){$("#"+id).hidden=true;}
function resetForm(form){form.reset();$("input[name=id]",form).value="";}
function renderProducts() {
  const q=($("#productSearch")?.value||"").toLowerCase(), status=$("#productStatusFilter")?.value||"all";
  const items=data.products.filter(p=>(status==="all"||p.status===status)&&[p.name,p.category,p.description].join(" ").toLowerCase().includes(q));
  $("#productTable").innerHTML=items.length?`<table class="data-table"><thead><tr><th>Catalogue item</th><th>Category</th><th>Status</th><th>Updated</th><th>Actions</th></tr></thead><tbody>${items.map(p=>`<tr><td><div class="item-cell">${p.image_url?'<img class="item-thumb" src="'+esc(p.image_url)+'" alt="">':'<span class="item-thumb">◇</span>'}<div><strong>${esc(p.name)}</strong><small>${esc(p.price_label||"Details on enquiry")}</small></div></div></td><td>${esc(p.category)}</td><td><span class="status-pill ${esc(p.status)}">${esc(p.status)}</span></td><td>${formatDate(p.updated_at)}</td><td><div class="row-actions"><button class="text-action" data-edit-product="${esc(p.id)}">Edit</button><button class="text-action danger" data-delete-product="${esc(p.id)}">Delete</button></div></td></tr>`).join("")}</tbody></table>`:'<div class="empty-state">No matching catalogue items. Add your first real product or design above.</div>';
  $$("[data-edit-product]").forEach(btn=>btn.addEventListener("click",()=>editProduct(btn.dataset.editProduct)));
  $$("[data-delete-product]").forEach(btn=>btn.addEventListener("click",()=>deleteRecord("products",btn.dataset.deleteProduct,"this catalogue item")));
}
function editProduct(id) {
  const item=data.products.find(p=>p.id===id);if(!item)return;
  const form=$("#productForm");resetForm(form);
  Object.entries({id:item.id,name:item.name,category:item.category,description:item.description,image_url:item.image_url,media_type:item.media_type,price_label:item.price_label,status:item.status,sort_order:item.sort_order}).forEach(([key,value])=>{const field=form.elements.namedItem(key);if(field)field.value=value??"";});
  $("#productEditorTitle").textContent="Edit catalogue item";$("#productFormFeedback").textContent="";openEditor("productEditor");
}
async function deleteRecord(resource,id,label) {
  if(!confirm("Delete "+label+"? This cannot be undone."))return;
  try{await api("admin/"+resource+"/"+encodeURIComponent(id),{method:"DELETE"});await loadData();toast("Deleted successfully.");}
  catch(e){toast(e.message);}
}
async function uploadProductMedia(file) {
  const form=new FormData();form.append("file",file);form.append("folder","catalogue");
  return api("admin/media",{method:"POST",body:form});
}
async function saveProduct(event) {
  event.preventDefault();const form=event.currentTarget,feedback=$("#productFormFeedback"),button=$("button[type=submit]",form);
  button.disabled=true;feedback.textContent="Saving…";
  try {
    const item=formDataObject(form);delete item.id;
    const file=$("#productMedia").files[0];
    if(file){const uploaded=await uploadProductMedia(file);item.image_url=uploaded.url;item.media_type=uploaded.mediaType;}
    const idValue=form.elements.id.value;
    await api("admin/products"+(idValue?"/"+encodeURIComponent(idValue):""),{method:idValue?"PUT":"POST",body:JSON.stringify(item)});
    await loadData();resetForm(form);$("#productMedia").value="";closeEditor("productEditor");toast("Catalogue item saved.");
  }catch(e){feedback.textContent=e.message;feedback.style.color="#a13c3c";}
  finally{button.disabled=false;}
}
function renderSimpleList(resource,items) {
  const mount=$(resource==="services"?"#serviceList":"#locationList");
  if(!items.length){mount.innerHTML='<div class="empty-state">Nothing added yet. Use the button above to create the first entry.</div>';return;}
  mount.innerHTML=items.map(item=>{
    const title=item.name||item.label, detail=item.description||item.address||item.hours||"";
    return `<div class="management-item"><div><strong>${esc(title)}</strong><p>${esc(detail)}</p><small>${esc(item.status)}</small></div><div class="management-actions"><span class="status-pill ${esc(item.status)}">${esc(item.status)}</span><button class="text-action" data-edit-${resource}="${esc(item.id)}">Edit</button><button class="text-action danger" data-delete-${resource}="${esc(item.id)}">Delete</button></div></div>`;
  }).join("");
  $$("[data-edit-"+resource+"]").forEach(btn=>btn.addEventListener("click",()=>editSimple(resource,btn.dataset["edit"+resource.charAt(0).toUpperCase()+resource.slice(1)])));
  $$("[data-delete-"+resource+"]").forEach(btn=>btn.addEventListener("click",()=>deleteRecord(resource,btn.dataset["delete"+resource.charAt(0).toUpperCase()+resource.slice(1)],"this entry")));
}
function renderServices(){renderSimpleList("services",data.services);}
function renderLocations(){renderSimpleList("locations",data.locations);}
function editSimple(resource,id) {
  const item=data[resource].find(x=>x.id===id);if(!item)return;
  const form=$("#"+(resource==="services"?"serviceForm":"locationForm"));resetForm(form);
  Object.entries(item).forEach(([key,value])=>{const field=form.elements.namedItem(key);if(field)field.value=value??"";});
  $("#"+(resource==="services"?"serviceEditorTitle":"locationEditorTitle")).textContent="Edit "+(resource==="services"?"service":"location");
  openEditor(resource==="services"?"serviceEditor":"locationEditor");
}
async function saveSimple(resource,event) {
  event.preventDefault();const form=event.currentTarget,feedback=$("#"+(resource==="services"?"serviceFormFeedback":"locationFormFeedback"));
  const item=formDataObject(form),idValue=item.id;delete item.id;
  try{await api("admin/"+resource+(idValue?"/"+encodeURIComponent(idValue):""),{method:idValue?"PUT":"POST",body:JSON.stringify(item)});await loadData();resetForm(form);closeEditor(resource==="services"?"serviceEditor":"locationEditor");toast("Saved successfully.");}
  catch(e){feedback.textContent=e.message;}
}
function renderBookings() {
  const q=($("#bookingSearch")?.value||"").toLowerCase(),status=$("#bookingStatusFilter")?.value||"all";
  const items=data.bookings.filter(b=>(status==="all"||b.status===status)&&[b.booking_code,b.customer_name,b.phone,b.service_name].join(" ").toLowerCase().includes(q));
  $("#bookingList").innerHTML=items.length?items.map(b=>`<article class="booking-card">
    <div class="booking-card-head"><div><strong>${esc(b.customer_name)} · ${esc(b.booking_code)}</strong><small>Received ${formatDate(b.created_at)}</small></div><span class="status-pill ${esc(b.status)}">${esc(b.status.replaceAll("_"," "))}</span></div>
    <div class="booking-details"><div><span>PHONE</span><strong><a href="tel:${esc(b.phone)}">${esc(b.phone)}</a></strong></div><div><span>SERVICE</span><strong>${esc(b.service_name)}</strong></div><div><span>PREFERRED SLOT</span><strong>${formatDate(b.preferred_date)} · ${esc(b.preferred_time)}</strong></div></div>
    ${b.email?'<div class="booking-notes">Email: '+esc(b.email)+'</div>':""}
    ${b.notes?'<div class="booking-notes">Customer note: '+esc(b.notes)+'</div>':""}
    <div class="booking-actions"><select data-booking-status="${esc(b.id)}"><option value="pending">Pending</option><option value="confirmed">Confirmed</option><option value="reschedule_requested">Reschedule requested</option><option value="completed">Completed</option><option value="declined">Declined</option><option value="cancelled">Cancelled</option></select><input data-booking-note="${esc(b.id)}" value="${esc(b.owner_note||"")}" placeholder="Private owner note"><button class="primary-button" data-save-booking="${esc(b.id)}">Update</button></div>
  </article>`).join(""):'<div class="empty-state">No booking requests match this filter.</div>';
  $$("[data-booking-status]").forEach(select=>select.value=data.bookings.find(b=>b.id===select.dataset.bookingStatus)?.status||"pending");
  $$("[data-save-booking]").forEach(btn=>btn.addEventListener("click",async()=>{
    const id=btn.dataset.saveBooking,status=$('[data-booking-status="'+CSS.escape(id)+'"]').value,ownerNote=$('[data-booking-note="'+CSS.escape(id)+'"]').value;
    btn.disabled=true;try{await api("admin/bookings/"+encodeURIComponent(id),{method:"PATCH",body:JSON.stringify({status,ownerNote})});await loadData();toast("Booking status updated.");}catch(e){toast(e.message);}finally{btn.disabled=false;}
  }));
}
async function loadGoogleReviews() {
  const summary=$("#googleReviewSummary"), list=$("#googleReviewList"), button=$("#syncGoogleReviews");
  if(!summary||!list)return;
  summary.innerHTML='<div class="empty-state">Connecting to Google Business Profile…</div>';
  list.innerHTML="";
  if(button)button.disabled=true;
  try {
    const result=await api("admin/google-reviews");
    googleReviewsLoaded=true;
    if(!result.configured) {
      summary.innerHTML='<div class="empty-state">'+esc(result.message||"Google review integration is not configured.")+'</div>';
      return;
    }
    if(result.error) {
      summary.innerHTML='<div class="empty-state">Google review sync could not complete: '+esc(result.error)+'</div>';
      googleReviewsLoaded=false;
      return;
    }
    summary.innerHTML='<div class="google-review-metrics"><div><strong>'+(result.averageRating==null?"—":Number(result.averageRating).toFixed(1)+" / 5")+'</strong><span>Average Google rating</span></div><div><strong>'+Number(result.totalReviewCount||0)+'</strong><span>Total Google reviews</span></div><div><strong>'+result.reviews.length+'</strong><span>Latest reviews loaded</span></div></div><p class="report-footnote">Public reviews for the connected, verified business location. Google does not provide reviewers’ phone numbers or guaranteed real-world identities.</p>';
    list.innerHTML=result.reviews.length?result.reviews.map(review=>'<article class="google-review-item"><div class="google-review-head"><strong>'+esc(review.name)+'</strong><span class="feedback-rating">'+("★".repeat(Number(review.rating)||0))+("☆".repeat(5-(Number(review.rating)||0)))+'</span></div><small>'+esc(formatDate(review.createTime))+'</small><p>'+esc(review.comment||"Rating only — no written comment.")+'</p>'+(review.reply?'<div class="google-reply"><strong>Business reply</strong><br>'+esc(review.reply)+'</div>':"")+'</article>').join(""):'<div class="empty-state">No Google reviews were returned for this location.</div>';
  } catch(error) {
    googleReviewsLoaded=false;
    summary.innerHTML='<div class="empty-state">'+esc(error.message)+'</div>';
  } finally {if(button)button.disabled=false;}
}
function renderFeedback() {
  const status=$("#feedbackStatusFilter")?.value||"all";
  const items=data.feedback.filter(f=>status==="all"||f.status===status);
  $("#feedbackList").innerHTML=items.length?items.map(f=>`<article class="feedback-item">
    <div class="feedback-head"><div><strong>${esc(f.customer_name||"Customer")}</strong><small>${formatDate(f.created_at)} · ${f.phone?'Phone: '+esc(f.phone):'No phone provided'}</small></div><span class="status-pill ${esc(f.status)}">${esc(f.status)}</span></div>
    <div class="feedback-rating">${"★".repeat(Number(f.rating)||0)}${"☆".repeat(5-(Number(f.rating)||0))}</div>
    <p>“${esc(f.message)}”</p>${f.media_url?'<a href="'+esc(f.media_url)+'" target="_blank" rel="noopener"><img src="'+esc(f.media_url)+'" alt="Customer feedback attachment"></a>':""}
    <div class="feedback-consent">Public display permission: <strong>${f.consent_public?"Granted":"Not granted"}</strong></div>
    <div class="feedback-actions"><button class="secondary-button" data-feedback-status="pending" data-feedback-id="${esc(f.id)}">Keep pending</button><button class="primary-button" data-feedback-status="published" data-feedback-id="${esc(f.id)}" ${f.consent_public?"":"disabled"}>Publish</button><button class="secondary-button" data-feedback-status="rejected" data-feedback-id="${esc(f.id)}">Reject</button></div>
  </article>`).join(""):'<div class="empty-state">No feedback for this filter yet.</div>';
  $$("[data-feedback-id]").forEach(btn=>btn.addEventListener("click",async()=>{
    try{await api("admin/feedback/"+encodeURIComponent(btn.dataset.feedbackId),{method:"PATCH",body:JSON.stringify({status:btn.dataset.feedbackStatus})});await loadData();toast("Feedback status updated.");}catch(e){toast(e.message);}
  }));
}
function populateSettings() {
  const form=$("#settingsForm");Object.entries(data.settings||{}).forEach(([key,value])=>{const field=form.elements.namedItem(key);if(!field)return;if(field.type==="checkbox")field.checked=Boolean(value);else field.value=value??"";});
  updatePublishedRateSummary();
}
async function saveSettings(event) {
  event.preventDefault();const form=event.currentTarget,feedback=$("#settingsFeedback"),values=formDataObject(form);
  values.showBusinessIdentifiers=form.elements.showBusinessIdentifiers.checked;
  values.gstRegistered=form.elements.gstRegistered.checked;
  values.publicGoldEstimatorEnabled=form.elements.publicGoldEstimatorEnabled.checked;
  try{await api("admin/settings",{method:"PUT",body:JSON.stringify(values)});feedback.textContent="Business settings saved.";feedback.style.color="#527052";await loadData();toast("Website information updated.");}
  catch(e){feedback.textContent=e.message;feedback.style.color="#a13c3c";}
}
function moneyINR(value){return new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR",maximumFractionDigits:2}).format(Number(value)||0);}
function goldFormValues(){
  const form=$("#goldBillForm"),v=formDataObject(form);
  v.gstEnabled=form.elements.gstEnabled.checked;
  v.gstMode=form.elements.gstMode.value;
  return v;
}
function calculateAdminGold(){
  const form=$("#goldBillForm");if(!form)return null;
  const v=goldFormValues();
  const gross=Number(v.grossWeight),nonGold=Number(v.nonGoldWeight),net=gross-nonGold;
  const purity=Number(v.purityValue),mode=v.purityMode;
  const karatGrades={14:585,18:750,20:833,22:916,23:958,24:999};
  const fineness=mode==="touch"?purity*10:mode==="karat"?(karatGrades[purity]||purity/24*999):purity;
  const rate=Number(v.ratePerGram),factor=v.rateBasis==="24k999"?fineness/999:1;
  const base=net>0&&rate>0&&fineness>0?net*rate*factor:0;
  const wastagePct=Number(v.wastagePercent)||0;
  let wastageWeight=0,wastageValue=0;
  if(v.wastageMode==="weight_pct"){wastageWeight=net*wastagePct/100;wastageValue=wastageWeight*rate*factor;}
  if(v.wastageMode==="value_pct")wastageValue=base*wastagePct/100;
  const makingInput=Number(v.makingInput)||0;
  let making=0;
  if(v.makingMethod==="per_gram")making=makingInput*net;
  if(v.makingMethod==="percent")making=(base+wastageValue)*makingInput/100;
  if(v.makingMethod==="flat")making=makingInput;
  const stone=Number(v.stoneCharges)||0,other=Number(v.otherCharges)||0,hallmark=Number(v.hallmarkingCharges)||0,discount=Number(v.discountAmount)||0;
  const beforeDiscount=base+wastageValue+making+stone+other+hallmark;
  const taxable=Math.max(0,beforeDiscount-discount);
  const settings=data.settings||{};
  const validGstin=/^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(String(settings.gstin||""));
  const gstAvailable=Boolean(settings.gstRegistered&&validGstin);
  const gstEnabled=Boolean(v.gstEnabled&&gstAvailable);
  const gst=gstEnabled?taxable*0.03:0;
  const total=taxable+gst;
  const valid=gross>0&&net>0&&net<=gross&&fineness>0&&fineness<=1000&&rate>0&&[wastagePct,makingInput,stone,other,hallmark,discount].every(n=>Number.isFinite(n)&&n>=0)&&discount<=beforeDiscount;
  const values={gross,nonGold,net,fineness,rate,base,wastageWeight,wastageValue,making,stone,other,hallmark,discount,taxable,gst,total,valid,gstAvailable,gstEnabled,factor};
  $("#goldLiveGrandTotal").textContent=moneyINR(valid?total:0);
  $("#goldLiveBreakdown").innerHTML=[
    ["Net gold weight",valid?net.toFixed(3)+" g":"—"],
    ["Fineness",valid?Math.round(fineness)+" / 1000":"—"],
    ["Gold value",valid?moneyINR(base):"—"],
    ["Wastage value",valid?moneyINR(wastageValue):"—"],
    ["Making",valid?moneyINR(making):"—"],
    ["GST / total",valid?moneyINR(gst)+" / "+moneyINR(total):"—"]
  ].map(([label,value])=>`<div><span>${label}</span><b>${esc(value)}</b></div>`).join("");
  $("#goldLiveMethod").textContent=!valid?"Check weight, purity, rate and charge values.":(v.rateBasis==="24k999"?"Purity adjusted against 24K / 999 reference rate. ":"Rate entered is assumed to match the selected purity. ")+(gstEnabled?"GST is included.":"No GST has been added.")+" Fine-gold content: "+(net*fineness/1000).toFixed(3)+" g.";
  renderGoldProfiles(values,v);
  const save=$("#saveGoldBill");
  save.textContent=gstEnabled?"Create GST invoice":"Save estimate";
  return values;
}
function renderGoldProfiles(c,v){
  const mount=$("#goldProfiles");if(!mount)return;
  if(!c.valid){mount.innerHTML='<div class="empty-state">Enter a valid rate and weight to compare methods.</div>';return;}
  const perGram=Number(v.makingInput||0)*c.net;
  const percent=(c.base+c.wastageValue)*Number(v.makingInput||0)/100;
  const flat=Number(v.makingInput||0);
  const weightWastage=c.wastageWeight*c.rate*c.factor;
  const valueWastage=c.base*Number(v.wastagePercent||0)/100;
  const selectedMaking=v.makingMethod==="per_gram"?perGram:v.makingMethod==="percent"?percent:flat;
  const selectedWastage=v.wastageMode==="weight_pct"?weightWastage:v.wastageMode==="value_pct"?valueWastage:0;
  const profiles=[
    ["01","Gold metal only","Net gold × purity-adjusted rate",c.base],
    ["02","Gold + making per gram","Base gold + making × net grams",c.base+perGram],
    ["03","Gold + percentage making","Base gold + selected %",c.base+percent],
    ["04","Gold + fixed making","Base gold + fixed making fee",c.base+flat],
    ["05","Gold + wastage by weight","Extra gold weight × matching rate",c.base+weightWastage],
    ["06","Gold + wastage by value","Base gold × wastage %",c.base+valueWastage],
    ["07","Weight wastage + making / g","Base + weight wastage + making / g",c.base+weightWastage+perGram],
    ["08","Value wastage + % making","Base + value wastage + percentage making",c.base+valueWastage+percent],
    ["09","Design-inclusive quotation","Base + selected making + stone + other",c.base+selectedMaking+c.stone+c.other],
    ["10","Full transparent quote","All selected charges − discount + applicable GST",c.base+selectedWastage+selectedMaking+c.stone+c.other+c.hallmark-c.discount+c.gst]
  ];
  mount.innerHTML=profiles.map(([number,name,formula,total])=>`<div class="gold-profile-row"><div class="gold-profile-index">${number}</div><div class="gold-profile-copy"><strong>${esc(name)}</strong><small>${esc(formula)}</small></div><b>${moneyINR(Math.max(0,total))}</b></div>`).join("")+'<p class="small muted">These models are comparison examples, not legally prescribed or BIS-standard bill methods. Comparing shops requires the same verified rate, purity, weight, wastage, making, extras, discount and tax treatment.</p>';
}
function updateGoldTaxControls(){
  const enabled=$("#goldGstEnabled"),options=$("#goldTaxOptions"),details=$("#goldTaxDetails"),status=$("#goldGstStatus");
  const settings=data.settings||{},valid=/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(String(settings.gstin||""));
  const available=Boolean(settings.gstRegistered&&valid&&settings.registeredBusinessName&&settings.registeredAddress&&settings.businessState&&/^[0-9]{2}$/.test(String(settings.businessStateCode||"")));
  enabled.disabled=!available;
  if(!available){
    enabled.checked=false;options.hidden=true;if(details)details.hidden=true;
    status.textContent="GST billing is locked. Complete the registered legal name, registered address, state/state code, active GSTIN and registration confirmation in Business settings.";
  } else {
    options.hidden=!enabled.checked;if(details)details.hidden=!enabled.checked;
    status.textContent=enabled.checked?"GST is enabled for this bill. Complete HSN, recipient and place-of-supply details before creating the tax invoice.":"GST registration is configured. Estimates remain non-tax until you enable GST for this bill.";
    if(enabled.checked){
      const form=$("#goldBillForm");
      if(!form.elements.placeOfSupply.value)form.elements.placeOfSupply.value=settings.businessState;
      if(!form.elements.placeOfSupplyCode.value)form.elements.placeOfSupplyCode.value=settings.businessStateCode;
    }
  }
  const rate=settings.goldRate24k999;
  $("#goldPublicRateSummary").textContent=settings.publicGoldEstimatorEnabled&&Number(rate)>0?moneyINR(rate)+" per gram · 24K / 999 · Updated "+(settings.goldRateUpdatedAt||"date not entered"):"No public gold rate configured.";
}
function updatePublishedRateSummary(){if($("#goldPublicRateSummary"))updateGoldTaxControls();}
async function loadGoldBills(){
  const mount=$("#goldBillHistory");if(!mount)return;
  mount.innerHTML='<div class="empty-state">Loading saved gold bills…</div>';
  try{
    const result=await api("admin/gold-bills");
    mount.innerHTML=result.bills.length?`<table class="data-table"><thead><tr><th>Bill number</th><th>Customer / item</th><th>Weight & purity</th><th>Amount</th><th>Type / status</th><th>Actions</th></tr></thead><tbody>${result.bills.map(b=>`<tr><td><strong>${esc(b.bill_number)}</strong><small>${formatDate(b.created_at)}</small></td><td>${esc(b.customer_name||"Walk-in customer")}<small>${esc(b.item_name)}</small></td><td>${Number(b.net_gold_weight).toFixed(3)} g<small>${esc(b.purity_label)}</small></td><td><strong>${moneyINR(b.grand_total)}</strong></td><td><span class="status-pill ${b.status==="void"?"void":"active"}">${esc(b.bill_type.replace("_"," "))} · ${esc(b.status)}</span></td><td><div class="row-actions"><button class="text-action" data-view-gold-bill="${esc(b.id)}">View / Print</button>${b.status!=="void"?'<button class="text-action danger" data-void-gold-bill="'+esc(b.id)+'">Void</button>':""}</div></td></tr>`).join("")}</tbody></table>`:'<div class="empty-state">No estimates or invoices saved yet.</div>';
    $("[data-view-gold-bill]").forEach(btn=>btn.addEventListener("click",()=>viewGoldBill(btn.dataset.viewGoldBill)));
    $("[data-void-gold-bill]").forEach(btn=>btn.addEventListener("click",()=>voidGoldBill(btn.dataset.voidGoldBill)));
  }catch(e){mount.innerHTML='<div class="empty-state">'+esc(e.message)+'</div>';}
}
async function saveGoldBill(event){
  event.preventDefault();
  const form=event.currentTarget,button=$("#saveGoldBill"),feedback=$("#goldBillFeedback");
  const local=calculateAdminGold();
  if(!local?.valid){feedback.textContent="Correct the calculation inputs before saving.";return;}
  const values=goldFormValues();
  button.disabled=true;feedback.textContent="Preparing your saved estimate…";
  try{
    const file=$("#goldBillPhoto").files[0];
    if(file){const uploadForm=new FormData();uploadForm.append("file",file);uploadForm.append("folder","catalogue");const uploaded=await api("admin/media",{method:"POST",body:uploadForm});values.imageUrl=uploaded.url;form.elements.imageUrl.value=uploaded.url;}
    const result=await api("admin/gold-bills",{method:"POST",body:JSON.stringify(values)});
    feedback.textContent="Saved as "+result.bill.billNumber+".";
    toast("Gold estimate saved.");
    await loadGoldBills();
    renderGoldBillPreview(result.bill);
  }catch(e){feedback.textContent=e.message;feedback.style.color="#a13c3c";}
  finally{button.disabled=false;}
}
function renderGoldBillPreview(b){
  const preview=$("#goldBillPreview");
  const row=(label,value)=>`<div class="invoice-line"><span>${esc(label)}</span><strong>${esc(value)}</strong></div>`;
  preview.hidden=false;
  preview.innerHTML=`<div class="invoice-toolbar"><strong>${esc(b.billNumber)}</strong><div><button class="secondary-button" id="closeGoldBillPreview">Close</button><button class="primary-button" id="printGoldBill">Print / Save PDF</button></div></div>
    <article class="invoice-paper">
      <header class="invoice-head"><div><p class="eyebrow">SRI HASH JEWELLERS</p><h2>${esc(b.businessName||"SRI HASH Jewellers")}</h2><p>${esc(b.businessAddress||"Business address not configured")}</p>${b.businessGSTIN?'<p>GSTIN: '+esc(b.businessGSTIN)+'</p>':""}</div><div class="invoice-meta"><strong>${b.billType==="tax_invoice"?"TAX INVOICE":"GOLD VALUATION ESTIMATE"}</strong><span>${esc(b.billNumber)}</span><small>${formatDate(b.generatedAt)}</small><span class="status-pill ${b.status==="void"?"void":"active"}">${esc(b.status||"issued")}</span></div></header>
      <div class="invoice-customer"><div><span>CUSTOMER</span><strong>${esc(b.customerName||"Walk-in customer")}</strong><small>${esc(b.customerPhone||"")}</small><small>${esc(b.customerAddress||"")}</small>${b.customerGstin?'<small>Recipient GSTIN: '+esc(b.customerGstin)+'</small>':""}</div><div><span>ITEM</span><strong>${esc(b.itemName)}</strong><small>${esc(b.description||"")}</small><small>${esc(b.hsnCode?"HSN: "+b.hsnCode:"")}</small><small>${esc(b.quantity?String(b.quantity)+" "+(b.unit||"PCS"):"")}</small></div></div></div>
      ${b.imageUrl?'<img class="invoice-photo" src="'+esc(b.imageUrl)+'" alt="Jewellery item photo">':""}
      <div class="invoice-section-title">GOLD DETAILS</div>
      ${row("Gross weight",Number(b.grossWeight).toFixed(3)+" g")}
      ${row("Non-gold weight",Number(b.nonGoldWeight).toFixed(3)+" g")}
      ${row("Net precious-metal weight",Number(b.netGoldWeight).toFixed(3)+" g")}
      ${row("Purity / fineness",b.purityLabel+" · "+Number(b.finenessPpt).toFixed(1)+" parts per thousand")}
      ${row("Approx. fine-gold content",Number(b.fineGoldContent).toFixed(3)+" g")}
      ${row("Rate basis",b.rateBasis==="24k999"?"24K / 999 reference":"Rate for selected purity")}
      ${row("Rate per gram",moneyINR(b.ratePerGram))}
      <div class="invoice-section-title">PRICE BREAKDOWN</div>
      ${row("Gold metal value",moneyINR(b.baseGoldValue))}
      ${row("Wastage value",moneyINR(b.wastageValue))}
      ${row("Making charges",moneyINR(b.makingValue))}
      ${row("Stone charges",moneyINR(b.stoneCharges))}
      ${row("Other charges",moneyINR(b.otherCharges))}
      ${row("Hallmarking charges",moneyINR(b.hallmarkingCharges))}
      ${row("Discount", "− "+moneyINR(b.discountAmount))}
      ${row("Taxable transaction value",moneyINR(b.taxableValue))}
      ${b.gstEnabled?(b.gstMode==="inter"?row("IGST 3%",moneyINR(b.gstAmount)):row("CGST 1.5%",moneyINR(b.gstAmount/2))+row("SGST 1.5%",moneyINR(b.gstAmount/2))):""}
      ${b.gstEnabled?row("Place of supply",b.placeOfSupply+" · Code "+b.placeOfSupplyCode):""}
      <div class="invoice-total"><span>${b.gstEnabled?"INVOICE TOTAL":"ESTIMATED TOTAL"}</span><strong>${moneyINR(b.grandTotal)}</strong></div>
      ${b.huid?row("HUID (owner-entered)",b.huid):""}
      <p class="invoice-disclaimer">${b.billType==="tax_invoice"?"Tax invoice generated using the GST registration details configured by the owner. Verify all legal and tax details before issue.":"This is a non-tax estimate, not a GST tax invoice, proof of assay, hallmark certificate, stock confirmation or guaranteed final selling price. Final weight, purity, market rate, making charges, availability and statutory treatment must be verified before sale."}</p>
      ${b.notes?'<p class="invoice-notes"><strong>Notes:</strong> '+esc(b.notes)+'</p>':""}
      <div class="invoice-signature"><span>Authorised signatory</span><div></div></div><footer class="invoice-footer">SRI HASH Jewellers · Generated from the private owner portal</footer>
    </article>`;
  preview.scrollIntoView({behavior:"smooth",block:"start"});
}
async function viewGoldBill(id){
  try{const result=await api("admin/gold-bills/"+encodeURIComponent(id));renderGoldBillPreview(result.bill);}
  catch(e){toast(e.message);}
}
async function voidGoldBill(id){
  if(!confirm("Mark this gold bill as VOID? The record will be retained in history."))return;
  try{await api("admin/gold-bills/"+encodeURIComponent(id),{method:"PATCH",body:JSON.stringify({status:"void"})});await loadGoldBills();toast("Bill marked void.");}
  catch(e){toast(e.message);}
}
function printGoldBill(){
  document.body.classList.add("printing");
  window.print();
  setTimeout(()=>document.body.classList.remove("printing"),1000);
}
function exportGoldBills(){
  api("admin/gold-bills").then(result=>csvDownload("sri-hash-gold-bills.csv",[["Bill number","Type","Status","Customer","Phone","Item","Net weight","Purity","Grand total","Created"],...result.bills.map(b=>[b.bill_number,b.bill_type,b.status,b.customer_name,b.customer_phone,b.item_name,b.net_gold_weight,b.purity_label,b.grand_total,b.created_at])] )).catch(e=>toast(e.message));
}
function defaultReportRange() {
  const today=new Date(),from=new Date(today.getTime()-29*86400000),fmt=d=>{const x=new Date(d.getTime()-d.getTimezoneOffset()*60000);return x.toISOString().slice(0,10);};
  $("#reportFrom").value=fmt(from);$("#reportTo").value=fmt(today);
}
async function runAnalytics() {
  const from=$("#reportFrom").value,to=$("#reportTo").value;
  try{
    const report=await api("admin/analytics?from="+encodeURIComponent(from)+"&to="+encodeURIComponent(to));
    const labels=[["page_view","Page views",report.totals.page_view],["visitors","Unique browsers",report.visitors],["product_view","Product views",report.totals.product_view],["whatsapp_click","WhatsApp clicks",report.totals.whatsapp_click],["booking_submit","Booking requests",report.totals.booking_submit],["google_review_click","Google review clicks",report.totals.google_review_click],["map_click","Map clicks",report.totals.map_click]];
    $("#analyticsTotals").innerHTML=labels.map(([key,label,value])=>`<article class="stat-card"><span>${label}</span><strong>${Number(value||0)}</strong><small>${key==="visitors"?"Opt-in browsers, not unique people":esc(from)+" → "+esc(to)}</small></article>`).join("");
    const names=new Map(data.products.map(p=>[p.id,p.name]));
    $("#analyticsProducts").innerHTML=report.topProducts.length?report.topProducts.map(p=>`<div class="list-row"><div><strong>${esc(names.get(p.productId)||"Removed catalogue item")}</strong><small>Catalogue detail views</small></div><span class="row-value">${p.count} views</span></div>`).join(""):'<div class="empty-state">No product views in this date range.</div>';
  }catch(e){toast(e.message);}
}
function bind() {
  $$(".side-link").forEach(btn=>btn.addEventListener("click",()=>setTab(btn.dataset.tab)));
  $$("[data-go]").forEach(btn=>btn.addEventListener("click",()=>setTab(btn.dataset.go)));
  $("#newProduct").addEventListener("click",()=>{resetForm($("#productForm"));$("#productEditorTitle").textContent="Add catalogue item";$("#productFormFeedback").textContent="";$("#productMedia").value="";openEditor("productEditor");});
  $("#productForm").addEventListener("submit",saveProduct);
  $("#productSearch").addEventListener("input",renderProducts);$("#productStatusFilter").addEventListener("change",renderProducts);
  $("#exportCatalogue").addEventListener("click",()=>csvDownload("sri-hash-catalogue.csv",[["Name","Category","Description","Price display","Status","Media URL"],...data.products.map(p=>[p.name,p.category,p.description,p.price_label,p.status,p.image_url])]));
  $("#newService").addEventListener("click",()=>{resetForm($("#serviceForm"));$("#serviceEditorTitle").textContent="Add service";openEditor("serviceEditor");});
  $("#serviceForm").addEventListener("submit",e=>saveSimple("services",e));
  $("#newLocation").addEventListener("click",()=>{resetForm($("#locationForm"));$("#locationEditorTitle").textContent="Add location";openEditor("locationEditor");});
  $("#locationForm").addEventListener("submit",e=>saveSimple("locations",e));
  $$("[data-close]").forEach(btn=>btn.addEventListener("click",()=>closeEditor(btn.dataset.close)));
  $("#bookingSearch").addEventListener("input",renderBookings);$("#bookingStatusFilter").addEventListener("change",renderBookings);
  $("#feedbackStatusFilter").addEventListener("change",renderFeedback);
  $("#settingsForm").addEventListener("submit",saveSettings);
  $("#goldBillForm").addEventListener("submit",saveGoldBill);
  $("#goldBillForm").addEventListener("input",calculateAdminGold);
  $("#goldBillForm").addEventListener("change",calculateAdminGold);
  $("#goldGstEnabled").addEventListener("change",updateGoldTaxControls);
  $("#goldPurityMode").addEventListener("change",()=>{const field=$("#goldPurityValue");field.value=$("#goldPurityMode").value==="touch"?"91.6":$("#goldPurityMode").value==="karat"?"22":"916";calculateAdminGold();});
  $("#goldBillPhoto").addEventListener("change",()=>{if($("#goldBillPhoto").files[0])$("#goldLiveMethod").textContent="Photo selected. It will be uploaded securely when you save the estimate.";});
  $("#refreshGoldBills").addEventListener("click",loadGoldBills);
  $("#exportGoldBills").addEventListener("click",exportGoldBills);
  $("#goldBillPreview").addEventListener("click",e=>{if(e.target.id==="printGoldBill")printGoldBill();if(e.target.id==="closeGoldBillPreview"){$("#goldBillPreview").hidden=true;document.body.classList.remove("printing");}});
  $("#goldBillForm").addEventListener("reset",()=>setTimeout(()=>{calculateAdminGold();updateGoldTaxControls();},0));
  $("#exportBookings").addEventListener("click",()=>csvDownload("sri-hash-bookings.csv",[["Reference","Customer","Phone","Email","Service","Preferred date","Preferred time","Status","Customer notes","Owner note","Created"],...data.bookings.map(b=>[b.booking_code,b.customer_name,b.phone,b.email,b.service_name,b.preferred_date,b.preferred_time,b.status,b.notes,b.owner_note,b.created_at])]));
  $("#runReport").addEventListener("click",runAnalytics);$("#refreshAnalytics").addEventListener("click",runAnalytics);
  $("#syncGoogleReviews").addEventListener("click",()=>{googleReviewsLoaded=false;loadGoogleReviews();});
  $("#mobileNav").addEventListener("click",()=>$("#sidebar").classList.toggle("open"));
  $("#logoutButton").addEventListener("click",async()=>{try{await api("admin/logout",{method:"POST",body:"{}"});}catch{}location.reload();});
}
async function showAdmin() {
  $("#authScreen").hidden=true;$("#adminShell").hidden=false;bind();$("#todayLabel").textContent=new Date().toLocaleDateString("en-IN",{weekday:"long",day:"numeric",month:"long",year:"numeric"});defaultReportRange();await loadData();runAnalytics();
}
async function start() {
  try{await api("admin/me");await showAdmin();}
  catch {$("#authScreen").hidden=false;$("#adminShell").hidden=true;}
  $("#loginForm").addEventListener("submit",async event=>{
    event.preventDefault();const button=$("button[type=submit]",event.currentTarget),error=$("#loginError");button.disabled=true;error.textContent="";
    try{await api("admin/login",{method:"POST",body:JSON.stringify({password:new FormData(event.currentTarget).get("password")})});await showAdmin();}
    catch(e){error.textContent=e.message;}
    finally{button.disabled=false;}
  });
}
start();
