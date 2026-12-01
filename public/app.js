(function () {
  const UNIT_PRICE = 200;
  const PAYEE_NAME = 'SUHAIL BIN SIDHIQ';
  const UPI_ID = 'suhailbinsidhique-1@oksbi';
  const STORAGE_KEY = 'skssf_achar_receipts_v1';

  const state = {
    quantity: 1,
    currentOrder: null,
  };

  // DOM references
  const screens = {
    order: document.getElementById('screen-order'),
    payment: document.getElementById('screen-payment'),
    receipt: document.getElementById('screen-receipt'),
  };
  const stepEls = Array.from(document.querySelectorAll('.stepper .step'));

  const quantityInput = document.getElementById('quantityInput');
  const qtyDecBtn = document.getElementById('qtyDecBtn');
  const qtyIncBtn = document.getElementById('qtyIncBtn');
  const chipBtns = Array.from(document.querySelectorAll('.chip-btn'));
  const totalBreakdown = document.getElementById('totalBreakdown');
  const totalAmountDisplay = document.getElementById('totalAmountDisplay');
  const proceedPaymentBtn = document.getElementById('proceedPaymentBtn');

  const orderForm = document.getElementById('orderForm');
  const customerNameInput = document.getElementById('customerName');
  const phoneInput = document.getElementById('phoneInput');
  const locationInput = document.getElementById('locationInput');
  const orderError = document.getElementById('orderError');

  const backToOrderBtn = document.getElementById('backToOrderBtn');
  const paymentOrderSummary = document.getElementById('paymentOrderSummary');
  const payAmountText = document.getElementById('payAmountText');
  const confirmCheckAmount = document.getElementById('confirmCheckAmount');
  const upiDeepLinkBtn = document.getElementById('upiDeepLinkBtn');
  const copyUpiBtn = document.getElementById('copyUpiBtn');
  const confirmPaymentForm = document.getElementById('confirmPaymentForm');
  const utrInput = document.getElementById('utrInput');
  const paidConfirmCheck = document.getElementById('paidConfirmCheck');
  const paymentError = document.getElementById('paymentError');
  const confirmPaymentBtn = document.getElementById('confirmPaymentBtn');

  const rcptNumber = document.getElementById('rcptNumber');
  const rcptOrderId = document.getElementById('rcptOrderId');
  const rcptDate = document.getElementById('rcptDate');
  const rcptCustomer = document.getElementById('rcptCustomer');
  const rcptPhone = document.getElementById('rcptPhone');
  const rcptLocation = document.getElementById('rcptLocation');
  const rcptLocationRow = document.getElementById('rcptLocationRow');
  const rcptQty = document.getElementById('rcptQty');
  const rcptSubtotal = document.getElementById('rcptSubtotal');
  const rcptTotal = document.getElementById('rcptTotal');
  const rcptUtr = document.getElementById('rcptUtr');

  const downloadPngBtn = document.getElementById('downloadPngBtn');
  const printReceiptBtn = document.getElementById('printReceiptBtn');
  const whatsappShareBtn = document.getElementById('whatsappShareBtn');
  const newOrderBtn = document.getElementById('newOrderBtn');

  const openLookupBtn = document.getElementById('openLookupBtn');
  const closeLookupBtn = document.getElementById('closeLookupBtn');
  const lookupModal = document.getElementById('lookupModal');
  const lookupForm = document.getElementById('lookupForm');
  const lookupPhoneInput = document.getElementById('lookupPhoneInput');
  const lookupResults = document.getElementById('lookupResults');
  const toastEl = document.getElementById('toast');

  let toastTimer = null;

  function showToast(message) {
    toastEl.textContent = message;
    toastEl.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl.hidden = true;
    }, 2600);
  }

  function formatInr(amount) {
    return `₹${Number(amount).toLocaleString('en-IN')}`;
  }

  function showScreen(name) {
    Object.entries(screens).forEach(([key, el]) => {
      const active = key === name;
      el.hidden = !active;
      el.classList.toggle('active', active);
    });

    const stepNum = name === 'order' ? 1 : name === 'payment' ? 2 : 3;
    stepEls.forEach((stepEl) => {
      const n = Number(stepEl.dataset.step);
      stepEl.classList.toggle('active', n === stepNum);
      stepEl.classList.toggle('done', n < stepNum);
    });

    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function setQuantity(qty) {
    const safeQty = Math.max(1, Math.min(100, Number(qty) || 1));
    state.quantity = safeQty;
    quantityInput.value = String(safeQty);

    const total = safeQty * UNIT_PRICE;
    const totalGrams = safeQty * 500;
    const weightText = totalGrams >= 1000 ? `${(totalGrams / 1000).toFixed(totalGrams % 1000 === 0 ? 0 : 1)}kg` : `${totalGrams}g`;

    totalBreakdown.textContent = `${safeQty} × ${formatInr(UNIT_PRICE)} (${weightText})`;
    totalAmountDisplay.textContent = formatInr(total);
    proceedPaymentBtn.textContent = `Proceed to Payment (${formatInr(total)}) →`;

    chipBtns.forEach((btn) => {
      btn.classList.toggle('active', Number(btn.dataset.qty) === safeQty);
    });
  }

  function saveLocalReceipt(order) {
    try {
      const existing = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
      const filtered = existing.filter((item) => item.orderId !== order.orderId);
      filtered.unshift(order);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(filtered.slice(0, 30)));
    } catch {
      // Ignore storage quota issues
    }
  }

  function getLocalReceipts(phoneDigits) {
    try {
      const list = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
      if (!phoneDigits) return list;
      return list.filter((item) => item.phoneDigits === phoneDigits);
    } catch {
      return [];
    }
  }

  function normalizePhoneDigits(value) {
    return String(value || '').replace(/[^\d]/g, '').slice(-10);
  }

  function buildUpiUrl(order) {
    const params = new URLSearchParams({
      pa: UPI_ID,
      pn: PAYEE_NAME,
      am: String(order.totalAmount),
      cu: 'INR',
      tn: `SKSSF Achar Challenge ${order.orderId}`,
    });
    return `upi://pay?${params.toString()}`;
  }

  function renderPaymentScreen(order) {
    state.currentOrder = order;
    paymentError.hidden = true;
    utrInput.value = '';
    paidConfirmCheck.checked = false;

    paymentOrderSummary.innerHTML = `
      <div>
        <strong>${escapeHtml(order.customerName)}</strong> • ${escapeHtml(order.phone)}
        <div style="font-size:0.82rem;color:#52655d;">Order ${escapeHtml(order.orderId)} • ${order.quantity} × 500g Dates Pickle</div>
      </div>
      <div style="font-size:1.25rem;font-weight:800;color:#014f33;">${formatInr(order.totalAmount)}</div>
    `;

    payAmountText.textContent = formatInr(order.totalAmount);
    confirmCheckAmount.textContent = formatInr(order.totalAmount);
    upiDeepLinkBtn.textContent = `Pay ${formatInr(order.totalAmount)} via UPI App`;
    upiDeepLinkBtn.href = buildUpiUrl(order);

    showScreen('payment');
  }

  function renderReceiptScreen(order) {
    state.currentOrder = order;
    saveLocalReceipt(order);

    rcptNumber.textContent = order.receiptNumber;
    rcptOrderId.textContent = order.orderId;
    rcptDate.textContent = window.SKSSFReceipt.formatDateDisplay(order.paidAt);
    rcptCustomer.textContent = order.customerName;
    rcptPhone.textContent = order.phone;
    if (order.location) {
      rcptLocationRow.hidden = false;
      rcptLocation.textContent = order.location;
    } else {
      rcptLocationRow.hidden = true;
    }
    rcptQty.textContent = String(order.quantity);
    rcptSubtotal.textContent = formatInr(order.totalAmount);
    rcptTotal.textContent = formatInr(order.totalAmount);
    rcptUtr.textContent = order.utr;

    const waLines = [
      '*SKSSF PATTAKKARIMBU UNIT*',
      'ഈത്തപ്പഴ അച്ചാർ ചലഞ്ച് - Payment Receipt',
      `Receipt No: ${order.receiptNumber}`,
      `Name: ${order.customerName}`,
      `Mobile: ${order.phone}`,
      `Qty: ${order.quantity} x 500g`,
      `Amount Paid: ${formatInr(order.totalAmount)}`,
      `Paid To: ${PAYEE_NAME} (${UPI_ID})`,
      `UPI Ref / UTR: ${order.utr}`,
      order.location ? `Place: ${order.location}` : null,
    ].filter(Boolean);

    whatsappShareBtn.href = `https://wa.me/918590184335?text=${encodeURIComponent(waLines.join('\n'))}`;
    showScreen('receipt');
  }

  function escapeHtml(text) {
    return String(text || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  // Event listeners: Quantity
  qtyDecBtn.addEventListener('click', () => setQuantity(state.quantity - 1));
  qtyIncBtn.addEventListener('click', () => setQuantity(state.quantity + 1));
  chipBtns.forEach((btn) => {
    btn.addEventListener('click', () => setQuantity(Number(btn.dataset.qty)));
  });

  // Event listener: Create Order -> Move to Payment Screen
  orderForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    orderError.hidden = true;

    const customerName = customerNameInput.value.trim();
    const phoneDigits = normalizePhoneDigits(phoneInput.value);
    const location = locationInput.value.trim();
    const quantity = state.quantity;

    if (customerName.length < 2) {
      orderError.textContent = 'Please enter your full name.';
      orderError.hidden = false;
      customerNameInput.focus();
      return;
    }
    if (!/^[6-9]\d{9}$/.test(phoneDigits)) {
      orderError.textContent = 'Please enter a valid 10-digit Indian mobile number.';
      orderError.hidden = false;
      phoneInput.focus();
      return;
    }

    proceedPaymentBtn.disabled = true;
    proceedPaymentBtn.textContent = 'Preparing payment...';

    try {
      const response = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerName,
          phone: phoneDigits,
          quantity,
          location,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Could not create order');
      }
      renderPaymentScreen(data.order);
    } catch (err) {
      orderError.textContent = err.message || 'Unable to proceed. Please try again.';
      orderError.hidden = false;
    } finally {
      proceedPaymentBtn.disabled = false;
      setQuantity(state.quantity);
    }
  });

  backToOrderBtn.addEventListener('click', () => {
    showScreen('order');
  });

  copyUpiBtn.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(UPI_ID);
      showToast('UPI ID copied: ' + UPI_ID);
    } catch {
      showToast('UPI ID: ' + UPI_ID);
    }
  });

  // Confirm Payment -> Generate Receipt
  confirmPaymentForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    paymentError.hidden = true;

    if (!state.currentOrder) return;

    const utr = utrInput.value.trim().toUpperCase();
    if (utr && !/^[A-Z0-9]{6,32}$/.test(utr)) {
      paymentError.textContent = 'UPI Transaction ID / UTR must be 6-32 letters or digits.';
      paymentError.hidden = false;
      utrInput.focus();
      return;
    }

    if (!paidConfirmCheck.checked) {
      paymentError.textContent = 'Please check the box confirming you completed the UPI payment.';
      paymentError.hidden = false;
      return;
    }

    confirmPaymentBtn.disabled = true;
    confirmPaymentBtn.textContent = 'Generating Receipt...';

    try {
      const response = await fetch(`/api/orders/${encodeURIComponent(state.currentOrder.orderId)}/confirm`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          utr,
          confirmed: true,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Payment confirmation failed');
      }
      renderReceiptScreen(data.order);
      showToast('Receipt generated successfully!');
    } catch (err) {
      paymentError.textContent = err.message || 'Could not confirm payment.';
      paymentError.hidden = false;
    } finally {
      confirmPaymentBtn.disabled = false;
      confirmPaymentBtn.textContent = 'Confirm Payment & Generate Receipt ✓';
    }
  });

  downloadPngBtn.addEventListener('click', async () => {
    if (!state.currentOrder) return;
    downloadPngBtn.disabled = true;
    try {
      await window.SKSSFReceipt.downloadReceiptPng(state.currentOrder);
      showToast('Receipt PNG downloaded!');
    } finally {
      downloadPngBtn.disabled = false;
    }
  });

  printReceiptBtn.addEventListener('click', () => {
    window.print();
  });

  newOrderBtn.addEventListener('click', () => {
    orderForm.reset();
    setQuantity(1);
    state.currentOrder = null;
    showScreen('order');
  });

  // Receipt Lookup Modal
  openLookupBtn.addEventListener('click', () => {
    lookupModal.hidden = false;
    lookupPhoneInput.focus();
  });

  closeLookupBtn.addEventListener('click', () => {
    lookupModal.hidden = true;
  });

  lookupModal.addEventListener('click', (e) => {
    if (e.target === lookupModal) {
      lookupModal.hidden = true;
    }
  });

  lookupForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const digits = normalizePhoneDigits(lookupPhoneInput.value);
    if (!/^[6-9]\d{9}$/.test(digits)) {
      lookupResults.innerHTML = '<div class="alert-error">Enter a valid 10-digit mobile number.</div>';
      return;
    }

    lookupResults.innerHTML = '<p class="muted">Searching receipts...</p>';

    let serverOrders = [];
    try {
      const res = await fetch(`/api/orders?phone=${encodeURIComponent(digits)}`);
      const data = await res.json();
      if (res.ok && Array.isArray(data.orders)) {
        serverOrders = data.orders;
      }
    } catch {
      // Fallback to localStorage
    }

    const mergedMap = new Map();
    [...serverOrders, ...getLocalReceipts(digits)].forEach((ord) => {
      if (ord && ord.orderId && !mergedMap.has(ord.orderId)) {
        mergedMap.set(ord.orderId, ord);
      }
    });

    const matches = Array.from(mergedMap.values());
    if (matches.length === 0) {
      lookupResults.innerHTML = '<p class="muted">No paid receipts found for this mobile number.</p>';
      return;
    }

    lookupResults.innerHTML = '';
    matches.forEach((ord) => {
      const item = document.createElement('div');
      item.className = 'lookup-item';
      item.innerHTML = `
        <div>
          <strong>${escapeHtml(ord.receiptNumber)}</strong>
          <div style="font-size:0.82rem;color:#52655d;">
            ${escapeHtml(ord.customerName)} • ${ord.quantity} × 500g (${formatInr(ord.totalAmount)})
          </div>
        </div>
      `;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn btn-outline btn-xs';
      btn.textContent = 'View Receipt';
      btn.addEventListener('click', () => {
        lookupModal.hidden = true;
        renderReceiptScreen(ord);
      });
      item.appendChild(btn);
      lookupResults.appendChild(item);
    });
  });

  setQuantity(1);
})();
