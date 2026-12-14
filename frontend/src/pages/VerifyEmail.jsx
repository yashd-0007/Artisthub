import React from 'react';
import { Link } from 'react-router-dom';
import { Button } from '../components/common/Button';
import { useLanguage } from '../context/LanguageContext';
import { MailCheck, Home } from 'lucide-react';

export const VerifyEmail = () => {
  const { t } = useLanguage();
  return (
    <div className="min-h-[calc(100vh-140px)] flex items-center justify-center px-4 py-12 bg-hero-glow">
      <div className="w-full max-w-md text-center space-y-6">
        
        <div className="w-16 h-16 rounded-3xl bg-surface border border-accent/40 text-accent-text flex items-center justify-center mx-auto shadow-warm">
          <MailCheck className="w-8 h-8" />
        </div>

        <div>
          <span className="text-xs uppercase tracking-widest text-accent-text font-semibold block mb-2">
            {t('auth.verifyKicker', 'Account Activation Notice')}
          </span>
          <h1 className="font-serif text-3xl sm:text-4xl font-bold text-ink mb-2">
            {t('auth.verifyTitle', 'Verify Your Email')}
          </h1>
          <p className="text-xs sm:text-sm text-muted leading-relaxed font-normal">
            {t('auth.verifyBody', 'A confirmation link has been delivered to your email. Please verify your address to unlock direct casting inquiries and portfolio submission privileges.')}
          </p>
        </div>

        <div className="p-6 rounded-card bg-surface border border-line shadow-warm text-xs text-muted space-y-3">
          <p>
            {t('auth.verifyHelpNote', 'Didn’t receive the email? Check your spam/promotions folder or request another dispatch.')}
          </p>
          <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3">
            <Link to="/login">
              <Button variant="primary" size="sm" className="w-full sm:w-auto">
                {t('auth.goToSignIn', 'Go to Sign In')}
              </Button>
            </Link>
            <Link to="/">
              <Button variant="secondary" size="sm" className="w-full sm:w-auto">
                <Home className="w-3.5 h-3.5 mr-1.5" /> {t('auth.returnHome', 'Return Home')}
              </Button>
            </Link>
          </div>
        </div>

      </div>
    </div>
  );
};
