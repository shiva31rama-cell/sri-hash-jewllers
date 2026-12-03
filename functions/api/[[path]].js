const SESSION_COOKIE = "shj_session";
const SESSION_TTL = 12 * 60 * 60;
const MAX_JSON_BYTES = 32 * 1024;
const ALLOWED_EVENTS = new Set(["page_view","product_view","whatsapp_click","booking_start","booking_submit","google_review_click","map_click","catalogue_filter","visitor_consent","gold_estimate"]);

function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...headers }
  });
}
function fail(message, status = 400) { return json({ error: message }, status); }
function clean(value, max = 1000) { return String(value ?? "").trim().slice(0, max); }
function id() { return crypto.randomUUID(); }
function base64url(bytes) {
  let binary = "";
  for (const byte of new Uint8Array(bytes)) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
}
function fromBase64url(value) {
  const base = value.replace(/-/g,"+").replace(/_/g,"/");
  const binary = atob(base + "=".repeat((4 - base.length % 4) % 4));
  return Uint8Array.from(binary, c => c.charCodeAt(0));
}
async function sha256(text) {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return base64url(bytes);
}
async function hmacKey(secret) {
  return crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign","verify"]);
}
async function createSession(secret) {
  const now = Math.floor(Date.now()/1000);
  const payload = base64url(new TextEncoder().encode(JSON.stringify({sub:"owner",iat:now,exp:now+SESSION_TTL})));
  const signature = await crypto.subtle.sign("HMAC", await hmacKey(secret), new TextEncoder().encode(payload));
  return payload + "." + base64url(signature);
}
async function isAdmin(request, env) {
  const secret = env.ADMIN_SESSION_SECRET;
  if (!secret) return false;
  const cookie = request.headers.get("Cookie") || "";
  const token = cookie.split(";").map(v=>v.trim()).find(v=>v.startsWith(SESSION_COOKIE+"="))?.slice(SESSION_COOKIE.length+1);
  if (!token || !token.includes(".")) return false;
  const [payload, signature] = token.split(".");
  try {
    const valid = await crypto.subtle.verify("HMAC", await hmacKey(secret), fromBase64url(signature), new TextEncoder().encode(payload));
    if (!valid) return false;
    const data = JSON.parse(new TextDecoder().decode(fromBase64url(payload)));
    return data.sub === "owner" && Number(data.exp) > Math.floor(Date.now()/1000);
  } catch { return false; }
}
function cookie(value, maxAge = SESSION_TTL) {
  return `${SESSION_COOKIE}=${value}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${maxAge}`;
}
async function requireAdmin(request, env) {
  if (!(await isAdmin(request, env))) return fail("Admin authentication required.", 401);
  return null;
}
function sameOrigin(request) {
  const origin = request.headers.get("Origin");
  if (!origin) return true;
  try { return new URL(origin).host === new URL(request.url).host; } catch { return false; }
}
async function bodyJson(request) {
  const length = Number(request.headers.get("content-length") || 0);
  if (length > MAX_JSON_BYTES) throw new Error("Request is too large.");
  return request.json();
}
async function readSettings(env) {
  const row = await env.DB.prepare("SELECT data FROM site_settings WHERE id=1").first();
  try { return row ? JSON.parse(row.data) : {}; } catch { return {}; }
}
function publicProduct(row) {
  return { id:row.id, name:row.name, category:row.category, description:row.description, imageUrl:row.image_url, mediaType:row.media_type, priceLabel:row.price_label };
}
function publicService(row) {
  return { id:row.id, name:row.name, description:row.description };
}
function publicLocation(row) {
  return { id:row.id, label:row.label, address:row.address, mapUrl:row.map_url, phone:row.phone, hours:row.hours };
}
async function track(env, eventType, targetId = "", visitorId = "") {
  if (!ALLOWED_EVENTS.has(eventType)) return;
  const day = new Date().toISOString().slice(0,10);
  await env.DB.prepare(
    "INSERT INTO analytics_daily(day,event_type,target_id,event_count) VALUES(?,?,?,1) ON CONFLICT(day,event_type,target_id) DO UPDATE SET event_count=event_count+1"
  ).bind(day,eventType,clean(targetId,120)).run();
  // Only count a distinct browser when the visitor opted in on the website.
  if (/^[a-f0-9-]{20,64}$/i.test(visitorId) && env.ADMIN_SESSION_SECRET) {
    const visitorHash = await sha256(visitorId + env.ADMIN_SESSION_SECRET);
    await env.DB.prepare("INSERT OR IGNORE INTO analytics_visitors(day,visitor_hash) VALUES(?,?)").bind(day,visitorHash).run();
  }
}
async function rateLimitPublic(request, env, scope, limit) {
  const ip = request.headers.get("CF-Connecting-IP") || "unknown";
  const bucketKey = await sha256(scope + "|" + ip + "|" + (env.ADMIN_SESSION_SECRET || "public"));
  const now = Math.floor(Date.now()/1000);
  const cutoff = now - 900;
  await env.DB.prepare(
    "INSERT INTO api_rate_limits(bucket_key,window_start,request_count) VALUES(?,?,1) ON CONFLICT(bucket_key) DO UPDATE SET request_count=CASE WHEN window_start<=? THEN 1 ELSE request_count+1 END,window_start=CASE WHEN window_start<=? THEN ? ELSE window_start END"
  ).bind(bucketKey,now,cutoff,cutoff,now).run();
  const row = await env.DB.prepare("SELECT request_count FROM api_rate_limits WHERE bucket_key=?").bind(bucketKey).first();
  return Number(row?.request_count || 0) > limit;
}
async function verifyPassword(password, encoded) {
  const parts = String(encoded || "").split("$");
  if (parts.length !== 4 || parts[0] !== "pbkdf2") return false;
  const iterations = Number(parts[1]);
  if (!Number.isInteger(iterations) || iterations < 100000 || iterations > 1000000) return false;
  try {
    const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
    const bits = await crypto.subtle.deriveBits({name:"PBKDF2",hash:"SHA-256",salt:fromBase64url(parts[2]),iterations}, key, 256);
    const expected = fromBase64url(parts[3]);
    const actual = new Uint8Array(bits);
    if (expected.length !== actual.length) return false;
    let mismatch = 0;
    for (let i=0;i<actual.length;i++) mismatch |= actual[i] ^ expected[i];
    return mismatch === 0;
  } catch { return false; }
}
async function authThrottle(request, env) {
  const ip = request.headers.get("CF-Connecting-IP") || "unknown";
  const hash = await sha256(ip + (env.ADMIN_SESSION_SECRET || ""));
  const row = await env.DB.prepare("SELECT attempts,locked_until FROM login_attempts WHERE ip_hash=?").bind(hash).first();
  const now = Math.floor(Date.now()/1000);
  if (row?.locked_until > now) return { blocked:true, hash, wait:row.locked_until-now };
  return { blocked:false, hash, attempts:row?.locked_until > 0 ? 0 : (row?.attempts || 0) };
}
async function recordLoginFailure(env, throttle) {
  const attempts = (throttle.attempts || 0) + 1;
  const lockedUntil = attempts >= 8 ? Math.floor(Date.now()/1000)+900 : 0;
  await env.DB.prepare("INSERT INTO login_attempts(ip_hash,attempts,locked_until,updated_at) VALUES(?,?,?,unixepoch()) ON CONFLICT(ip_hash) DO UPDATE SET attempts=excluded.attempts,locked_until=excluded.locked_until,updated_at=unixepoch()")
    .bind(throttle.hash, attempts, lockedUntil).run();
}
function slugId() { return crypto.randomUUID().replaceAll("-","").slice(0,18); }
function roundMoney(value) { return Math.round((Number(value)+Number.EPSILON)*100)/100; }
function positiveNumber(value,label,max=100000000) {
  const number=Number(value);
  if (!Number.isFinite(number) || number<0 || number>max) throw new Error("Enter a valid "+label+".");
  return number;
}
function calculateGoldBill(input, settings) {
  const grossWeight=positiveNumber(input.grossWeight,"gross weight",100000);
  const nonGoldWeight=positiveNumber(input.nonGoldWeight||0,"non-gold weight",grossWeight);
  if(grossWeight<=0 || nonGoldWeight>grossWeight) throw new Error("Net gold weight must be greater than zero.");
  const netGoldWeight=roundMoney(grossWeight-nonGoldWeight);
  const purityMode=clean(input.purityMode||"touch",20);
  const purityValue=positiveNumber(input.purityValue,"purity",1000);
  const karatGrades={14:585,18:750,20:833,22:916,23:958,24:999};
  let fineness=purityMode==="touch"?purityValue*10:purityMode==="karat"?(karatGrades[purityValue]||purityValue/24*999):purityValue;
  if(fineness<=0 || fineness>1000) throw new Error("Purity must be above 0 and no more than 1000 parts per thousand.");
  const rateBasis=clean(input.rateBasis||"24k999",30);
  if(!["24k999","selected_purity"].includes(rateBasis)) throw new Error("Choose a supported gold rate basis.");
  const ratePerGram=positiveNumber(input.ratePerGram,"gold rate per gram",100000000);
  if(ratePerGram<=0) throw new Error("Gold rate must be greater than zero.");
  const factor=rateBasis==="24k999"?fineness/999:1;
  const baseGoldValue=roundMoney(netGoldWeight*ratePerGram*factor);
  const wastageMode=clean(input.wastageMode||"none",30);
  const wastagePercent=positiveNumber(input.wastagePercent||0,"wastage percentage",100);
  let wastageWeight=0,wastageValue=0;
  if(wastageMode==="weight_pct") {
    wastageWeight=roundMoney(netGoldWeight*wastagePercent/100);
    wastageValue=roundMoney(wastageWeight*ratePerGram*factor);
  } else if(wastageMode==="value_pct") {
    wastageValue=roundMoney(baseGoldValue*wastagePercent/100);
  } else if(wastageMode!=="none") throw new Error("Choose a valid wastage method.");
  const makingMethod=clean(input.makingMethod||"per_gram",30);
  const makingInput=positiveNumber(input.makingInput||0,"making charge",100000000);
  let makingValue=0;
  if(makingMethod==="per_gram") makingValue=roundMoney(makingInput*netGoldWeight);
  else if(makingMethod==="percent") makingValue=roundMoney((baseGoldValue+wastageValue)*makingInput/100);
  else if(makingMethod==="flat") makingValue=roundMoney(makingInput);
  else throw new Error("Choose a valid making charge method.");
  const stoneCharges=positiveNumber(input.stoneCharges||0,"stone charges",100000000);
  const otherCharges=positiveNumber(input.otherCharges||0,"other charges",100000000);
  const hallmarkingCharges=positiveNumber(input.hallmarkingCharges||0,"hallmarking charges",100000000);
  const discountAmount=positiveNumber(input.discountAmount||0,"discount",100000000);
  const beforeDiscount=baseGoldValue+wastageValue+makingValue+stoneCharges+otherCharges+hallmarkingCharges;
  if(discountAmount>beforeDiscount) throw new Error("Discount cannot exceed the bill subtotal.");
  const taxableValue=roundMoney(beforeDiscount-discountAmount);
  const gstEnabled=Boolean(input.gstEnabled);
  let gstRate=0,gstMode="none",gstAmount=0;
  const customerName=clean(input.customerName,120);
  const customerAddress=clean(input.customerAddress,500);
  const customerGstin=clean(input.customerGstin,15).toUpperCase();
  const deliveryAddress=clean(input.deliveryAddress,500);
  const hsnCode=clean(input.hsnCode,8);
  const quantity=positiveNumber(input.quantity===undefined?1:input.quantity,"quantity",100000);
  const unit=clean(input.unit||"PCS",12).toUpperCase();
  const placeOfSupply=clean(input.placeOfSupply,80);
  const placeOfSupplyCode=clean(input.placeOfSupplyCode,2);
  if(gstEnabled) {
    const gstin=String(settings.gstin||"");
    const supplierStateCode=String(settings.businessStateCode||"");
    if(!settings.gstRegistered || !/^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(gstin)) throw new Error("GST billing is disabled until a valid business GSTIN and registration status are configured.");
    if(!clean(settings.registeredBusinessName,180) || !clean(settings.registeredAddress,500) || !clean(settings.businessState,80) || !/^\d{2}$/.test(supplierStateCode)) throw new Error("Complete the registered business legal name, registered address, state and state code before issuing a GST invoice.");
    if(!customerName) throw new Error("Enter the recipient's name for the GST invoice.");
    if(!/^\d{4,8}$/.test(hsnCode)) throw new Error("Enter the HSN code confirmed for this jewellery item.");
    if(quantity<=0 || !["PCS","SET","GMS"].includes(unit)) throw new Error("Enter a valid quantity and unit.");
    if(customerGstin && !/^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(customerGstin)) throw new Error("Enter a valid recipient GSTIN or leave it blank.");
    if(customerGstin && !customerAddress) throw new Error("Enter the registered recipient address when a recipient GSTIN is provided.");
    if(!placeOfSupply || !/^\d{2}$/.test(placeOfSupplyCode)) throw new Error("Enter the place of supply state and state code.");
    if(customerGstin && customerGstin.slice(0,2)!==placeOfSupplyCode) throw new Error("Recipient GSTIN state code and place-of-supply state code do not match.");
    if(gstMode==="intra" && placeOfSupplyCode!==supplierStateCode) throw new Error("For intra-state tax, the place-of-supply state code must match the supplier state code.");
    if(gstMode==="inter" && placeOfSupplyCode===supplierStateCode) throw new Error("For inter-state tax, the place-of-supply state code must differ from the supplier state code.");
    if(taxableValue>=50000 && !customerGstin && (!customerAddress || !deliveryAddress)) throw new Error("For an unregistered recipient and taxable value of ₹50,000 or more, enter the recipient and delivery addresses.");
    gstRate=3;
    gstAmount=roundMoney(taxableValue*gstRate/100);
  }
  const grandTotal=roundMoney(taxableValue+gstAmount);
  const gradeLabels={585:"14K (585)",750:"18K (750)",833:"20K (833)",916:"22K (916)",958:"23K (958)",995:"24KS (995)",999:"24KF (999)"};
  if(input.huid && !/^[A-Z0-9]{6}$/.test(String(input.huid).toUpperCase())) throw new Error("HUID must contain exactly six letters or numbers.");
  const purityLabel=clean(input.purityLabel||"",60) || gradeLabels[Math.round(fineness)] || (purityMode==="touch"?purityValue+" Touch ("+Math.round(fineness)+" fineness)":purityMode==="karat"?purityValue+"K":"Custom fineness "+Math.round(fineness));
  return {
    customerName,customerPhone:clean(input.customerPhone,20),customerAddress,customerGstin,deliveryAddress,hsnCode,quantity,unit,placeOfSupply,placeOfSupplyCode,
    itemName:clean(input.itemName||"Gold jewellery",160),huid:clean(input.huid,20),
    description:clean(input.description||"",1000),grossWeight,nonGoldWeight,netGoldWeight,
    purityMode,purityValue,purityLabel,finenessPpt:roundMoney(fineness),
    fineGoldContent:roundMoney(netGoldWeight*fineness/1000),
    rateBasis,ratePerGram,baseGoldValue,wastageMode,wastagePercent,wastageWeight,wastageValue,
    makingMethod,makingInput,makingValue,stoneCharges,otherCharges,hallmarkingCharges,discountAmount,
    taxableValue,gstEnabled,gstRate,gstMode,gstAmount,grandTotal,
    imageUrl:clean(input.imageUrl||"",500),notes:clean(input.notes||"",1200)
  };
}

