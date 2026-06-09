/* FULL-STACK API AND WEBSOCKET CLIENT INTEGRATION */

const BACKEND_URL = 'http://localhost:3001';
const WS_URL = 'ws://localhost:3001';

let ws;
let trackedRoutes = [];
let activeSearchResults = [];
let activeBusResults = []; 
let activeHotelResults = []; 
let activeChatPartner = null;
let currentBookingFlight = null;
let currentBookingBus = null; 
let currentBookingHotel = null; 
let currentBookingTrain = null; 
let selectedFlightSeat = null; 
let selectedFlightSeatPriceAddition = 0; 
let activePromoDiscount = 0; 
let activePromoApplied = ''; 
let activeTrainResults = []; 
let activeTrainFilters = {
  superfast: true,
  express: true,
  bullet: true,
  classes: []
};
let currentTrainSort = 'price'; 
let activeSearchFilters = {
  stops: { nonstop: true, '1stop': true, '2stop': true },
  airlines: [],
  maxPrice: 5000
};
let activeBusFilters = { 
  ac: true,
  nonac: true,
  sleeper: true,
  seater: true,
  operators: []
};
let activeHotelFilters = { 
  ratings: ['3', '4', '5'],
  amenities: [],
  maxPrice: 1000
};
let currentSort = 'price';
let currentBusSort = 'price'; 
let currentHotelSort = 'price'; 
let partnersList = [];

// 1. Establish WebSocket connection
function initWebSocket() {
  ws = new WebSocket(WS_URL);
  
  ws.onopen = () => {
    console.log('Connected to Backend WebSocket Server');
    ws.send(JSON.stringify({ type: 'register', userId: 'current-user' }));
  };

  ws.onmessage = (event) => {
    try {
      const msg = JSON.parse(event.data);
      
      if (msg.type === 'price_updates') {
        const oldPrices = {};
        trackedRoutes.forEach(r => oldPrices[r.id] = r.currentPrice);
        trackedRoutes = msg.data;
        
        // Call page-specific render function if it exists
        if (typeof renderTrackers === 'function') {
          renderTrackers();
        }
        
        trackedRoutes.forEach(r => {
          const oldPrice = oldPrices[r.id];
          if (r.alertEnabled && oldPrice && r.currentPrice < oldPrice && r.currentPrice <= r.targetPrice) {
            showBannerNotification("🚨 Price Drop Alert!", `Fares for ${r.origin} ➔ ${r.dest} fell to $${r.currentPrice}! (Target: $${r.targetPrice})`);
          }
        });
      }
      
      if (msg.type === 'chat_confirm' || msg.type === 'chat_message') {
        const { partnerId, message } = msg;
        if (activeChatPartner && activeChatPartner.id === Number(partnerId)) {
          if (typeof appendMessageElement === 'function') {
            appendMessageElement(message.sender, message.text, message.time);
          }
          if (typeof scrollToBottom === 'function') {
            scrollToBottom();
          }
        } else if (msg.type === 'chat_message') {
          const partner = partnersList.find(p => p.id === Number(partnerId));
          const partnerName = partner ? partner.name : "Co-Traveler";
          showBannerNotification("💬 New Message", `${partnerName}: "${message.text}"`);
        }
      }

      if (msg.type === 'typing') {
        const { partnerId, status } = msg;
        if (activeChatPartner && activeChatPartner.id === Number(partnerId)) {
          const indicator = document.getElementById('chatTypingIndicator');
          if (indicator) {
            indicator.style.display = status ? 'block' : 'none';
          }
          if (typeof scrollToBottom === 'function') {
            scrollToBottom();
          }
        }
      }
    } catch (err) {
      console.error('Error handling WebSocket message:', err);
    }
  };

  ws.onerror = (err) => {
    console.warn('WebSocket encountered an error. Backend server might be offline.');
  };

  ws.onclose = () => {
    console.log('WebSocket connection closed. Retrying in 5 seconds...');
    setTimeout(initWebSocket, 5000);
  };
}

