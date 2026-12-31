import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express, { type Request, type Response } from 'express';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

const PAYFAST_SANDBOX_URL = 'https://sandbox.payfast.co.za/eng/process';
const PAYFAST_LIVE_URL = 'https://www.payfast.co.za/eng/process';
const PAYU_SANDBOX_SOAP_URL = 'https://staging.payu.co.za/service/PayUAPI';
const PAYU_LIVE_SOAP_URL = 'https://secure.payu.co.za/service/PayUAPI';
const ALLOWED_PAYU_HOSTS = new Set(['staging.payu.co.za', 'secure.payu.co.za']);

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ORDER_ID_RE = /^[a-zA-Z0-9_-]{1,128}$/;

function isPayFastSandbox(): boolean {
  return (process.env.PAYFAST_SANDBOX || 'true').toLowerCase() !== 'false';
}

function isPayUSandbox(): boolean {
  return (process.env.PAYU_SANDBOX || 'true').toLowerCase() !== 'false';
}

function isPayFastConfigured(): boolean {
  return Boolean(
    process.env.PAYFAST_MERCHANT_ID?.trim() && process.env.PAYFAST_MERCHANT_KEY?.trim()
  );
}

function isPayUConfigured(): boolean {
  return Boolean(
    process.env.PAYU_SAFE_KEY?.trim() &&
      process.env.PAYU_SOAP_USERNAME?.trim() &&
      process.env.PAYU_SOAP_PASSWORD?.trim()
  );
}

/**
 * Resolve trusted public origin from APP_URL or reverse-proxy Host headers.
 * Never reads callback base URLs from untrusted request bodies.
 */
function getAppBaseUrl(req: Request): string {
  const configured = process.env.APP_URL?.trim();
  if (configured && configured !== 'MY_APP_URL') {
    try {
      const parsed = new URL(configured);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        return parsed.origin;
      }
    } catch {
      // fall through to host header
    }
  }
  const protoHeader = (req.headers['x-forwarded-proto'] as string | undefined)?.split(',')[0]?.trim();
  const hostHeader = (req.headers['x-forwarded-host'] as string | undefined)?.split(',')[0]?.trim() || req.headers.host;
  const proto = protoHeader === 'https' || protoHeader === 'http' ? protoHeader : 'http';
  const safeHost = hostHeader && /^[a-zA-Z0-9.:-]+$/.test(hostHeader) ? hostHeader : `localhost:${PORT}`;
  return `${proto}://${safeHost}`;
}

