import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '../components/common/Button';
import { useToast } from '../context/ToastContext';
import { useLanguage } from '../context/LanguageContext';
import { Mail, ArrowRight, ArrowLeft, KeyRound, CheckCircle2 } from 'lucide-react';
import api from '../services/api';

export const ForgotPassword = () => {
  const { showToast } = useToast();
  const { t } = useLanguage();
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!email) return;

    setLoading(true);
    try {
      await api.requestPasswordReset(email);
    } catch (err) {
      // Stub acknowledgment for security (don't leak registered emails)
    } finally {
      setLoading(false);
      setSent(true);
      showToast(t('auth.recoveryLinkSentToast', "Password recovery link dispatched to your inbox."), "info");
    }
  };

  return (
    <div className="min-h-[calc(100vh-140px)] flex items-center justify-center px-4 py-12 bg-hero-glow">
      <div className="w-full max-w-md">
        
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-surface border border-accent/40 text-accent-text mb-4 shadow-sm">
            <KeyRound className="w-6 h-6" />
          </div>
          <h1 className="font-serif text-3xl font-bold text-ink tracking-tight mb-2">
            {t('auth.forgotTitle', 'Recover Your Credentials')}
          </h1>
          <p className="text-xs sm:text-sm text-muted font-light leading-relaxed">
            {t('auth.forgotSubtitle', 'Enter the registered email associated with your artist portfolio or producer casting suite.')}
          </p>
        </div>

        <div className="bg-surface border border-line rounded-card p-6 sm:p-8 shadow-warm">
          {sent ? (
            <div className="text-center space-y-4 py-4">
              <div className="w-12 h-12 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-600 flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <h3 className="font-serif text-xl font-bold text-ink">{t('auth.checkEmailTitle', 'Check Your Email')}</h3>
              <p className="text-xs text-muted leading-relaxed font-normal">
                {t('auth.checkEmailBody', 'If an account exists for {{email}}, we have sent instructions to reset your password.', { email })}
              </p>
              <div className="pt-2">
                <Link to="/login">
                  <Button variant="secondary" size="sm" className="w-full">
                    <ArrowLeft className="w-4 h-4 mr-1.5" /> {t('auth.returnToLogin', 'Return to Login')}
                  </Button>
                </Link>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-ink mb-1.5" htmlFor="email">
                  {t('auth.registeredEmailLabel', 'Registered Email Address *')}
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder={t('auth.youExamplePlaceholder', 'you@example.com')}
                    className="w-full pl-10 pr-4 py-2.5 bg-surface-2 border border-line rounded-xl text-xs sm:text-sm text-ink placeholder-muted focus-visible:outline-none focus-visible:border-accent font-medium"
                  />
                </div>
              </div>

              <Button
                type="submit"
                variant="primary"
                size="md"
                disabled={loading}
                className="w-full shadow-md font-bold justify-center"
              >
                {loading ? t('auth.sendingRecovery', 'Sending Recovery Link...') : t('auth.sendResetBtn', 'Send Reset Instructions')}
                <ArrowRight className="w-4 h-4 ml-2" />
              </Button>

              <div className="text-center pt-2">
                <Link to="/login" className="text-xs text-accent-text hover:underline font-semibold inline-flex items-center gap-1">
                  <ArrowLeft className="w-3.5 h-3.5" /> {t('auth.backToSignIn', 'Back to Sign In')}
                </Link>
              </div>
            </form>
          )}
        </div>

      </div>
    </div>
  );
};