// 2. Fetch price trackers
async function loadTrackers() {
  try {
    const res = await fetch(`${BACKEND_URL}/api/trackers`);
    trackedRoutes = await res.json();
    if (typeof renderTrackers === 'function') {
      renderTrackers();
    }
  } catch (err) {
    console.warn('Could not load trackers from API.', err);
  }
}

// 3. Fetch co-traveler partners
async function loadPartners() {
  try {
    const res = await fetch(`${BACKEND_URL}/api/partners`);
    partnersList = await res.json();
    if (typeof renderPartners === 'function') {
      renderPartners(partnersList);
    }
  } catch (err) {
    console.warn('Could not load travel partners from API.', err);
  }
}

// 4. Custom cursor logic
const cur = document.getElementById('cur');
const curR = document.getElementById('curR');
let mx = 0, my = 0, rx = 0, ry = 0;

if (cur && curR) {
  document.addEventListener('mousemove', e => {
    mx = e.clientX;
    my = e.clientY;
    cur.style.left = mx + 'px';
    cur.style.top = my + 'px';
  });

  (function loop() {
    rx += (mx - rx) * .13;
    ry += (my - ry) * .13;
    curR.style.left = rx + 'px';
    curR.style.top = ry + 'px';
    requestAnimationFrame(loop);
  })();
}

window.addEventListener('scroll', () => {
  const nav = document.getElementById('nav');
  if (nav) {
    nav.classList.toggle('solid', window.scrollY > 60);
  }
});

let mobileOpen = false;
function toggleMobile() {
  mobileOpen = !mobileOpen;
  const m = document.getElementById('mobileMenu');
  if (m) {
    m.style.display = mobileOpen ? 'flex' : 'none';
    setTimeout(() => { m.style.opacity = mobileOpen ? '1' : '0' }, 10);
  }
}

function closeMobile() {
  mobileOpen = false;
  const m = document.getElementById('mobileMenu');
  if (m) {
    m.style.opacity = '0';
    setTimeout(() => { m.style.display = 'none' }, 300);
  }
}

// Header page navigation helper (for tab widget links)
function navigateToTab(pageUrl, tabName) {
  window.location.href = pageUrl + "?tab=" + tabName;
}

// Check if we passed a tab parameter on load (for setting active tab in widgets)
window.addEventListener('DOMContentLoaded', () => {
  const urlParams = new URLSearchParams(window.location.search);
  const tab = urlParams.get('tab');
  if (tab) {
    const tabBtn = document.querySelector(`.stab[onclick*="${tab}"]`);
    if (tabBtn) {
      tabBtn.click();
    }
  }
});

/* 5. PAYMENT GATEWAY INTEGRATION */

let activePaymentCallback = null;
let checkoutBaseAmount = 0;

function openPaymentModal(amount, callback) {
  activePaymentCallback = callback;
  checkoutBaseAmount = amount;
  
  // Reset promo code fields
  activePromoDiscount = 0;
  activePromoApplied = '';
  const promoInput = document.getElementById('pay-promo-code');
  if (promoInput) promoInput.value = '';
  
  const statusMsg = document.getElementById('promo-status-msg');
  if (statusMsg) {
    statusMsg.innerText = '';
    statusMsg.style.color = '';
  }
  
  const discountRow = document.getElementById('checkout-discount-row');
  if (discountRow) discountRow.style.display = 'none';
  
  updatePaymentModalPrices(amount);

  // Clear inputs
  const cardNo = document.getElementById('pay-card-no');
  if (cardNo) cardNo.value = '';
  const cardName = document.getElementById('pay-card-name');
  if (cardName) cardName.value = '';
  const cardExp = document.getElementById('pay-card-exp');
  if (cardExp) cardExp.value = '';
  const cardCvv = document.getElementById('pay-card-cvv');
  if (cardCvv) cardCvv.value = '';
  
  // Reset previews
  const prevNo = document.getElementById('preview-no');
  if (prevNo) prevNo.innerText = '•••• •••• •••• ••••';
  const prevName = document.getElementById('preview-name');
  if (prevName) prevName.innerText = 'YOUR NAME';
  const prevExp = document.getElementById('preview-exp');
  if (prevExp) prevExp.innerText = 'MM/YY';
  const prevType = document.getElementById('preview-type');
  if (prevType) prevType.innerText = 'VISA';

  const loading = document.getElementById('paymentLoading');
  if (loading) loading.classList.remove('active');
  
  const modal = document.getElementById('paymentModal');
  if (modal) modal.classList.add('active');
}

