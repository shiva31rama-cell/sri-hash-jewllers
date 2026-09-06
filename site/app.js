// ============================================================
// SRI HASH JEWELLERS — CATALOGUE BRAIN
// ============================================================
// WHEN TO USE: Keep catalogue data in one place so the UI can be
// changed without rewriting every product card.
// FUTURE: replace this array with GET /api/products once a backend
// and database are introduced. Never put secret API keys here.
// IMPORTANT: These are reference/design images. Do not display a
// price, purity, weight, availability, or stock claim unless the
// business has confirmed it for that specific item.
const PRODUCTS = [
  {id:'sh-01',name:'Temple Necklace Set',category:'Necklaces',image:'../assets/jewellery/01.webp'},
  {id:'sh-02',name:'Coin Necklace',category:'Necklaces',image:'../assets/jewellery/02.webp'},
  {id:'sh-03',name:'Ruby Pendant Necklace',category:'Pendants',image:'../assets/jewellery/03.webp'},
  {id:'sh-04',name:'Lakshmi Temple Necklace',category:'Bridal',image:'../assets/jewellery/04.webp'},
  {id:'sh-05',name:'Traditional Jhumka Earrings',category:'Earrings',image:'../assets/jewellery/05.webp'},
  {id:'sh-06',name:'Temple Waist Belt',category:'Bridal',image:'../assets/jewellery/06.webp'},
  {id:'sh-07',name:'Peacock Pendant',category:'Pendants',image:'../assets/jewellery/07.webp'},
  {id:'sh-08',name:'Gold Drop Necklace',category:'Necklaces',image:'../assets/jewellery/08.webp'},
  {id:'sh-09',name:'Lakshmi Waist Belt',category:'Bridal',image:'../assets/jewellery/09.webp'},
  {id:'sh-10',name:'Classic Gold Bangles',category:'Bangles',image:'../assets/jewellery/10.webp'},
  {id:'sh-11',name:'Traditional Necklace Set',category:'Necklaces',image:'../assets/jewellery/11.webp'},
  {id:'sh-12',name:'Bridal Jewellery Set',category:'Bridal',image:'../assets/jewellery/12.webp'},
  {id:'sh-13',name:'Lakshmi Gold Bracelet',category:'Bracelets',image:'../assets/jewellery/13.webp'},
  {id:'sh-14',name:'Gold Ring',category:'Rings',image:'../assets/jewellery/14.webp'},
  {id:'sh-15',name:'Classic Gold Bangles II',category:'Bangles',image:'../assets/jewellery/15.webp'},
  {id:'sh-16',name:'Silver Jewellery Set',category:'Silver',image:'../assets/jewellery/16.webp'},
  {id:'sh-17',name:'Temple Jewellery Set',category:'Bridal',image:'../assets/jewellery/17.webp'},
  {id:'sh-18',name:'Red Accent Chain',category:'Chains',image:'../assets/jewellery/18.webp'},
  {id:'sh-19',name:'Traditional Gold Necklace',category:'Necklaces',image:'../assets/jewellery/19.webp'},
  {id:'sh-20',name:'Silver Pooja Set',category:'Silver',image:'../assets/jewellery/20.webp'},
  {id:'sh-21',name:'Vaishnava Gold Bangle',category:'Bangles',image:'../assets/jewellery/21.webp'}
];

const categories = ['All', ...new Set(PRODUCTS.map(p => p.category))];
let active = 'All';
const chips = document.querySelector('#chips');
const catalog = document.querySelector('#catalog');

function safeText(value){
  return String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}

function whatsapp(message){
  // WHEN TO USE: Direct enquiry without requiring customer login.
  window.open('https://wa.me/918309535451?text=' + encodeURIComponent(message), '_blank', 'noopener');
}

function renderChips(){
  chips.innerHTML = categories.map(c => `<button class="chip ${c===active?'active':''}" data-cat="${safeText(c)}">${safeText(c)}</button>`).join('');
  chips.querySelectorAll('.chip').forEach(b => b.addEventListener('click', () => {
    active = b.dataset.cat;
    renderChips();
    renderProducts();
  }));
}

function renderProducts(){
  const list = PRODUCTS.filter(p => active === 'All' || p.category === active);
  catalog.innerHTML = list.map(p => `
    <article class="card">
      <div class="visual">
        <img src="${p.image}" alt="${safeText(p.name)}" loading="lazy" onerror="this.closest('.visual').innerHTML='<span>Image coming soon</span>'">
      </div>
      <div class="cardBody">
        <div class="eyebrow">${safeText(p.category)}</div>
        <h3>${safeText(p.name)}</h3>
        <p class="muted">Reference design. Final specifications and pricing are confirmed directly before an order.</p>
        <div class="cardActions">
          <button class="btn primary" data-enquire="${p.id}">Enquire</button>
          <button class="btn gold" data-custom="${safeText(p.category)}">Customise</button>
        </div>
      </div>
    </article>`).join('');

  catalog.querySelectorAll('[data-enquire]').forEach(b => b.addEventListener('click', () => {
    const p = PRODUCTS.find(x => x.id === b.dataset.enquire);
    whatsapp(`Hello SRI HASH Jewellers. I am interested in the ${p.name} (${p.category}) reference design. Please share the current options and final pricing.`);
  }));

  catalog.querySelectorAll('[data-custom]').forEach(b => b.addEventListener('click', () => {
    const type = b.dataset.custom;
    const select = document.querySelector('#jewelType');
    if(select) select.value = type;
    document.querySelector('#custom')?.scrollIntoView({behavior:'smooth'});
  }));
}

// Mobile navigation — no third-party dependency.
document.querySelector('#menuBtn')?.addEventListener('click', () => document.querySelector('#navLinks')?.classList.toggle('open'));

// Custom enquiry: prepares a message; it does NOT falsely claim the order is confirmed.
document.querySelector('#customForm')?.addEventListener('submit', e => {
  e.preventDefault();
  const n=document.querySelector('#customerName').value.trim();
  const p=document.querySelector('#customerPhone').value.trim();
  const t=document.querySelector('#jewelType').value;
  const r=document.querySelector('#requirements').value.trim();
  whatsapp(`Hello SRI HASH Jewellers.\nName: ${n}\nPhone: ${p}\nJewellery: ${t}\nRequirement: ${r || 'Please contact me to discuss.'}`);
});

document.querySelector('#quickForm')?.addEventListener('submit', e => {
  e.preventDefault();
  const n=document.querySelector('#quickName').value.trim();
  const p=document.querySelector('#quickPhone').value.trim();
  const m=document.querySelector('#quickMessage').value.trim();
  whatsapp(`Hello SRI HASH Jewellers.\nName: ${n}\nPhone: ${p}\nEnquiry: ${m}`);
});

document.querySelector('#brandLogo').src='../assets/brand/logo.png';
document.querySelector('#year').textContent=new Date().getFullYear();
renderChips();
renderProducts();
