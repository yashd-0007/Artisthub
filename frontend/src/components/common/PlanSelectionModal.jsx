import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useLanguage } from '../../context/LanguageContext';
import api from '../../services/api';
import { openRazorpayCheckout } from '../../utils/razorpay';
import { unlockScroll } from '../../utils/scrollLock';
import { Button } from './Button';
import { Badge } from './Badge';
import { Check, X, Sparkles, RefreshCw, ArrowRight } from 'lucide-react';

export const PlanSelectionModal = ({ isOpen, onClose, role = 'artist', title, subtitle, onPlanUpdated }) => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const { t, formatNumber } = useLanguage();

  const [plans, setPlans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [billingCycle, setBillingCycle] = useState('monthly');
  const [processingPlanId, setProcessingPlanId] = useState(null);

  // Scroll unlock on unmount
  useEffect(() => {
    return () => {
      unlockScroll();
    };
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const fetchPlans = async () => {
      try {
        setLoading(true);
        const data = await api.getPlans(role || user?.role || 'artist');
        setPlans(data);
      } catch (err) {
        showToast(t('pricing.loadPlansError', "Failed to load plans"), "error");
      } finally {
        setLoading(false);
      }
    };
    fetchPlans();
  }, [isOpen, role, user]);

  if (!isOpen) return null;

  const handleChoosePlan = async (plan) => {
    if (processingPlanId) return;

    if (plan.tier === 'free') {
      try {
        setProcessingPlanId(plan.id);
        await api.switchToFreeTier();
        showToast(t('pricing.freePlanActive', "Free plan active."), "info");
        if (onPlanUpdated) onPlanUpdated();
        onClose();
      } catch (err) {
        showToast(err.message || t('pricing.setPlanError', "Failed to set plan"), "error");
      } finally {
        setProcessingPlanId(null);
        unlockScroll();
      }
      return;
    }

    const idempotencyKey = `ord_modal_${user?.id || user?._id}_${plan.id}_${billingCycle}_${Date.now()}`;
    setProcessingPlanId(plan.id);

    try {
      const orderData = await api.createPaymentOrder(plan.id, billingCycle, idempotencyKey);

      await openRazorpayCheckout({
        orderData,
        user,
        onSuccess: async (verifyPayload) => {
          try {
            showToast(t('payment.verifyingPayment', "Verifying payment..."), "info");
            await api.verifyPayment(verifyPayload);
            showToast(t('pricing.upgradedToPlan', "Upgraded to {{plan}}!", { plan: t(`pricing.plan_${plan.id}_name`, plan.name) }), "success");
            if (onPlanUpdated) onPlanUpdated();
            onClose();
          } catch (vErr) {
            showToast(vErr.message || t('payment.verificationFailed', "Payment verification failed"), "error");
          } finally {
            setProcessingPlanId(null);
            unlockScroll();
          }
        },
        onDismiss: () => {
          setProcessingPlanId(null);
          unlockScroll();
        },
        onFailure: (err) => {
          setProcessingPlanId(null);
          unlockScroll();
          if (!err?.isDismissed && err?.message !== 'Checkout dismissed by user.') {
            showToast(err.message || t('payment.incompleteRetry', "Payment incomplete. Please retry."), "warning");
          }
        }
      });
    } catch (err) {
      setProcessingPlanId(null);
      unlockScroll();
      showToast(err.message || t('payment.couldNotStart', "Could not start payment"), "error");
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink/70 backdrop-blur-sm animate-fade-in">
      <div className="relative w-full max-w-4xl bg-surface rounded-3xl border border-line shadow-2xl p-6 sm:p-8 max-h-[90vh] overflow-y-auto">
        
        {/* Header */}
        <div className="flex items-start justify-between pb-6 border-b border-line">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <Sparkles className="w-5 h-5 text-accent-text" />
              <h2 className="font-serif text-2xl font-bold text-ink">
                {title || t('pricing.chooseModalTitle', "Choose Your Membership Plan")}
              </h2>
            </div>
            <p className="text-xs sm:text-sm text-muted">
              {subtitle || t('pricing.chooseModalSubtitle', "Select the plan that fits your craft. You can always start or continue with the Free tier.")}
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-muted hover:text-ink rounded-lg transition-colors"
            aria-label={t('common.close', "Close")}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Billing cycle toggle */}
        <div className="my-6 flex items-center justify-center gap-3 text-xs">
          <span className={billingCycle === 'monthly' ? 'font-semibold text-ink' : 'text-muted'}>
            {t('pricing.monthly', 'Monthly')}
          </span>
          <button
            onClick={() => setBillingCycle(billingCycle === 'monthly' ? 'yearly' : 'monthly')}
            className="relative inline-flex h-6 w-11 flex-shrink-0 cursor-pointer rounded-full border-2 border-line bg-surface-2 transition-colors duration-200 focus:outline-none"
            aria-label={t('pricing.toggleBilling', 'Toggle billing cycle')}
          >
            <span
              className={`inline-block h-4 w-4 transform rounded-full bg-accent shadow-sm transition duration-200 mt-0.5 ${
                billingCycle === 'yearly' ? 'translate-x-5 bg-maroon' : 'translate-x-1'
              }`}
            />
          </button>
          <div className="flex items-center gap-1.5">
            <span className={billingCycle === 'yearly' ? 'font-semibold text-ink' : 'text-muted'}>
              {t('pricing.yearly', 'Yearly')}
            </span>
            <span className="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
              {t('pricing.savePercent', 'Save 20%')}
            </span>
          </div>
        </div>

        {/* Plans Grid */}
        {loading ? (
          <div className="py-12 flex flex-col items-center justify-center text-muted">
            <RefreshCw className="w-6 h-6 animate-spin text-accent mb-2" />
            <p className="text-xs font-serif">{t('pricing.loadingPlans', 'Loading available plans...')}</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {plans.map((plan) => {
              const isPopular = plan.tier === 'pro';
              const price = billingCycle === 'yearly' ? plan.yearly_price : plan.monthly_price;
              const period = billingCycle === 'yearly' ? t('pricing.perYearShort', '/yr') : t('pricing.perMonthShort', '/mo');
              const planTitle = t(`pricing.plan_${plan.id}_name`, plan.name);
              const planDesc = t(`pricing.plan_${plan.id}_desc`, plan.description);

              return (
                <div
                  key={plan.id}
                  className={`flex flex-col rounded-2xl border p-5 transition-all ${
                    isPopular
                      ? 'border-accent bg-surface-2 ring-2 ring-accent/30 shadow-md'
                      : 'border-line bg-surface hover:border-accent/40'
                  }`}
                >
                  <div className="mb-4">
                    <div className="flex items-center justify-between">
                      <h4 className="font-serif font-bold text-lg text-ink">{planTitle}</h4>
                      {isPopular && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-accent text-ink">
                          {t('pricing.popularBadge', 'Popular')}
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-muted mt-1 leading-snug">{planDesc}</p>
                  </div>

                  <div className="mb-4 pb-4 border-b border-line/60">
                    <div className="flex items-baseline gap-1">
                      <span className="text-xs font-semibold text-muted">₹</span>
                      <span className="font-serif text-3xl font-bold text-ink">
                        {formatNumber(price)}
                      </span>
                      <span className="text-xs text-muted">{period}</span>
                    </div>
                    <span className="text-[10px] text-muted block mt-0.5">
                      {price === 0 ? t('pricing.noCardNeeded', "No credit card needed") : t('pricing.plusGstCheckout', "+ 18% GST at checkout")}
                    </span>
                  </div>

                  <div className="flex-1 space-y-2 mb-6">
                    {plan.features.slice(0, 4).map((f, i) => (
                      <div key={i} className="flex items-start gap-2 text-[11px] text-ink">
                        <Check className="w-3.5 h-3.5 text-accent-text flex-shrink-0 mt-0.5" />
                        <span className="leading-snug">{t(`pricing.plan_${plan.id}_f_${i}`, f)}</span>
                      </div>
                    ))}
                  </div>

                  <Button
                    variant={isPopular ? "primary" : "secondary"}
                    size="sm"
                    onClick={() => handleChoosePlan(plan)}
                    disabled={Boolean(processingPlanId)}
                    className="w-full justify-center text-xs"
                  >
                    {processingPlanId === plan.id ? (
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    ) : plan.tier === 'free' ? (
                      t('pricing.continueFree', "Continue with Free")
                    ) : (
                      t('pricing.selectPlan', "Select {{plan}}", { plan: planTitle })
                    )}
                  </Button>
                </div>
              );
            })}
          </div>
        )}

        {/* Free Tier Fallback Anchor */}
        <div className="mt-6 pt-4 border-t border-line text-center">
          <button
            onClick={onClose}
            className="text-xs text-muted hover:text-ink transition-colors underline"
          >
            {t('pricing.decideLater', 'I will decide later (Continue with Free tier)')}
          </button>
        </div>

      </div>
    </div>
  );
};

export default PlanSelectionModal;
