const WHATSAPP = '8424904115';
const DELIVERY = 40, FREE_FROM = 499, KEY = 'pizzaro-cart';

// [id, name, price, vegetarian, photo ID, description]
const PIZZAS = [
  ['marg', 'Margherita', 199, true, '1574071318508-1cdbab80d002', 'San Marzano-style tomato, mozzarella and fresh basil.'],
  ['farm', 'Farmhouse Pizza', 299, true, '1565299624946-b28f40a0ae38', 'Capsicum, onion, tomato and mushroom on a cheesy base.'],
  ['pepp', 'Pepperoni Pizza', 349, false, '1628840042765-356cda07504e', 'Crisp-edged pepperoni and stretchy mozzarella.'],
  ['bbq', 'BBQ Chicken Pizza', 399, false, '1594007654729-407eedc4be65', 'Smoky barbecue chicken, red onion and coriander.'],
  ['mex', 'Mexican Wave', 329, true, '1571407970349-bc81e7e96d47', 'Jalapeño, sweet corn, peppers and a spicy sauce.'],
  ['burst', 'Cheese Burst Pizza', 379, true, '1604382354936-07c5d9983bd3', 'A molten cheese-filled crust with extra mozzarella.']
];

const $ = s => document.querySelector(s);
const $$ = s => document.querySelectorAll(s);
const money = n => '₹' + n.toLocaleString('en-IN');
const find = id => PIZZAS.find(p => p[0] === id);
const waLink = text => `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(text)}`;

// Menu cards
$('#products').innerHTML = PIZZAS.map(([id, name, price, veg, img, desc]) => `
  <article class="card reveal">
    <div class="photo"><img src="https://images.unsplash.com/photo-${img}?auto=format&fit=crop&w=700&q=80" alt="${name}" loading="lazy"></div>
    <div class="body">
      <span class="tag ${veg ? '' : 'non'}">${veg ? '🟢 Vegetarian' : '🔴 Non-Vegetarian'}</span>
      <h3>${name}</h3><p>${desc}</p>
      <div class="buy"><span class="price">${money(price)}</span><button class="btn red" data-add="${id}">Add to Cart</button></div>
    </div>
  </article>`).join('');

// Fallback if a photo cannot load
$$('.photo img').forEach(img => {
  const fail = () => {
    img.parentElement.classList.add('broken');
    img.parentElement.setAttribute('aria-label', img.alt);
    img.replaceWith('🍕');
  };
  if (img.complete && !img.naturalWidth && img.loading !== 'lazy') fail();
  else img.addEventListener('error', fail);
});

// Cart, stored as { id: quantity }
let cart = {};
try {
  const saved = JSON.parse(localStorage.getItem(KEY)) || {};
  for (const [id, q] of Object.entries(saved))
    if (find(id) && Number.isInteger(q) && q > 0) cart[id] = q;
} catch (e) { /* storage unavailable or corrupt: start empty */ }

function totals() {
  const entries = Object.entries(cart);
  const count = entries.reduce((n, [, q]) => n + q, 0);
  const subtotal = entries.reduce((n, [id, q]) => n + find(id)[2] * q, 0);
  const delivery = !subtotal || subtotal >= FREE_FROM ? 0 : DELIVERY;
  return { entries, count, subtotal, delivery, total: subtotal + delivery };
}

function render() {
  const t = totals();
  $('#count').textContent = t.count;
  $('#items').innerHTML = t.entries.map(([id, q]) => {
    const [, name, price] = find(id);
    return `<div class="row">
      <div><strong>${name}</strong><br>${money(price * q)}<button class="remove" data-remove="${id}">Remove</button></div>
      <div class="qty"><button data-dec="${id}" aria-label="Decrease ${name}">−</button>${q}<button data-add="${id}" aria-label="Increase ${name}">+</button></div>
    </div>`;
  }).join('') || '<p>Your cart is empty. Add a pizza from the menu to get started.</p>';
  $('#subtotal').textContent = money(t.subtotal);
  $('#delivery').textContent = t.delivery ? money(t.delivery) : 'Free';
  $('#total').textContent = money(t.total);
  $('#checkout').disabled = !t.count;
  try { localStorage.setItem(KEY, JSON.stringify(cart)); } catch (e) {}
}

let toastTimer;
function toast(msg) {
  $('#toast').textContent = msg;
  $('#toast').classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $('#toast').classList.remove('show'), 1800);
}

const setCart = open => {
  $('#cart').classList.toggle('open', open);
  $('#overlay').classList.toggle('open', open);
  document.body.style.overflow = open ? 'hidden' : '';
};
const setNav = open => {
  $('#links').classList.toggle('open', open);
  $('#burger').classList.toggle('open', open);
  $('#burger').setAttribute('aria-expanded', open);
};

document.addEventListener('click', e => {
  const b = e.target.closest('button, a');
  if (!b) return;
  const { add, dec, remove } = b.dataset;
  if (add) {
    cart[add] = (cart[add] || 0) + 1;
    render();
    if (!b.closest('#cart')) toast(`${find(add)[1]} added to cart`);
  }
  if (dec) { if (--cart[dec] < 1) delete cart[dec]; render(); }
  if (remove) { delete cart[remove]; render(); }
});

$('#cartBtn').onclick = () => { setNav(false); setCart(true); };
$('#close').onclick = $('#overlay').onclick = () => setCart(false);
$('#burger').onclick = () => setNav(!$('#links').classList.contains('open'));
$$('#links a, .logo').forEach(a => a.addEventListener('click', () => setNav(false)));
document.addEventListener('keydown', e => { if (e.key === 'Escape') { setCart(false); setNav(false); } });

const DB_URL = 'https://kreqphwwumerweigvqzc.supabase.co';
const DB_KEY = 'sb_publishable_9X5gQE50x5G2mRPamXhViQ_Tvr3reYs';

$('#checkout').onclick = async () => {
  const name = $('#cname').value.trim();
  const phone = $('#cphone').value.trim();
  if (!name || !phone) return toast('Enter your name and phone');

  const t = totals();
  const items = t.entries.map(([id, q]) => ({ item: find(id)[1], qty: q }));

  try {
    const res = await fetch(`${DB_URL}/rest/v1/orders`, {
      method: 'POST',
      headers: { apikey: DB_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, phone, items, total: t.total })
    });
    if (!res.ok) throw new Error(await res.text());
    cart = {};
    render();
    toast('Order saved!');
  } catch (err) {
    console.error(err);
    toast('Order was not saved');
  }
};
$('#news').onsubmit = e => {
  e.preventDefault();
  // Demo only: connect this to your email service to store addresses
  $('#newsMsg').textContent = 'Thanks for subscribing!';
  e.target.reset();
};

// Scroll reveal
const observer = new IntersectionObserver(list => list.forEach(x => {
  if (x.isIntersecting) { x.target.classList.add('seen'); observer.unobserve(x.target); }
}), { threshold: .12 });
$$('.reveal').forEach(el => observer.observe(el));

addEventListener('scroll', () => $('#top').classList.toggle('show', scrollY > 600), { passive: true });
$('#top').onclick = () => scrollTo({ top: 0, behavior: 'smooth' });

$('#year').textContent = new Date().getFullYear();
render();
setTimeout(() => $('#loader').classList.add('done'), 700);

