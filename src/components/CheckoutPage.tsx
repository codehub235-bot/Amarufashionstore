import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Copy,
  CreditCard,
  ExternalLink,
  Info,
  Landmark,
  Lock,
  ShieldCheck,
  Tag,
  X,
} from 'lucide-react';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { useAuth } from '../context/AuthContext';
import {
  ABSA_BANK_DETAILS,
  formatCurrency,
  FREE_SHIPPING_THRESHOLD,
  PROMO_CODES,
  SHIPPING_OPTIONS,
  STORE_CONTACT,
  VALIDATION,
  WELCOME15_MIN_SUBTOTAL,
  type AppliedPromo,
  type CartItem,
  type PaymentMethod,
  type PaymentStatus,
  type ShippingOption,
} from '../types';
import { SafeImage } from './SafeImage';

interface CheckoutPageProps {
  items: CartItem[];
  appliedPromo: AppliedPromo | null;
  onApplyPromo: (promo: AppliedPromo | null) => void;
  onClearBag: () => void;
  onBackToCart: () => void;
  onContinueShopping: () => void;
  onViewOrders: () => void;
  onOpenAuth: (mode: 'signup' | 'login') => void;
}

interface GatewayStatus {
  payfast: { configured: boolean; sandbox: boolean };
  payu: { configured: boolean; sandbox: boolean };
}

interface ConfirmedReceipt {
  orderNumber: string;
  customerName: string;
  customerEmail: string;
  shippingAddress: string;
  postalCode: string;
  shippingLabel: string;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  gatewayNotice?: string;
  total: number;
  itemCount: number;
}

const ALLOWED_PAYFAST_ACTIONS = new Set([
  'https://sandbox.payfast.co.za/eng/process',
  'https://www.payfast.co.za/eng/process',
]);

const ALLOWED_PAYU_HOSTS = new Set(['staging.payu.co.za', 'secure.payu.co.za']);

const LOCAL_PAYMENT_METHODS: PaymentMethod[] = [
  'Card on Pickup',
  'Cash on Delivery',
  'Bank Transfer',
];

function submitPayFastForm(actionUrl: string, fields: Record<string, string>) {
  if (!ALLOWED_PAYFAST_ACTIONS.has(actionUrl)) {
    throw new Error('Blocked unapproved PayFast checkout URL.');
  }
  const form = document.createElement('form');
  form.method = 'POST';
  form.action = actionUrl;
  form.target = '_self';
  form.style.display = 'none';

  Object.entries(fields).forEach(([key, value]) => {
    const input = document.createElement('input');
    input.type = 'hidden';
    input.name = key;
    input.value = String(value);
    form.appendChild(input);
  });

  document.body.appendChild(form);
  form.submit();
}

function AbsaBankDetailsCard({
  reference,
  onCopy,
}: {
  reference?: string;
  onCopy: (label: string, value: string) => void;
}) {
  const hasAccountNumber = Boolean(ABSA_BANK_DETAILS.accountNumber.trim());
  const hasAccountHolder = Boolean(ABSA_BANK_DETAILS.accountHolder.trim());

  const rows: Array<{ label: string; value: string; copyable?: boolean; mono?: boolean }> = [
    { label: 'Bank', value: ABSA_BANK_DETAILS.bankName },
    {
      label: 'Account Holder',
      value: hasAccountHolder
        ? ABSA_BANK_DETAILS.accountHolder
        : `Request via ${ABSA_BANK_DETAILS.proofEmail}`,
      copyable: hasAccountHolder,
    },
    {
      label: 'Account Number',
      value: hasAccountNumber
        ? ABSA_BANK_DETAILS.accountNumber
        : `Provided on request (WhatsApp ${ABSA_BANK_DETAILS.proofWhatsApp})`,
      copyable: hasAccountNumber,
      mono: hasAccountNumber,
    },
    { label: 'Account Type', value: ABSA_BANK_DETAILS.accountType },
    {
      label: 'Universal Branch Code',
      value: ABSA_BANK_DETAILS.branchCode,
      copyable: true,
      mono: true,
    },
    {
      label: 'SWIFT / BIC Code',
      value: ABSA_BANK_DETAILS.swiftCode,
      copyable: true,
      mono: true,
    },
    ...(reference
      ? [{ label: 'Payment Reference', value: reference, copyable: true, mono: true }]
      : []),
  ];

  return (
    <div className="bg-[#FAFAFA] dark:bg-[#0D0E0D] border border-[#E6E5E1] dark:border-[#2E3330] p-4 space-y-3">
      <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#E6E5E1] dark:border-[#282C2A]">
        <span className="inline-flex items-center gap-2 text-xs font-semibold text-[#111110] dark:text-[#F4F3EF]">
          <Landmark className="w-4 h-4 text-[#1F3A32] dark:text-[#66B99C]" strokeWidth={1.6} />
          Absa Bank EFT Details
        </span>
        <span className="text-[11px] text-[#666460] dark:text-[#9E9B94]">ZAR Transfer</span>
      </div>

      <dl className="divide-y divide-[#ECEBE7] dark:divide-[#222624] text-xs">
        {rows.map((row) => (
          <div key={row.label} className="py-2 flex items-center justify-between gap-3">
            <dt className="text-[#666460] dark:text-[#9E9B94] shrink-0">{row.label}</dt>
            <dd className="flex items-center gap-2 text-right min-w-0">
              <span
                className={`text-[#111110] dark:text-[#F4F3EF] break-words ${
                  row.mono ? 'font-mono font-medium' : 'font-medium'
                }`}
              >
                {row.value}
              </span>
              {row.copyable && (
                <button
                  type="button"
                  onClick={() => onCopy(row.label, row.value)}
                  aria-label={`Copy ${row.label}`}
                  className="p-1 text-[#666460] dark:text-[#9E9B94] hover:text-[#1F3A32] dark:hover:text-[#66B99C] transition-colors cursor-pointer shrink-0"
                >
                  <Copy className="w-3.5 h-3.5" strokeWidth={1.6} />
                </button>
              )}
            </dd>
          </div>
        ))}
      </dl>

      {(!hasAccountNumber || !hasAccountHolder) && (
        <p className="text-[11px] text-[#666460] dark:text-[#9E9B94] leading-relaxed">
          Final account number and holder name are not stored yet—contact us on{' '}
          <a
            href={STORE_CONTACT.whatsappHref}
            target="_blank"
            rel="noopener noreferrer"
            className="underline text-[#1F3A32] dark:text-[#66B99C] font-medium"
          >
            WhatsApp ({ABSA_BANK_DETAILS.proofWhatsApp})
          </a>{' '}
          before transferring.
        </p>
      )}

      <p className="text-[11px] text-[#666460] dark:text-[#9E9B94] leading-relaxed">
        {reference
          ? `Use ${reference} as your payment reference and send proof of payment to `
          : 'Use your order number (e.g. AMR-123456) as your reference and send proof of payment to '}
        <a
          href={`mailto:${ABSA_BANK_DETAILS.proofEmail}`}
          className="underline text-[#1F3A32] dark:text-[#66B99C]"
        >
          {ABSA_BANK_DETAILS.proofEmail}
        </a>{' '}
        or{' '}
        <a
          href={STORE_CONTACT.whatsappHref}
          target="_blank"
          rel="noopener noreferrer"
          className="underline text-[#1F3A32] dark:text-[#66B99C]"
        >
          WhatsApp {ABSA_BANK_DETAILS.proofWhatsApp}
        </a>
        .
      </p>
    </div>
  );
}