function updatePaymentModalPrices(baseAmount) {
  const discountAmount = Math.round(baseAmount * (activePromoDiscount / 100));
  const finalTotal = Math.max(0, baseAmount - discountAmount);
  
  const subtotal = document.getElementById('checkout-subtotal');
  if (subtotal) subtotal.innerText = `$${baseAmount.toLocaleString()}`;
  
  const discountRow = document.getElementById('checkout-discount-row');
  const discount = document.getElementById('checkout-discount');
  if (activePromoDiscount > 0) {
    if (discountRow) discountRow.style.display = 'flex';
    if (discount) discount.innerText = `-$${discountAmount.toLocaleString()} (${activePromoDiscount}%)`;
  } else {
    if (discountRow) discountRow.style.display = 'none';
  }
  
  const total = document.getElementById('checkout-total');
  if (total) total.innerText = `$${finalTotal.toLocaleString()}`;
  
  const submitBtn = document.getElementById('paySubmitBtn');
  if (submitBtn) submitBtn.innerText = `Authorize Payment ($${finalTotal.toLocaleString()})`;
}

function applyPromoCode() {
  const codeInput = document.getElementById('pay-promo-code');
  if (!codeInput) return;
  const code = codeInput.value.trim().toUpperCase();
  const statusMsg = document.getElementById('promo-status-msg');
  
  if (!code) {
    if (statusMsg) {
      statusMsg.innerText = "Please enter a coupon code.";
      statusMsg.style.color = 'var(--rose)';
    }
    return;
  }
  
  let discount = 0;
  if (code === 'XOXOFLY') {
    discount = 15;
  } else if (code === 'EMTSTAY') {
    discount = 10;
  } else if (code === 'BUSRIDE') {
    discount = 20;
  } else if (code === 'EMTTRN') {
    discount = 25;
  } else {
    if (statusMsg) {
      statusMsg.innerText = "Invalid coupon code.";
      statusMsg.style.color = 'var(--rose)';
    }
    return;
  }
  
  activePromoDiscount = discount;
  activePromoApplied = code;
  if (statusMsg) {
    statusMsg.innerText = `Coupon '${code}' applied successfully!`;
    statusMsg.style.color = 'var(--green)';
  }
  
  updatePaymentModalPrices(checkoutBaseAmount);
}

function copyPromoCode(code, btn) {
  navigator.clipboard.writeText(code).then(() => {
    const originalText = btn.innerText;
    btn.innerText = "Copied!";
    btn.style.background = 'var(--green)';
    btn.style.borderColor = 'var(--green)';
    setTimeout(() => {
      btn.innerText = originalText;
      btn.style.background = '';
      btn.style.borderColor = '';
    }, 2000);
    showBannerNotification("Promo Copied", `Promo code '${code}' copied to clipboard. Apply at checkout!`);
  });
}

function closePaymentModal() {
  const modal = document.getElementById('paymentModal');
  if (modal) modal.classList.remove('active');
  activePaymentCallback = null;
}

// Format credit card spaces
function formatCardNumber(input) {
  let val = input.value.replace(/\s+/g, '').replace(/[^0-9]/gi, '');
  let formatted = '';
  for (let i = 0; i < val.length; i++) {
    if (i > 0 && i % 4 === 0) formatted += ' ';
    formatted += val[i];
  }
  input.value = formatted;
  const prevNo = document.getElementById('preview-no');
  if (prevNo) prevNo.innerText = formatted || '•••• •••• •••• ••••';
  
  // Set card icon type based on prefix
  const typeText = document.getElementById('preview-type');
  if (typeText) {
    if (val.startsWith('4')) typeText.innerText = 'VISA';
    else if (val.startsWith('5')) typeText.innerText = 'MASTERCARD';
    else if (val.startsWith('3')) typeText.innerText = 'AMEX';
    else typeText.innerText = 'CARD';
  }
}

