/**
 * Razorpay Checkout Utility for ArtistHub
 *
 * Provides single-load SDK management, rigorous outcome handling (success, dismiss, failure),
 * 30-second safety timeouts, automatic scroll unlocking, and reliable sandbox simulation.
 */

import { unlockScroll, lockScroll } from './scrollLock';

let scriptLoadingPromise = null;

/**
 * Loads the official Razorpay Checkout SDK script once.
 * Caches the promise to prevent duplicate script tags.
 */
export const loadRazorpayScript = () => {
  if (typeof window !== 'undefined' && window.Razorpay) {
    return Promise.resolve(true);
  }

  if (scriptLoadingPromise) {
    return scriptLoadingPromise;
  }

  scriptLoadingPromise = new Promise((resolve) => {
    // Check if script tag already exists in the document
    const existingScript = document.querySelector('script[src*="checkout.razorpay.com"]');
    if (existingScript) {
      if (window.Razorpay) {
        resolve(true);
        return;
      }
      existingScript.addEventListener('load', () => resolve(true), { once: true });
      existingScript.addEventListener('error', () => {
        scriptLoadingPromise = null;
        resolve(false);
      }, { once: true });
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;

    script.onload = () => {
      resolve(true);
    };

    script.onerror = () => {
      console.warn('[Razorpay] CDN checkout script failed to load.');
      scriptLoadingPromise = null;
      resolve(false);
    };

    document.body.appendChild(script);
  });

  return scriptLoadingPromise;
};

/**
 * Initiates Razorpay checkout flow with full outcome handling and safety cleanup.
 *
 * @param {Object} params
 * @param {Object} params.orderData Order response from /payments/create-order
 * @param {Object} params.user Current authenticated user object
 * @param {Function} params.onSuccess Callback called with payment verification payload
 * @param {Function} params.onFailure Callback called with Error on payment failure or network error
 * @param {Function} params.onDismiss Callback called when user voluntarily closes modal (no error toast)
 */
export const openRazorpayCheckout = async ({
  orderData,
  user,
  onSuccess,
  onFailure,
  onDismiss,
}) => {
  // Ensure previous scroll locks are cleared
  unlockScroll();

  // Determine if this order should run in sandbox simulator
  // (e.g. demo placeholder keys or offline development)
  const isSimulation =
    Boolean(orderData.is_sandbox_simulation) ||
    orderData.key_id === 'rzp_test_artisthub_demo' ||
    !orderData.order_id ||
    orderData.order_id.startsWith('order_rzp_');

  if (isSimulation) {
    showSandboxSimulationModal({ orderData, onSuccess, onFailure, onDismiss });
    return;
  }

  // Real Razorpay Mode
  const scriptLoaded = await loadRazorpayScript();
  if (!scriptLoaded || !window.Razorpay) {
    unlockScroll();
    if (onFailure) {
      onFailure(
        new Error(
          'Unable to load Razorpay payment gateway. Please check your internet connection or try again.'
        )
      );
    }
    return;
  }

  // 30-Second Safety Timeout to prevent button or UI getting stuck indefinitely
  let settled = false;
  const safetyTimeout = setTimeout(() => {
    if (!settled) {
      settled = true;
      console.warn('[Razorpay] Safety timeout reached (30s). Restoring UI state.');
      unlockScroll();
      if (onFailure) {
        onFailure(new Error('Checkout session timed out. Please try again.'));
      }
    }
  }, 30000);

  const cleanup = () => {
    settled = true;
    clearTimeout(safetyTimeout);
    unlockScroll();
  };

  try {
    const rawAmount = orderData.amount_in_paise || orderData.amount;
    const amountPaise = typeof rawAmount === 'number' ? Math.round(rawAmount) : parseInt(rawAmount, 10);

    const options = {
      key: import.meta.env.VITE_RAZORPAY_KEY_ID || orderData.key_id,
      amount: amountPaise,
      currency: orderData.currency || 'INR',
      name: 'ArtistHub India',
      description: `${orderData.plan_name} (${orderData.billing_cycle})`,
      image: '/favicon.ico',
      order_id: orderData.order_id,
      prefill: {
        name: user?.name || '',
        email: user?.email || '',
        contact: user?.phone || '',
      },
      notes: {
        plan_id: orderData.plan_id,
        billing_cycle: orderData.billing_cycle,
        user_id: user?.id || user?._id || '',
      },
      theme: {
        color: '#E8A33D', // Saffron Accent
      },
      handler: function (response) {
        cleanup();
        if (onSuccess) {
          onSuccess({
            razorpay_order_id: response.razorpay_order_id,
            razorpay_payment_id: response.razorpay_payment_id,
            razorpay_signature: response.razorpay_signature,
            plan_id: orderData.plan_id,
            billing_cycle: orderData.billing_cycle,
          });
        }
      },
      modal: {
        ondismiss: function () {
          cleanup();
          if (onDismiss) {
            onDismiss();
          } else if (onFailure) {
            onFailure({ isDismissed: true });
          }
        },
      },
    };

    const rzp = new window.Razorpay(options);

    rzp.on('payment.failed', function (response) {
      cleanup();
      const reason =
        response.error?.description ||
        response.error?.reason ||
        'Payment was declined. Please try another card or UPI ID.';
      if (onFailure) {
        onFailure(new Error(reason));
      }
    });

    rzp.open();
  } catch (err) {
    cleanup();
    console.error('[Razorpay] Error initializing checkout:', err);
    if (onFailure) {
      onFailure(err);
    }
  }
};

/**
 * High-Fidelity In-Page Sandbox Checkout Simulator
 * Used when running demo placeholder keys or offline development.
 */
const showSandboxSimulationModal = ({ orderData, onSuccess, onFailure, onDismiss }) => {
  // Clear any existing simulation modal
  const existing = document.getElementById('artisthub-sandbox-payment-modal');
  if (existing) existing.remove();

  lockScroll();

  const container = document.createElement('div');
  container.id = 'artisthub-sandbox-payment-modal';
  container.className =
    'fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink/60 backdrop-blur-sm animate-fade-in';

  const mockPaymentId = `pay_test_${Math.random().toString(36).substring(2, 11)}`;
  const sig = orderData.test_signature || `sig_test_${orderData.order_id}`;

  const subtotal = orderData.subtotal_inr || orderData.amount_inr || 0;
  const tax = orderData.tax_inr || orderData.gst_amount_inr || 0;
  const total = orderData.total_inr || orderData.total_amount_inr || (subtotal + tax);

  container.innerHTML = `
    <div class="relative w-full max-w-md bg-surface rounded-2xl border border-line shadow-2xl p-6 text-ink overflow-hidden animate-in fade-in zoom-in-95 duration-150">
      <!-- Top banner -->
      <div class="flex items-center justify-between pb-4 border-b border-line">
        <div class="flex items-center gap-2">
          <div class="w-8 h-8 rounded-lg bg-accent/20 flex items-center justify-center text-accent-text font-serif font-bold text-lg">
            ₹
          </div>
          <div>
            <h3 class="font-serif font-bold text-ink text-base">Razorpay Test Gateway</h3>
            <p class="text-xs text-muted">Test Mode Sandbox Simulator</p>
          </div>
        </div>
        <button id="rzp-sim-close" class="text-muted hover:text-ink text-2xl leading-none cursor-pointer">&times;</button>
      </div>

      <!-- Order details -->
      <div class="my-5 p-4 rounded-xl bg-surface-2 border border-line/60 text-sm space-y-2">
        <div class="flex justify-between">
          <span class="text-muted">Plan:</span>
          <span class="font-semibold text-ink">${orderData.plan_name} (${orderData.billing_cycle})</span>
        </div>
        <div class="flex justify-between">
          <span class="text-muted">Subtotal:</span>
          <span>₹${subtotal.toLocaleString('en-IN')}</span>
        </div>
        <div class="flex justify-between text-xs text-muted">
          <span>GST (18%):</span>
          <span>₹${tax.toLocaleString('en-IN')}</span>
        </div>
        <div class="pt-2 border-t border-line/40 flex justify-between font-serif font-bold text-base text-ink">
          <span>Total Payable:</span>
          <span class="text-accent-text">₹${total.toLocaleString('en-IN')}</span>
        </div>
      </div>

      <div class="p-3 bg-accent/10 rounded-xl text-xs text-muted leading-relaxed mb-5">
        <p class="font-semibold text-accent-text mb-1">Sandbox Test Environment</p>
        Simulate an instant UPI or Credit Card approval to test entitlement activation, invoice generation, and tier upgrade.
      </div>

      <!-- Buttons -->
      <div class="space-y-2">
        <button id="rzp-sim-success-upi" class="w-full py-2.5 px-4 rounded-xl bg-accent hover:bg-accent-hover text-ink font-semibold text-sm transition-colors shadow-sm flex items-center justify-center gap-2 cursor-pointer">
          <span>Simulate UPI Payment (Instant Success)</span>
        </button>
        <button id="rzp-sim-success-card" class="w-full py-2 px-4 rounded-xl bg-surface-2 hover:bg-line/40 text-muted hover:text-ink font-medium text-xs transition-colors border border-line cursor-pointer">
          Simulate NetBanking / Card Payment
        </button>
        <button id="rzp-sim-fail" class="w-full py-2 px-4 text-xs text-muted hover:text-red-600 transition-colors cursor-pointer">
          Simulate Payment Failure
        </button>
      </div>
    </div>
  `;

  document.body.appendChild(container);

  const closeSimulator = () => {
    container.remove();
    unlockScroll();
  };

  document.getElementById('rzp-sim-close').onclick = () => {
    closeSimulator();
    if (onDismiss) {
      onDismiss();
    } else if (onFailure) {
      onFailure({ isDismissed: true });
    }
  };

  document.getElementById('rzp-sim-success-upi').onclick = () => {
    closeSimulator();
    if (onSuccess) {
      onSuccess({
        razorpay_order_id: orderData.order_id,
        razorpay_payment_id: mockPaymentId,
        razorpay_signature: sig,
        plan_id: orderData.plan_id,
        billing_cycle: orderData.billing_cycle,
      });
    }
  };

  document.getElementById('rzp-sim-success-card').onclick = () => {
    closeSimulator();
    if (onSuccess) {
      onSuccess({
        razorpay_order_id: orderData.order_id,
        razorpay_payment_id: mockPaymentId,
        razorpay_signature: sig,
        plan_id: orderData.plan_id,
        billing_cycle: orderData.billing_cycle,
      });
    }
  };

  document.getElementById('rzp-sim-fail').onclick = () => {
    closeSimulator();
    if (onFailure) {
      onFailure(new Error('Simulation: Payment was declined by user bank.'));
    }
  };
};
