// SRI HASH website brain: catalogue filtering + enquiry helpers.
// WHEN TO USE: static Cloudflare Pages frontend where no backend is required yet.
// FUTURE: replace the PRODUCTS array with GET /api/products when the catalogue becomes database-backed.
const PRODUCTS = [
  {id:'sh-necklace-01',name:'Temple Necklace Set',category:'Necklaces',image:'../assets/jewellery/01.jpg',note:'Reference design — confirm final details before order.'},
  {id:'sh-bangle-02',name:'Engraved Gold Bangles',category:'Bangles',image:'../assets/jewellery/02.jpg',note:'Reference design — confirm final details before order.'},
  {id:'sh-ring-03',name:'Cluster Ring',category:'Rings',image:'../assets/jewellery/03.jpg',note:'Reference design — confirm final details before order.'},
  {id:'sh-pendant-04',name:'Traditional Pendant',category:'Pendants',image:'../assets/jewellery/04.jpg',note:'Reference design — confirm final details before order.'},
  {id:'sh-earring-05',name:'Jhumka Earrings',category:'Earrings',image:'../assets/jewellery/05.jpg',note:'Reference design — confirm final details before order.'},
  {id:'sh-bridal-06',name:'Bridal Necklace Collection',category:'Bridal',image:'../assets/jewellery/06.jpg',note:'Reference design — confirm final details before order.'},
  {id:'sh-bracelet-07',name:'Ornate Bracelet',category:'Bracelets',image:'../assets/jewellery/07.jpg',note:'Reference design — confirm final details before order.'},
  {id:'sh-chain-08',name:'Classic Gold Chain',category:'Chains',image:'../assets/jewellery/08.jpg',note:'Reference design — confirm final details before order.'},
  {id:'sh-men-09',name:"Men's Gold Ring",category:"Men's Jewellery",image:'../assets/jewellery/09.jpg',note:'Reference design — confirm final details before order.'},
  {id:'sh-kids-10',name:'Kids Jewellery Idea',category:'Kids',image:'../assets/jewellery/10.jpg',note:'Reference design — confirm final details before order.'},
  {id:'sh-custom-11',name:'Custom Gold Design',category:'Custom',image:'../assets/jewellery/11.jpg',note:'Bring your reference image and discuss the design.'},
  {id:'sh-daily-12',name:'Daily Wear Jewellery',category:'Daily Wear',image:'../assets/jewellery/12.jpg',note:'Reference design — confirm final details before order.'}
];

const categories = ['All', ...new Set(PRODUCTS.map(p=>p.category))];
let active = 'All';
const chips = document.querySelector('#chips');
const catalog = document.querySelector('#catalog');

function safeText(value){return String(value ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
function renderChips(){chips.innerHTML=categories.map(c=>`<button class="chip ${c===active?'active':''}" data-cat="${safeText(c)}">${safeText(c)}</button>`).join('');chips.querySelectorAll('.chip').forEach(b=>b.addEventListener('click',()=>{active=b.dataset.cat;renderChips();renderProducts();}));}
function whatsapp(message){window.open('https://wa.me/918309535451?text='+encodeURIComponent(message),'_blank','noopener');}
function renderProducts(){const list=PRODUCTS.filter(p=>active==='All'||p.category===active);catalog.innerHTML=list.map(p=>`<article class="card"><div class="visual"><img src="${p.image}" alt="${safeText(p.name)}" loading="lazy" onerror="this.closest('.visual').innerHTML='<span>Image coming soon</span>'"></div><div class="cardBody"><div class="eyebrow">${safeText(p.category)}</div><h3>${safeText(p.name)}</h3><p class="muted">${safeText(p.note)}</p><div class="cardActions"><button class="btn primary" data-enquire="${p.id}">Enquire</button><button class="btn gold" data-custom="${p.category}">Customise</button></div></div></article>`).join('');catalog.querySelectorAll('[data-enquire]').forEach(b=>b.addEventListener('click',()=>{const p=PRODUCTS.find(x=>x.id===b.dataset.enquire);whatsapp(`Hello SRI HASH Jewellers. I am interested in the ${p.name} (${p.category}) design. Please share availability and final pricing.`);}));catalog.querySelectorAll('[data-custom]').forEach(b=>b.addEventListener('click',()=>{document.querySelector('#jewelType').value=b.dataset.custom;document.querySelector('#custom').scrollIntoView({behavior:'smooth'});}));}

// Mobile navigation. No third-party library is required, keeping the deployment lightweight.
document.querySelector('#menuBtn').addEventListener('click',()=>document.querySelector('#navLinks').classList.toggle('open'));

// Custom jewellery form: prepares a WhatsApp enquiry rather than claiming the order is automatically confirmed.
document.querySelector('#customForm').addEventListener('submit',e=>{e.preventDefault();const n=document.querySelector('#customerName').value.trim(),p=document.querySelector('#customerPhone').value.trim(),t=document.querySelector('#jewelType').value,r=document.querySelector('#requirements').value.trim();whatsapp(`Hello SRI HASH Jewellers.\nName: ${n}\nPhone: ${p}\nJewellery: ${t}\nRequirement: ${r||'Please contact me to discuss.'}`);});

document.querySelector('#quickForm').addEventListener('submit',e=>{e.preventDefault();const n=document.querySelector('#quickName').value.trim(),p=document.querySelector('#quickPhone').value.trim(),m=document.querySelector('#quickMessage').value.trim();whatsapp(`Hello SRI HASH Jewellers.\nName: ${n}\nPhone: ${p}\nEnquiry: ${m}`);});

document.querySelector('#brandLogo').src='../assets/brand/logo.png';
document.querySelector('#year').textContent=new Date().getFullYear();
renderChips();renderProducts();
