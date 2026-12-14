import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useLanguage } from '../../context/LanguageContext';
import { Button } from './Button';
import { Badge } from './Badge';
import { unlockScroll } from '../../utils/scrollLock';
import { loadRazorpayScript } from '../../utils/razorpay';
import { ROLE_DEFAULT_HOME } from '../../config/permissions';
import {
  X,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  AlertTriangle,
  ShieldCheck,
  QrCode,
  CreditCard,
  Landmark,
  Wallet,
  Clock,
  Tag,
  Download,
  RefreshCw,
  Award,
} from 'lucide-react';

// Client-side Luhn mirror for instant UX validation
const luhnValid = (num) => {
  const digits = (num || '').replace(/\D/g, '');
  if (digits.length < 13 || digits.length > 19) return false;
  let sum = 0;
  for (let i = 0; i < digits.length; i++) {
    let n = parseInt(digits[digits.length - 1 - i], 10);
    if (i % 2 === 1) {
      n *= 2;
      if (n > 9) n -= 9;
    }
    sum += n;
  }
  return sum % 10 === 0;
};

export const CheckoutStepperModal = ({
  isOpen,
  onClose,
  plan,
  billingCycle = 'monthly',
  enrollmentContext = null, // { teacherId, batchId, batchTitle, fee }
  initialOrderId = null,
  onSuccessComplete,
}) => {
  const { user, refreshUser } = useAuth();
  const { showToast } = useToast();
  const { t, formatNumber, formatDate, translateLabel } = useLanguage();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const [step, setStep] = useState(1); // 1: Review, 2: Method, 3: Pay, 4: Processing, 5: Success/Failure
  const [paymentConfig, setPaymentConfig] = useState({ payment_mode: 'mock', supported_methods: ['upi', 'card', 'netbanking', 'wallet'], gst_percentage: 18 });
  const [acceptedTerms, setAcceptedTerms] = useState(false);

  // Coupon state
  const [couponInput, setCouponInput] = useState('');
  const [couponApplied, setCouponApplied] = useState(null);
  const [couponLoading, setCouponLoading] = useState(false);

  // Selected method & inputs
  const [selectedMethod, setSelectedMethod] = useState('upi');
  const [upiId, setUpiId] = useState('');
  const [cardNumber, setCardNumber] = useState('');
  const [cardExpiry, setCardExpiry] = useState('');
  const [cardCvv, setCardCvv] = useState('');
  const [cardName, setCardName] = useState('');
  const [bankCode, setBankCode] = useState('HDFC');
  const [walletName, setWalletName] = useState('Paytm');

  // Pending order & countdown
  const [order, setOrder] = useState(null);
  const [remainingSeconds, setRemainingSeconds] = useState(300);
  const [submitting, setSubmitting] = useState(false);
  const [outcome, setOutcome] = useState(null); // { success, invoice_id, invoice_number, reason, ... }
  const idempotencyRef = useRef(`ord_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`);

  useEffect(() => {
    if (!isOpen) return;
    api.getPaymentConfig().then(setPaymentConfig).catch(() => {});
    if (initialOrderId) {
      // Refresh-safe recovery of pending order
      api.getOrderStatus(initialOrderId)
        .then((ord) => {
          setOrder(ord);
          setSelectedMethod(ord.payment_method || 'upi');
          setRemainingSeconds(ord.remaining_seconds || 0);
          if (ord.status === 'captured') {
            setOutcome({ success: true, ...ord });
            setStep(5);
          } else if (ord.status === 'failed') {
            setOutcome({ success: false, reason: ord.error || t('payment.failedTitle', 'Payment failed'), order_id: ord.order_id });
            setStep(5);
          } else if (ord.status === 'expired') {
            setOutcome({ success: false, reason: t('payment.expiredOrderReason', 'Order expired after 5 minutes. Please start again.'), order_id: ord.order_id });
            setStep(5);
          } else {
            setStep(3);
          }
        })
        .catch(() => {});
    } else {
      setStep(1);
      setOrder(null);
      setOutcome(null);
      setCouponApplied(null);
      setAcceptedTerms(false);
      idempotencyRef.current = `ord_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    }

    return () => {
      unlockScroll();
    };
  }, [isOpen, initialOrderId]);

  // Countdown timer & live status polling when on step 3
  useEffect(() => {
    if (!isOpen || step !== 3 || !order?.order_id) return;
    const timer = setInterval(() => {
      setRemainingSeconds((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    const poller = setInterval(async () => {
      try {
        const statusData = await api.getOrderStatus(order.order_id);
        if (statusData.status === 'captured') {
          clearInterval(poller);
          setOutcome({ success: true, ...statusData });
          setStep(5);
          await refreshUser();
          onSuccessComplete && onSuccessComplete(statusData);
        } else if (statusData.status === 'expired') {
          clearInterval(poller);
          setRemainingSeconds(0);
        }
      } catch (e) {}
    }, 4000);

    return () => {
      clearInterval(timer);
      clearInterval(poller);
    };
  }, [isOpen, step, order?.order_id]);

  if (!isOpen || (!plan && !enrollmentContext && !order)) return null;

  const basePrice = enrollmentContext
    ? Number(enrollmentContext.fee || 0)
    : billingCycle === 'yearly'
      ? Number(plan?.yearly_price || 0)
      : Number(plan?.monthly_price || 0);
  const discount = couponApplied?.discount_inr || 0;
  const subtotal = Math.max(0, +(basePrice - discount).toFixed(2));
  const gst = +(subtotal * ((paymentConfig.gst_percentage || 18) / 100)).toFixed(2);
  const totalPayable = +(subtotal + gst).toFixed(2);

  const handleApplyCoupon = async () => {
    if (!couponInput.trim() || !plan?.id) return;
    setCouponLoading(true);
    try {
      const res = await api.validateCoupon(plan.id, billingCycle, couponInput.trim());
      setCouponApplied(res);
      showToast(res.message || t('payment.couponApplied', 'Coupon applied!'), 'success');
    } catch (err) {
      setCouponApplied(null);
      showToast(err.message || t('payment.invalidCoupon', 'Invalid coupon code'), 'error');
    } finally {
      setCouponLoading(false);
    }
  };

  const handleCreatePendingOrder = async () => {
    if (submitting) return;
    setSubmitting(true);
    try {
      const payload = {
        plan_id: enrollmentContext ? `batch_${enrollmentContext.batchId}` : plan.id,
        billing_cycle: billingCycle,
        coupon_code: couponApplied?.code || null,
        payment_method: selectedMethod,
        accepted_terms: true,
        idempotency_key: idempotencyRef.current,
        ...(enrollmentContext ? { enrollment_teacher_id: enrollmentContext.teacherId, enrollment_batch_id: enrollmentContext.batchId } : {}),
      };
      const created = await api.createPaymentOrder(payload);
      setOrder(created);
      setRemainingSeconds(300);

      // Sync checkoutOrderId to URL for refresh-safe recovery
      const nextParams = new URLSearchParams(searchParams);
      nextParams.set('checkoutOrderId', created.order_id);
      setSearchParams(nextParams, { replace: true });

      if (created.payment_mode !== 'mock') {
        // Real Razorpay hosted checkout
        await launchRazorpayHosted(created);
      } else {
        setStep(3);
      }
    } catch (err) {
      showToast(err.message || t('payment.initOrderFailed', 'Failed to initiate payment order.'), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const launchRazorpayHosted = async (createdOrder) => {
    const loaded = await loadRazorpayScript();
    if (!loaded || !window.Razorpay) {
      setOutcome({
        success: false,
        order_id: createdOrder.order_id,
        reason: t('payment.razorpayLoadFailed', 'Unable to load Razorpay Checkout script. Check network or key config.'),
      });
      setStep(5);
      return;
    }

    const rzp = new window.Razorpay({
      key: createdOrder.key_id,
      amount: createdOrder.amount_in_paise || createdOrder.amount,
      currency: 'INR',
      name: t('payment.merchantName', 'ArtistHub India'),
      description: createdOrder.plan_name,
      order_id: createdOrder.order_id,
      prefill: { name: user?.name || '', email: user?.email || '' },
      theme: { color: '#E8A33D' },
      modal: {
        ondismiss: () => {
          unlockScroll();
          setStep(3);
        },
      },
      handler: async (resp) => {
        setStep(4);
        unlockScroll();
        try {
          const verified = await api.verifyPayment({
            razorpay_order_id: resp.razorpay_order_id,
            razorpay_payment_id: resp.razorpay_payment_id,
            razorpay_signature: resp.razorpay_signature,
            plan_id: createdOrder.plan_id,
            billing_cycle: createdOrder.billing_cycle,
          });
          setOutcome({ success: true, ...verified });
          setStep(5);
          await refreshUser();
          onSuccessComplete && onSuccessComplete(verified);
        } catch (err) {
          setOutcome({ success: false, order_id: createdOrder.order_id, reason: err.message });
          setStep(5);
        }
      },
    });
    rzp.on('payment.failed', (resp) => {
      unlockScroll();
      setOutcome({
        success: false,
        order_id: createdOrder.order_id,
        reason: resp?.error?.description || t('payment.gatewayFailed', 'Payment failed at gateway.'),
      });
      setStep(5);
    });
    rzp.open();
  };

  const handleMockSimulate = async (simOutcome) => {
    if (submitting || !order?.order_id) return;
    if (remainingSeconds <= 0) {
      setOutcome({ success: false, order_id: order.order_id, reason: t('payment.qrExpiredReason', 'QR / Order expired after 5 minutes. Please retry.') });
      setStep(5);
      return;
    }

    if (simOutcome === 'success' && selectedMethod === 'card') {
      if (!luhnValid(cardNumber)) {
        showToast(t('payment.invalidCardLuhn', 'Enter a valid card number (Luhn check failed). Try 4111111111111111.'), 'error');
        return;
      }
      if (!/^(0[1-9]|1[0-2])\/?\d{2}$/.test(cardExpiry.trim())) {
        showToast(t('payment.invalidCardExpiry', 'Enter valid expiry in MM/YY format.'), 'error');
        return;
      }
      if (!/^\d{3,4}$/.test(cardCvv.trim())) {
        showToast(t('payment.invalidCardCvv', 'Enter a 3 or 4 digit CVV.'), 'error');
        return;
      }
    }

    setSubmitting(true);
    setStep(4);
    try {
      const payload = {
        order_id: order.order_id,
        outcome: simOutcome,
        payment_method: selectedMethod,
        ...(selectedMethod === 'upi' && upiId ? { upi_id: upiId } : {}),
        ...(selectedMethod === 'card'
          ? { card: { card_number: cardNumber, expiry_mm_yy: cardExpiry, cvv: cardCvv, cardholder_name: cardName } }
          : {}),
        ...(selectedMethod === 'netbanking' ? { bank_code: bankCode } : {}),
        ...(selectedMethod === 'wallet' ? { wallet_name: walletName } : {}),
      };
      const res = await api.mockSimulatePayment(payload);
      // Clear raw card inputs from memory right away
      setCardNumber('');
      setCardCvv('');
      setCardExpiry('');

      if (res.success) {
        setOutcome({ success: true, ...res });
        await refreshUser();
        onSuccessComplete && onSuccessComplete(res);
      } else {
        setOutcome({ success: false, order_id: order.order_id, reason: res.reason || t('payment.declined', 'Payment declined.') });
      }
      setStep(5);
    } catch (err) {
      setOutcome({ success: false, order_id: order.order_id, reason: err.message || t('payment.simulationError', 'Simulation error.') });
      setStep(5);
    } finally {
      setSubmitting(false);
    }
  };

  const handleCloseClean = () => {
    const nextParams = new URLSearchParams(searchParams);
    nextParams.delete('checkoutOrderId');
    setSearchParams(nextParams, { replace: true });
    unlockScroll();
    onClose();
  };

  const mins = String(Math.floor(remainingSeconds / 60)).padStart(2, '0');
  const secs = String(remainingSeconds % 60).padStart(2, '0');

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink/60 backdrop-blur-sm">
      <div className="relative w-full max-w-xl bg-surface border border-line rounded-3xl shadow-warm-hover overflow-hidden max-h-[92vh] flex flex-col">
        {/* Top Header + Stepper Progress */}
        <div className="bg-surface-2 border-b border-line px-6 py-4 flex items-center justify-between">
          <div>
            <div className="flex items-center gap-2">
              <span className="font-serif font-bold text-lg text-ink">{t('payment.secureCheckout', 'Secure Checkout')}</span>
              {paymentConfig.payment_mode === 'mock' && (
                <Badge variant="saffron" size="xs">{t('payment.demoBannerShort', 'DEMO — No Real Money')}</Badge>
              )}
            </div>
            <div className="flex items-center gap-2 mt-1.5 text-[11px] font-medium">
              {[
                t('payment.stepReview', 'Review'),
                t('payment.stepMethod', 'Method'),
                t('payment.stepPay', 'Pay'),
                t('payment.stepReceipt', 'Receipt'),
              ].map((label, idx) => {
                const sNum = idx + 1;
                const active = step >= sNum;
                return (
                  <span key={idx} className={`flex items-center gap-1 ${active ? 'text-accent-text font-semibold' : 'text-muted'}`}>
                    <span className={`w-4 h-4 rounded-full text-[10px] flex items-center justify-center ${active ? 'bg-accent text-ink font-bold' : 'bg-line/50 text-muted'}`}>
                      {formatNumber(sNum)}
                    </span>
                    <span>{label}</span>
                    {idx < 3 && <span className="text-line mx-0.5">/</span>}
                  </span>
                );
              })}
            </div>
          </div>
          <button onClick={handleCloseClean} aria-label={t('payment.closeCheckout', 'Close checkout')} className="p-2 rounded-xl hover:bg-bg text-muted hover:text-ink cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto space-y-5">
          {/* STEP 1: REVIEW ORDER, COUPON & T&C */}
          {step === 1 && (
            <>
              <div className="p-4 rounded-2xl bg-surface-2 border border-line space-y-2.5 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted">{t('payment.itemPlanLabel', 'Item / Plan')}</span>
                  <span className="font-serif font-bold text-ink">
                    {enrollmentContext
                      ? enrollmentContext.batchTitle
                      : `${t(`pricing.plan_${plan?.id}_name`, plan?.name)} (${t(`pricing.${billingCycle}`, billingCycle)})`}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted">{t('payment.baseAmount', 'Base Amount')}</span>
                  <span>₹{formatNumber(basePrice)}</span>
                </div>
                {couponApplied && (
                  <div className="flex justify-between text-emerald-700 font-medium">
                    <span>{t('payment.couponLabel', 'Coupon ({{code}})', { code: couponApplied.code })}</span>
                    <span>-₹{formatNumber(couponApplied.discount_inr)}</span>
                  </div>
                )}
                <div className="flex justify-between text-xs text-muted">
                  <span>{t('payment.gstLabel', 'GST ({{pct}}%)', { pct: formatNumber(paymentConfig.gst_percentage || 18) })}</span>
                  <span>₹{formatNumber(gst)}</span>
                </div>
                <div className="pt-2.5 border-t border-line flex justify-between font-serif font-bold text-lg text-ink">
                  <span>{t('payment.totalPayable', 'Total Payable')}</span>
                  <span className="text-accent-text">₹{formatNumber(totalPayable)}</span>
                </div>
              </div>

              {!enrollmentContext && (
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-ink flex items-center gap-1.5">
                    <Tag className="w-3.5 h-3.5 text-accent-text" /> {t('payment.couponPrompt', 'Have a coupon code?')} (<code className="text-accent-text">MAHA10</code> / <code className="text-accent-text">FIRST50</code>)
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={couponInput}
                      onChange={(e) => setCouponInput(e.target.value)}
                      placeholder={t('payment.couponPlaceholder', 'Enter coupon code')}
                      className="flex-1 px-3 py-2 rounded-xl bg-surface-2 border border-line text-sm text-ink focus:outline-none focus:border-accent uppercase"
                    />
                    <Button variant="secondary" size="sm" onClick={handleApplyCoupon} disabled={couponLoading}>
                      {couponLoading ? t('payment.checkingCoupon', 'Checking...') : t('payment.applyCoupon', 'Apply')}
                    </Button>
                  </div>
                </div>
              )}

              <label className="flex items-start gap-2.5 p-3 rounded-xl bg-surface-2/80 border border-line/70 text-xs text-muted cursor-pointer">
                <input
                  type="checkbox"
                  checked={acceptedTerms}
                  onChange={(e) => setAcceptedTerms(e.target.checked)}
                  className="mt-0.5 rounded border-line text-accent focus:ring-accent"
                />
                <span>
                  {t('payment.agreePrefix', 'I agree to the')}{' '}
                  <Link to="/terms" target="_blank" className="text-accent-text underline">{t('nav.footer.terms', 'Terms of Service')}</Link>,{' '}
                  <Link to="/refund-policy" target="_blank" className="text-accent-text underline">{t('nav.footer.refund', 'Refund & Cancellation Policy')}</Link>,{' '}
                  {t('payment.andWord', 'and')}{' '}
                  <Link to="/privacy" target="_blank" className="text-accent-text underline">{t('nav.footer.privacy', 'Privacy Policy')}</Link>.
                </span>
              </label>

              <div className="flex justify-end gap-2 pt-2">
                <Button variant="ghost" onClick={handleCloseClean}>{t('common.cancel', 'Cancel')}</Button>
                <Button
                  variant="primary"
                  disabled={!acceptedTerms}
                  onClick={() => setStep(2)}
                >
                  {t('payment.continueToMethod', 'Continue to Payment Method')} <ArrowRight className="w-4 h-4 ml-1.5" />
                </Button>
              </div>
            </>
          )}

          {/* STEP 2: CHOOSE PAYMENT METHOD */}
          {step === 2 && (
            <>
              <div className="space-y-2.5">
                <h3 className="font-serif font-bold text-base text-ink">{t('payment.chooseMethod', 'Choose Payment Method')}</h3>
                {[
                  { id: 'upi', label: t('payment.methodUpiLabel', 'UPI / Dynamic QR Code'), desc: t('payment.methodUpiDesc', 'Scan QR with GPay, PhonePe, BHIM or enter UPI ID'), icon: QrCode },
                  { id: 'card', label: t('payment.methodCardLabel', 'Credit / Debit Card'), desc: t('payment.methodCardDesc', 'Visa, Mastercard, RuPay (never stored on server)'), icon: CreditCard },
                  { id: 'netbanking', label: t('payment.methodNetbankingLabel', 'NetBanking'), desc: t('payment.methodNetbankingDesc', 'HDFC, ICICI, SBI, Axis & 40+ Indian banks'), icon: Landmark },
                  { id: 'wallet', label: t('payment.methodWalletLabel', 'Mobile Wallets'), desc: t('payment.methodWalletDesc', 'Paytm, Amazon Pay, PhonePe Wallet'), icon: Wallet },
                ]
                  .filter((m) => (paymentConfig.supported_methods || ['upi', 'card', 'netbanking', 'wallet']).includes(m.id))
                  .map((m) => {
                    const Icon = m.icon;
                    const active = selectedMethod === m.id;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setSelectedMethod(m.id)}
                        className={`w-full p-3.5 rounded-2xl border text-left flex items-center gap-3 transition-all cursor-pointer ${
                          active ? 'border-accent bg-accent/10 shadow-xs' : 'border-line bg-surface-2 hover:border-accent/50'
                        }`}
                      >
                        <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${active ? 'bg-accent text-ink' : 'bg-surface border border-line text-muted'}`}>
                          <Icon className="w-5 h-5" />
                        </div>
                        <div className="flex-1">
                          <div className="font-semibold text-sm text-ink">{m.label}</div>
                          <div className="text-xs text-muted">{m.desc}</div>
                        </div>
                      </button>
                    );
                  })}
              </div>

              <div className="flex justify-between pt-2">
                <Button variant="ghost" onClick={() => setStep(1)}>
                  <ArrowLeft className="w-4 h-4 mr-1" /> {t('common.back', 'Back')}
                </Button>
                <Button variant="primary" disabled={submitting} onClick={handleCreatePendingOrder}>
                  {submitting
                    ? t('payment.creatingOrder', 'Creating Order...')
                    : t('payment.proceedToPay', 'Proceed to Pay ₹{{amount}}', { amount: formatNumber(totalPayable) })}
                </Button>
              </div>
            </>
          )}

          {/* STEP 3: METHOD EXECUTION (UPI QR / MOCK CARD / NETBANKING / WALLET) */}
          {step === 3 && order && (
            <>
              {order.is_demo_mode && (
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-300 text-amber-900 text-xs flex items-center justify-between gap-2">
                  <span className="font-bold">{t('payment.demoBannerFull', 'DEMO — No Real Money Will Be Charged')}</span>
                  <span className="font-mono flex items-center gap-1 font-semibold">
                    <Clock className="w-3.5 h-3.5" /> {mins}:{secs}
                  </span>
                </div>
              )}

              <div className="text-xs text-muted flex justify-between px-1">
                <span>{t('payment.orderIdLabel', 'Order ID')}: <code className="text-ink font-semibold">{order.order_id}</code></span>
                <span className="font-semibold text-accent-text">₹{formatNumber(order.total_inr || totalPayable)}</span>
              </div>

              {remainingSeconds <= 0 ? (
                <div className="p-6 rounded-2xl bg-red-50 border border-red-200 text-center space-y-3">
                  <AlertTriangle className="w-8 h-8 text-red-600 mx-auto" />
                  <p className="text-sm font-semibold text-red-900">{t('payment.sessionExpired', 'This payment session expired after 5 minutes.')}</p>
                  <Button variant="primary" size="sm" onClick={() => { setOrder(null); setStep(1); }}>
                    {t('payment.startNewCheckout', 'Start New Checkout')}
                  </Button>
                </div>
              ) : (
                <>
                  {selectedMethod === 'upi' && (
                    <div className="p-4 rounded-2xl bg-surface-2 border border-line text-center space-y-3">
                      {order.upi_qr_data_url && (
                        <img src={order.upi_qr_data_url} alt={t('payment.qrAlt', 'UPI QR Code')} className="w-44 h-44 mx-auto rounded-xl border border-line bg-white p-2 shadow-xs" />
                      )}
                      <div className="text-[11px] text-muted break-all px-2">
                        {t('payment.intentLabel', 'Intent')}: <code>{order.upi_intent_uri}</code>
                      </div>
                      <input
                        type="text"
                        value={upiId}
                        onChange={(e) => setUpiId(e.target.value)}
                        placeholder={t('payment.upiPlaceholder', 'Optional UPI ID (e.g. tanvi@upi)')}
                        className="w-full px-3 py-2 rounded-xl bg-surface border border-line text-xs text-ink"
                      />
                    </div>
                  )}

                  {selectedMethod === 'card' && (
                    <div className="p-4 rounded-2xl bg-surface-2 border border-line space-y-3">
                      <p className="text-xs text-muted">
                        {t('payment.cardValidationNote', 'Validated with Luhn checksum, expiry & CVV. Card data is never stored. Test card:')} <code>4111111111111111</code>
                      </p>
                      <input
                        type="text"
                        value={cardName}
                        onChange={(e) => setCardName(e.target.value)}
                        placeholder={t('payment.cardNamePlaceholder', 'Name on card')}
                        className="w-full px-3 py-2 rounded-xl bg-surface border border-line text-sm text-ink"
                      />
                      <input
                        type="text"
                        value={cardNumber}
                        onChange={(e) => setCardNumber(e.target.value)}
                        placeholder={t('payment.cardNumberPlaceholder', 'Card Number (e.g. 4111 1111 1111 1111)')}
                        maxLength={19}
                        className="w-full px-3 py-2 rounded-xl bg-surface border border-line text-sm text-ink font-mono"
                      />
                      <div className="grid grid-cols-2 gap-3">
                        <input
                          type="text"
                          value={cardExpiry}
                          onChange={(e) => setCardExpiry(e.target.value)}
                          placeholder={t('payment.cardExpiryPlaceholder', 'MM/YY (e.g. 12/28)')}
                          maxLength={5}
                          className="w-full px-3 py-2 rounded-xl bg-surface border border-line text-sm text-ink font-mono"
                        />
                        <input
                          type="password"
                          value={cardCvv}
                          onChange={(e) => setCardCvv(e.target.value)}
                          placeholder={t('payment.cardCvvPlaceholder', 'CVV (e.g. 123)')}
                          maxLength={4}
                          className="w-full px-3 py-2 rounded-xl bg-surface border border-line text-sm text-ink font-mono"
                        />
                      </div>
                    </div>
                  )}

                  {selectedMethod === 'netbanking' && (
                    <div className="p-4 rounded-2xl bg-surface-2 border border-line space-y-2">
                      <label className="text-xs font-semibold text-ink">{t('payment.selectBank', 'Select Bank')}</label>
                      <select value={bankCode} onChange={(e) => setBankCode(e.target.value)} className="w-full px-3 py-2 rounded-xl bg-surface border border-line text-sm">
                        <option value="HDFC">HDFC Bank</option>
                        <option value="ICICI">ICICI Bank</option>
                        <option value="SBI">State Bank of India</option>
                        <option value="AXIS">Axis Bank</option>
                      </select>
                    </div>
                  )}

                  {selectedMethod === 'wallet' && (
                    <div className="p-4 rounded-2xl bg-surface-2 border border-line space-y-2">
                      <label className="text-xs font-semibold text-ink">{t('payment.selectWallet', 'Select Wallet')}</label>
                      <select value={walletName} onChange={(e) => setWalletName(e.target.value)} className="w-full px-3 py-2 rounded-xl bg-surface border border-line text-sm">
                        <option value="Paytm">Paytm Wallet</option>
                        <option value="AmazonPay">Amazon Pay</option>
                        <option value="PhonePe">PhonePe Wallet</option>
                      </select>
                    </div>
                  )}

                  {order.is_demo_mode ? (
                    <div className="space-y-2 pt-2">
                      <Button variant="primary" className="w-full justify-center" disabled={submitting} onClick={() => handleMockSimulate('success')}>
                        {t('payment.simulateSuccess', 'Simulate Payment Success')}
                      </Button>
                      <Button variant="outline" className="w-full justify-center text-red-700 border-red-200 hover:bg-red-50" disabled={submitting} onClick={() => handleMockSimulate('failure')}>
                        {t('payment.simulateFailure', 'Simulate Failure')}
                      </Button>
                    </div>
                  ) : (
                    <Button variant="primary" className="w-full justify-center" onClick={() => launchRazorpayHosted(order)}>
                      {t('payment.openRazorpay', 'Open Razorpay Checkout')}
                    </Button>
                  )}
                </>
              )}

              <div className="flex justify-between pt-1">
                <Button variant="ghost" size="sm" onClick={() => setStep(2)}>
                  <ArrowLeft className="w-3.5 h-3.5 mr-1" /> {t('payment.changeMethod', 'Change Method')}
                </Button>
              </div>
            </>
          )}

          {/* STEP 4: PROCESSING */}
          {step === 4 && (
            <div className="py-12 text-center space-y-3">
              <div className="w-12 h-12 border-2 border-accent border-t-transparent rounded-full animate-spin mx-auto" />
              <h3 className="font-serif text-xl font-bold text-ink">{t('payment.verifyingTitle', 'Verifying Payment & Issuing Invoice...')}</h3>
              <p className="text-xs text-muted">{t('payment.verifyingSub', 'Validating server signature and activating your entitlements.')}</p>
            </div>
          )}

          {/* STEP 5: SUCCESS RECEIPT OR FAILURE */}
          {step === 5 && outcome && (
            outcome.success ? (
              <div className="space-y-5 text-center">
                <div className="w-14 h-14 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto">
                  <CheckCircle2 className="w-8 h-8" />
                </div>
                <div>
                  <Badge variant="saffron" size="sm" className="mb-2">
                    <Award className="w-3.5 h-3.5 mr-1" /> {t('payment.membershipActivated', 'Membership Activated')}
                  </Badge>
                  <h3 className="font-serif text-2xl font-bold text-ink">{t('payment.successTitle', 'Payment Successful!')}</h3>
                  <p className="text-xs text-muted mt-1">
                    {t('payment.receiptDispatched', 'Receipt email dispatched to {{email}}.', { email: user?.email })}
                  </p>
                </div>

                <div className="p-4 rounded-2xl bg-surface-2 border border-line text-left text-xs space-y-2">
                  <div className="flex justify-between"><span className="text-muted">{t('payment.orderIdLabel', 'Order ID')}</span><span className="font-mono font-semibold">{outcome.order_id}</span></div>
                  <div className="flex justify-between"><span className="text-muted">{t('payment.itemPlanLabel', 'Plan / Item')}</span><span className="font-semibold">{outcome.plan_name}</span></div>
                  <div className="flex justify-between"><span className="text-muted">{t('payment.amountPaid', 'Amount Paid')}</span><span className="font-bold text-accent-text">₹{formatNumber(outcome.total_inr || totalPayable)}</span></div>
                  <div className="flex justify-between"><span className="text-muted">{t('payment.invoiceNumber', 'Invoice Number')}</span><span className="font-mono">{outcome.invoice_number}</span></div>
                  {(outcome.current_period_end || outcome.activated_until) && (
                    <div className="flex justify-between">
                      <span className="text-muted">{t('payment.validUntil', 'Valid Until')}</span>
                      <span>{formatDate(outcome.current_period_end || outcome.activated_until)}</span>
                    </div>
                  )}
                </div>

                <div className="flex flex-col sm:flex-row gap-2.5 justify-center">
                  {outcome.invoice_id && (
                    <Button
                      variant="secondary"
                      onClick={() => api.downloadAuthenticatedFile(`/payments/invoices/${outcome.invoice_id}/pdf`, `${outcome.invoice_number || 'invoice'}.pdf`)}
                    >
                      <Download className="w-4 h-4 mr-1.5" /> {t('payment.downloadInvoice', 'Download Invoice (PDF)')}
                    </Button>
                  )}
                  <Button
                    variant="primary"
                    onClick={() => {
                      handleCloseClean();
                      navigate(ROLE_DEFAULT_HOME[user?.role] || '/billing');
                    }}
                  >
                    {t('common.goToDashboard', 'Go to My Dashboard')}
                  </Button>
                </div>
              </div>
            ) : (
              <div className="space-y-5 text-center">
                <div className="w-14 h-14 rounded-full bg-red-100 text-red-700 flex items-center justify-center mx-auto">
                  <AlertTriangle className="w-8 h-8" />
                </div>
                <div>
                  <h3 className="font-serif text-2xl font-bold text-ink">{t('payment.failedTitle', 'Payment Failed')}</h3>
                  <p className="text-sm text-red-700 mt-1">{outcome.reason}</p>
                  <p className="text-xs text-muted mt-1">
                    {t('payment.orderUnchanged', 'Order {{orderId}} • Your plan was not changed.', { orderId: outcome.order_id })}
                  </p>
                </div>
                <div className="flex justify-center gap-2">
                  <Button variant="ghost" onClick={handleCloseClean}>{t('common.close', 'Close')}</Button>
                  <Button variant="primary" onClick={() => { setOrder(null); setOutcome(null); idempotencyRef.current = `ord_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`; setStep(1); }}>
                    <RefreshCw className="w-4 h-4 mr-1.5" /> {t('payment.retryPayment', 'Retry Payment')}
                  </Button>
                </div>
              </div>
            )
          )}
        </div>

        {/* Footer note */}
        <div className="px-6 py-3 bg-surface-2/60 border-t border-line flex items-center gap-2 text-[11px] text-muted">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 flex-shrink-0" />
          <span>{t('payment.footerSecurityNote', 'Server-verified checkout. Card and UPI credentials are never stored.')}</span>
        </div>
      </div>
    </div>
  );
};