export function CheckoutPage({
  items,
  appliedPromo,
  onApplyPromo,
  onClearBag,
  onBackToCart,
  onContinueShopping,
  onViewOrders,
  onOpenAuth,
}: CheckoutPageProps) {
  const { user, profile, privateInfo, authLoading, notify } = useAuth();

  const [customerName, setCustomerName] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [shippingAddress, setShippingAddress] = useState('');
  const [city, setCity] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [shippingId, setShippingId] = useState<ShippingOption['id']>('standard');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('PayFast');
  const [promoInput, setPromoInput] = useState('');
  const [promoError, setPromoError] = useState('');
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [redirectingGateway, setRedirectingGateway] = useState<'PayFast' | 'PayU' | null>(null);
  const [receipt, setReceipt] = useState<ConfirmedReceipt | null>(null);
  const [gatewayStatus, setGatewayStatus] = useState<GatewayStatus | null>(null);

  const handleCopyField = (label: string, value: string) => {
    if (navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(value).then(
        () => notify(`${label} copied.`, 'success'),
        () => notify(`Unable to copy ${label}.`, 'error')
      );
    } else {
      notify(`${label}: ${value}`, 'info');
    }
  };

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/payments/status')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: GatewayStatus | null) => {
        if (!cancelled && data?.payfast && data?.payu) {
          setGatewayStatus(data);
        }
      })
      .catch(() => {
        // Leave gatewayStatus null if server route is unavailable
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!user) return;
    setCustomerName((prev) => prev || profile?.displayName || user.displayName || '');
    setCustomerEmail((prev) => prev || privateInfo?.email || user.email || '');
    setCustomerPhone((prev) => prev || privateInfo?.phone || '');
    setShippingAddress((prev) => prev || privateInfo?.address || '');
    setCity((prev) => prev || profile?.city || '');
    setPostalCode((prev) => prev || privateInfo?.postalCode || '');
  }, [user, profile, privateInfo]);

  const subtotal = items.reduce((sum, item) => sum + item.product.price * item.quantity, 0);
  const qualifiesDiscount =
    appliedPromo?.discountPercent &&
    (appliedPromo.code !== 'WELCOME15' || subtotal >= WELCOME15_MIN_SUBTOTAL);
  const discountAmount = qualifiesDiscount
    ? Number(((subtotal * (appliedPromo.discountPercent || 0)) / 100).toFixed(2))
    : 0;
  const discountedSubtotal = Math.max(0, subtotal - discountAmount);

  const selectedShipping =
    SHIPPING_OPTIONS.find((opt) => opt.id === shippingId) || SHIPPING_OPTIONS[0];
  const shippingFee =
    items.length === 0
      ? 0
      : selectedShipping.id === 'pickup'
        ? 0
        : selectedShipping.id === 'standard' &&
            (discountedSubtotal >= FREE_SHIPPING_THRESHOLD || appliedPromo?.freeShipping)
          ? 0
          : selectedShipping.fee;
  const total = discountedSubtotal + shippingFee;

  const isOnlineGateway = paymentMethod === 'PayFast' || paymentMethod === 'PayU';

  const handlePromoApply = (e: React.FormEvent) => {
    e.preventDefault();
    setPromoError('');
    const code = promoInput.trim().toUpperCase();
    const match = PROMO_CODES[code];
    if (!match) {
      setPromoError('Invalid promo code. Try AMARU10, WELCOME15, or FREESHIP.');
      return;
    }
    if (match.code === 'WELCOME15' && subtotal < WELCOME15_MIN_SUBTOTAL) {
      setPromoError(
        `WELCOME15 requires a subtotal of at least ${formatCurrency(WELCOME15_MIN_SUBTOTAL)}.`
      );
      return;
    }
    onApplyPromo(match);
    setPromoInput('');
    notify(`Applied promo code ${match.code}.`, 'success');
  };

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!user) {
      setFormError('Please sign in with Google to place and track your order.');
      return;
    }
    if (items.length === 0) {
      setFormError('Your cart is empty.');
      return;
    }

    const name = customerName.trim();
    const email = customerEmail.trim();
    const phone = customerPhone.trim();
    const fullAddress = [shippingAddress.trim(), city.trim()].filter(Boolean).join(', ');
    const postal = postalCode.trim();

    if (!name || name.length > VALIDATION.NAME_MAX) {
      setFormError('Enter your full name.');
      return;
    }
    if (!VALIDATION.EMAIL_PATTERN.test(email)) {
      setFormError('Enter a valid email address.');
      return;
    }
    if (phone.length < 5 || phone.length > VALIDATION.PHONE_MAX) {
      setFormError('Enter a valid phone number.');
      return;
    }
    if (selectedShipping.id !== 'pickup' && fullAddress.length < 5) {
      setFormError('Enter your street address and city for delivery.');
      return;
    }
    if (
      selectedShipping.id !== 'pickup' &&
      (postal.length < 2 || postal.length > VALIDATION.POSTAL_MAX)
    ) {
      setFormError('Enter a valid postal code.');
      return;
    }

    const finalAddress =
      selectedShipping.id === 'pickup'
        ? `Boutique Pickup — ${STORE_CONTACT.fullAddress}`
        : fullAddress.slice(0, 300);
    const finalPostal = selectedShipping.id === 'pickup' ? '0299' : postal;

    setSubmitting(true);
    const orderId = `ord-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const orderNumber = `AMR-${String(Date.now()).slice(-6)}`;
    const itemCount = items.reduce((sum, it) => sum + it.quantity, 0);
    const initialPaymentStatus: PaymentStatus = isOnlineGateway ? 'Awaiting Payment' : 'Pending';
    const itemName =
      items.length === 1
        ? items[0].product.title.slice(0, 90)
        : `Amaru Order (${itemCount} items)`;

    try {
      await setDoc(doc(db, 'orders', orderId), {
        orderNumber,
        userId: user.uid,
        customerName: name,
        customerEmail: email,
        customerPhone: phone,
        shippingAddress: finalAddress.slice(0, 300),
        postalCode: finalPostal,
        items: items.slice(0, 20).map((it) => ({
          productId: it.product.id,
          title: it.product.title.slice(0, 140),
          price: Number(it.product.price),
          size: it.size,
          quantity: it.quantity,
          imageUrl: (it.product.imageUrl || '').slice(0, 500),
        })),
        subtotal: Number(discountedSubtotal.toFixed(2)),
        shippingFee: Number(shippingFee.toFixed(2)),
        total: Number(total.toFixed(2)),
        paymentMethod,
        paymentStatus: initialPaymentStatus,
        status: 'Pending',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      if (paymentMethod === 'PayFast' || paymentMethod === 'PayU') {
        const endpoint =
          paymentMethod === 'PayFast'
            ? '/api/payments/payfast/initiate'
            : '/api/payments/payu/initiate';

        const resp = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            orderId,
            orderNumber,
            amount: Number(total.toFixed(2)),
            customerName: name,
            customerEmail: email,
            customerPhone: phone,
            itemName,
          }),
        });

        const data = (await resp.json()) as {
          configured?: boolean;
          actionUrl?: string;
          fields?: Record<string, string>;
          redirectUrl?: string;
          message?: string;
          error?: string;
        };

        if (!resp.ok) {
          setReceipt({
            orderNumber,
            customerName: name,
            customerEmail: email,
            shippingAddress: finalAddress,
            postalCode: finalPostal,
            shippingLabel: selectedShipping.label,
            paymentMethod,
            paymentStatus: 'Awaiting Payment',
            gatewayNotice:
              data.error ||
              `${paymentMethod} could not be started right now. Your order is saved as Awaiting Payment.`,
            total,
            itemCount,
          });
          onClearBag();
          onApplyPromo(null);
          notify(`Order ${orderNumber} saved (awaiting ${paymentMethod} payment).`, 'info');
          window.scrollTo({ top: 0, behavior: 'smooth' });
          return;
        }

        if (data.configured && paymentMethod === 'PayFast' && data.actionUrl && data.fields) {
          setRedirectingGateway('PayFast');
          onClearBag();
          onApplyPromo(null);
          submitPayFastForm(data.actionUrl, data.fields);
          return;
        }

        if (data.configured && paymentMethod === 'PayU' && data.redirectUrl) {
          const parsed = new URL(data.redirectUrl);
          if (parsed.protocol !== 'https:' || !ALLOWED_PAYU_HOSTS.has(parsed.hostname)) {
            throw new Error('Blocked unapproved PayU redirect URL.');
          }
          setRedirectingGateway('PayU');
          onClearBag();
          onApplyPromo(null);
          window.location.assign(parsed.toString());
          return;
        }

        // Gateway credentials not yet configured in server environment
        setReceipt({
          orderNumber,
          customerName: name,
          customerEmail: email,
          shippingAddress: finalAddress,
          postalCode: finalPostal,
          shippingLabel: selectedShipping.label,
          paymentMethod,
          paymentStatus: 'Awaiting Payment',
          gatewayNotice:
            data.message ||
            `${paymentMethod} merchant credentials are not yet configured. Your order is safely saved and awaiting payment.`,
          total,
          itemCount,
        });
        onClearBag();
        onApplyPromo(null);
        notify(`Order ${orderNumber} saved — awaiting ${paymentMethod} setup.`, 'info');
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }

      setReceipt({
        orderNumber,
        customerName: name,
        customerEmail: email,
        shippingAddress: finalAddress,
        postalCode: finalPostal,
        shippingLabel: selectedShipping.label,
        paymentMethod,
        paymentStatus: 'Pending',
        total,
        itemCount,
      });
      onClearBag();
      onApplyPromo(null);
      notify(`Order ${orderNumber} confirmed.`, 'success');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (error) {
      setFormError('Could not complete your order. Please verify your details and try again.');
      handleFirestoreError(error, OperationType.CREATE, `orders/${orderId}`);
    } finally {
      setSubmitting(false);
    }
  };

  if (redirectingGateway) {
    return (
      <div className="bg-[#FAFAFA] dark:bg-[#0D0E0D] min-h-[75vh] py-20 px-6 flex items-center justify-center">
        <div className="max-w-md w-full bg-white dark:bg-[#151716] border border-[#E6E5E1] dark:border-[#282C2A] p-10 text-center space-y-4">
          <div className="w-12 h-12 mx-auto bg-[#1F3A32] dark:bg-[#2E6A57] text-white flex items-center justify-center">
            <Lock className="w-5 h-5" strokeWidth={1.75} />
          </div>
          <h1 className="font-display text-3xl text-[#111110] dark:text-[#F4F3EF]">
            Redirecting to {redirectingGateway}
          </h1>
          <p className="text-sm text-[#666460] dark:text-[#9E9B94] leading-relaxed">
            Your order has been reserved. Please complete your secure South African rand payment on
            the hosted {redirectingGateway} checkout page.
          </p>
        </div>
      </div>
    );
  }

  if (receipt) {
    return (
      <div className="bg-[#FAFAFA] dark:bg-[#0D0E0D] min-h-[78vh] py-16 px-6">
        <div className="max-w-xl mx-auto bg-white dark:bg-[#151716] border border-[#E6E5E1] dark:border-[#282C2A] p-8 sm:p-10">
          <div className="w-12 h-12 bg-[#1F3A32] dark:bg-[#2E6A57] text-white flex items-center justify-center mb-6">
            <Check className="w-6 h-6" strokeWidth={1.75} />
          </div>
          <p className="text-xs text-[#666460] dark:text-[#9E9B94] mb-1">Order Confirmation</p>
          <h1 className="font-display text-4xl text-[#111110] dark:text-[#F4F3EF] font-normal mb-2">
            Thank you, {receipt.customerName.split(' ')[0]}
          </h1>
          <p className="text-sm text-[#666460] dark:text-[#9E9B94] leading-relaxed mb-6">
            Order{' '}
            <span className="font-mono text-[#111110] dark:text-[#F4F3EF] font-medium">
              {receipt.orderNumber}
            </span>{' '}
            has been saved to your Amaru account and queued for atelier preparation.
          </p>

          {receipt.gatewayNotice && (
            <div className="mb-6 p-4 bg-[#F2F1EE] dark:bg-[#1D201E] border border-[#E6E5E1] dark:border-[#2E3330] text-xs text-[#4B4945] dark:text-[#C9C7C1] leading-relaxed space-y-2">
              <div className="flex items-start gap-2">
                <Info className="w-4 h-4 shrink-0 mt-0.5 text-[#1F3A32] dark:text-[#66B99C]" />
                <span>{receipt.gatewayNotice}</span>
              </div>
              <p>
                To arrange immediate payment confirmation instead, contact us on{' '}
                <a
                  href={STORE_CONTACT.whatsappHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline text-[#1F3A32] dark:text-[#66B99C] font-medium"
                >
                  WhatsApp ({STORE_CONTACT.phoneDisplay})
                </a>{' '}
                with reference <span className="font-mono">{receipt.orderNumber}</span>.
              </p>
            </div>
          )}

          {receipt.paymentMethod === 'Bank Transfer' && (
            <div className="mb-6">
              <AbsaBankDetailsCard reference={receipt.orderNumber} onCopy={handleCopyField} />
            </div>
          )}

          <dl className="divide-y divide-[#F2F1EE] dark:divide-[#222624] border-t border-b border-[#E6E5E1] dark:border-[#282C2A] text-sm mb-8">
            <div className="py-3 flex justify-between gap-4">
              <dt className="text-[#666460] dark:text-[#9E9B94]">Confirmation Email</dt>
              <dd className="text-[#111110] dark:text-[#F4F3EF] font-medium text-right">
                {receipt.customerEmail}
              </dd>
            </div>
            <div className="py-3 flex justify-between gap-4">
              <dt className="text-[#666460] dark:text-[#9E9B94]">Delivery Method</dt>
              <dd className="text-[#111110] dark:text-[#F4F3EF] text-right">
                {receipt.shippingLabel}
              </dd>
            </div>
            <div className="py-3 flex justify-between gap-4">
              <dt className="text-[#666460] dark:text-[#9E9B94]">Destination</dt>
              <dd className="text-[#111110] dark:text-[#F4F3EF] text-right max-w-[260px]">
                {receipt.shippingAddress} ({receipt.postalCode})
              </dd>
            </div>
            <div className="py-3 flex justify-between gap-4">
              <dt className="text-[#666460] dark:text-[#9E9B94]">Payment Method</dt>
              <dd className="text-[#111110] dark:text-[#F4F3EF] text-right">
                {receipt.paymentMethod} · {receipt.paymentStatus}
              </dd>
            </div>
            <div className="py-3 flex justify-between gap-4">
              <dt className="text-[#666460] dark:text-[#9E9B94]">
                Total ({receipt.itemCount} items)
              </dt>
              <dd className="text-[#111110] dark:text-[#F4F3EF] font-semibold tabular-nums text-right">
                {formatCurrency(receipt.total)}
              </dd>
            </div>
          </dl>

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={onViewOrders}
              className="flex-1 py-3 bg-[#1F3A32] dark:bg-[#2E6A57] text-white text-sm font-medium hover:bg-[#162B25] dark:hover:bg-[#3A7F69] transition-colors cursor-pointer"
            >
              View Order History
            </button>
            <button
              type="button"
              onClick={onContinueShopping}
              className="flex-1 py-3 border border-[#D4D2CC] dark:border-[#393F3C] text-[#111110] dark:text-[#F4F3EF] text-sm font-medium hover:border-[#111110] dark:hover:border-[#8C8980] transition-colors cursor-pointer"
            >
              Continue Shopping
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-[#FAFAFA] dark:bg-[#0D0E0D] min-h-[78vh] py-12 px-6">
      <div className="max-w-[1200px] mx-auto">
        <div className="pb-6 mb-8 border-b border-[#E6E5E1] dark:border-[#282C2A]">
          <button
            type="button"
            onClick={onBackToCart}
            className="inline-flex items-center gap-1.5 text-xs text-[#666460] dark:text-[#9E9B94] hover:text-[#111110] dark:hover:text-[#F4F3EF] mb-2 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.5} />
            Return to Cart
          </button>
          <div className="flex flex-wrap items-center justify-between gap-4">
            <h1 className="font-display text-4xl text-[#111110] dark:text-[#F4F3EF] font-normal">
              Checkout
            </h1>
            <span className="inline-flex items-center gap-1.5 text-xs text-[#666460] dark:text-[#9E9B94]">
              <Lock className="w-3.5 h-3.5 text-[#1F3A32] dark:text-[#66B99C]" strokeWidth={1.5} />
              Secured South African ZAR Checkout
            </span>
          </div>
        </div>

        {items.length === 0 ? (
          <div className="bg-white dark:bg-[#151716] border border-[#E6E5E1] dark:border-[#282C2A] py-16 px-6 text-center">
            <h2 className="font-display text-2xl text-[#111110] dark:text-[#F4F3EF] mb-2">
              Nothing to check out yet
            </h2>
            <p className="text-sm text-[#666460] dark:text-[#9E9B94] mb-6">
              Add pieces to your bag before checking out.
            </p>
            <button
              type="button"
              onClick={onContinueShopping}
              className="px-6 py-3 bg-[#1F3A32] dark:bg-[#2E6A57] text-white text-sm font-medium cursor-pointer"
            >
              Browse Collection
            </button>
          </div>
        ) : (
          <form onSubmit={handlePlaceOrder} className="grid lg:grid-cols-12 gap-8 items-start">
            {/* Left Checkout Steps */}
            <div className="lg:col-span-7 space-y-6">
              {!user && (
                <div className="bg-white dark:bg-[#151716] border border-[#E6E5E1] dark:border-[#282C2A] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <p className="text-sm font-semibold text-[#111110] dark:text-[#F4F3EF]">
                      Sign up or log in to place your order
                    </p>
                    <p className="text-xs text-[#666460] dark:text-[#9E9B94] mt-0.5">
                      New shoppers register in seconds with Google so order receipts and tracking stay
                      in your account.
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={authLoading}
                      onClick={() => onOpenAuth('signup')}
                      className="px-4 py-2.5 bg-[#1F3A32] dark:bg-[#2E6A57] text-white text-xs font-medium hover:bg-[#162B25] dark:hover:bg-[#3A7F69] transition-colors whitespace-nowrap cursor-pointer"
                    >
                      Sign Up
                    </button>
                    <button
                      type="button"
                      disabled={authLoading}
                      onClick={() => onOpenAuth('login')}
                      className="px-4 py-2.5 border border-[#D4D2CC] dark:border-[#393F3C] text-[#111110] dark:text-[#F4F3EF] text-xs font-medium hover:border-[#111110] dark:hover:border-[#8C8980] transition-colors whitespace-nowrap cursor-pointer"
                    >
                      Log In
                    </button>
                  </div>
                </div>
              )}

              {/* 01. Contact Details */}
              <section className="bg-white dark:bg-[#151716] border border-[#E6E5E1] dark:border-[#282C2A] p-6 space-y-4">
                <h2 className="text-sm font-semibold text-[#111110] dark:text-[#F4F3EF]">
                  01. Contact Details
                </h2>
                <div className="grid sm:grid-cols-2 gap-4">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-[#111110] dark:text-[#F4F3EF] mb-1.5">
                      Full Name
                    </label>
                    <input
                      required
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-white dark:bg-[#0D0E0D] text-[#111110] dark:text-[#F4F3EF] border border-[#D4D2CC] dark:border-[#393F3C] text-sm focus:outline-none focus:border-[#1F3A32] dark:focus:border-[#4E9A81]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#111110] dark:text-[#F4F3EF] mb-1.5">
                      Email Address
                    </label>
                    <input
                      required
                      type="email"
                      value={customerEmail}
                      onChange={(e) => setCustomerEmail(e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-white dark:bg-[#0D0E0D] text-[#111110] dark:text-[#F4F3EF] border border-[#D4D2CC] dark:border-[#393F3C] text-sm focus:outline-none focus:border-[#1F3A32] dark:focus:border-[#4E9A81]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#111110] dark:text-[#F4F3EF] mb-1.5">
                      Phone Number
                    </label>
                    <input
                      required
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      placeholder="+27 67 814 4919"
                      className="w-full px-3.5 py-2.5 bg-white dark:bg-[#0D0E0D] text-[#111110] dark:text-[#F4F3EF] border border-[#D4D2CC] dark:border-[#393F3C] text-sm focus:outline-none focus:border-[#1F3A32] dark:focus:border-[#4E9A81]"
                    />
                  </div>
                </div>
              </section>

              {/* 02. Delivery Option */}
              <section className="bg-white dark:bg-[#151716] border border-[#E6E5E1] dark:border-[#282C2A] p-6 space-y-4">
                <h2 className="text-sm font-semibold text-[#111110] dark:text-[#F4F3EF]">
                  02. Delivery Method
                </h2>
                <div className="space-y-2.5">
                  {SHIPPING_OPTIONS.map((opt) => {
                    const effectiveFee =
                      opt.id === 'standard' &&
                      (discountedSubtotal >= FREE_SHIPPING_THRESHOLD || appliedPromo?.freeShipping)
                        ? 0
                        : opt.fee;
                    const active = shippingId === opt.id;
                    return (
                      <label
                        key={opt.id}
                        className={`flex items-center justify-between gap-4 p-4 border cursor-pointer transition-colors ${
                          active
                            ? 'border-[#1F3A32] dark:border-[#4E9A81] bg-[#F7F8F7] dark:bg-[#1B201E]'
                            : 'border-[#E6E5E1] dark:border-[#282C2A] hover:border-[#C9C6BE] dark:hover:border-[#4A504C]'
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <input
                            type="radio"
                            name="shippingMethod"
                            checked={active}
                            onChange={() => setShippingId(opt.id)}
                            className="accent-[#1F3A32] dark:accent-[#4E9A81]"
                          />
                          <div>
                            <p className="text-sm font-medium text-[#111110] dark:text-[#F4F3EF]">
                              {opt.label}
                            </p>
                            <p className="text-xs text-[#666460] dark:text-[#9E9B94]">{opt.eta}</p>
                          </div>
                        </div>
                        <span className="text-sm font-medium tabular-nums text-[#111110] dark:text-[#F4F3EF]">
                          {effectiveFee === 0 ? 'Free' : formatCurrency(effectiveFee)}
                        </span>
                      </label>
                    );
                  })}
                </div>

                {selectedShipping.id !== 'pickup' && (
                  <div className="grid sm:grid-cols-2 gap-4 pt-3">
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-medium text-[#111110] dark:text-[#F4F3EF] mb-1.5">
                        Street Address
                      </label>
                      <input
                        required
                        value={shippingAddress}
                        onChange={(e) => setShippingAddress(e.target.value)}
                        placeholder="House number, street, suburb"
                        className="w-full px-3.5 py-2.5 bg-white dark:bg-[#0D0E0D] text-[#111110] dark:text-[#F4F3EF] border border-[#D4D2CC] dark:border-[#393F3C] text-sm focus:outline-none focus:border-[#1F3A32] dark:focus:border-[#4E9A81]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#111110] dark:text-[#F4F3EF] mb-1.5">
                        City
                      </label>
                      <input
                        required
                        value={city}
                        onChange={(e) => setCity(e.target.value)}
                        placeholder="Rustenburg, Johannesburg..."
                        className="w-full px-3.5 py-2.5 bg-white dark:bg-[#0D0E0D] text-[#111110] dark:text-[#F4F3EF] border border-[#D4D2CC] dark:border-[#393F3C] text-sm focus:outline-none focus:border-[#1F3A32] dark:focus:border-[#4E9A81]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#111110] dark:text-[#F4F3EF] mb-1.5">
                        Postal Code
                      </label>
                      <input
                        required
                        value={postalCode}
                        onChange={(e) => setPostalCode(e.target.value)}
                        placeholder="0299"
                        className="w-full px-3.5 py-2.5 bg-white dark:bg-[#0D0E0D] text-[#111110] dark:text-[#F4F3EF] border border-[#D4D2CC] dark:border-[#393F3C] text-sm focus:outline-none focus:border-[#1F3A32] dark:focus:border-[#4E9A81]"
                      />
                    </div>
                  </div>
                )}
              </section>

              {/* 03. Payment Gateway & Local Options */}
              <section className="bg-white dark:bg-[#151716] border border-[#E6E5E1] dark:border-[#282C2A] p-6 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-sm font-semibold text-[#111110] dark:text-[#F4F3EF]">
                    03. Payment Method
                  </h2>
                  <span className="inline-flex items-center gap-1 text-[11px] text-[#666460] dark:text-[#9E9B94]">
                    <ShieldCheck className="w-3.5 h-3.5 text-[#1F3A32] dark:text-[#66B99C]" />
                    Hosted gateway security
                  </span>
                </div>

                {/* Online South African Gateways */}
                <div className="space-y-2.5">
                  <p className="text-xs font-medium text-[#666460] dark:text-[#9E9B94]">
                    Online Payment Gateways (South Africa)
                  </p>
                  <div className="grid sm:grid-cols-2 gap-3">
                    {(['PayFast', 'PayU'] as const).map((gw) => {
                      const active = paymentMethod === gw;
                      const status =
                        gw === 'PayFast' ? gatewayStatus?.payfast : gatewayStatus?.payu;
                      const modeText = !status
                        ? 'Instant EFT & Cards'
                        : status.configured
                          ? status.sandbox
                            ? 'Sandbox Ready'
                            : 'Live Checkout Ready'
                          : 'Merchant keys pending';

                      return (
                        <button
                          key={gw}
                          type="button"
                          onClick={() => setPaymentMethod(gw)}
                          className={`p-4 border text-left transition-colors cursor-pointer ${
                            active
                              ? 'border-[#1F3A32] dark:border-[#4E9A81] bg-[#1F3A32] dark:bg-[#2E6A57] text-white'
                              : 'border-[#D4D2CC] dark:border-[#393F3C] text-[#111110] dark:text-[#F4F3EF] hover:border-[#111110] dark:hover:border-[#8C8980]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 mb-1.5">
                            <span className="inline-flex items-center gap-2 text-sm font-semibold">
                              <CreditCard className="w-4 h-4" strokeWidth={1.6} />
                              {gw}
                            </span>
                            <ExternalLink className="w-3.5 h-3.5 opacity-75" strokeWidth={1.6} />
                          </div>
                          <p
                            className={`text-[11px] leading-snug ${
                              active ? 'text-white/85' : 'text-[#666460] dark:text-[#9E9B94]'
                            }`}
                          >
                            {gw === 'PayFast'
                              ? 'Instant EFT, Visa, Mastercard, SnapScan, Zapper & Mobicred'
                              : 'Visa, Mastercard, EFT Pro, eBucks & Discovery Miles'}
                          </p>
                          <p
                            className={`text-[10px] font-medium mt-2 ${
                              active ? 'text-white/90' : 'text-[#1F3A32] dark:text-[#66B99C]'
                            }`}
                          >
                            {modeText}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Offline / Boutique Options */}
                <div className="space-y-2.5 pt-2 border-t border-[#F2F1EE] dark:border-[#222624]">
                  <p className="text-xs font-medium text-[#666460] dark:text-[#9E9B94]">
                    In-Store & Offline Options
                  </p>
                  <div className="grid sm:grid-cols-3 gap-2.5">
                    {LOCAL_PAYMENT_METHODS.map((method) => {
                      const active = paymentMethod === method;
                      return (
                        <button
                          key={method}
                          type="button"
                          onClick={() => setPaymentMethod(method)}
                          className={`p-3 border text-left text-xs font-medium transition-colors cursor-pointer ${
                            active
                              ? 'border-[#1F3A32] dark:border-[#4E9A81] bg-[#1F3A32] dark:bg-[#2E6A57] text-white'
                              : 'border-[#D4D2CC] dark:border-[#393F3C] text-[#111110] dark:text-[#F4F3EF] hover:border-[#111110] dark:hover:border-[#8C8980]'
                          }`}
                        >
                          {method}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <p className="text-xs text-[#666460] dark:text-[#9E9B94] leading-relaxed">
                  {paymentMethod === 'PayFast'
                    ? 'You will be redirected to PayFast’s encrypted hosted checkout to pay in South African rands (ZAR). No card details are stored on our servers.'
                    : paymentMethod === 'PayU'
                      ? 'You will be redirected to PayU South Africa’s hosted payment page to complete your ZAR transaction securely.'
                      : paymentMethod === 'Cash on Delivery'
                        ? 'Pay directly upon courier arrival. Please keep exact change or mobile terminal ready.'
                        : paymentMethod === 'Card on Pickup'
                          ? `Reserve your pieces now and pay by card when collecting at ${STORE_CONTACT.fullAddress}.`
                          : `Complete an Absa Bank EFT/bank transfer using your order number as reference. Proof of payment: ${STORE_CONTACT.email}`}
                </p>

                {paymentMethod === 'Bank Transfer' && (
                  <AbsaBankDetailsCard onCopy={handleCopyField} />
                )}
              </section>

              {formError && (
                <p className="text-xs text-[#B91C1C] dark:text-[#F87171] bg-[#FEF2F2] dark:bg-[#2C1616] border border-[#FECACA] dark:border-[#5C2525] p-3">
                  {formError}
                </p>
              )}
            </div>

            {/* Right Persistent Summary */}
            <aside className="lg:col-span-5 lg:sticky lg:top-24 bg-white dark:bg-[#151716] border border-[#E6E5E1] dark:border-[#282C2A] p-6 space-y-5">
              <h2 className="font-display text-2xl text-[#111110] dark:text-[#F4F3EF] pb-3 border-b border-[#E6E5E1] dark:border-[#282C2A]">
                Order Summary
              </h2>

              <ul className="divide-y divide-[#F2F1EE] dark:divide-[#222624] max-h-72 overflow-y-auto pr-1">
                {items.map((item) => (
                  <li key={`${item.product.id}-${item.size}`} className="py-3 flex gap-3">
                    <div className="w-14 h-18 bg-[#F2F1EE] dark:bg-[#1D201E] shrink-0 overflow-hidden">
                      <SafeImage
                        src={item.product.imageUrl}
                        alt={item.product.title}
                        fallbackLabel={item.product.title}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-semibold text-[#111110] dark:text-[#F4F3EF] truncate">
                        {item.product.title}
                      </p>
                      <p className="text-[11px] text-[#666460] dark:text-[#9E9B94]">
                        Size {item.size} · Qty {item.quantity}
                      </p>
                    </div>
                    <span className="text-xs font-medium tabular-nums text-[#111110] dark:text-[#F4F3EF] shrink-0">
                      {formatCurrency(item.product.price * item.quantity)}
                    </span>
                  </li>
                ))}
              </ul>

              {/* Inline Promo */}
              <div>
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <Tag className="w-3.5 h-3.5 text-[#666460] dark:text-[#9E9B94] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={promoInput}
                      onChange={(e) => setPromoInput(e.target.value)}
                      placeholder="Promo code"
                      className="w-full pl-8 pr-3 py-2 bg-white dark:bg-[#0D0E0D] text-[#111110] dark:text-[#F4F3EF] border border-[#D4D2CC] dark:border-[#393F3C] text-xs focus:outline-none focus:border-[#1F3A32] dark:focus:border-[#4E9A81]"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handlePromoApply}
                    className="px-4 py-2 border border-[#111110] dark:border-[#F4F3EF] text-xs font-medium text-[#111110] dark:text-[#F4F3EF] hover:bg-[#111110] dark:hover:bg-[#383C3A] hover:text-white transition-colors cursor-pointer"
                  >
                    Apply
                  </button>
                </div>
                {promoError && (
                  <p className="text-[11px] text-[#B91C1C] dark:text-[#F87171] mt-1">{promoError}</p>
                )}
                {appliedPromo && (
                  <div className="mt-2 flex items-center justify-between text-xs text-[#1F3A32] dark:text-[#66B99C] bg-[#F2F1EE] dark:bg-[#1D201E] px-3 py-1.5">
                    <span>
                      {appliedPromo.code} · {appliedPromo.label}
                    </span>
                    <button
                      type="button"
                      onClick={() => onApplyPromo(null)}
                      className="text-[#666460] dark:text-[#9E9B94] hover:text-[#111110] dark:hover:text-[#F4F3EF] cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>

              <div className="space-y-2.5 text-sm border-t border-[#E6E5E1] dark:border-[#282C2A] pt-4">
                <div className="flex justify-between text-[#4B4945] dark:text-[#C9C7C1]">
                  <span>Subtotal</span>
                  <span className="tabular-nums">{formatCurrency(subtotal)}</span>
                </div>
                {discountAmount > 0 && (
                  <div className="flex justify-between text-[#1F3A32] dark:text-[#66B99C]">
                    <span>Promo ({appliedPromo?.code})</span>
                    <span className="tabular-nums">−{formatCurrency(discountAmount)}</span>
                  </div>
                )}
                <div className="flex justify-between text-[#4B4945] dark:text-[#C9C7C1]">
                  <span>{selectedShipping.label}</span>
                  <span className="tabular-nums">
                    {shippingFee === 0 ? 'Free' : formatCurrency(shippingFee)}
                  </span>
                </div>
                <div className="flex justify-between text-base font-semibold text-[#111110] dark:text-[#F4F3EF] pt-3 border-t border-[#E6E5E1] dark:border-[#282C2A]">
                  <span>Total Due</span>
                  <span className="tabular-nums">{formatCurrency(total)}</span>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting || !user}
                className="w-full py-3.5 bg-[#1F3A32] dark:bg-[#2E6A57] text-white text-sm font-medium hover:bg-[#162B25] dark:hover:bg-[#3A7F69] disabled:opacity-50 transition-colors cursor-pointer"
              >
                {submitting
                  ? isOnlineGateway
                    ? `Connecting to ${paymentMethod}...`
                    : 'Confirming Order...'
                  : isOnlineGateway
                    ? `Pay with ${paymentMethod} — ${formatCurrency(total)}`
                    : `Confirm Order — ${formatCurrency(total)}`}
              </button>
            </aside>
          </form>
        )}
      </div>
    </div>
  );
}
