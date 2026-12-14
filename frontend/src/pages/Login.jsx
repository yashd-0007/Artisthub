import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useLanguage } from '../context/LanguageContext';
import { Button } from '../components/common/Button';
import { ROLE_DEFAULT_HOME } from '../config/permissions';
import { Lock, Mail, Clapperboard, ArrowRight, ShieldCheck, UserCheck, Briefcase, GraduationCap, MapPin } from 'lucide-react';

export const Login = () => {
  const { login } = useAuth();
  const { showToast } = useToast();
  const { t } = useLanguage();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!email || !password) {
      setError(t('auth.loginMissingFields', 'Please fill in both your email and password.'));
      return;
    }

    setLoading(true);
    setError('');

    try {
      const res = await login(email, password);
      showToast(t('auth.welcomeBackToast', 'Welcome back, {{name}}!', { name: res.user?.name || t('common.memberFallback', 'Member') }), 'success');
      const role = res.user?.role;
      navigate(ROLE_DEFAULT_HOME[role] || '/dashboard/artist');
    } catch (err) {
      console.error('Login error:', err);
      const detail = err.message || err.response?.data?.detail;
      setError(typeof detail === 'string' ? detail : t('auth.invalidCredentialsError', 'Invalid email or password. Please try again.'));
    } finally {
      setLoading(false);
    }
  };

  const fillCredentials = (demoEmail, demoPw) => {
    setEmail(demoEmail);
    setPassword(demoPw);
    setError('');
  };

  return (
    <div className="min-h-[calc(100vh-140px)] flex items-center justify-center px-4 py-12 bg-hero-glow">
      <div className="w-full max-w-md">
        
        {/* Header */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-surface border border-accent/40 text-accent-text mb-4 shadow-sm">
            <Clapperboard className="w-6 h-6" />
          </div>
          <h1 className="font-serif text-3xl font-bold text-ink tracking-tight mb-2">
            {t('auth.loginTitle', 'Welcome back to the ensemble')}
          </h1>
          <p className="text-sm text-muted font-light">
            {t('auth.loginSubtitle', 'Sign in to access your auditions, portfolios, and casting pipelines.')}
          </p>
        </div>

        {/* Card */}
        <div className="bg-surface border border-line rounded-card p-6 sm:p-8 shadow-warm">
          
          {error && (
            <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-ink mb-1.5" htmlFor="email">
                {t('auth.emailLabel', 'Email Address')}
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={t('auth.emailPlaceholder', 'name@example.com')}
                  className="w-full pl-10 pr-4 py-2.5 bg-surface-2 border border-line rounded-xl text-sm text-ink placeholder-muted focus-visible:outline-none focus-visible:border-accent font-medium"
                  required
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-semibold text-ink" htmlFor="password">
                  {t('auth.passwordLabel', 'Password')}
                </label>
                <Link to="/forgot-password" className="text-[11px] text-accent-text hover:underline font-medium">
                  {t('auth.forgotPasswordLink', 'Forgot password?')}
                </Link>
              </div>
              <div className="relative">
                <Lock className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="w-full pl-10 pr-4 py-2.5 bg-surface-2 border border-line rounded-xl text-sm text-ink placeholder-muted focus-visible:outline-none focus-visible:border-accent font-medium"
                  required
                />
              </div>
            </div>

            <Button
              type="submit"
              variant="primary"
              size="lg"
              disabled={loading}
              className="w-full mt-2 shadow-md font-bold cursor-pointer"
            >
              {loading ? (
                <span className="flex items-center justify-center gap-2">
                  <span className="w-4 h-4 border-2 border-ink border-t-transparent rounded-full animate-spin" />
                  {t('auth.verifyingCredentials', 'Verifying Credentials...')}
                </span>
              ) : (
                <span className="flex items-center justify-center gap-2">
                  {t('auth.signInBtn', 'Sign In to Studio')}
                  <ArrowRight className="w-4 h-4" />
                </span>
              )}
            </Button>
          </form>

          {/* Quick Demo Credentials Fill (All 5 Roles) */}
          <div className="mt-6 pt-5 border-t border-line text-center">
            <p className="text-[11px] text-muted mb-2.5 font-medium uppercase tracking-wider">
              {t('auth.demoAccountsTitle', '1-Click Demo Accounts:')}
            </p>
            <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
              <button
                type="button"
                onClick={() => fillCredentials('tanvi.kulkarni@example.com', 'Password123!')}
                className="text-[11px] py-1.5 px-2 rounded-xl bg-surface-2 text-ink border border-line hover:border-accent hover:text-accent-text font-semibold flex items-center justify-center gap-1 transition-all cursor-pointer"
                title="Tanvi Kulkarni (Artist)"
              >
                <UserCheck className="w-3.5 h-3.5 text-accent-text" />
                <span>{t('labels.role_artist', 'Artist')}</span>
              </button>
              <button
                type="button"
                onClick={() => fillCredentials('producer@auramotion.in', 'Password123!')}
                className="text-[11px] py-1.5 px-2 rounded-xl bg-surface-2 text-ink border border-line hover:border-accent hover:text-accent-text font-semibold flex items-center justify-center gap-1 transition-all cursor-pointer"
                title="Aura Motion Pictures (Producer)"
              >
                <Briefcase className="w-3.5 h-3.5 text-accent-text" />
                <span>{t('labels.role_producer', 'Producer')}</span>
              </button>
              <button
                type="button"
                onClick={() => fillCredentials('teacher@artisthub.in', 'Password123!')}
                className="text-[11px] py-1.5 px-2 rounded-xl bg-surface-2 text-ink border border-line hover:border-accent hover:text-accent-text font-semibold flex items-center justify-center gap-1 transition-all cursor-pointer"
                title="Sulabha Gokhale-Kamat (Teacher)"
              >
                <GraduationCap className="w-3.5 h-3.5 text-accent-text" />
                <span>{t('labels.role_teacher', 'Teacher')}</span>
              </button>
              <button
                type="button"
                onClick={() => fillCredentials('venue@artisthub.in', 'Password123!')}
                className="text-[11px] py-1.5 px-2 rounded-xl bg-surface-2 text-ink border border-line hover:border-accent hover:text-accent-text font-semibold flex items-center justify-center gap-1 transition-all cursor-pointer"
                title="Sahyadri Heritage Estates (Venue Owner)"
              >
                <MapPin className="w-3.5 h-3.5 text-accent-text" />
                <span>{t('auth.venueDemoShort', 'Venue')}</span>
              </button>
              <button
                type="button"
                onClick={() => fillCredentials('admin@artisthub.in', 'AdminSecret123!')}
                className="text-[11px] py-1.5 px-2 rounded-xl bg-surface-2 text-ink border border-line hover:border-accent hover:text-accent-text font-semibold flex items-center justify-center gap-1 transition-all cursor-pointer"
                title="ArtistHub Admin"
              >
                <ShieldCheck className="w-3.5 h-3.5 text-accent-text" />
                <span>{t('labels.role_admin', 'Admin')}</span>
              </button>
            </div>
          </div>

          <div className="mt-6 text-center text-xs text-muted">
            {t('auth.newToArtistHub', 'New to ArtistHub?')}{' '}
            <Link to="/register" className="text-accent-text hover:underline font-bold">
              {t('auth.createAccountLink', 'Create an account')}
            </Link>
          </div>
        </div>

      </div>
    </div>
  );
};
