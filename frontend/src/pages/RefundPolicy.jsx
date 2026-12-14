import React from 'react';
import { Link } from 'react-router-dom';
import { Badge } from '../components/common/Badge';
import { useLanguage } from '../context/LanguageContext';
import { ShieldCheck, HelpCircle, ArrowLeft, Mail, FileText } from 'lucide-react';

export const RefundPolicy = () => {
  const { t, formatNumber } = useLanguage();
  return (
    <div className="min-h-screen bg-bg text-ink pb-24">
      {/* Top Banner */}
      <section className="relative pt-16 pb-12 overflow-hidden border-b border-line bg-surface-2/60">
        <div className="max-w-4xl mx-auto px-4 sm:px-6">
          <Link
            to="/pricing"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-accent-text hover:text-ink mb-6 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>{t('pages.backToPricing', 'Back to Pricing & Plans')}</span>
          </Link>

          <Badge variant="saffron" size="xs" className="mb-3">
            {t('pages.refundKicker', 'Consumer Protection & Transparency')}
          </Badge>

          <h1 className="font-serif text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-ink mb-4">
            {t('pages.refundTitlePrefix', 'Cancellation &')}{' '}
            <span className="text-accent-text italic">{t('pages.refundTitleHighlight', 'Refund Policy')}</span>
          </h1>

          <p className="text-xs sm:text-sm text-muted leading-relaxed">
            {t('pages.refundMeta', 'Last Updated: November 2026 • Effective for all ArtistHub India memberships and payments.')}
          </p>
        </div>
      </section>

      {/* Policy Content */}
      <section className="max-w-4xl mx-auto px-4 sm:px-6 mt-12 space-y-10 text-xs sm:text-sm leading-relaxed text-ink/90">
        
        {/* Section 1 */}
        <div className="p-6 sm:p-8 rounded-3xl bg-surface border border-line shadow-card space-y-4">
          <div className="flex items-center gap-2 text-accent-text font-serif font-bold text-lg text-ink">
            <span className="w-6 h-6 rounded-lg bg-accent/20 flex items-center justify-center text-xs">{formatNumber(1)}</span>
            <h2>{t('pages.refundS1Title', 'Overview & Platform Principles')}</h2>
          </div>
          <p className="text-muted leading-relaxed">
            {t('pages.refundS1Body', 'At ArtistHub Digital Media Pvt. Ltd. ("ArtistHub", "we", "us"), we are committed to providing actors, dancers, musicians, cinematographers, and production houses across Maharashtra with high-performance casting and portfolio management tools. We believe in clear, fair, and transparent billing with no hidden fees or locked contracts.')}
          </p>
        </div>

        {/* Section 2 */}
        <div className="p-6 sm:p-8 rounded-3xl bg-surface border border-line shadow-card space-y-4">
          <div className="flex items-center gap-2 text-accent-text font-serif font-bold text-lg text-ink">
            <span className="w-6 h-6 rounded-lg bg-accent/20 flex items-center justify-center text-xs">{formatNumber(2)}</span>
            <h2>{t('pages.refundS2Title', 'One-Click Subscription Cancellation')}</h2>
          </div>
          <p className="text-muted leading-relaxed">
            {t('pages.refundS2IntroPrefix', 'You may cancel your paid ArtistHub subscription (Pro, Premium, or Studio) at any time directly through your')}{' '}
            <Link to="/billing" className="text-accent-text font-semibold underline">{t('pages.billingPortalLink', 'Billing Portal')}</Link>.
          </p>
          <ul className="list-disc pl-5 space-y-2 text-muted">
            <li>
              <strong>{t('pages.refundS2B1Title', 'Active Period Retention:')}</strong>{' '}
              {t('pages.refundS2B1Body', 'Upon cancellation, your account retains all paid features, higher search rankings, and unlimited quotas until the end of your prepaid billing cycle.')}
            </li>
            <li>
              <strong>{t('pages.refundS2B2Title', 'Safe Downgrade to Free Tier:')}</strong>{' '}
              {t('pages.refundS2B2Body', 'When your billing period expires, your account will automatically transition to our Free tier. All existing uploaded photos, video reels, and past credits will remain intact and publicly visible.')}
            </li>
            <li>
              <strong>{t('pages.refundS2B3Title', 'Zero Cancellation Fees:')}</strong>{' '}
              {t('pages.refundS2B3Body', 'There are no cancellation penalties, administrative fees, or termination surcharges.')}
            </li>
          </ul>
        </div>

        {/* Section 3 */}
        <div className="p-6 sm:p-8 rounded-3xl bg-surface border border-line shadow-card space-y-4">
          <div className="flex items-center gap-2 text-accent-text font-serif font-bold text-lg text-ink">
            <span className="w-6 h-6 rounded-lg bg-accent/20 flex items-center justify-center text-xs">{formatNumber(3)}</span>
            <h2>{t('pages.refundS3Title', '7-Day Satisfaction Guarantee on Annual Plans')}</h2>
          </div>
          <p className="text-muted leading-relaxed">
            {t('pages.refundS3Intro', 'We offer a 7-Day Money-Back Guarantee for all first-time annual subscriptions:')}
          </p>
          <ul className="list-disc pl-5 space-y-2 text-muted">
            <li>{t('pages.refundS3B1', 'If you purchase an annual membership (Artist Pro, Artist Premium, Producer Pro, or Studio) and find that the platform does not meet your professional requirements, you may request a 100% refund of the plan fee within 7 calendar days of your initial payment.')}</li>
            <li>{t('pages.refundS3B2', 'Refund requests must be submitted via email to billing@artisthub.in from your registered email address, specifying your Order ID or Tax Invoice Number.')}</li>
          </ul>
        </div>

        {/* Section 4 */}
        <div className="p-6 sm:p-8 rounded-3xl bg-surface border border-line shadow-card space-y-4">
          <div className="flex items-center gap-2 text-accent-text font-serif font-bold text-lg text-ink">
            <span className="w-6 h-6 rounded-lg bg-accent/20 flex items-center justify-center text-xs">{formatNumber(4)}</span>
            <h2>{t('pages.refundS4Title', 'Monthly Plans & Ineligible Circumstances')}</h2>
          </div>
          <p className="text-muted leading-relaxed">
            {t('pages.refundS4Intro', 'Refunds cannot be issued under the following circumstances:')}
          </p>
          <ul className="list-disc pl-5 space-y-2 text-muted">
            <li>
              <strong>{t('pages.refundS4B1Title', 'Monthly Recurring Memberships:')}</strong>{' '}
              {t('pages.refundS4B1Body', 'Monthly plans are non-refundable once the billing period has commenced; however, you can cancel renewal anytime to prevent future charges.')}
            </li>
            <li>
              <strong>{t('pages.refundS4B2Title', 'Violation of Community Guidelines:')}</strong>{' '}
              {t('pages.refundS4B2Body', 'Accounts suspended or terminated due to impersonation, fraudulent portfolio claims, intellectual property infringement, or harassment under our Terms of Service are not eligible for any refund.')}
            </li>
            <li>
              <strong>{t('pages.refundS4B3Title', 'Dormant Accounts:')}</strong>{' '}
              {t('pages.refundS4B3Body', 'Failure to utilize the platform or upload media during an active subscription does not constitute grounds for retroactive refunds.')}
            </li>
          </ul>
        </div>

        {/* Section 5 */}
        <div className="p-6 sm:p-8 rounded-3xl bg-surface border border-line shadow-card space-y-4">
          <div className="flex items-center gap-2 text-accent-text font-serif font-bold text-lg text-ink">
            <span className="w-6 h-6 rounded-lg bg-accent/20 flex items-center justify-center text-xs">{formatNumber(5)}</span>
            <h2>{t('pages.refundS5Title', 'Refund Processing Timeline & Payment Gateway')}</h2>
          </div>
          <p className="text-muted leading-relaxed">
            {t('pages.refundS5Body', 'Approved refunds are initiated immediately and remitted through our payment gateway partner, Razorpay, back to the original source of payment (UPI ID, credit/debit card, or bank account).')}
          </p>
          <div className="p-4 rounded-2xl bg-surface-2 border border-line/70 flex items-start gap-3">
            <ShieldCheck className="w-5 h-5 text-emerald-600 flex-shrink-0 mt-0.5" />
            <div className="text-xs text-muted">
              <strong className="text-ink block mb-0.5">{t('pages.refundS5WindowTitle', 'Banking Processing Windows:')}</strong>
              {t('pages.refundS5WindowBody', 'UPI refunds typically credit within 24 to 48 hours. Credit and debit card refunds depend on your issuing bank and take between 5 to 7 business days to reflect on your statement.')}
            </div>
          </div>
        </div>

        {/* Section 6 */}
        <div className="p-6 sm:p-8 rounded-3xl bg-surface border border-line shadow-card space-y-4">
          <div className="flex items-center gap-2 text-accent-text font-serif font-bold text-lg text-ink">
            <span className="w-6 h-6 rounded-lg bg-accent/20 flex items-center justify-center text-xs">{formatNumber(6)}</span>
            <h2>{t('pages.refundS6Title', 'GST Credit Notes & Invoicing')}</h2>
          </div>
          <p className="text-muted leading-relaxed">
            {t('pages.refundS6Body', 'Where a full or partial refund is processed, ArtistHub issues an official GST Credit Note referencing the original Tax Invoice number in compliance with the Central Goods and Services Tax Act. Credit notes are accessible from your Billing portal.')}
          </p>
        </div>

        {/* Contact Us Card */}
        <div className="p-8 rounded-3xl bg-maroon text-maroon-ink space-y-4">
          <h3 className="font-serif text-2xl font-bold">{t('pages.refundContactTitle', 'Have Questions About Your Billing?')}</h3>
          <p className="text-xs text-maroon-ink/80 leading-relaxed max-w-xl">
            {t('pages.refundContactBody', 'Our Pune billing and support desk is available Monday through Saturday (10:00 AM – 6:00 PM IST) to assist with any billing adjustments or invoice queries.')}
          </p>
          <div className="flex flex-wrap gap-4 pt-2">
            <a
              href="mailto:billing@artisthub.in"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-accent text-ink font-semibold text-xs shadow-sm hover:bg-accent-hover transition-colors"
            >
              <Mail className="w-4 h-4" />
              <span>billing@artisthub.in</span>
            </a>
            <Link
              to="/contact"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-surface/10 hover:bg-surface/20 text-maroon-ink font-semibold text-xs border border-maroon-ink/20 transition-colors"
            >
              <span>{t('pages.contactSupportBtn', 'Contact Support')}</span>
            </Link>
          </div>
        </div>

      </section>
    </div>
  );
};

export default RefundPolicy;