async function saveMedia(env, file, folder = "catalogue") {
  const type = file.type || "";
  const extByType = {"image/jpeg":"jpg","image/png":"png","image/webp":"webp","image/avif":"avif","video/mp4":"mp4","video/webm":"webm"};
  const ext = extByType[type];
  if (!ext) throw new Error("Unsupported file type. Use JPG, PNG, WebP, AVIF, MP4 or WebM.");
  const isVideo = type.startsWith("video/");
  const max = isVideo ? 60*1024*1024 : 12*1024*1024;
  if (file.size > max) throw new Error(isVideo ? "Video must be under 60 MB." : "Image must be under 12 MB.");
  const key = `${folder}/${crypto.randomUUID()}.${ext}`;
  await env.MEDIA.put(key, file.stream(), { httpMetadata:{contentType:type,cacheControl:"public, max-age=86400"} });
  return { key, url:"/media/"+key, mediaType:isVideo?"video":"image", size:file.size };
}
function parseSegments(path) { return path.split("/").filter(Boolean).map(decodeURIComponent); }

export async function onRequest(context) {
  const { request, env } = context;
  const url = new URL(request.url);
  const segments = parseSegments(url.pathname.replace(/^\/api\/?/,""));
  const [area, action, recordId] = segments;
  const method = request.method.toUpperCase();

  if (!env.DB || !env.MEDIA) return fail("The database or media storage binding is not configured yet.", 503);
  if (method === "OPTIONS") return new Response(null,{status:204,headers:{"Allow":"GET,POST,PUT,PATCH,DELETE,OPTIONS"}});
  if (["POST","PUT","PATCH","DELETE"].includes(method) && !sameOrigin(request)) return fail("Cross-origin request blocked.",403);

  try {
    if (area === "public" && method === "GET") {
      const [settings, products, services, locations, feedback] = await Promise.all([
        readSettings(env),
        env.DB.prepare("SELECT * FROM products WHERE status='active' ORDER BY sort_order,name").all(),
        env.DB.prepare("SELECT * FROM services WHERE status='active' ORDER BY sort_order,name").all(),
        env.DB.prepare("SELECT * FROM locations WHERE status='active' ORDER BY sort_order,label").all(),
        env.DB.prepare("SELECT customer_name,rating,message,media_url,created_at FROM feedback WHERE status='published' AND consent_public=1 ORDER BY created_at DESC LIMIT 8").all()
      ]);
      return json({
        settings: {
          brandName:settings.brandName || "SRI HASH Jewellers",
          tagline:settings.tagline || "",
          description:settings.description || "",
          phone:settings.phone || "",
          alternatePhone:settings.alternatePhone || "",
          email:settings.email || "",
          serviceArea:settings.serviceArea || "",
          shopAddress:settings.shopAddress || "",
          mapQuery:settings.mapQuery || settings.shopAddress || settings.serviceArea || "",
          openingHours:settings.openingHours || "",
          googleReviewUrl:settings.googleReviewUrl || "",
          instagramUrl:settings.instagramUrl || "",
          facebookUrl:settings.facebookUrl || "",
          youtubeUrl:settings.youtubeUrl || "",
          registeredBusinessName:settings.showBusinessIdentifiers ? settings.registeredBusinessName || "" : "",
          gstin:settings.showBusinessIdentifiers ? settings.gstin || "" : "",
          postalCode:settings.showBusinessIdentifiers ? settings.postalCode || "" : "",
          announcement:settings.announcement || "",
          heroTitle:settings.heroTitle || "Jewellery that feels like yours.",
          heroDescription:settings.heroDescription || "",
          publicGoldEstimatorEnabled:Boolean(settings.publicGoldEstimatorEnabled),
          goldRate24k999:settings.publicGoldEstimatorEnabled && Number(settings.goldRate24k999)>0 ? Number(settings.goldRate24k999) : null,
          goldRateUpdatedAt:settings.publicGoldEstimatorEnabled ? settings.goldRateUpdatedAt || "" : "",
          gstRegistered:Boolean(settings.gstRegistered)
        },
        products:products.results.map(publicProduct),
        services:services.results.map(publicService),
        locations:locations.results.map(publicLocation),
        feedback:feedback.results
      });
    }

    if (area === "track" && method === "POST") {
      const data = await bodyJson(request);
      const event = clean(data.event,40);
      const target = clean(data.target,120);
      if (!ALLOWED_EVENTS.has(event)) return fail("Unsupported event.",400);
      await track(env,event,target,clean(data.visitorId,64));
      return json({ok:true});
    }

    if (area === "booking" && method === "POST") {
      if (await rateLimitPublic(request,env,"booking",10)) return fail("Too many booking requests. Please try again later.",429);
      const data = await bodyJson(request);
      if (clean(data.website,120)) return json({ok:true}); // honeypot
      const name = clean(data.name,100);
      const phone = clean(data.phone,20).replace(/[\s()-]/g,"");
      const email = clean(data.email,160);
      const serviceId = clean(data.serviceId,80);
      let serviceName = "";
      const date = clean(data.date,10);
      const time = clean(data.time,40);
      const notes = clean(data.notes,1200);
      const parsedDate = new Date(date + "T00:00:00Z");
      const validDate = /^\d{4}-\d{2}-\d{2}$/.test(date) && !Number.isNaN(parsedDate.getTime()) && parsedDate.toISOString().slice(0,10) === date;
      const localToday = new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Kolkata"}).format(new Date());
      if (name.length < 2) return fail("Enter your name.");
      if (!/^\+?\d{10,13}$/.test(phone)) return fail("Enter a valid phone number.");
      if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return fail("Enter a valid email address.");
      if (!validDate || date < localToday) return fail("Choose a valid future date.");
      if (!time) return fail("Choose your preferred time.");
      if (serviceId === "general") {
        serviceName = "General enquiry / consultation";
      } else {
        const service = await env.DB.prepare("SELECT name FROM services WHERE id=? AND status='active'").bind(serviceId).first();
        if (!service) return fail("Choose one of the currently available services.");
        serviceName = clean(service.name,100);
      }
      const ref = "SHJ-" + Math.random().toString(36).slice(2,9).toUpperCase();
      await env.DB.prepare("INSERT INTO bookings(id,booking_code,customer_name,phone,email,service_id,service_name,preferred_date,preferred_time,notes) VALUES(?,?,?,?,?,?,?,?,?,?)")
        .bind(id(),ref,name,phone,email,serviceId,serviceName,date,time,notes).run();
      await track(env,"booking_submit",serviceId || serviceName);
      return json({ok:true,bookingCode:ref,message:"Your request has been received. The team will contact you to confirm availability."},201);
    }

    if (area === "feedback" && method === "POST") {
      if (await rateLimitPublic(request,env,"feedback",8)) return fail("Too many feedback submissions. Please try again later.",429);
      const form = await request.formData();
      const name = clean(form.get("name"),100);
      const phone = clean(form.get("phone"),20).replace(/[\s()-]/g,"");
      const rating = Number(form.get("rating"));
      const message = clean(form.get("message"),1500);
      const consent = form.get("consentPublic") === "on" ? 1 : 0;
      const file = form.get("photo");
      if (!Number.isInteger(rating) || rating < 1 || rating > 5) return fail("Choose a rating from 1 to 5.");
      if (message.length < 8) return fail("Please add a little more detail to your feedback.");
      if (phone && !/^\+?\d{10,13}$/.test(phone)) return fail("Enter a valid phone number or leave it blank.");
      let mediaUrl = "";
      if (file && typeof file === "object" && file.size > 0) {
        if (!file.type.startsWith("image/")) return fail("Feedback attachment must be an image.");
        mediaUrl = (await saveMedia(env,file,"feedback")).url;
      }
      await env.DB.prepare("INSERT INTO feedback(id,customer_name,phone,rating,message,media_url,consent_public) VALUES(?,?,?,?,?,?,?)")
        .bind(id(),name,phone,rating,message,mediaUrl,consent).run();
      return json({ok:true,message:"Thank you. Your feedback has been sent for review."},201);
    }

    if (area === "admin" && action === "login" && method === "POST") {
      if (!env.ADMIN_PASSWORD_HASH || !env.ADMIN_SESSION_SECRET) return fail("Admin secrets are not configured. Follow the deployment setup guide.",503);
      const throttle = await authThrottle(request,env);
      if (throttle.blocked) return fail("Too many attempts. Try again after 15 minutes.",429);
      const data = await bodyJson(request);
      const ok = await verifyPassword(String(data.password || ""),env.ADMIN_PASSWORD_HASH);
      if (!ok) {
        await recordLoginFailure(env,throttle);
        return fail("Incorrect password.",401);
      }
      await env.DB.prepare("DELETE FROM login_attempts WHERE ip_hash=?").bind(throttle.hash).run();
      const token = await createSession(env.ADMIN_SESSION_SECRET);
      return json({ok:true},200,{"set-cookie":cookie(token)});
    }

    if (area === "admin" && action === "logout" && method === "POST") {
      return json({ok:true},200,{"set-cookie":cookie("",0)});
    }

    if (area === "admin" && action === "me" && method === "GET") {
      return (await isAdmin(request,env)) ? json({authenticated:true}) : fail("Not signed in.",401);
    }

    if (area === "admin") {
      const authError = await requireAdmin(request,env);
      if (authError) return authError;

      if (action === "data" && method === "GET") {
        const [settings,products,services,locations,bookings,feedback] = await Promise.all([
          readSettings(env),
          env.DB.prepare("SELECT * FROM products ORDER BY updated_at DESC").all(),
          env.DB.prepare("SELECT * FROM services ORDER BY sort_order,name").all(),
          env.DB.prepare("SELECT * FROM locations ORDER BY sort_order,label").all(),
          env.DB.prepare("SELECT * FROM bookings ORDER BY created_at DESC LIMIT 200").all(),
          env.DB.prepare("SELECT * FROM feedback ORDER BY created_at DESC LIMIT 200").all()
        ]);
        return json({settings,products:products.results,services:services.results,locations:locations.results,bookings:bookings.results,feedback:feedback.results});
      }

      if (action === "overview" && method === "GET") {
        const [products,bookings,openBookings,feedback,views,uniqueVisitors,topProducts,recentBookings] = await Promise.all([
          env.DB.prepare("SELECT COUNT(*) AS total FROM products").first(),
          env.DB.prepare("SELECT COUNT(*) AS total FROM bookings").first(),
          env.DB.prepare("SELECT COUNT(*) AS total FROM bookings WHERE status IN ('pending','reschedule_requested')").first(),
          env.DB.prepare("SELECT COUNT(*) AS total FROM feedback WHERE status='pending'").first(),
          env.DB.prepare("SELECT COALESCE(SUM(event_count),0) AS total FROM analytics_daily WHERE event_type='page_view'").first(),
          env.DB.prepare("SELECT COUNT(DISTINCT visitor_hash) AS total FROM analytics_visitors WHERE day >= date('now','-29 days')").first(),
          env.DB.prepare("SELECT target_id AS product_id,SUM(event_count) AS views FROM analytics_daily WHERE event_type='product_view' AND target_id<>'' GROUP BY target_id ORDER BY views DESC LIMIT 5").all(),
          env.DB.prepare("SELECT booking_code,customer_name,service_name,preferred_date,status,created_at FROM bookings ORDER BY created_at DESC LIMIT 6").all()
        ]);
        return json({products:products.total,bookings:bookings.total,openBookings:openBookings.total,pendingFeedback:feedback.total,pageViews:views.total,uniqueBrowsers:uniqueVisitors.total,topProducts:topProducts.results,recentBookings:recentBookings.results});
      }

      if (action === "google-reviews" && method === "GET") {
        const required = ["GOOGLE_CLIENT_ID","GOOGLE_CLIENT_SECRET","GOOGLE_REFRESH_TOKEN","GOOGLE_ACCOUNT_ID","GOOGLE_LOCATION_ID"];
        if (required.some(key => !env[key])) {
          return json({configured:false,message:"Connect a verified Google Business Profile and add its OAuth credentials and account/location IDs in Cloudflare secrets."});
        }
        const tokenResponse = await fetch("https://oauth2.googleapis.com/token",{
          method:"POST",
          headers:{"content-type":"application/x-www-form-urlencoded"},
          body:new URLSearchParams({
            client_id:env.GOOGLE_CLIENT_ID,
            client_secret:env.GOOGLE_CLIENT_SECRET,
            refresh_token:env.GOOGLE_REFRESH_TOKEN,
            grant_type:"refresh_token"
          })
        });
        const tokenData = await tokenResponse.json().catch(()=>({}));
        if (!tokenResponse.ok || !tokenData.access_token) return json({configured:true,error:"Google sign-in token refresh failed. Check the owner OAuth secrets."},502);
        const parent = "accounts/"+encodeURIComponent(env.GOOGLE_ACCOUNT_ID)+"/locations/"+encodeURIComponent(env.GOOGLE_LOCATION_ID);
        const reviewsUrl = new URL("https://mybusiness.googleapis.com/v4/"+parent+"/reviews");
        reviewsUrl.searchParams.set("pageSize","50");
        reviewsUrl.searchParams.set("orderBy","updateTime desc");
        const reviewsResponse = await fetch(reviewsUrl,{headers:{Authorization:"Bearer "+tokenData.access_token}});
        const reviewsData = await reviewsResponse.json().catch(()=>({}));
        if (!reviewsResponse.ok) {
          const reason = reviewsData.error?.message || "Google Business Profile API rejected this request.";
          return json({configured:true,error:reason},502);
        }
        const ratingMap = {ONE:1,TWO:2,THREE:3,FOUR:4,FIVE:5};
        return json({
          configured:true,
          averageRating:reviewsData.averageRating ?? null,
          totalReviewCount:reviewsData.totalReviewCount ?? 0,
          reviews:(reviewsData.reviews||[]).map(review=>({
            name:review.reviewer?.isAnonymous ? "Google user" : (review.reviewer?.displayName || "Google reviewer"),
            rating:ratingMap[review.starRating] || 0,
            comment:review.comment || "",
            createTime:review.createTime || "",
            updateTime:review.updateTime || "",
            reply:review.reviewReply?.comment || "",
            anonymous:Boolean(review.reviewer?.isAnonymous)
          }))
        });
      }

      if (action === "gold-bills" && method === "GET") {
        if (recordId) {
          const bill=await env.DB.prepare("SELECT * FROM gold_bills WHERE id=?").bind(recordId).first();
          if(!bill) return fail("Gold bill not found.",404);
          return json({...bill,bill:JSON.parse(bill.bill_json)});
        }
        const bills=await env.DB.prepare("SELECT id,bill_number,bill_type,status,customer_name,customer_phone,item_name,net_gold_weight,purity_label,grand_total,created_at FROM gold_bills ORDER BY created_at DESC LIMIT 100").all();
        return json({bills:bills.results});
      }
      if (action === "gold-bills" && method === "POST") {
        const input=await bodyJson(request);
        const settings=await readSettings(env);
        const calculated=calculateGoldBill(input,settings);
        const billType=calculated.gstEnabled?"tax_invoice":"estimate";
        const parts=new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Kolkata",year:"numeric",month:"2-digit"}).formatToParts(new Date());
        const calendarYear=Number(parts.find(part=>part.type==="year")?.value);
        const calendarMonth=Number(parts.find(part=>part.type==="month")?.value);
        const financialYearStart=calendarMonth>=4?calendarYear:calendarYear-1;
        const financialYear=String(financialYearStart).slice(-2)+"-"+String(financialYearStart+1).slice(-2);
        const series=billType==="tax_invoice"?"SHJ":"EST";
        const sequence=await env.DB.prepare("INSERT INTO bill_sequences(series,financial_year,last_number) VALUES(?,?,1) ON CONFLICT(series,financial_year) DO UPDATE SET last_number=last_number+1 RETURNING last_number").bind(series,financialYear).first();
        const serial=String(sequence?.last_number||0).padStart(6,"0");
        const billNumber=series+"/"+financialYear+"/"+serial;
        if(!sequence || billNumber.length>16) throw new Error("The invoice sequence has reached the supported 16-character limit. Review the invoice series configuration.");
        const billId=id();
        const snapshot={...calculated,billNumber,billType,businessName:settings.registeredBusinessName||settings.brandName||"SRI HASH Jewellers",businessAddress:calculated.gstEnabled?(settings.registeredAddress||settings.shopAddress): (settings.shopAddress||settings.serviceArea||""),businessGSTIN:calculated.gstEnabled?settings.gstin:"",businessState:settings.businessState||"",businessStateCode:settings.businessStateCode||"",generatedAt:new Date().toISOString(),gstRegistered:Boolean(settings.gstRegistered)};
        await env.DB.prepare("INSERT INTO gold_bills(id,bill_number,bill_type,customer_name,customer_phone,item_name,gross_weight,non_gold_weight,net_gold_weight,purity_label,fineness_ppt,rate_basis,rate_per_gram,base_gold_value,wastage_mode,wastage_percent,wastage_weight,wastage_value,making_method,making_input,making_value,stone_charges,other_charges,hallmarking_charges,discount_amount,taxable_value,gst_rate,gst_mode,gst_amount,grand_total,image_url,bill_json) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)")
          .bind(billId,billNumber,billType,calculated.customerName,calculated.customerPhone,calculated.itemName,calculated.grossWeight,calculated.nonGoldWeight,calculated.netGoldWeight,calculated.purityLabel,calculated.finenessPpt,calculated.rateBasis,calculated.ratePerGram,calculated.baseGoldValue,calculated.wastageMode,calculated.wastagePercent,calculated.wastageWeight,calculated.wastageValue,calculated.makingMethod,calculated.makingInput,calculated.makingValue,calculated.stoneCharges,calculated.otherCharges,calculated.hallmarkingCharges,calculated.discountAmount,calculated.taxableValue,calculated.gstRate,calculated.gstMode,calculated.gstAmount,calculated.grandTotal,calculated.imageUrl,JSON.stringify(snapshot)).run();
        return json({ok:true,id:billId,bill:snapshot},201);
      }
      if (action === "gold-bills" && recordId && method === "PATCH") {
        const input=await bodyJson(request);
        if(clean(input.status,20)!=="void") return fail("Only void status is supported. Issued bills are retained for audit history.");
        await env.DB.prepare("UPDATE gold_bills SET status='void' WHERE id=?").bind(recordId).run();
        return json({ok:true});
      }
      if (action === "analytics" && method === "GET") {
        const from = clean(url.searchParams.get("from"),10) || new Date(Date.now()-29*86400000).toISOString().slice(0,10);
        const to = clean(url.searchParams.get("to"),10) || new Date().toISOString().slice(0,10);
        if (!/^\d{4}-\d{2}-\d{2}$/.test(from) || !/^\d{4}-\d{2}-\d{2}$/.test(to)) return fail("Invalid date range.");
        const [rows, visitorCount] = await Promise.all([
          env.DB.prepare("SELECT day,event_type,target_id,event_count FROM analytics_daily WHERE day BETWEEN ? AND ? ORDER BY day,event_type").bind(from,to).all(),
          env.DB.prepare("SELECT COUNT(DISTINCT visitor_hash) AS total FROM analytics_visitors WHERE day BETWEEN ? AND ?").bind(from,to).first()
        ]);
        const totals = {};
        const byDay = {};
        const topProducts = {};
        for (const row of rows.results) {
          totals[row.event_type]=(totals[row.event_type]||0)+row.event_count;
          byDay[row.day]=(byDay[row.day]||0)+row.event_count;
          if(row.event_type==="product_view" && row.target_id) topProducts[row.target_id]=(topProducts[row.target_id]||0)+row.event_count;
        }
        return json({from,to,totals,byDay,visitors:Number(visitorCount?.total)||0,topProducts:Object.entries(topProducts).map(([productId,count])=>({productId,count})).sort((a,b)=>b.count-a.count).slice(0,20)});
      }

      if (action === "settings" && method === "PUT") {
        const data = await bodyJson(request);
        const existing = await readSettings(env);
        const allowed = ["brandName","tagline","description","phone","alternatePhone","email","serviceArea","shopAddress","mapQuery","openingHours","googleReviewUrl","instagramUrl","facebookUrl","youtubeUrl","registeredBusinessName","registeredAddress","businessState","businessStateCode","gstin","postalCode","businessRegistrationNote","showBusinessIdentifiers","announcement","heroTitle","heroDescription","gstRegistered","publicGoldEstimatorEnabled","goldRate24k999","goldRateUpdatedAt"];
        const next = {...existing};
        for (const key of allowed) {
          if (Object.hasOwn(data,key)) {
            if (["showBusinessIdentifiers","gstRegistered","publicGoldEstimatorEnabled"].includes(key)) next[key] = Boolean(data[key]);
            else next[key] = clean(data[key], key==="description"||key==="heroDescription"||key==="businessRegistrationNote"?2000:500);
          }
        }
        if (next.publicGoldEstimatorEnabled && !(Number(next.goldRate24k999)>0)) return fail("Enter a valid 24K 999 reference rate before publishing the customer estimator.");
        if (next.gstRegistered && !/^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(String(next.gstin||""))) return fail("Enter a structurally valid GSTIN before enabling GST billing.");
        if (next.gstRegistered && (!clean(next.registeredBusinessName,180) || !clean(next.registeredAddress,500) || !clean(next.businessState,80) || !/^\d{2}$/.test(String(next.businessStateCode||"")))) return fail("Enter the registered legal name, registered address, state and state code before enabling GST billing.");
        await env.DB.prepare("UPDATE site_settings SET data=?,updated_at=CURRENT_TIMESTAMP WHERE id=1").bind(JSON.stringify(next)).run();
        return json({ok:true,settings:next});
      }

      const resource = action;
      if (["products","services","locations"].includes(resource)) {
        const table = resource;
        const fields = resource === "products"
          ? ["name","category","description","image_url","media_type","price_label","status","sort_order"]
          : resource === "services"
            ? ["name","description","status","sort_order"]
            : ["label","address","map_url","phone","hours","status","sort_order"];
        const idField = recordId || "";
        if (method === "POST" && !idField) {
          const data = await bodyJson(request);
          const values = fields.map(key => key==="sort_order" ? Number(data.sort_order)||0 : clean(data[key],key==="description"?2000:500));
          const newId = id();
          const columns = ["id",...fields];
          await env.DB.prepare(`INSERT INTO ${table}(${columns.join(",")}) VALUES(${columns.map(()=>"?").join(",")})`).bind(newId,...values).run();
          return json({ok:true,id:newId},201);
        }
        if (method === "PUT" && idField) {
          const data = await bodyJson(request);
          const assignments = fields.filter(key => Object.hasOwn(data,key));
          if (!assignments.length) return fail("No fields to update.");
          const values = assignments.map(key=>key==="sort_order"?Number(data[key])||0:clean(data[key],key==="description"?2000:500));
          await env.DB.prepare(`UPDATE ${table} SET ${assignments.map(k=>k+"=?").join(",")},updated_at=CURRENT_TIMESTAMP WHERE id=?`).bind(...values,idField).run();
          return json({ok:true});
        }
        if (method === "DELETE" && idField) {
          await env.DB.prepare(`DELETE FROM ${table} WHERE id=?`).bind(idField).run();
          return json({ok:true});
        }
      }

      if (resource === "bookings" && recordId && method === "PATCH") {
        const data = await bodyJson(request);
        const status = clean(data.status,40);
        const note = clean(data.ownerNote,1200);
        const allowed = ["pending","confirmed","reschedule_requested","completed","cancelled","declined"];
        if (!allowed.includes(status)) return fail("Invalid booking status.");
        await env.DB.prepare("UPDATE bookings SET status=?,owner_note=?,updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(status,note,recordId).run();
        return json({ok:true});
      }

      if (resource === "feedback" && recordId && method === "PATCH") {
        const data = await bodyJson(request);
        const status = clean(data.status,20);
        if (!["pending","published","rejected"].includes(status)) return fail("Invalid feedback status.");
        await env.DB.prepare("UPDATE feedback SET status=?,updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(status,recordId).run();
        return json({ok:true});
      }

      if (resource === "media" && method === "POST") {
        const form = await request.formData();
        const file = form.get("file");
        if (!file || typeof file !== "object" || !file.size) return fail("Choose a file to upload.");
        const folder = form.get("folder")==="feedback" ? "feedback" : "catalogue";
        const saved = await saveMedia(env,file,folder);
        return json({ok:true,...saved},201);
      }
      if (resource === "media" && recordId && method === "DELETE") {
        const key = segments.slice(2).join("/");
        if (!key || key.includes("..")) return fail("Invalid media key.");
        await env.MEDIA.delete(key);
        return json({ok:true});
      }
    }
    return fail("Route not found.",404);
  } catch (error) {
    return json({error:error?.message || "Unexpected server error."},500);
  }
}
