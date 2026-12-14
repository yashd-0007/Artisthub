import React, { useState } from 'react';
import { Button } from '../components/common/Button';
import { Badge } from '../components/common/Badge';
import { useToast } from '../context/ToastContext';
import { useLanguage } from '../context/LanguageContext';
import { Mail, MapPin, Phone, Send, CheckCircle2, MessageSquare } from 'lucide-react';

export const Contact = () => {
  const { showToast } = useToast();
  const { t } = useLanguage();
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    subject: 'General Inquiry',
    message: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = (e) => {
    e.preventDefault();
    setSubmitting(true);
    setTimeout(() => {
      setSubmitting(false);
      setSubmitted(true);
      showToast(t('pages.contactSuccessToast', "Your inquiry has been received. Our Pune & Mumbai team will respond within 24 hours."), "success");
    }, 600);
  };

  return (
    <div className="py-12 md:py-20 max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
      
      {/* Header */}
      <div className="text-center space-y-3">
        <Badge variant="saffron" size="sm">{t('pages.contactKicker', 'संपर्क • Contact')}</Badge>
        <h1 className="font-serif text-4xl sm:text-5xl font-bold text-ink tracking-tight">
          {t('pages.contactHeading', 'Let’s talk casting & collaborations.')}
        </h1>
        <p className="text-sm sm:text-base text-muted font-light max-w-xl mx-auto leading-relaxed">
          {t('pages.contactSubtitle', "Have a question about festival submissions, production role posting, or verified profile badges? We'd love to hear from you.")}
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-start">
        
        {/* Contact Info (5 cols) */}
        <div className="md:col-span-5 space-y-6 p-6 sm:p-8 rounded-card bg-surface-2 border border-line shadow-xs">
          <div>
            <h3 className="font-serif text-xl font-bold text-ink mb-1">{t('pages.regionalOfficesTitle', 'Regional Offices')}</h3>
            <p className="text-xs text-muted">{t('pages.regionalOfficesSub', 'Supporting performing artists across Maharashtra')}</p>
          </div>

          <div className="space-y-4 text-xs text-muted">
            <div className="flex items-start gap-3">
              <div className="w-8 h-8 rounded-lg bg-surface border border-line text-accent-text flex items-center justify-center flex-shrink-0 mt-0.5">
                <MapPin className="w-4 h-4" />
              </div>
              <div>
                <strong className="text-ink block">{t('pages.puneOfficeTitle', 'Pune Studio Hub')}</strong>
                <span>{t('pages.puneOfficeAddr', 'Near Tilak Smarak Mandir, Sadashiv Peth, Pune 411030')}</span>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <div className="w-8 h-8 rounded-lg bg-surface border border-line text-accent-text flex items-center justify-center flex-shrink-0 mt-0.5">
                <MapPin className="w-4 h-4" />
              </div>
              <div>
                <strong className="text-ink block">{t('pages.mumbaiOfficeTitle', 'Mumbai Studio Desk')}</strong>
                <span>{t('pages.mumbaiOfficeAddr', 'Aram Nagar Part 2, Versova, Andheri West, Mumbai 400061')}</span>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <div className="w-8 h-8 rounded-lg bg-surface border border-line text-accent-text flex items-center justify-center flex-shrink-0 mt-0.5">
                <Mail className="w-4 h-4" />
              </div>
              <div>
                <strong className="text-ink block">{t('pages.directCorrespondence', 'Direct Correspondence')}</strong>
                <span>samvad@artisthub.in</span>
              </div>
            </div>
          </div>

          <div className="p-4 rounded-xl bg-surface border border-line text-[11px] text-muted space-y-1">
            <strong className="text-ink block font-serif">{t('pages.responseHoursTitle', 'Community Response Hours:')}</strong>
            <p>{t('pages.responseHoursBody', 'Monday through Saturday, 10:00 AM – 7:00 PM IST')}</p>
          </div>
        </div>

        {/* Contact Form (7 cols) */}
        <div className="md:col-span-7 p-6 sm:p-8 rounded-card bg-surface border border-line shadow-warm">
          {submitted ? (
            <div className="py-12 text-center space-y-4">
              <div className="w-14 h-14 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-600 flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-8 h-8" />
              </div>
              <h3 className="font-serif text-2xl font-bold text-ink">{t('pages.messageReceivedTitle', 'Message Received')}</h3>
              <p className="text-xs text-muted max-w-sm mx-auto leading-relaxed">
                {t('pages.messageReceivedDesc', 'Namaskar! We have registered your message and assigned it to our regional coordinator.')}
              </p>
              <Button variant="secondary" size="sm" onClick={() => setSubmitted(false)}>
                {t('pages.sendAnotherNote', 'Send Another Note')}
              </Button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-ink mb-1.5" htmlFor="name">
                    {t('auth.fullNameLabel', 'Full Name *')}
                  </label>
                  <input
                    id="name"
                    type="text"
                    required
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    placeholder={t('artist.fullNamePlaceholder', 'e.g. Rohini Gore')}
                    className="w-full px-3.5 py-2.5 bg-surface-2 border border-line rounded-xl text-xs text-ink placeholder-muted focus-visible:outline-none focus-visible:border-accent"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-ink mb-1.5" htmlFor="email">
                    {t('auth.emailRequiredLabel', 'Email Address *')}
                  </label>
                  <input
                    id="email"
                    type="email"
                    required
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    placeholder={t('auth.youExamplePlaceholder', 'you@example.com')}
                    className="w-full px-3.5 py-2.5 bg-surface-2 border border-line rounded-xl text-xs text-ink placeholder-muted focus-visible:outline-none focus-visible:border-accent"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-ink mb-1.5" htmlFor="subject">
                  {t('pages.topicLabel', 'Topic of Inquiry')}
                </label>
                <select
                  id="subject"
                  value={formData.subject}
                  onChange={(e) => setFormData({ ...formData, subject: e.target.value })}
                  className="w-full px-3.5 py-2.5 bg-surface-2 border border-line rounded-xl text-xs text-ink focus-visible:outline-none focus-visible:border-accent"
                >
                  <option value="General Inquiry">{t('pages.topicGeneral', 'General Inquiry')}</option>
                  <option value="Production Posting Help">{t('pages.topicProduction', 'Production / Audition Role Posting')}</option>
                  <option value="Artist Verification Request">{t('pages.topicVerification', 'Artist Portfolio Verification')}</option>
                  <option value="Festival & Press Partnership">{t('pages.topicFestival', 'Festival or Press Inquiry')}</option>
                  <option value="Trust & Safety Flag">{t('pages.topicTrust', 'Trust & Safety Escalation')}</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-ink mb-1.5" htmlFor="message">
                  {t('pages.yourMessageLabel', 'Your Message *')}
                </label>
                <textarea
                  id="message"
                  rows={5}
                  required
                  value={formData.message}
                  onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                  placeholder={t('pages.yourMessagePlaceholder', 'Share details regarding your production, portfolio inquiry, or question...')}
                  className="w-full px-3.5 py-2.5 bg-surface-2 border border-line rounded-xl text-xs text-ink placeholder-muted focus-visible:outline-none focus-visible:border-accent"
                />
              </div>

              <Button
                type="submit"
                variant="primary"
                size="md"
                disabled={submitting}
                className="w-full justify-center shadow-md font-bold"
              >
                {submitting ? t('pages.sendingNote', 'Sending Note...') : t('pages.dispatchMessage', 'Dispatch Message')}
                <Send className="w-4 h-4 ml-2" />
              </Button>
            </form>
          )}
        </div>

      </div>

    </div>
  );
};