/** Official PayFast URL encoding (RFC 3986 with uppercase hex and + for spaces). */
function payfastEncode(value: string): string {
  return encodeURIComponent(value.trim())
    .replace(/%20/g, '+')
    .replace(/[!'()*]/g, (ch) => `%${ch.charCodeAt(0).toString(16).toUpperCase()}`);
}

function generatePayFastSignature(
  fields: Array<[string, string]>,
  passphrase?: string
): string {
  const queryParts = fields
    .filter(([, val]) => val !== '')
    .map(([key, val]) => `${key}=${payfastEncode(val)}`);
  if (passphrase && passphrase.trim() !== '') {
    queryParts.push(`passphrase=${payfastEncode(passphrase)}`);
  }
  return crypto.createHash('md5').update(queryParts.join('&')).digest('hex');
}

function escapeXml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function extractXmlTag(xml: string, tag: string): string | null {
  const pattern = new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`, 'i');
  const match = xml.match(pattern);
  return match ? match[1].trim() : null;
}

interface InitiateBody {
  orderId?: unknown;
  orderNumber?: unknown;
  amount?: unknown;
  customerName?: unknown;
  customerEmail?: unknown;
  customerPhone?: unknown;
  itemName?: unknown;
}

function validateInitiatePayload(body: InitiateBody):
  | {
      ok: true;
      data: {
        orderId: string;
        orderNumber: string;
        amount: number;
        customerName: string;
        customerEmail: string;
        customerPhone: string;
        itemName: string;
      };
    }
  | { ok: false; error: string } {
  const orderId = typeof body.orderId === 'string' ? body.orderId.trim() : '';
  const orderNumber = typeof body.orderNumber === 'string' ? body.orderNumber.trim() : '';
  const amount = typeof body.amount === 'number' ? body.amount : Number(body.amount);
  const customerName = typeof body.customerName === 'string' ? body.customerName.trim() : '';
  const customerEmail = typeof body.customerEmail === 'string' ? body.customerEmail.trim() : '';
  const customerPhone = typeof body.customerPhone === 'string' ? body.customerPhone.trim() : '';
  const itemName = typeof body.itemName === 'string' ? body.itemName.trim() : 'Amaru Fashion Store Order';

  if (!ORDER_ID_RE.test(orderId)) return { ok: false, error: 'Invalid order identifier.' };
  if (!orderNumber || orderNumber.length > 40) return { ok: false, error: 'Invalid order number.' };
  if (!Number.isFinite(amount) || amount <= 0 || amount > 510000) {
    return { ok: false, error: 'Invalid order amount.' };
  }
  if (!customerName || customerName.length > 120) return { ok: false, error: 'Invalid customer name.' };
  if (!EMAIL_RE.test(customerEmail) || customerEmail.length > 160) {
    return { ok: false, error: 'Invalid customer email.' };
  }
  if (customerPhone.length < 5 || customerPhone.length > 40) {
    return { ok: false, error: 'Invalid customer phone number.' };
  }

  return {
    ok: true,
    data: {
      orderId,
      orderNumber,
      amount: Number(amount.toFixed(2)),
      customerName,
      customerEmail,
      customerPhone,
      itemName: itemName.slice(0, 100) || 'Amaru Fashion Store Order',
    },
  };
}

async function createServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  app.use(express.json({ limit: '64kb' }));
  app.use(express.urlencoded({ extended: false, limit: '64kb' }));

  // Public gateway readiness (booleans only — never returns credentials)
  app.get('/api/payments/status', (_req: Request, res: Response) => {
    res.json({
      payfast: {
        configured: isPayFastConfigured(),
        sandbox: isPayFastSandbox(),
      },
      payu: {
        configured: isPayUConfigured(),
        sandbox: isPayUSandbox(),
      },
    });
  });

  // --- PayFast Checkout Initiation ---
  app.post('/api/payments/payfast/initiate', (req: Request, res: Response) => {
    const validated = validateInitiatePayload((req.body || {}) as InitiateBody);
    if (!validated.ok) {
      res.status(400).json({ error: validated.error });
      return;
    }

    if (!isPayFastConfigured()) {
      res.status(200).json({
        configured: false,
        sandbox: isPayFastSandbox(),
        message:
          'PayFast merchant credentials are not configured yet. Add PAYFAST_MERCHANT_ID and PAYFAST_MERCHANT_KEY in Settings -> Secrets to enable live redirect checkout.',
      });
      return;
    }

    const { orderId, orderNumber, amount, customerName, customerEmail, customerPhone, itemName } =
      validated.data;
    const baseUrl = getAppBaseUrl(req);
    const nameParts = customerName.split(/\s+/);
    const firstName = (nameParts[0] || 'Customer').slice(0, 100);
    const lastName = (nameParts.slice(1).join(' ') || 'Member').slice(0, 100);
    const sandbox = isPayFastSandbox();

    const orderedFields: Array<[string, string]> = [
      ['merchant_id', process.env.PAYFAST_MERCHANT_ID!.trim()],
      ['merchant_key', process.env.PAYFAST_MERCHANT_KEY!.trim()],
      ['return_url', `${baseUrl}/?payment=success&provider=payfast&order=${encodeURIComponent(orderNumber)}`],
      ['cancel_url', `${baseUrl}/?payment=cancelled&provider=payfast&order=${encodeURIComponent(orderNumber)}`],
      ['notify_url', `${baseUrl}/api/payments/payfast/notify`],
      ['name_first', firstName],
      ['name_last', lastName],
      ['email_address', customerEmail],
      ['cell_number', customerPhone.replace(/[^0-9+]/g, '').slice(0, 20)],
      ['m_payment_id', orderId],
      ['amount', amount.toFixed(2)],
      ['item_name', itemName],
      ['item_description', `Amaru Fashion Store Order ${orderNumber}`],
    ];

    const signature = generatePayFastSignature(orderedFields, process.env.PAYFAST_PASSPHRASE);
    const fields: Record<string, string> = Object.fromEntries(orderedFields);
    fields.signature = signature;

    res.json({
      configured: true,
      sandbox,
      actionUrl: sandbox ? PAYFAST_SANDBOX_URL : PAYFAST_LIVE_URL,
      fields,
    });
  });

  // --- PayFast ITN (Instant Transaction Notification) ---
  app.post('/api/payments/payfast/notify', (req: Request, res: Response) => {
    if (!isPayFastConfigured()) {
      res.status(503).send('PayFast not configured');
      return;
    }

    const body = (req.body || {}) as Record<string, unknown>;
    const receivedSignature = typeof body.signature === 'string' ? body.signature.trim().toLowerCase() : '';
    const receivedMerchantId = typeof body.merchant_id === 'string' ? body.merchant_id.trim() : '';

    if (!receivedSignature || receivedMerchantId !== process.env.PAYFAST_MERCHANT_ID!.trim()) {
      res.status(400).send('Invalid merchant or signature');
      return;
    }

    const orderedFields: Array<[string, string]> = Object.entries(body)
      .filter(([key, val]) => key !== 'signature' && typeof val === 'string')
      .map(([key, val]) => [key, val as string]);

    const expectedSignature = generatePayFastSignature(
      orderedFields,
      process.env.PAYFAST_PASSPHRASE
    ).toLowerCase();

    const sigA = Buffer.from(receivedSignature, 'utf8');
    const sigB = Buffer.from(expectedSignature, 'utf8');
    if (sigA.length !== sigB.length || !crypto.timingSafeEqual(sigA, sigB)) {
      res.status(400).send('Signature mismatch');
      return;
    }

    const rawStatus = typeof body.payment_status === 'string' ? body.payment_status : 'UNKNOWN';
    const rawOrderId = typeof body.m_payment_id === 'string' ? body.m_payment_id : '';
    const safeStatus = /^[A-Z_]{1,24}$/.test(rawStatus) ? rawStatus : 'UNKNOWN';
    const safeOrderId = ORDER_ID_RE.test(rawOrderId) ? rawOrderId : 'INVALID';
    console.info(`[PayFast ITN] Verified notification for order=${safeOrderId} status=${safeStatus}`);
    res.status(200).send('OK');
  });

  // --- PayU South Africa Redirect Checkout Initiation ---
  app.post('/api/payments/payu/initiate', async (req: Request, res: Response) => {
    const validated = validateInitiatePayload((req.body || {}) as InitiateBody);
    if (!validated.ok) {
      res.status(400).json({ error: validated.error });
      return;
    }

    if (!isPayUConfigured()) {
      res.status(200).json({
        configured: false,
        sandbox: isPayUSandbox(),
        message:
          'PayU merchant credentials are not configured yet. Add PAYU_SAFE_KEY, PAYU_SOAP_USERNAME, and PAYU_SOAP_PASSWORD in Settings -> Secrets to enable live redirect checkout.',
      });
      return;
    }

    const { orderId, orderNumber, amount, customerName, customerEmail, customerPhone, itemName } =
      validated.data;
    const sandbox = isPayUSandbox();
    const soapUrl = sandbox ? PAYU_SANDBOX_SOAP_URL : PAYU_LIVE_SOAP_URL;
    const baseUrl = getAppBaseUrl(req);
    const amountInCents = Math.round(amount * 100);
    const nameParts = customerName.split(/\s+/);
    const firstName = nameParts[0] || 'Customer';
    const lastName = nameParts.slice(1).join(' ') || 'Member';
    const returnUrl = `${baseUrl}/?payment=success&provider=payu&order=${encodeURIComponent(orderNumber)}`;
    const cancelUrl = `${baseUrl}/?payment=cancelled&provider=payu&order=${encodeURIComponent(orderNumber)}`;

    const soapBody = `<?xml version="1.0" encoding="utf-8"?>
<soapenv:Envelope xmlns:soapenv="http://schemas.xmlsoap.org/soap/envelope/" xmlns:soap="http://soap.api.controller.web.payu.co.za/">
  <soapenv:Header>
    <wsse:Security xmlns:wsse="http://docs.oasis-open.org/wss/2004/01/oasis-200401-wss-wssecurity-secext-1.0.xsd">
      <wsse:UsernameToken>
        <wsse:Username>${escapeXml(process.env.PAYU_SOAP_USERNAME!.trim())}</wsse:Username>
        <wsse:Password Type="http://docs.oasis-open.org/wss/2004/01/oasis-200401-wss-username-token-profile-1.0#PasswordText">${escapeXml(process.env.PAYU_SOAP_PASSWORD!.trim())}</wsse:Password>
      </wsse:UsernameToken>
    </wsse:Security>
  </soapenv:Header>
  <soapenv:Body>
    <soap:setTransaction>
      <Api>ONE_ZERO</Api>
      <Safekey>${escapeXml(process.env.PAYU_SAFE_KEY!.trim())}</Safekey>
      <TransactionType>PAYMENT</TransactionType>
      <AdditionalInformation>
        <merchantReference>${escapeXml(orderId)}</merchantReference>
        <returnUrl>${escapeXml(returnUrl)}</returnUrl>
        <cancelUrl>${escapeXml(cancelUrl)}</cancelUrl>
        <notificationUrl>${escapeXml(`${baseUrl}/api/payments/payu/notify`)}</notificationUrl>
        <supportedPaymentMethods>CREDITCARD,EFT_PRO</supportedPaymentMethods>
      </AdditionalInformation>
      <Basket>
        <description>${escapeXml(itemName)}</description>
        <amountInCents>${amountInCents}</amountInCents>
        <currencyCode>ZAR</currencyCode>
      </Basket>
      <Customer>
        <email>${escapeXml(customerEmail)}</email>
        <firstName>${escapeXml(firstName)}</firstName>
        <lastName>${escapeXml(lastName)}</lastName>
        <mobile>${escapeXml(customerPhone.replace(/[^0-9+]/g, '').slice(0, 20))}</mobile>
      </Customer>
    </soap:setTransaction>
  </soapenv:Body>
</soapenv:Envelope>`;

    try {
      const response = await fetch(soapUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'text/xml; charset=utf-8',
          SOAPAction: '',
        },
        body: soapBody,
      });

      const xmlText = await response.text();
      if (!response.ok) {
        console.error(`[PayU] HTTP ${response.status} from PayU gateway`);
        res.status(502).json({ error: 'PayU gateway rejected the transaction request.' });
        return;
      }

      const successful = extractXmlTag(xmlText, 'successful')?.toLowerCase() === 'true';
      const payUReference = extractXmlTag(xmlText, 'payUReference');
      const displayMessage = extractXmlTag(xmlText, 'displayMessage') || 'Unable to initialize PayU checkout.';

      if (!successful || !payUReference || !/^[a-zA-Z0-9_-]{4,80}$/.test(payUReference)) {
        res.status(502).json({ error: displayMessage });
        return;
      }

      const redirectHost = sandbox ? 'staging.payu.co.za' : 'secure.payu.co.za';
      const redirectUrl = new URL(`https://${redirectHost}/rpp.do`);
      redirectUrl.searchParams.set('PayUReference', payUReference);

      if (!ALLOWED_PAYU_HOSTS.has(redirectUrl.hostname) || redirectUrl.protocol !== 'https:') {
        res.status(502).json({ error: 'Invalid PayU redirect host.' });
        return;
      }

      res.json({
        configured: true,
        sandbox,
        payUReference,
        redirectUrl: redirectUrl.toString(),
      });
    } catch (error) {
      console.error('[PayU] Gateway request failed:', error instanceof Error ? error.message : String(error));
      res.status(502).json({ error: 'Could not reach PayU gateway right now.' });
    }
  });

  // --- PayU Notification Callback (verifies transaction directly with PayU API) ---
  app.post('/api/payments/payu/notify', async (req: Request, res: Response) => {
    if (!isPayUConfigured()) {
      res.status(503).send('PayU not configured');
      return;
    }
    const body = (req.body || {}) as Record<string, unknown>;
    const rawRef = typeof body.payUReference === 'string' ? body.payUReference.trim() : '';
    if (!/^[a-zA-Z0-9_-]{4,80}$/.test(rawRef)) {
      res.status(400).send('Invalid PayU reference');
      return;
    }

    const soapUrl = isPayUSandbox() ? PAYU_SANDBOX_SOAP_URL : PAYU_LIVE_SOAP_URL;
    const verifyXml = `<?xml version="1.0" encoding="utf-8"?>
<soapenv:Envelope xmlns:soapenv="http://schemas.xmlsoap.org/soap/envelope/" xmlns:soap="http://soap.api.controller.web.payu.co.za/">
  <soapenv:Header>
    <wsse:Security xmlns:wsse="http://docs.oasis-open.org/wss/2004/01/oasis-200401-wss-wssecurity-secext-1.0.xsd">
      <wsse:UsernameToken>
        <wsse:Username>${escapeXml(process.env.PAYU_SOAP_USERNAME!.trim())}</wsse:Username>
        <wsse:Password Type="http://docs.oasis-open.org/wss/2004/01/oasis-200401-wss-username-token-profile-1.0#PasswordText">${escapeXml(process.env.PAYU_SOAP_PASSWORD!.trim())}</wsse:Password>
      </wsse:UsernameToken>
    </wsse:Security>
  </soapenv:Header>
  <soapenv:Body>
    <soap:getTransaction>
      <Api>ONE_ZERO</Api>
      <Safekey>${escapeXml(process.env.PAYU_SAFE_KEY!.trim())}</Safekey>
      <AdditionalInformation>
        <payUReference>${escapeXml(rawRef)}</payUReference>
      </AdditionalInformation>
    </soap:getTransaction>
  </soapenv:Body>
</soapenv:Envelope>`;

    try {
      const verifyResp = await fetch(soapUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'text/xml; charset=utf-8', SOAPAction: '' },
        body: verifyXml,
      });
      if (!verifyResp.ok) {
        res.status(502).send('Verification failed');
        return;
      }
      const xml = await verifyResp.text();
      const verifiedState = extractXmlTag(xml, 'transactionState') || 'UNKNOWN';
      const safeState = /^[A-Z_]{1,32}$/.test(verifiedState) ? verifiedState : 'UNKNOWN';
      console.info(`[PayU IPN] Verified notification ref=${rawRef} state=${safeState}`);
      res.status(200).send('OK');
    } catch {
      res.status(502).send('Verification error');
    }
  });

  // --- Frontend Mounting ---
  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (req: Request, res: Response) => {
      if (req.path.startsWith('/api/')) {
        res.status(404).json({ error: 'API route not found' });
        return;
      }
      const indexHtml = path.resolve(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(500).send('Build output missing. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Amaru Fashion Store server listening on http://localhost:${PORT}`);
  });
}

void createServer();
