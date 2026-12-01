const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createAppServer } = require('../server');

function startTestServer() {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'skssf-test-'));
  const dataFilePath = path.join(tempDir, 'orders.json');
  const server = createAppServer({ dataFilePath });

  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      resolve({
        baseUrl: `http://127.0.0.1:${port}`,
        close: () =>
          new Promise((done) => {
            server.close(() => {
              fs.rmSync(tempDir, { recursive: true, force: true });
              done();
            });
          }),
      });
    });
  });
}

test('serves static pages, assets, and Cooper Black font rules', async () => {
  const ctx = await startTestServer();
  try {
    const htmlRes = await fetch(`${ctx.baseUrl}/`);
    assert.equal(htmlRes.status, 200);
    const html = await htmlRes.text();
    assert.match(html, /SKSSF/);
    assert.match(html, /PATTAKKARIMBU UNIT/);
    assert.match(html, /suhailbinsidhique-1@oksbi/);
    assert.match(html, /\/assets\/upi-qr\.jpg/);

    const cssRes = await fetch(`${ctx.baseUrl}/styles.css`);
    assert.equal(cssRes.status, 200);
    const css = await cssRes.text();
    assert.match(css, /'Cooper Black'/);

    const qrRes = await fetch(`${ctx.baseUrl}/assets/upi-qr.jpg`);
    assert.equal(qrRes.status, 200);
    assert.equal(qrRes.headers.get('content-type'), 'image/jpeg');

    const posterRes = await fetch(`${ctx.baseUrl}/assets/poster.jpg`);
    assert.equal(posterRes.status, 200);
    assert.equal(posterRes.headers.get('content-type'), 'image/jpeg');
  } finally {
    await ctx.close();
  }
});

test('campaign config and full order-to-receipt payment flow', async () => {
  const ctx = await startTestServer();
  try {
    const campRes = await fetch(`${ctx.baseUrl}/api/campaign`);
    assert.equal(campRes.status, 200);
    const camp = await campRes.json();
    assert.equal(camp.unitPrice, 200);
    assert.equal(camp.weight, '500g');
    assert.equal(camp.upi.upiId, 'suhailbinsidhique-1@oksbi');
    assert.deepEqual(camp.contacts, ['+91 85901 84335', '+91 62387 08829']);

    // Invalid phone should fail
    const badRes = await fetch(`${ctx.baseUrl}/api/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ customerName: 'Test User', phone: '12345', quantity: 2 }),
    });
    assert.equal(badRes.status, 400);

    // Valid order
    const createRes = await fetch(`${ctx.baseUrl}/api/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        customerName: 'Rashid Ali',
        phone: '9876543210',
        quantity: 3,
        location: 'Pattakkarimbu Ward 2',
      }),
    });
    assert.equal(createRes.status, 201);
    const { order } = await createRes.json();
    assert.equal(order.totalAmount, 600);
    assert.equal(order.status, 'PENDING_PAYMENT');
    assert.equal(order.upiId, 'suhailbinsidhique-1@oksbi');

    // Unconfirmed payment fails
    const unconfirmedRes = await fetch(`${ctx.baseUrl}/api/orders/${order.orderId}/confirm`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ confirmed: false }),
    });
    assert.equal(unconfirmedRes.status, 400);

    // Confirm payment with UTR
    const confirmRes = await fetch(`${ctx.baseUrl}/api/orders/${order.orderId}/confirm`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ confirmed: true, utr: '432198765432' }),
    });
    assert.equal(confirmRes.status, 200);
    const { order: paidOrder } = await confirmRes.json();
    assert.equal(paidOrder.status, 'PAID');
    assert.equal(paidOrder.receiptNumber, 'SKSSF-PKB-2026-0001');
    assert.equal(paidOrder.utr, '432198765432');

    // Lookup by phone
    const lookupRes = await fetch(`${ctx.baseUrl}/api/orders?phone=9876543210`);
    assert.equal(lookupRes.status, 200);
    const lookupData = await lookupRes.json();
    assert.equal(lookupData.orders.length, 1);
    assert.equal(lookupData.orders[0].receiptNumber, 'SKSSF-PKB-2026-0001');
  } finally {
    await ctx.close();
  }
});
