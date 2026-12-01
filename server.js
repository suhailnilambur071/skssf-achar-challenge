const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const CAMPAIGN_CONFIG = Object.freeze({
  organization: 'SKSSF',
  unit: 'PATTAKKARIMBU UNIT',
  titleMalayalam: 'ഈത്തപ്പഴ അച്ചാർ ചലഞ്ച്',
  titleEnglish: 'Eethappazha Achar Challenge',
  productName: 'Dates Pickle (ഈത്തപ്പഴ അച്ചാർ)',
  weight: '500g',
  unitPrice: 200,
  currency: 'INR',
  bookingStart: 'November 28',
  bookingEnd: 'December 20',
  bookingRange: 'November 28 - December 20',
  contacts: ['+91 85901 84335', '+91 62387 08829'],
  upi: {
    payeeName: 'SUHAIL BIN SIDHIQ',
    upiId: 'suhailbinsidhique-1@oksbi',
    qrImage: '/assets/upi-qr.jpg',
  },
});

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.ttf': 'font/ttf',
  '.woff2': 'font/woff2',
};

function ensureDataFile(dataFilePath) {
  const dir = path.dirname(dataFilePath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  if (!fs.existsSync(dataFilePath)) {
    fs.writeFileSync(dataFilePath, JSON.stringify({ orders: [], sequence: 0 }, null, 2), 'utf8');
  }
}

function readStore(dataFilePath) {
  ensureDataFile(dataFilePath);
  const raw = fs.readFileSync(dataFilePath, 'utf8');
  const parsed = JSON.parse(raw);
  return {
    orders: Array.isArray(parsed.orders) ? parsed.orders : [],
    sequence: Number.isInteger(parsed.sequence) ? parsed.sequence : 0,
  };
}

function writeStore(dataFilePath, store) {
  ensureDataFile(dataFilePath);
  const tmpPath = `${dataFilePath}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(store, null, 2), 'utf8');
  fs.renameSync(tmpPath, dataFilePath);
}

function sendJson(res, statusCode, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-store',
  });
  res.end(body);
}

function readRequestBody(req, maxBytes = 64 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > maxBytes) {
        reject(new Error('Request payload too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        const text = Buffer.concat(chunks).toString('utf8').trim();
        resolve(text ? JSON.parse(text) : {});
      } catch {
        reject(new Error('Invalid JSON payload'));
      }
    });
    req.on('error', reject);
  });
}

function normalizePhone(phone) {
  return String(phone || '').replace(/[^\d]/g, '').slice(-10);
}

function validateOrderInput(body) {
  const customerName = String(body.customerName || '').trim();
  const rawPhone = String(body.phone || '').trim();
  const phoneDigits = normalizePhone(rawPhone);
  const quantity = Number(body.quantity);
  const location = String(body.location || '').trim().slice(0, 140);

  if (customerName.length < 2 || customerName.length > 80) {
    return { error: 'Please enter a valid full name (2-80 characters).' };
  }
  if (!/^[6-9]\d{9}$/.test(phoneDigits)) {
    return { error: 'Please enter a valid 10-digit Indian mobile number.' };
  }
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 100) {
    return { error: 'Quantity must be a whole number between 1 and 100.' };
  }

  return {
    customerName,
    phone: `+91 ${phoneDigits.slice(0, 5)} ${phoneDigits.slice(5)}`,
    phoneDigits,
    quantity,
    location,
  };
}

function serveStaticFile(publicDir, urlPath, res) {
  const safePath = urlPath === '/' ? '/index.html' : urlPath;
  const normalized = path.normalize(safePath).replace(/^(\.\.[/\\])+/, '');
  const filePath = path.join(publicDir, normalized);

  if (!filePath.startsWith(publicDir)) {
    sendJson(res, 403, { error: 'Forbidden' });
    return;
  }

  fs.readFile(filePath, (err, content) => {
    if (err) {
      if (err.code === 'ENOENT') {
        sendJson(res, 404, { error: 'Not found' });
      } else {
        sendJson(res, 500, { error: 'Failed to read file' });
      }
      return;
    }

    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, {
      'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
      'Content-Length': content.length,
    });
    res.end(content);
  });
}

/**
 * Create the HTTP server for the SKSSF Eethappazha Achar Challenge web app.
 */
function createAppServer(options = {}) {
  const publicDir = options.publicDir || path.join(__dirname, 'public');
  const dataFilePath = options.dataFilePath || path.join(__dirname, 'data', 'orders.json');

  ensureDataFile(dataFilePath);

  return http.createServer(async (req, res) => {
    const reqUrl = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
    const pathname = reqUrl.pathname;

    try {
      if (req.method === 'GET' && pathname === '/api/health') {
        return sendJson(res, 200, { ok: true, service: 'skssf-achar-challenge' });
      }

      if (req.method === 'GET' && pathname === '/api/campaign') {
        return sendJson(res, 200, CAMPAIGN_CONFIG);
      }

      if (req.method === 'POST' && pathname === '/api/orders') {
        const body = await readRequestBody(req);
        const validated = validateOrderInput(body);
        if (validated.error) {
          return sendJson(res, 400, { error: validated.error });
        }

        const store = readStore(dataFilePath);
        const orderId = `ORD-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
        const totalAmount = validated.quantity * CAMPAIGN_CONFIG.unitPrice;
        const order = {
          orderId,
          receiptNumber: null,
          status: 'PENDING_PAYMENT',
          organization: CAMPAIGN_CONFIG.organization,
          unit: CAMPAIGN_CONFIG.unit,
          productName: CAMPAIGN_CONFIG.productName,
          weight: CAMPAIGN_CONFIG.weight,
          unitPrice: CAMPAIGN_CONFIG.unitPrice,
          quantity: validated.quantity,
          totalAmount,
          currency: CAMPAIGN_CONFIG.currency,
          customerName: validated.customerName,
          phone: validated.phone,
          phoneDigits: validated.phoneDigits,
          location: validated.location,
          payeeName: CAMPAIGN_CONFIG.upi.payeeName,
          upiId: CAMPAIGN_CONFIG.upi.upiId,
          utr: null,
          createdAt: new Date().toISOString(),
          paidAt: null,
        };

        store.orders.push(order);
        writeStore(dataFilePath, store);
        return sendJson(res, 201, { order });
      }

      const confirmMatch = pathname.match(/^\/api\/orders\/([A-Za-z0-9-]+)\/confirm$/);
      if (req.method === 'POST' && confirmMatch) {
        const orderId = confirmMatch[1];
        const body = await readRequestBody(req);
        const utr = String(body.utr || '').trim().toUpperCase();
        const confirmed = body.confirmed === true;

        if (!confirmed) {
          return sendJson(res, 400, { error: 'Please confirm that you have completed the UPI payment.' });
        }
        if (utr && !/^[A-Z0-9]{6,32}$/.test(utr)) {
          return sendJson(res, 400, { error: 'UPI Reference / UTR must be 6-32 letters or digits.' });
        }

        const store = readStore(dataFilePath);
        const order = store.orders.find((item) => item.orderId === orderId);
        if (!order) {
          return sendJson(res, 404, { error: 'Order not found.' });
        }

        if (order.status !== 'PAID') {
          store.sequence += 1;
          const seqStr = String(store.sequence).padStart(4, '0');
          order.status = 'PAID';
          order.receiptNumber = `SKSSF-PKB-2026-${seqStr}`;
          order.utr = utr || `UPI-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
          order.paidAt = new Date().toISOString();
          writeStore(dataFilePath, store);
        }

        return sendJson(res, 200, { order });
      }

      if (req.method === 'GET' && pathname === '/api/orders') {
        const phoneFilter = normalizePhone(reqUrl.searchParams.get('phone'));
        const store = readStore(dataFilePath);
        let orders = store.orders.filter((item) => item.status === 'PAID');
        if (phoneFilter) {
          orders = orders.filter((item) => item.phoneDigits === phoneFilter);
        }
        orders = orders.slice(-20).reverse();
        return sendJson(res, 200, { orders });
      }

      const getOrderMatch = pathname.match(/^\/api\/orders\/([A-Za-z0-9-]+)$/);
      if (req.method === 'GET' && getOrderMatch) {
        const id = getOrderMatch[1];
        const store = readStore(dataFilePath);
        const order = store.orders.find((item) => item.orderId === id || item.receiptNumber === id);
        if (!order) {
          return sendJson(res, 404, { error: 'Order or receipt not found.' });
        }
        return sendJson(res, 200, { order });
      }

      if (req.method === 'GET') {
        return serveStaticFile(publicDir, pathname, res);
      }

      return sendJson(res, 405, { error: 'Method not allowed' });
    } catch (err) {
      const status = err.message === 'Invalid JSON payload' || err.message === 'Request payload too large' ? 400 : 500;
      return sendJson(res, status, { error: err.message || 'Internal server error' });
    }
  });
}

if (require.main === module) {
  const PORT = Number(process.env.PORT) || 3000;
  const server = createAppServer();
  server.listen(PORT, () => {
    console.log(`SKSSF Achar Challenge app running at http://localhost:${PORT}`);
  });
}

module.exports = {
  CAMPAIGN_CONFIG,
  createAppServer,
  validateOrderInput,
};