function updateCardName(val) {
  const prevName = document.getElementById('preview-name');
  if (prevName) prevName.innerText = val.toUpperCase() || 'YOUR NAME';
}

function formatCardExpiry(input) {
  let val = input.value.replace(/\s+/g, '').replace(/[^0-9]/gi, '');
  if (val.length >= 2) {
    input.value = val.substring(0,2) + '/' + val.substring(2,4);
  } else {
    input.value = val;
  }
  const prevExp = document.getElementById('preview-exp');
  if (prevExp) prevExp.innerText = input.value || 'MM/YY';
}

async function submitGatewayPayment() {
  const cardNoInput = document.getElementById('pay-card-no');
  const cardNameInput = document.getElementById('pay-card-name');
  const cardExpInput = document.getElementById('pay-card-exp');
  const cardCvvInput = document.getElementById('pay-card-cvv');
  
  if (!cardNoInput || !cardNameInput || !cardExpInput || !cardCvvInput) return;
  
  const cardNo = cardNoInput.value.trim();
  const cardName = cardNameInput.value.trim();
  const exp = cardExpInput.value.trim();
  const cvv = cardCvvInput.value.trim();

  if (!cardNo || !cardName || !exp || !cvv) {
    alert("Please enter all card details.");
    return;
  }

  const spinner = document.getElementById('paymentLoading');
  const status = document.getElementById('payStatusText');
  
  if (spinner) spinner.classList.add('active');
  if (status) status.innerText = "Connecting to Secure Gateway...";
  
  // Call REST API pay processor
  try {
    const res = await fetch(`${BACKEND_URL}/api/pay`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        cardNumber: cardNo,
        cardName: cardName,
        expiry: exp,
        cvv: cvv,
        amount: checkoutBaseAmount - Math.round(checkoutBaseAmount * (activePromoDiscount / 100))
      })
    });
    
    const data = await res.json();
    
    if (res.ok && data.success) {
      if (status) status.innerText = "Authorizing Transaction...";
      setTimeout(() => {
        if (status) status.innerText = "Approved! Generating Ticket...";
        setTimeout(() => {
          closePaymentModal();
          if (activePaymentCallback) {
            activePaymentCallback(data.transactionId);
          }
        }, 800);
      }, 800);
    } else {
      if (spinner) spinner.classList.remove('active');
      alert(`Payment Denied: ${data.error}`);
    }
  } catch (err) {
    if (spinner) spinner.classList.remove('active');
    alert('Payment Gateway offline. Please start your backend server.');
    console.error(err);
  }
}

/* MY BOOKINGS DRAWER DASHBOARD (Cancellation System) */

function openBookingsDrawer() {
  loadUserBookings();
  const drawer = document.getElementById('bookingsDrawer');
  if (drawer) drawer.classList.add('active');
}

function closeBookingsDrawer() {
  const drawer = document.getElementById('bookingsDrawer');
  if (drawer) drawer.classList.remove('active');
}

