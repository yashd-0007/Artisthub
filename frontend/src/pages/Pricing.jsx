import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useLanguage } from '../context/LanguageContext';
import api from '../services/api';
import { unlockScroll } from '../utils/scrollLock';
import { Button } from '../components/common/Button';
import { Badge } from '../components/common/Badge';
import { CheckoutStepperModal } from '../components/common/CheckoutStepperModal';
import { 
  Check, 
  Sparkles, 
  ShieldCheck, 
  Zap, 
  HelpCircle, 
  ChevronDown, 
  ChevronUp, 
  ArrowRight,
  FileText,
  CreditCard,
  Lock,
  RefreshCw
} from 'lucide-react';

export const Pricing = () => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const { t, formatNumber } = useLanguage();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const validRoles = ['artist', 'producer', 'teacher', 'venue_owner'];
  const initialRoleParam = searchParams.get('role') || user?.role || 'artist';
  const [activeRole, setActiveRole] = useState(validRoles.includes(initialRoleParam) ? initialRoleParam : 'artist');
  const [billingCycle, setBillingCycle] = useState('monthly'); // 'monthly' | 'yearly'
  
  const [plans, setPlans] = useState([]);
  const [mySubscription, setMySubscription] = useState(null);
  const [loading, setLoading] = useState(true);
  const [processingPlanId, setProcessingPlanId] = useState(null);
  const [openFaqIndex, setOpenFaqIndex] = useState(null);
  const [checkoutModalOpen, setCheckoutModalOpen] = useState(false);
  const [selectedPlanForCheckout, setSelectedPlanForCheckout] = useState(null);
  const [resumeOrderId, setResumeOrderId] = useState(() => searchParams.get('checkoutOrderId') || null);

  // Resume pending checkout after refresh
  useEffect(() => {
    const ordId = searchParams.get('checkoutOrderId');
    if (ordId && user) {
      setResumeOrderId(ordId);
      setCheckoutModalOpen(true);
    }
  }, [user]);

  // Sync role to URL
  useEffect(() => {
    const next = new URLSearchParams(searchParams);
    next.set('role', activeRole);
    setSearchParams(next, { replace: true });
  }, [activeRole]);

  // Fetch plans and user subscription
  const loadData = async () => {
    try {
      setLoading(true);
      const plansData = await api.getPlans(activeRole);
      setPlans(plansData);

      if (user) {
        try {
          const sub = await api.getMySubscription();
          setMySubscription(sub);
        } catch (e) {
          console.warn("Could not load current subscription:", e);
        }
      }
    } catch (err) {
      console.error("Error loading plans:", err);
      showToast(t('pricing.loadError', "Unable to load subscription plans. Please refresh."), "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [activeRole, user]);

  // Clean up any residual scroll locks when unmounting
  useEffect(() => {
    return () => {
      unlockScroll();
    };
  }, []);

  const handleSelectPlan = async (plan) => {
    if (!user) {
      // Redirect to register with selected plan & role
      navigate(`/register?role=${activeRole}&plan=${plan.id}`);
      return;
    }

    // Prevent duplicate clicks or concurrent checkouts
    if (processingPlanId) return;

    // If free tier chosen
    if (plan.tier === 'free') {
      if (mySubscription?.plan_tier === 'free') {
        showToast(t('pricing.alreadyFreeToast', "You are already on the Free tier."), "info");
        return;
      }
      try {
        setProcessingPlanId(plan.id);
        await api.switchToFreeTier();
        showToast(t('pricing.switchedFreeToast', "Switched to the Free tier successfully."), "success");
        await loadData();
      } catch (err) {
        showToast(err.message || t('pricing.switchPlanFailed', "Failed to switch plan."), "error");
      } finally {
        setProcessingPlanId(null);
        unlockScroll();
      }
      return;
    }

    // Paid Plan Checkout -> open 4-step CheckoutStepperModal (never auto-activates)
    if (user.role !== 'admin' && plan.role !== user.role) {
      showToast(t('pricing.switchTabWarning', "Switch to your '{{role}}' plan tab to upgrade your own account.", { role: t(`labels.role_${user.role}`, user.role) }), 'warning');
      return;
    }
    setResumeOrderId(null);
    setSelectedPlanForCheckout(plan);
    setCheckoutModalOpen(true);
  };

  const isCurrentPlan = (plan) => {
    if (!mySubscription) return false;
    return mySubscription.plan_id === plan.id && mySubscription.status === 'active';
  };

  const toggleFaq = (index) => {
    setOpenFaqIndex(openFaqIndex === index ? null : index);
  };

  const faqs = [
    {
      q: t('pricing.faq1Q', "Can I cancel my subscription anytime?"),
      a: t('pricing.faq1A', "Yes, absolutely. You can cancel your subscription with a single click from your Billing portal at any time. Your benefits will remain active until the end of the paid billing period, and your account will automatically transition to the Free tier without losing any previously uploaded work.")
    },
    {
      q: t('pricing.faq2Q', "What happens to my uploaded media if I downgrade to the Free tier?"),
      a: t('pricing.faq2A', "All your existing portfolio photos, headshots, and video reels remain completely safe, preserved, and publicly accessible to casting directors. You will simply be restricted from uploading additional media beyond the Free tier quota until you upgrade again.")
    },
    {
      q: t('pricing.faq3Q', "Are online payments on ArtistHub secure?"),
      a: t('pricing.faq3A', "100% secure. All transactions are processed through Razorpay's PCI-DSS Level 1 compliant gateway supporting UPI, NetBanking, and credit/debit cards. ArtistHub never stores or touches your card numbers, CVVs, or bank credentials.")
    },
    {
      q: t('pricing.faq4Q', "Do you provide official GST invoices?"),
      a: t('pricing.faq4A', "Yes. Every transaction generates an official Indian tax invoice compliant with GST laws (HSN/SAC 998431). You can download and print past invoices anytime from your Billing portal with full tax breakdowns.")
    },
    {
      q: t('pricing.faq5Q', "What is your refund policy?"),
      a: t('pricing.faq5A', "We offer a 7-day hassle-free refund window on all annual plans if you are unsatisfied with the platform. Monthly subscriptions can be cancelled before renewal. For detailed conditions, please review our Cancellation & Refund Policy.")
    }
  ];

  return (
    <div className="min-h-screen bg-bg text-ink pb-24">
      
      {/* Hero Header */}
      <section className="relative pt-16 pb-12 overflow-hidden border-b border-line bg-surface-2/60">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-accent/10 via-transparent to-transparent pointer-events-none" />
        
        <div className="relative max-w-5xl mx-auto px-4 text-center">
          <Badge variant="saffron" size="sm" className="mb-4">
            {t('pricing.heroBadge', 'Transparent Pricing in Indian Rupees (₹)')}
          </Badge>
          
          <h1 className="font-serif text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight text-ink mb-4">
            {t('pricing.heroTitlePrefix', 'Invest in Your')}{' '}
            <span className="text-accent-text italic">{t('pricing.heroTitleHighlight', 'Artistic Future')}</span>
          </h1>
          
          <p className="text-base sm:text-lg text-muted max-w-2xl mx-auto leading-relaxed">
            {t('pricing.heroSubtitle', 'Whether you are an actor showcasing your regional reel or a production house running casting calls across Maharashtra, we have an honest, transparent plan for you.')}
          </p>

          {/* Role Switcher (Artist, Producer, Teacher, Venue Owner) */}
          <div className="mt-8 inline-flex flex-wrap justify-center gap-1 p-1.5 rounded-2xl bg-surface border border-line shadow-xs">
            {[
              { id: 'artist', label: t('pricing.roleTabArtist', 'Artists & Crew') },
              { id: 'producer', label: t('pricing.roleTabProducer', 'Producers & Studios') },
              { id: 'teacher', label: t('pricing.roleTabTeacher', 'Teachers & Mentors') },
              { id: 'venue_owner', label: t('pricing.roleTabVenue', 'Venue & Set Owners') },
            ].map((r) => (
              <button
                key={r.id}
                onClick={() => setActiveRole(r.id)}
                className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
                  activeRole === r.id
                    ? 'bg-accent text-ink shadow-sm'
                    : 'text-muted hover:text-ink'
                }`}
              >
                {r.label}
              </button>
            ))}
          </div>

          {/* Billing Cycle Switch */}
          <div className="mt-6 flex items-center justify-center gap-3 text-sm">
            <span className={`font-medium ${billingCycle === 'monthly' ? 'text-ink font-semibold' : 'text-muted'}`}>
              {t('pricing.monthlyBilling', 'Monthly Billing')}
            </span>
            <button
              onClick={() => setBillingCycle(billingCycle === 'monthly' ? 'yearly' : 'monthly')}
              aria-label={t('pricing.toggleBilling', 'Toggle billing cycle')}
              className="relative inline-flex h-7 w-14 flex-shrink-0 cursor-pointer rounded-full border-2 border-line bg-surface-2 transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-accent"
            >
              <span
                className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-accent shadow-sm ring-0 transition duration-200 ease-in-out ${
                  billingCycle === 'yearly' ? 'translate-x-7 bg-maroon' : 'translate-x-1'
                }`}
              />
            </button>
            <div className="flex items-center gap-1.5">
              <span className={`font-medium ${billingCycle === 'yearly' ? 'text-ink font-semibold' : 'text-muted'}`}>
                {t('pricing.annualBilling', 'Annual Billing')}
              </span>
              <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 border border-emerald-300">
                {t('pricing.save20Approx', 'Save ~20%')}
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Pricing Cards Grid */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 -mt-6">
        {loading ? (
          <div className="py-20 flex flex-col items-center justify-center gap-3 text-muted">
            <RefreshCw className="w-8 h-8 animate-spin text-accent" />
            <p className="font-serif">{t('pricing.loadingRates', 'Loading live subscription rates...')}</p>
          </div>
        ) : (
          <div className={`grid grid-cols-1 ${plans.length === 2 ? 'md:grid-cols-2 max-w-4xl mx-auto' : 'md:grid-cols-3'} gap-8 items-stretch`}>
            {plans.map((plan) => {
              const isCurrent = isCurrentPlan(plan);
              const isPopular = plan.tier === 'pro';
              const price = billingCycle === 'yearly' ? plan.yearly_price : plan.monthly_price;
              const periodText = billingCycle === 'yearly' ? t('pricing.perYearFull', '/ year') : t('common.perMonth', '/ month');
              const planTitle = t(`pricing.plan_${plan.id}_name`, plan.name);
              const planDesc = t(`pricing.plan_${plan.id}_desc`, plan.description);

              return (
                <div
                  key={plan.id}
                  className={`relative flex flex-col rounded-3xl bg-surface border transition-all duration-300 ${
                    isPopular
                      ? 'border-accent shadow-warm-hover ring-2 ring-accent/30 scale-102 z-10'
                      : 'border-line shadow-card hover:shadow-warm-hover'
                  } p-8`}
                >
                  {isPopular && (
                    <div className="absolute -top-3.5 left-1/2 -translate-x-1/2">
                      <span className="px-4 py-1 rounded-full text-xs font-bold uppercase tracking-wider bg-accent text-ink shadow-sm border border-accent-hover">
                        {t('pricing.mostPopularBadge', 'Most Popular')}
                      </span>
                    </div>
                  )}

                  {/* Plan Header */}
                  <div className="mb-6">
                    <h3 className="font-serif text-2xl font-bold text-ink mb-1">{planTitle}</h3>
                    <p className="text-xs text-muted leading-relaxed min-h-[32px]">{planDesc}</p>
                  </div>

                  {/* Price Block */}
                  <div className="mb-6 pb-6 border-b border-line">
                    <div className="flex items-baseline gap-1">
                      <span className="text-sm font-semibold text-muted">₹</span>
                      <span className="font-serif text-4xl sm:text-5xl font-bold text-ink tracking-tight">
                        {formatNumber(price)}
                      </span>
                      <span className="text-sm font-medium text-muted">{periodText}</span>
                    </div>

                    {billingCycle === 'yearly' && price > 0 && (
                      <p className="text-xs text-emerald-700 font-medium mt-1">
                        {t('pricing.equivalentMonthly', 'Equivalent to ₹{{amount}}/month', { amount: formatNumber(Math.round(price / 12)) })}
                      </p>
                    )}
                    <p className="text-[11px] text-muted mt-1">
                      {price === 0 ? t('pricing.foreverFreeNote', "Forever free, no credit card required") : t('pricing.plusGstDetailed', "+ 18% GST (detailed at checkout)")}
                    </p>
                  </div>

                  {/* Feature List */}
                  <div className="flex-1 space-y-3.5 mb-8">
                    <p className="text-xs font-semibold text-ink uppercase tracking-wider">
                      {t('pricing.includedWith', 'Included with {{plan}}:', { plan: planTitle })}
                    </p>
                    {plan.features.map((feat, idx) => (
                      <div key={idx} className="flex items-start gap-2.5 text-xs text-ink/90">
                        <div className="mt-0.5 rounded-full p-0.5 bg-accent/20 text-accent-text flex-shrink-0">
                          <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                        </div>
                        <span className="leading-snug">{t(`pricing.plan_${plan.id}_f_${idx}`, feat)}</span>
                      </div>
                    ))}
                  </div>

                  {/* CTA Button */}
                  <div>
                    {isCurrent ? (
                      <Button
                        variant="secondary"
                        size="md"
                        disabled
                        className="w-full justify-center opacity-80 cursor-default bg-surface-2 border-line text-muted"
                      >
                        {t('pricing.activePlanBtn', 'Active Plan')}
                      </Button>
                    ) : (
                      <Button
                        variant={isPopular ? "primary" : "secondary"}
                        size="md"
                        onClick={() => handleSelectPlan(plan)}
                        disabled={Boolean(processingPlanId)}
                        className="w-full justify-center group"
                      >
                        {processingPlanId === plan.id ? (
                          <span className="flex items-center gap-2">
                            <RefreshCw className="w-4 h-4 animate-spin" /> {t('modals.processing', 'Processing...')}
                          </span>
                        ) : plan.tier === 'free' ? (
                          <span>{t('pricing.continueFreeShort', 'Continue Free')}</span>
                        ) : (
                          <span className="flex items-center gap-2">
                            <span>{t('pricing.upgradeToPlan', 'Upgrade to {{plan}}', { plan: planTitle })}</span>
                            <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
                          </span>
                        )}
                      </Button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* GST & Compliance Note */}
        <div className="mt-12 p-4 rounded-2xl bg-surface border border-line flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-muted">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-600 flex-shrink-0" />
            <span>
              {t('pricing.razorpaySecurityNote', 'All transactions are cryptographically verified and processed through Razorpay. ArtistHub never stores sensitive card or UPI details.')}
            </span>
          </div>
          <div className="flex items-center gap-3 font-medium text-ink">
            <Link to="/refund-policy" className="hover:text-accent-text underline">
              {t('nav.footer.refund', 'Refund & Cancellation Policy')}
            </Link>
            <span>•</span>
            <Link to="/terms" className="hover:text-accent-text underline">
              {t('nav.footer.terms', 'Terms of Service')}
            </Link>
          </div>
        </div>
      </section>

      {/* Feature Comparison Matrix */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-24">
        <div className="text-center mb-10">
          <h2 className="font-serif text-3xl font-bold text-ink">
            {t('pricing.comparisonTitlePrefix', 'Detailed Tier')}{' '}
            <span className="text-accent-text italic">{t('pricing.comparisonTitleHighlight', 'Comparison')}</span>
          </h2>
          <p className="text-sm text-muted mt-2">
            {t('pricing.comparisonSubtitle', 'Compare every single quota, limit, and entitlement side-by-side.')}
          </p>
        </div>

        <div className="overflow-x-auto rounded-3xl border border-line bg-surface shadow-card">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-line bg-surface-2">
                <th className="p-4 font-serif font-bold text-ink text-sm">{t('pricing.colFeature', 'Feature / Entitlement')}</th>
                {plans.map((p) => (
                  <th key={p.id} className="p-4 font-serif font-bold text-ink text-sm text-center">
                    {t(`pricing.plan_${p.id}_name`, p.name)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-line/60">
              {activeRole === 'artist' ? (
                <>
                  <tr>
                    <td className="p-4 font-medium text-ink">{t('pricing.mPortfolioImages', 'Portfolio Gallery Images')}</td>
                    <td className="p-4 text-center text-muted">{t('pricing.valUpTo5', 'Up to 5')}</td>
                    <td className="p-4 text-center font-semibold text-accent-text">{t('pricing.valUpTo25', 'Up to 25')}</td>
                    <td className="p-4 text-center font-bold text-emerald-700">{t('pricing.valUnlimited', 'Unlimited')}</td>
                  </tr>
                  <tr>
                    <td className="p-4 font-medium text-ink">{t('pricing.mShowreelLinks', 'Showreel Video Links')}</td>
                    <td className="p-4 text-center text-muted">{t('pricing.val1Reel', '1 Reel')}</td>
                    <td className="p-4 text-center font-semibold text-accent-text">{t('pricing.valUpTo5Reels', 'Up to 5 Reels')}</td>
                    <td className="p-4 text-center font-bold text-emerald-700">{t('pricing.valUnlimited', 'Unlimited')}</td>
                  </tr>
                  <tr>
                    <td className="p-4 font-medium text-ink">{t('pricing.mResumePdf', 'Resume / Bio PDF Upload')}</td>
                    <td className="p-4 text-center text-muted">—</td>
                    <td className="p-4 text-center text-emerald-600 font-bold">{t('pricing.valIncluded', '✓ Included')}</td>
                    <td className="p-4 text-center text-emerald-600 font-bold">{t('pricing.valIncluded', '✓ Included')}</td>
                  </tr>
                  <tr>
                    <td className="p-4 font-medium text-ink">{t('pricing.mSearchRanking', 'Directory Search Ranking')}</td>
                    <td className="p-4 text-center text-muted">{t('pricing.valStandard', 'Standard')}</td>
                    <td className="p-4 text-center font-semibold text-accent-text">{t('pricing.valHighPriority', 'High Priority')}</td>
                    <td className="p-4 text-center font-bold text-emerald-700">{t('pricing.valTopBoost', 'Top Boost (Top 10)')}</td>
                  </tr>
                  <tr>
                    <td className="p-4 font-medium text-ink">{t('pricing.mFeaturedSpotlight', 'Featured Spotlight on Homepage')}</td>
                    <td className="p-4 text-center text-muted">—</td>
                    <td className="p-4 text-center text-muted">—</td>
                    <td className="p-4 text-center text-emerald-600 font-bold">{t('pricing.valIncluded', '✓ Included')}</td>
                  </tr>
                  <tr>
                    <td className="p-4 font-medium text-ink">{t('pricing.mVerifiedEligibility', 'Verified Badge Eligibility')}</td>
                    <td className="p-4 text-center text-muted">—</td>
                    <td className="p-4 text-center text-muted">—</td>
                    <td className="p-4 text-center text-emerald-600 font-bold">{t('pricing.valGoldenBadge', '✓ Golden Badge')}</td>
                  </tr>
                  <tr>
                    <td className="p-4 font-medium text-ink">{t('pricing.mGstInvoices', 'Downloadable GST Tax Invoices')}</td>
                    <td className="p-4 text-center text-muted">—</td>
                    <td className="p-4 text-center text-emerald-600 font-bold">✓</td>
                    <td className="p-4 text-center text-emerald-600 font-bold">✓</td>
                  </tr>
                </>
              ) : (
                <>
                  <tr>
                    <td className="p-4 font-medium text-ink">{t('pricing.mAiSearches', 'AI Casting Assistant Searches')}</td>
                    <td className="p-4 text-center text-muted">{t('pricing.val5Day', '5 searches / day')}</td>
                    <td className="p-4 text-center font-semibold text-accent-text">{t('pricing.val50Day', '50 searches / day')}</td>
                    <td className="p-4 text-center font-bold text-emerald-700">{t('pricing.valUnlimited', 'Unlimited')}</td>
                  </tr>
                  <tr>
                    <td className="p-4 font-medium text-ink">{t('pricing.mActiveProjects', 'Active Productions & Projects')}</td>
                    <td className="p-4 text-center text-muted">{t('pricing.val1Project', '1 Project')}</td>
                    <td className="p-4 text-center font-bold text-emerald-700">{t('pricing.valUnlimited', 'Unlimited')}</td>
                    <td className="p-4 text-center font-bold text-emerald-700">{t('pricing.valUnlimited', 'Unlimited')}</td>
                  </tr>
                  <tr>
                    <td className="p-4 font-medium text-ink">{t('pricing.mShortlistSlots', 'Shortlist Pipeline Slots per Role')}</td>
                    <td className="p-4 text-center text-muted">{t('pricing.val5Slots', '5 Talent Slots')}</td>
                    <td className="p-4 text-center font-bold text-emerald-700">{t('pricing.valUnlimited', 'Unlimited')}</td>
                    <td className="p-4 text-center font-bold text-emerald-700">{t('pricing.valUnlimited', 'Unlimited')}</td>
                  </tr>
                  <tr>
                    <td className="p-4 font-medium text-ink">{t('pricing.mDirectMessages', 'Direct Talent Messages')}</td>
                    <td className="p-4 text-center text-muted">{t('pricing.val5Month', '5 / month')}</td>
                    <td className="p-4 text-center font-semibold text-accent-text">{t('pricing.val50Month', '50 / month')}</td>
                    <td className="p-4 text-center font-bold text-emerald-700">{t('pricing.valUnlimited', 'Unlimited')}</td>
                  </tr>
                  <tr>
                    <td className="p-4 font-medium text-ink">{t('pricing.mKanbanNotes', 'Kanban Board & Private Notes')}</td>
                    <td className="p-4 text-center text-muted">—</td>
                    <td className="p-4 text-center text-emerald-600 font-bold">{t('pricing.valIncluded', '✓ Included')}</td>
                    <td className="p-4 text-center text-emerald-600 font-bold">{t('pricing.valIncluded', '✓ Included')}</td>
                  </tr>
                  <tr>
                    <td className="p-4 font-medium text-ink">{t('pricing.mTeamSeats', 'Team Collaboration Seats')}</td>
                    <td className="p-4 text-center text-muted">{t('pricing.val1Seat', '1 Seat')}</td>
                    <td className="p-4 text-center text-muted">{t('pricing.val1Seat', '1 Seat')}</td>
                    <td className="p-4 text-center font-bold text-accent-text">{t('pricing.val5Seats', '5 Team Seats')}</td>
                  </tr>
                  <tr>
                    <td className="p-4 font-medium text-ink">{t('pricing.mExportShortlists', 'Export Shortlists (PDF & CSV)')}</td>
                    <td className="p-4 text-center text-muted">—</td>
                    <td className="p-4 text-center text-muted">—</td>
                    <td className="p-4 text-center text-emerald-600 font-bold">{t('pricing.valIncluded', '✓ Included')}</td>
                  </tr>
                </>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Frequently Asked Questions */}
      <section className="max-w-4xl mx-auto px-4 sm:px-6 mt-24">
        <div className="text-center mb-10">
          <Badge variant="saffron" size="xs" className="mb-2">{t('pricing.faqBadge', 'Common Questions')}</Badge>
          <h2 className="font-serif text-3xl font-bold text-ink">{t('pricing.faqTitle', 'Frequently Asked Questions')}</h2>
        </div>

        <div className="space-y-4">
          {faqs.map((faq, idx) => (
            <div
              key={idx}
              className="rounded-2xl border border-line bg-surface overflow-hidden shadow-xs"
            >
              <button
                onClick={() => toggleFaq(idx)}
                className="w-full flex items-center justify-between p-5 text-left font-serif font-bold text-base text-ink hover:text-accent-text transition-colors"
              >
                <span>{faq.q}</span>
                {openFaqIndex === idx ? (
                  <ChevronUp className="w-5 h-5 text-accent-text flex-shrink-0" />
                ) : (
                  <ChevronDown className="w-5 h-5 text-muted flex-shrink-0" />
                )}
              </button>
              {openFaqIndex === idx && (
                <div className="px-5 pb-5 text-xs text-muted leading-relaxed border-t border-line/40 pt-3">
                  {faq.a}
                </div>
              )}
            </div>
          ))}
        </div>
      </section>

      <CheckoutStepperModal
        isOpen={checkoutModalOpen}
        onClose={() => { setCheckoutModalOpen(false); setResumeOrderId(null); }}
        plan={selectedPlanForCheckout}
        billingCycle={billingCycle}
        initialOrderId={resumeOrderId}
        onSuccessComplete={() => loadData()}
      />

    </div>
  );
};

export default Pricing;
