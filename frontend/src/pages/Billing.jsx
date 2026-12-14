import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useLanguage } from '../context/LanguageContext';
import api from '../services/api';
import { Button } from '../components/common/Button';
import { Badge } from '../components/common/Badge';
import { unlockScroll } from '../utils/scrollLock';
import { 
  CreditCard, 
  Calendar, 
  CheckCircle, 
  AlertCircle, 
  Download, 
  Printer, 
  ExternalLink, 
  ShieldCheck, 
  Sparkles, 
  RefreshCw,
  FileText,
  X,
  ArrowUpRight,
  ChevronRight,
  Award
} from 'lucide-react';

export const Billing = () => {
  const { user, refreshUser } = useAuth();
  const { showToast } = useToast();
  const { t, formatNumber, formatDate, translateLabel } = useLanguage();
  const navigate = useNavigate();

  const [subscription, setSubscription] = useState(null);
  const [invoices, setInvoices] = useState([]);
  const [paymentHistory, setPaymentHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);

  // Invoice Modal State
  const [selectedInvoice, setSelectedInvoice] = useState(null);
  const [invoiceLoading, setInvoiceLoading] = useState(false);

  const loadBillingData = async () => {
    try {
      setLoading(true);
      const [subData, invData, histData] = await Promise.all([
        api.getMySubscription(),
        api.getInvoices(),
        api.getPaymentHistory().catch(() => []),
      ]);
      setSubscription(subData);
      setInvoices(invData || []);
      setPaymentHistory(histData || []);
    } catch (err) {
      console.error("Error loading billing data:", err);
      showToast(err.message || t('billing.loadError', "Failed to load subscription details."), "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadBillingData();
    return () => {
      unlockScroll();
    };
  }, []);

  const handleCancelSubscription = async () => {
    if (!window.confirm(t('billing.cancelConfirm', "Are you sure you want to cancel your paid subscription? You will retain all benefits until the end of your billing cycle."))) {
      return;
    }
    try {
      setActionLoading(true);
      await api.cancelSubscription();
      showToast(t('billing.cancelScheduledToast', "Subscription scheduled for cancellation at the end of billing period."), "info");
      await loadBillingData();
    } catch (err) {
      showToast(err.message || t('billing.cancelFailed', "Failed to cancel subscription."), "error");
    } finally {
      setActionLoading(false);
    }
  };

  const handleSwitchToFree = async () => {
    if (!window.confirm(t('billing.switchFreeConfirm', "Revert to the Free tier? Your uploaded portfolio media will be safely preserved, but new uploads beyond free limits will be restricted."))) {
      return;
    }
    try {
      setActionLoading(true);
      await api.switchToFreeTier();
      showToast(t('pricing.switchedFreeToast', "Successfully switched to the Free tier."), "success");
      await loadBillingData();
    } catch (err) {
      showToast(err.message || t('pricing.switchPlanFailed', "Failed to switch plan."), "error");
    } finally {
      setActionLoading(false);
    }
  };

  const viewInvoiceDetail = async (invoiceId) => {
    try {
      setInvoiceLoading(true);
      const inv = await api.getInvoiceDetail(invoiceId);
      setSelectedInvoice(inv);
    } catch (err) {
      showToast(t('billing.invoiceLoadError', "Could not load invoice details."), "error");
    } finally {
      setInvoiceLoading(false);
    }
  };

  const printInvoice = () => {
    window.print();
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-bg flex flex-col items-center justify-center p-4">
        <RefreshCw className="w-8 h-8 animate-spin text-accent mb-2" />
        <p className="font-serif text-ink">{t('billing.loadingPortal', 'Loading your billing & subscription portal...')}</p>
      </div>
    );
  }

  const usage = subscription?.usage || {};
  const isPaid = subscription?.plan_tier !== 'free';
  const role = user?.role || subscription?.role || 'artist';

  return (
    <div className="min-h-screen bg-bg text-ink pb-24">
      {/* Top Breadcrumb & Header */}
      <div className="border-b border-line bg-surface-2/60">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8">
          <div className="flex items-center gap-2 text-xs text-muted mb-2">
            <Link to={role === 'producer' ? '/dashboard/producer' : '/dashboard/artist'} className="hover:text-ink">
              {t('nav.dashboard', 'Dashboard')}
            </Link>
            <ChevronRight className="w-3.5 h-3.5" />
            <span className="text-ink font-medium">{t('billing.breadcrumb', 'Billing & Subscriptions')}</span>
          </div>
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <h1 className="font-serif text-3xl sm:text-4xl font-bold text-ink">
                {t('billing.titlePrefix', 'Billing &')}{' '}
                <span className="text-accent-text italic">{t('billing.titleHighlight', 'Plan Management')}</span>
              </h1>
              <p className="text-xs sm:text-sm text-muted mt-1">
                {t('billing.subtitle', 'Manage your membership, usage quotas, and download official Indian GST invoices.')}
              </p>
            </div>
            <div>
              <Link to={`/pricing?role=${role}`}>
                <Button variant="primary" size="sm" className="flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4" />
                  <span>{t('billing.exploreAllPlans', 'Explore All Plans')}</span>
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 mt-8 space-y-8">
        
        {/* Active Plan Card */}
        <div className="p-6 sm:p-8 rounded-3xl bg-surface border border-line shadow-card relative overflow-hidden">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 pb-6 border-b border-line">
            <div>
              <div className="flex flex-wrap items-center gap-3 mb-2">
                <span className="font-serif text-2xl sm:text-3xl font-bold text-ink">
                  {subscription?.plan_id ? t(`pricing.plan_${subscription.plan_id}_name`, subscription?.plan_name || "Free Tier") : t('billing.freeTier', 'Free Tier')}
                </span>
                {isPaid && (
                  <Badge variant="pill" size="sm" className="bg-amber-100 text-amber-900 border-amber-400 font-bold">
                    <Award className="w-3.5 h-3.5 mr-1 text-amber-700" />
                    {subscription?.plan_tier === 'premium' ? t('common.premiumMember', 'Premium Member') : subscription?.plan_tier === 'studio' ? t('billing.studioMember', 'Studio Member') : t('common.proMember', 'Pro Member')}
                    {subscription?.member_since && (
                      <span className="ml-1.5 font-normal text-[10px]">
                        • {t('common.memberSince', 'Since {{date}}', { date: formatDate(subscription.member_since, { month: 'short', year: 'numeric' }) })}
                      </span>
                    )}
                  </Badge>
                )}
                <Badge
                  variant={isPaid ? "saffron" : "default"}
                  size="sm"
                  className="capitalize font-semibold"
                >
                  {translateLabel(subscription?.status || "active")}
                </Badge>
                {subscription?.cancel_at_period_end && (
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-100 text-amber-800 border border-amber-300">
                    {t('billing.cancelingAtEnd', 'Canceling at cycle end')}
                  </span>
                )}
              </div>
              <p className="text-xs text-muted">
                {isPaid
                  ? t('billing.billedViaRazorpay', 'Billed {{cycle}} via Razorpay', { cycle: t(`pricing.${subscription?.billing_cycle || 'monthly'}`, subscription?.billing_cycle || 'monthly') })
                  : t('billing.standardFreeAccess', 'Standard membership with essential platform access')}
              </p>
            </div>

            <div className="flex items-center gap-3">
              <Link to={`/pricing?role=${role}`}>
                <Button variant="outline" size="sm">
                  {t('billing.changePlanBtn', 'Change Plan')}
                </Button>
              </Link>

              {isPaid && !subscription?.cancel_at_period_end && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleCancelSubscription}
                  disabled={actionLoading}
                  className="text-red-600 hover:bg-red-50 hover:text-red-700"
                >
                  {t('billing.cancelPlanBtn', 'Cancel Plan')}
                </Button>
              )}

              {isPaid && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleSwitchToFree}
                  disabled={actionLoading}
                  className="text-muted hover:text-ink text-xs"
                >
                  {t('billing.switchToFreeBtn', 'Switch to Free')}
                </Button>
              )}
            </div>
          </div>

          {/* Period Details */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 pt-6 text-xs">
            <div>
              <span className="text-muted block mb-1">{t('billing.billingCycleLabel', 'Billing Cycle')}</span>
              <span className="font-semibold text-ink capitalize">
                {t(`pricing.${subscription?.billing_cycle || 'monthly'}`, subscription?.billing_cycle || "Monthly")}
              </span>
            </div>
            <div>
              <span className="text-muted block mb-1">{t('billing.renewalDateLabel', 'Renewal / End Date')}</span>
              <span className="font-semibold text-ink">
                {subscription?.current_period_end
                  ? formatDate(subscription.current_period_end, { day: 'numeric', month: 'long', year: 'numeric' })
                  : t('billing.neverLifetimeFree', 'Never (Lifetime Free)')}
              </span>
            </div>
            <div>
              <span className="text-muted block mb-1">{t('billing.paymentMethodLabel', 'Payment Method')}</span>
              <span className="font-semibold text-ink flex items-center gap-1.5">
                <CreditCard className="w-3.5 h-3.5 text-accent-text" />
                <span>{isPaid ? t('billing.razorpayUpiAuto', 'Razorpay Auto-Debit / UPI') : t('billing.noneRequired', 'None Required')}</span>
              </span>
            </div>
          </div>
        </div>

        {/* Real-time Usage & Quota Meters */}
        <div className="p-6 sm:p-8 rounded-3xl bg-surface border border-line shadow-card">
          <h2 className="font-serif text-xl font-bold text-ink mb-1">
            {t('billing.quotasTitlePrefix', 'Current Tier')}{' '}
            <span className="text-accent-text italic">{t('billing.quotasTitleHighlight', 'Quotas & Usage')}</span>
          </h2>
          <p className="text-xs text-muted mb-6">
            {t('billing.quotasSubtitle', 'Track your account usage limits in real-time. Upgrades take effect instantly.')}
          </p>

          {role === 'artist' ? (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {/* Images */}
              <div className="p-5 rounded-2xl bg-surface-2 border border-line/60">
                <div className="flex justify-between items-center mb-2">
                  <span className="text-xs font-semibold text-ink">{t('billing.galleryPhotosLabel', 'Gallery Photos')}</span>
                  <span className="text-xs text-muted font-medium">
                    {formatNumber(usage.images_count || 0)} / {usage.images_max === 9999 ? t('billing.unlimitedSymbol', '∞ Unlimited') : formatNumber(usage.images_max || 5)}
                  </span>
                </div>
                <div className="w-full bg-line/60 rounded-full h-2 overflow-hidden">
                  <div
                    className="bg-accent h-full rounded-full transition-all duration-500"
                    style={{
                      width: `${Math.min(
                        100,
                        ((usage.images_count || 0) / (usage.images_max === 9999 ? 50 : (usage.images_max || 5))) * 100
                      )}%`,
                    }}
                  />
                </div>
                <span className="text-[11px] text-muted mt-2 block">
                  {usage.images_count >= (usage.images_max || 5) && usage.images_max !== 9999
                    ? t('billing.quotaReachedUpgrade', 'Quota reached. Upgrade to upload more.')
                    : t('billing.headshotsAndStills', 'High resolution headshots and set stills.')}
                </span>
              </div>

              {/* Videos */}
              <div className="p-5 rounded-2xl bg-surface-2 border border-line/60">
                <div className="flex justify-between items-center mb-2">
                  <span className="text-xs font-semibold text-ink">{t('billing.videoShowreelsLabel', 'Video Showreels')}</span>
                  <span className="text-xs text-muted font-medium">
                    {formatNumber(usage.videos_count || 0)} / {usage.videos_max === 9999 ? t('billing.unlimitedSymbol', '∞ Unlimited') : formatNumber(usage.videos_max || 1)}
                  </span>
                </div>
                <div className="w-full bg-line/60 rounded-full h-2 overflow-hidden">
                  <div
                    className="bg-accent h-full rounded-full transition-all duration-500"
                    style={{
                      width: `${Math.min(
                        100,
                        ((usage.videos_count || 0) / (usage.videos_max === 9999 ? 10 : (usage.videos_max || 1))) * 100
                      )}%`,
                    }}
                  />
                </div>
                <span className="text-[11px] text-muted mt-2 block">
                  {t('billing.showcaseReelsHint', 'Showcase your acting, performance, or cinematography reels.')}
                </span>
              </div>

              {/* PDF & Ranking */}
              <div className="p-5 rounded-2xl bg-surface-2 border border-line/60">
                <div className="flex justify-between items-center mb-2">
                  <span className="text-xs font-semibold text-ink">{t('billing.directoryRankingLabel', 'Directory Ranking')}</span>
                  <Badge variant="saffron" size="xs" className="capitalize">
                    {subscription?.entitlements?.search_priority || t('pricing.valStandard', 'Standard')}
                  </Badge>
                </div>
                <p className="text-xs text-muted leading-relaxed mt-2">
                  {t('billing.resumePdfLabel', 'Resume PDF Upload:')}{' '}
                  <strong className="text-ink">
                    {subscription?.entitlements?.can_upload_resume ? t('billing.enabledCheck', 'Enabled ✓') : t('billing.disabledProOnly', 'Disabled (Pro/Elite only)')}
                  </strong>
                </p>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
              {/* Daily AI Searches */}
              <div className="p-5 rounded-2xl bg-surface-2 border border-line/60">
                <div className="flex justify-between items-center mb-2">
                  <span className="text-xs font-semibold text-ink">{t('billing.dailyAiSearches', 'Daily AI Searches')}</span>
                  <span className="text-xs text-muted font-medium">
                    {formatNumber(usage.ai_searches_today || 0)} / {usage.ai_searches_daily_limit === 9999 ? '∞' : formatNumber(usage.ai_searches_daily_limit || 5)}
                  </span>
                </div>
                <div className="w-full bg-line/60 rounded-full h-2 overflow-hidden">
                  <div
                    className="bg-accent h-full rounded-full transition-all duration-500"
                    style={{
                      width: `${Math.min(
                        100,
                        ((usage.ai_searches_today || 0) / (usage.ai_searches_daily_limit === 9999 ? 50 : (usage.ai_searches_daily_limit || 5))) * 100
                      )}%`,
                    }}
                  />
                </div>
                <span className="text-[11px] text-muted mt-2 block">
                  {t('billing.resetsDailyUtc', 'Resets daily at 00:00 UTC.')}
                </span>
              </div>

              {/* Projects */}
              <div className="p-5 rounded-2xl bg-surface-2 border border-line/60">
                <div className="flex justify-between items-center mb-2">
                  <span className="text-xs font-semibold text-ink">{t('billing.activeProjectsLabel', 'Active Projects')}</span>
                  <span className="text-xs text-muted font-medium">
                    {formatNumber(usage.active_projects_count || 0)} / {usage.active_projects_max === 9999 ? t('billing.unlimitedSymbol', '∞ Unlimited') : formatNumber(usage.active_projects_max || 1)}
                  </span>
                </div>
                <div className="w-full bg-line/60 rounded-full h-2 overflow-hidden">
                  <div
                    className="bg-accent h-full rounded-full transition-all duration-500"
                    style={{
                      width: `${Math.min(
                        100,
                        ((usage.active_projects_count || 0) / (usage.active_projects_max === 9999 ? 10 : (usage.active_projects_max || 1))) * 100
                      )}%`,
                    }}
                  />
                </div>
                <span className="text-[11px] text-muted mt-2 block">
                  {t('billing.concurrentProductionsHint', 'Concurrent films, series, or plays.')}
                </span>
              </div>

              {/* Messages */}
              <div className="p-5 rounded-2xl bg-surface-2 border border-line/60">
                <div className="flex justify-between items-center mb-2">
                  <span className="text-xs font-semibold text-ink">{t('billing.monthlyMessagesLabel', 'Monthly Messages')}</span>
                  <span className="text-xs text-muted font-medium">
                    {formatNumber(usage.messages_sent_this_month || 0)} / {usage.messages_monthly_limit === 9999 ? '∞' : formatNumber(usage.messages_monthly_limit || 5)}
                  </span>
                </div>
                <div className="w-full bg-line/60 rounded-full h-2 overflow-hidden">
                  <div
                    className="bg-accent h-full rounded-full transition-all duration-500"
                    style={{
                      width: `${Math.min(
                        100,
                        ((usage.messages_sent_this_month || 0) / (usage.messages_monthly_limit === 9999 ? 50 : (usage.messages_monthly_limit || 5))) * 100
                      )}%`,
                    }}
                  />
                </div>
                <span className="text-[11px] text-muted mt-2 block">
                  {t('billing.directInquiriesHint', 'Direct casting inquiries to artists.')}
                </span>
              </div>

              {/* Kanban & Exports */}
              <div className="p-5 rounded-2xl bg-surface-2 border border-line/60">
                <div className="flex justify-between items-center mb-2">
                  <span className="text-xs font-semibold text-ink">{t('billing.pipelineFeaturesLabel', 'Pipeline Features')}</span>
                  <Badge variant="saffron" size="xs">
                    {subscription?.entitlements?.has_kanban ? t('billing.kanbanCheck', 'Kanban ✓') : t('pricing.valStandard', 'Standard')}
                  </Badge>
                </div>
                <span className="text-[11px] text-muted mt-2 block leading-relaxed">
                  {t('billing.shortlistPdfExportLabel', 'Shortlist PDF Export:')}{' '}
                  <strong className="text-ink">
                    {subscription?.entitlements?.can_export_pdf ? t('billing.enabledLabel', 'Enabled') : t('billing.studioOnlyLabel', 'Studio Only')}
                  </strong>
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Invoices History Table */}
        <div className="p-6 sm:p-8 rounded-3xl bg-surface border border-line shadow-card">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h2 className="font-serif text-xl font-bold text-ink">
                {t('billing.invoicesTitlePrefix', 'Tax Invoices &')}{' '}
                <span className="text-accent-text italic">{t('billing.invoicesTitleHighlight', 'Receipts')}</span>
              </h2>
              <p className="text-xs text-muted mt-0.5">
                {t('billing.invoicesSubtitle', 'Download official GST tax invoices for business accounting and tax filing.')}
              </p>
            </div>
            <div className="flex items-center gap-1.5 text-xs text-muted">
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              <span>{t('billing.gstinCompliant', 'GSTIN Compliant')}</span>
            </div>
          </div>

          {invoices.length === 0 ? (
            <div className="py-12 text-center text-muted border border-dashed border-line rounded-2xl bg-surface-2">
              <FileText className="w-8 h-8 mx-auto mb-2 text-accent/60" />
              <p className="font-serif text-sm text-ink">{t('billing.noInvoicesTitle', 'No invoices issued yet.')}</p>
              <p className="text-xs text-muted mt-1">{t('billing.noInvoicesSub', 'Invoices appear here once you subscribe to a paid tier.')}</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-line text-muted">
                    <th className="py-3 px-4 font-semibold">{t('billing.colInvoiceNo', 'Invoice #')}</th>
                    <th className="py-3 px-4 font-semibold">{t('billing.colDate', 'Date')}</th>
                    <th className="py-3 px-4 font-semibold">{t('billing.colPlanDesc', 'Plan Description')}</th>
                    <th className="py-3 px-4 font-semibold">{t('billing.colSubtotal', 'Amount (excl. GST)')}</th>
                    <th className="py-3 px-4 font-semibold">{t('billing.colGst', 'GST (18%)')}</th>
                    <th className="py-3 px-4 font-semibold">{t('billing.colTotalPaid', 'Total Paid')}</th>
                    <th className="py-3 px-4 font-semibold">{t('billing.colStatus', 'Status')}</th>
                    <th className="py-3 px-4 font-semibold text-right">{t('billing.colActions', 'Actions')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line/60">
                  {invoices.map((inv) => (
                    <tr key={inv.id} className="hover:bg-surface-2/60 transition-colors">
                      <td className="py-3.5 px-4 font-mono font-medium text-ink">
                        {inv.invoice_number}
                      </td>
                      <td className="py-3.5 px-4 text-muted">
                        {formatDate(inv.created_at)}
                      </td>
                      <td className="py-3.5 px-4 font-medium text-ink">
                        {inv.plan_name} ({t(`pricing.${inv.billing_cycle}`, inv.billing_cycle)})
                      </td>
                      <td className="py-3.5 px-4 text-muted">
                        ₹{formatNumber(inv.subtotal_inr)}
                      </td>
                      <td className="py-3.5 px-4 text-muted">
                        ₹{formatNumber(inv.tax_inr)}
                      </td>
                      <td className="py-3.5 px-4 font-serif font-bold text-ink">
                        ₹{formatNumber(inv.total_inr)}
                      </td>
                      <td className="py-3.5 px-4">
                        <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-100 text-emerald-800 border border-emerald-300">
                          {translateLabel(inv.status)}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <div className="inline-flex items-center gap-2">
                          <button
                            onClick={() => viewInvoiceDetail(inv.id)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-surface border border-line hover:border-accent text-accent-text hover:text-ink font-semibold transition-colors shadow-xs cursor-pointer"
                          >
                            <Printer className="w-3.5 h-3.5" />
                            <span>{t('common.view', 'View')}</span>
                          </button>
                          <button
                            onClick={() => api.downloadAuthenticatedFile(`/payments/invoices/${inv.id}/pdf`, `${inv.invoice_number}.pdf`)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-accent/15 border border-accent/40 hover:bg-accent/25 text-ink font-semibold transition-colors shadow-xs cursor-pointer"
                          >
                            <Download className="w-3.5 h-3.5" />
                            <span>{t('billing.pdfBtn', 'PDF')}</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Payment Attempts History */}
        {paymentHistory.length > 0 && (
          <div className="p-6 sm:p-8 rounded-3xl bg-surface border border-line shadow-card">
            <h2 className="font-serif text-xl font-bold text-ink mb-1">
              {t('billing.historyTitlePrefix', 'Recent')}{' '}
              <span className="text-accent-text italic">{t('billing.historyTitleHighlight', 'Payment History')}</span>
            </h2>
            <p className="text-xs text-muted mb-4">{t('billing.historySubtitle', 'Includes completed, pending, expired, and failed checkout attempts.')}</p>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-line text-muted">
                    <th className="py-2.5 px-3 font-semibold">{t('payment.orderIdLabel', 'Order ID')}</th>
                    <th className="py-2.5 px-3 font-semibold">{t('billing.colPlan', 'Plan')}</th>
                    <th className="py-2.5 px-3 font-semibold">{t('payment.stepMethod', 'Method')}</th>
                    <th className="py-2.5 px-3 font-semibold">{t('billing.colTotal', 'Total')}</th>
                    <th className="py-2.5 px-3 font-semibold">{t('billing.colStatus', 'Status')}</th>
                    <th className="py-2.5 px-3 font-semibold">{t('billing.colDate', 'Date')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line/60">
                  {paymentHistory.slice(0, 10).map((ph) => (
                    <tr key={ph.id}>
                      <td className="py-2.5 px-3 font-mono text-[11px]">{ph.order_id}</td>
                      <td className="py-2.5 px-3 font-medium">{ph.plan_name}</td>
                      <td className="py-2.5 px-3 uppercase text-muted">{ph.payment_method}</td>
                      <td className="py-2.5 px-3 font-semibold">₹{formatNumber(ph.total_inr || 0)}</td>
                      <td className="py-2.5 px-3">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase ${
                          ph.status === 'captured' ? 'bg-emerald-100 text-emerald-800'
                          : ph.status === 'failed' ? 'bg-red-100 text-red-700'
                          : 'bg-amber-100 text-amber-800'
                        }`}>
                          {translateLabel(ph.status)}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-muted">{formatDate(ph.created_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

      </div>

      {/* Printable Invoice Modal */}
      {selectedInvoice && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink/70 backdrop-blur-sm animate-fade-in print:p-0 print:bg-white print:fixed print:inset-0">
          <div className="relative w-full max-w-3xl bg-surface rounded-3xl border border-line shadow-2xl overflow-hidden max-h-[90vh] flex flex-col print:max-h-full print:border-none print:shadow-none print:rounded-none">
            
            {/* Modal Controls Bar (hidden during print) */}
            <div className="flex items-center justify-between p-4 border-b border-line bg-surface-2 print:hidden">
              <div className="flex items-center gap-2">
                <FileText className="w-4 h-4 text-accent-text" />
                <span className="font-serif font-bold text-ink text-sm">
                  {t('billing.taxInvoiceHeading', 'Tax Invoice — {{num}}', { num: selectedInvoice.invoice_number })}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <Button variant="primary" size="sm" onClick={printInvoice} className="flex items-center gap-1.5 text-xs">
                  <Printer className="w-3.5 h-3.5" />
                  <span>{t('billing.printSavePdf', 'Print / Save as PDF')}</span>
                </Button>
                <button
                  onClick={() => setSelectedInvoice(null)}
                  className="p-1.5 text-muted hover:text-ink rounded-lg transition-colors"
                  aria-label={t('common.close', 'Close')}
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Printable Document Body */}
            <div className="p-8 overflow-y-auto space-y-6 text-xs text-ink print:p-8">
              
              {/* Header: Company & Invoice Info */}
              <div className="flex justify-between items-start pb-6 border-b border-line">
                <div>
                  <div className="flex items-center gap-2 mb-2">
                    <div className="w-8 h-8 rounded-lg bg-surface border border-accent/50 flex items-center justify-center text-accent-text font-serif font-bold text-lg">
                      A
                    </div>
                    <span className="font-serif text-2xl font-bold text-ink">
                      Artist<span className="text-accent-text">Hub</span>
                    </span>
                  </div>
                  <p className="text-muted leading-tight">{t('billing.companyLegalName', 'ArtistHub Digital Media Pvt. Ltd.')}</p>
                  <p className="text-muted leading-tight">{t('billing.companyAddress', 'Shivajinagar, Pune, Maharashtra 411005')}</p>
                  <p className="text-muted leading-tight">GSTIN: 27AABCA1234F1Z8 | HSN/SAC: 998431</p>
                  <p className="text-muted leading-tight">billing@artisthub.in</p>
                </div>

                <div className="text-right">
                  <span className="px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider bg-emerald-100 text-emerald-800 border border-emerald-300">
                    {t('billing.taxInvoiceBadge', 'TAX INVOICE')}
                  </span>
                  <div className="mt-3 space-y-1">
                    <p><span className="text-muted">{t('billing.invoiceNoLabel', 'Invoice No:')}</span> <strong className="font-mono">{selectedInvoice.invoice_number}</strong></p>
                    <p><span className="text-muted">{t('billing.colDate', 'Date')}:</span> {formatDate(selectedInvoice.created_at)}</p>
                    <p><span className="text-muted">{t('billing.paymentIdLabel', 'Payment ID:')}</span> <span className="font-mono text-[11px]">{selectedInvoice.payment_id}</span></p>
                    <p><span className="text-muted">{t('payment.orderIdLabel', 'Order ID')}:</span> <span className="font-mono text-[11px]">{selectedInvoice.order_id}</span></p>
                  </div>
                </div>
              </div>

              {/* Bill To */}
              <div className="pb-4 border-b border-line">
                <span className="text-muted uppercase text-[10px] tracking-wider font-semibold block mb-1">
                  {t('billing.billedToLabel', 'Billed To')}
                </span>
                <p className="font-serif font-bold text-sm text-ink">{selectedInvoice.customer_name || user?.name}</p>
                <p className="text-muted">{selectedInvoice.customer_email || user?.email}</p>
                <p className="text-muted capitalize">
                  {t('billing.roleStateMeta', 'Role: {{role}} • State: Maharashtra, India', { role: translateLabel(user?.role || 'member') })}
                </p>
              </div>

              {/* Line Items Table */}
              <div>
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-line bg-surface-2 text-muted">
                      <th className="py-2.5 px-3 font-semibold">{t('billing.invColDesc', 'Description')}</th>
                      <th className="py-2.5 px-3 font-semibold">{t('billing.invColSac', 'SAC Code')}</th>
                      <th className="py-2.5 px-3 font-semibold text-right">{t('billing.invColTaxable', 'Taxable Value')}</th>
                      <th className="py-2.5 px-3 font-semibold text-right">CGST (9%)</th>
                      <th className="py-2.5 px-3 font-semibold text-right">SGST (9%)</th>
                      <th className="py-2.5 px-3 font-semibold text-right">{t('billing.invColTotalInr', 'Total (INR)')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line/60">
                    <tr>
                      <td className="py-3 px-3">
                        <strong className="text-ink">{selectedInvoice.plan_name} {t('billing.subscriptionSuffix', 'Subscription')}</strong>
                        <span className="block text-muted text-[11px] capitalize">
                          {t(`pricing.${selectedInvoice.billing_cycle}`, selectedInvoice.billing_cycle)} • {t('billing.recurringMembership', 'Membership')}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-muted">998431</td>
                      <td className="py-3 px-3 text-right">₹{formatNumber(selectedInvoice.subtotal_inr)}</td>
                      <td className="py-3 px-3 text-right">₹{formatNumber(selectedInvoice.cgst_inr || selectedInvoice.tax_inr / 2)}</td>
                      <td className="py-3 px-3 text-right">₹{formatNumber(selectedInvoice.sgst_inr || selectedInvoice.tax_inr / 2)}</td>
                      <td className="py-3 px-3 text-right font-serif font-bold text-ink">₹{formatNumber(selectedInvoice.total_inr)}</td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {/* Grand Total Breakdown */}
              <div className="flex justify-end pt-4 border-t border-line">
                <div className="w-64 space-y-2">
                  <div className="flex justify-between text-muted">
                    <span>{t('billing.taxableAmountLabel', 'Taxable Amount:')}</span>
                    <span>₹{formatNumber(selectedInvoice.subtotal_inr)}</span>
                  </div>
                  <div className="flex justify-between text-muted">
                    <span>{t('billing.totalTaxLabel', 'Total Tax (18% GST):')}</span>
                    <span>₹{formatNumber(selectedInvoice.tax_inr)}</span>
                  </div>
                  <div className="flex justify-between font-serif font-bold text-base text-ink pt-2 border-t border-line">
                    <span>{t('billing.grandTotalLabel', 'Grand Total:')}</span>
                    <span className="text-accent-text">₹{formatNumber(selectedInvoice.total_inr)}</span>
                  </div>
                </div>
              </div>

              {/* Footer Declaration */}
              <div className="pt-8 border-t border-line text-[11px] text-muted space-y-1">
                <p>{t('billing.invDecl1', 'This is a computer-generated tax invoice and requires no physical signature.')}</p>
                <p>{t('billing.invDecl2', 'All subscription payments are subject to the ArtistHub Terms of Service and Cancellation Policy.')}</p>
                <p>{t('billing.invDecl3', 'Thank you for contributing to the growth of India’s performing arts ecosystem!')}</p>
              </div>

            </div>
          </div>
        </div>
      )}

    </div>
  );
};

export default Billing;