async function loadUserBookings() {
  const container = document.getElementById('drawer-bookings-list');
  if (!container) return;
  container.innerHTML = `<div style="text-align:center;padding:24px;color:var(--muted)">Loading your itineraries...</div>`;
  
  try {
    const [flightsRes, busesRes, hotelsRes, trainsRes] = await Promise.all([
      fetch(`${BACKEND_URL}/api/bookings`),
      fetch(`${BACKEND_URL}/api/bus-bookings`),
      fetch(`${BACKEND_URL}/api/hotel-bookings`),
      fetch(`${BACKEND_URL}/api/train-bookings`)
    ]);
    
    const flights = await flightsRes.json();
    const buses = await busesRes.json();
    const hotels = await hotelsRes.json();
    const trains = await trainsRes.json();
    
    container.innerHTML = '';
    
    if (flights.length === 0 && buses.length === 0 && hotels.length === 0 && trains.length === 0) {
      container.innerHTML = `<div style="text-align:center;padding:32px;color:var(--muted);border:1px dashed var(--border);border-radius:4px">No bookings found. Head to search to make your first luxury booking!</div>`;
      return;
    }
    
    // 1. Render Flights
    flights.forEach(f => {
      const card = document.createElement('div');
      card.className = 'bd-card';
      card.innerHTML = `
        <div class="bd-card-header">
          <span class="bd-card-type flight">Flight</span>
          <span style="font-size:11px;color:var(--muted)">Ref ID: #${f.id}</span>
        </div>
        <div style="font-size:14px;font-weight:600;color:var(--ink)">${f.flightDetails}</div>
        <div style="font-size:12px;color:var(--muted);margin-top:4px">Passenger: ${f.firstName} ${f.lastName} | Seat: ${f.seat}</div>
        <div style="display:flex;justify-content:space-between;align-items:center;margin-top:10px;border-top:1px solid var(--cream2);padding-top:10px">
          <span style="font-weight:700;color:var(--rose)">$${f.price}</span>
          <button class="bd-cancel-btn hoverable" onclick="cancelBookingItem('flight', ${f.id})">Cancel Ticket</button>
        </div>
      `;
      container.appendChild(card);
    });
    
    // 2. Render Buses
    buses.forEach(b => {
      const card = document.createElement('div');
      card.className = 'bd-card';
      card.innerHTML = `
        <div class="bd-card-header">
          <span class="bd-card-type bus">Bus</span>
          <span style="font-size:11px;color:var(--muted)">Ref ID: #${b.id}</span>
        </div>
        <div style="font-size:14px;font-weight:600;color:var(--ink)">Seats: ${b.selectedSeats} (${b.boardingPoint.split(' (')[0]})</div>
        <div style="font-size:12px;color:var(--muted);margin-top:4px">Passenger: ${b.passengerName} | ${b.email}</div>
        <div style="display:flex;justify-content:space-between;align-items:center;margin-top:10px;border-top:1px solid var(--cream2);padding-top:10px">
          <span style="font-weight:700;color:var(--rose)">$${b.totalPrice}</span>
          <button class="bd-cancel-btn hoverable" onclick="cancelBookingItem('bus', ${b.id})">Cancel Ticket</button>
        </div>
      `;
      container.appendChild(card);
    });
    
    // 3. Render Hotels
    hotels.forEach(h => {
      const card = document.createElement('div');
      card.className = 'bd-card';
      card.innerHTML = `
        <div class="bd-card-header">
          <span class="bd-card-type hotel">Hotel Stay</span>
          <span style="font-size:11px;color:var(--muted)">Ref ID: #${h.id}</span>
        </div>
        <div style="font-size:14px;font-weight:600;color:var(--ink)">${h.roomType} (${h.nights} Nights)</div>
        <div style="font-size:12px;color:var(--muted);margin-top:4px">Guest: ${h.guestName} | Check-In: ${h.checkInDate}</div>
        <div style="display:flex;justify-content:space-between;align-items:center;margin-top:10px;border-top:1px solid var(--cream2);padding-top:10px">
          <span style="font-weight:700;color:var(--rose)">$${h.totalPrice}</span>
          <button class="bd-cancel-btn hoverable" onclick="cancelBookingItem('hotel', ${h.id})">Cancel Booking</button>
        </div>
      `;
      container.appendChild(card);
    });

    // 4. Render Trains
    trains.forEach(t => {
      const card = document.createElement('div');
      card.className = 'bd-card';
      card.innerHTML = `
        <div class="bd-card-header">
          <span class="bd-card-type train">Train</span>
          <span style="font-size:11px;color:var(--muted)">Ref ID: #${t.id}</span>
        </div>
        <div style="font-size:14px;font-weight:600;color:var(--ink)">Berths: ${t.selectedBerths} (${t.classSelected})</div>
        <div style="font-size:12px;color:var(--muted);margin-top:4px">Passenger: ${t.passengerName} | ${t.boardingPoint} ➔ ${t.droppingPoint}</div>
        <div style="display:flex;justify-content:space-between;align-items:center;margin-top:10px;border-top:1px solid var(--cream2);padding-top:10px">
          <span style="font-weight:700;color:var(--rose)">$${t.totalPrice}</span>
          <button class="bd-cancel-btn hoverable" onclick="cancelBookingItem('train', ${t.id})">Cancel Ticket</button>
        </div>
      `;
      container.appendChild(card);
    });
    
  } catch (err) {
    container.innerHTML = `<div style="text-align:center;padding:24px;color:var(--rose)">Error listing bookings. Server offline.</div>`;
    console.error(err);
  }
}

async function cancelBookingItem(type, id) {
  if (!confirm(`Are you sure you want to cancel this ${type} booking?`)) return;
  
  let endpoint = `${BACKEND_URL}/api/bookings/${id}`;
  if (type === 'bus') endpoint = `${BACKEND_URL}/api/bus-bookings/${id}`;
  else if (type === 'hotel') endpoint = `${BACKEND_URL}/api/hotel-bookings/${id}`;
  else if (type === 'train') endpoint = `${BACKEND_URL}/api/train-bookings/${id}`;
  
  try {
    const res = await fetch(endpoint, { method: 'DELETE' });
    const data = await res.json();
    if (res.ok) {
      showBannerNotification("Booking Cancelled", `Successfully cancelled and initiated refund.`);
      loadUserBookings(); // refresh list
      
      // Page specific search trigger to refresh seat mappings
      if (type === 'flight' && typeof triggerFlightSearch === 'function') triggerFlightSearch();
      else if (type === 'bus' && typeof triggerBusSearch === 'function') triggerBusSearch();
      else if (type === 'hotel' && typeof triggerHotelSearch === 'function') triggerHotelSearch();
      else if (type === 'train' && typeof triggerTrainSearch === 'function') triggerTrainSearch();
    } else {
      alert(`Could not cancel: ${data.error}`);
    }
  } catch (err) {
    console.error(err);
    alert('Server error. Could not delete booking.');
  }
}

/* APP BANNER NOTIFICATION POPUP */
function showBannerNotification(title, message) {
  const container = document.getElementById('alertContainer');
  if (!container) return;
  
  const banner = document.createElement('div');
  banner.className = 'alert-banner';
  banner.innerHTML = `
    <span class="ab-icon">✦</span>
    <div class="ab-content">
      <div class="ab-title">${title}</div>
      <div class="ab-desc">${message}</div>
    </div>
    <button class="ab-close hoverable" onclick="this.parentElement.remove()">&times;</button>
  `;
  container.appendChild(banner);
  
  setTimeout(() => {
    if (banner.parentElement) {
      banner.style.transform = 'translateX(120%)';
      banner.style.opacity = '0';
      setTimeout(() => banner.remove(), 400);
    }
  }, 6000);
}

/* INITIAL APPLICATION RUNNER */
window.addEventListener('DOMContentLoaded', () => {
  initWebSocket();
  
  if (document.getElementById('trackerGrid')) {
    loadTrackers();
  }
  if (document.getElementById('partnerGrid')) {
    loadPartners();
  }

  // Setup reveal transitions
  const obs = new IntersectionObserver(entries => {
    entries.forEach(e => { if (e.isIntersecting) e.target.classList.add('up') });
  }, { threshold: .1, rootMargin: '0px 0px -40px 0px' });
  
  document.querySelectorAll('.reveal').forEach(el => obs.observe(el));

  // Wishlist toggle
  document.querySelectorAll('.pkg-save').forEach(btn => {
    btn.addEventListener('click', function(e) {
      e.stopPropagation();
      this.style.color = this.style.color === getComputedStyle(document.documentElement).getPropertyValue('--rose').trim() ? '' : 'var(--rose)';
      this.textContent = this.textContent === '♡' ? '♥' : '♡';
      showBannerNotification(this.textContent === '♥' ? "Saved to Wishlist" : "Removed from Wishlist", "Itinerary saved to your user profile.");
    });
  });

  // User session initialization
  checkUserSession();
});

/* USER SESSION MANAGEMENT (NEW) */
function checkUserSession() {
  const userStr = localStorage.getItem('currentUser');
  if (!userStr) return;
  
  try {
    const user = JSON.parse(userStr);
    
    // 1. Desktop Nav Update
    const navActions = document.querySelector('.nav-actions');
    if (navActions) {
      // Find "Sign In" button or any button redirecting to login.html
      const buttons = Array.from(navActions.querySelectorAll('button'));
      const signInBtn = buttons.find(b => b.textContent.trim().toLowerCase() === 'sign in' || b.getAttribute('onclick') && b.getAttribute('onclick').includes('login.html'));
      if (signInBtn) {
        // Create user profile pill dropdown
        const profilePill = document.createElement('div');
        profilePill.className = 'user-profile-pill hoverable';
        profilePill.innerHTML = `
          <img src="${user.avatar || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150'}" class="nav-avatar">
          <span>${user.username}</span>
          <div class="user-dropdown-menu" id="userDropdownMenu">
            <a href="#" onclick="openBookingsDrawer(); event.stopPropagation()">My Bookings</a>
            <a href="#" onclick="logoutUser(); event.stopPropagation()" style="color:var(--rose)">Sign Out</a>
          </div>
        `;
        
        profilePill.addEventListener('click', (e) => {
          e.stopPropagation();
          const menu = document.getElementById('userDropdownMenu');
          if (menu) menu.classList.toggle('active');
        });
        
        // Close dropdown on click outside
        document.addEventListener('click', () => {
          const menu = document.getElementById('userDropdownMenu');
          if (menu) menu.classList.remove('active');
        });
        
        signInBtn.parentNode.replaceChild(profilePill, signInBtn);
      }
    }
    
    // 2. Mobile Menu Update
    const mobileMenu = document.getElementById('mobileMenu');
    if (mobileMenu) {
      const mobileLinks = Array.from(mobileMenu.querySelectorAll('a'));
      const signInLink = mobileLinks.find(a => a.textContent.trim().toLowerCase() === 'sign in' || a.getAttribute('href') === 'login.html');
      if (signInLink) {
        signInLink.textContent = `Sign Out (${user.username})`;
        signInLink.style.color = 'var(--rose)';
        signInLink.setAttribute('href', '#');
        signInLink.removeAttribute('onclick');
        signInLink.addEventListener('click', (e) => {
          e.preventDefault();
          logoutUser();
        });
      }
    }
    
    // 3. Pre-fill Booking Modals
    prefillBookingForms(user);
    
  } catch (err) {
    console.error('Error parsing user session:', err);
  }
}

function logoutUser() {
  localStorage.removeItem('currentUser');
  showBannerNotification("Signed Out", "You have successfully signed out.");
  setTimeout(() => {
    location.href = 'index.html';
  }, 800);
}

function prefillBookingForms(user) {
  const fnameInput = document.getElementById('bm-fname');
  const lnameInput = document.getElementById('bm-lname');
  const emailInput = document.getElementById('bm-email');
  
  if (fnameInput && !fnameInput.value) fnameInput.value = user.username;
  if (lnameInput && !lnameInput.value) lnameInput.value = 'Guest';
  if (emailInput && !emailInput.value) emailInput.value = user.email || 'traveler@luxury.com';
  
  // Custom checkout / cancellation search inputs pre-filling
  const paxNameInput = document.getElementById('passengerName');
  const paxEmailInput = document.getElementById('passengerEmail');
  if (paxNameInput && !paxNameInput.value) paxNameInput.value = user.username;
  if (paxEmailInput && !paxEmailInput.value) paxEmailInput.value = user.email || 'traveler@luxury.com';
}
