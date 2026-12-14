import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useLanguage } from '../context/LanguageContext';
import { Button } from '../components/common/Button';
import { ROLE_DEFAULT_HOME } from '../config/permissions';
import { Lock, Mail, User, Sparkles, MapPin, ArrowRight } from 'lucide-react';

export const Register = () => {
  const { register } = useAuth();
  const { showToast } = useToast();
  const { t, translateLabel } = useLanguage();
  const navigate = useNavigate();

  const [role, setRole] = useState('artist');
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    city: 'Pune',
    profession: 'Actor',
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.name.trim() || !formData.email.trim() || !formData.password) {
      setError(t('auth.registerMissingFields', 'Please fill in all required fields.'));
      return;
    }

    if (formData.password.length < 8) {
      setError(t('auth.passwordMinLength', 'Password must be at least 8 characters long.'));
      return;
    }

    setLoading(true);
    setError('');

    try {
      const payload = {
        name: formData.name.trim(),
        email: formData.email.trim(),
        password: formData.password,
        role: role,
        city: formData.city,
      };

      const res = await register(payload);
      showToast(t('auth.registerSuccessToast', 'Welcome to ArtistHub, {{name}}! Your account has been created.', { name: formData.name }), 'success');

      navigate(ROLE_DEFAULT_HOME[role] || '/dashboard/artist');
    } catch (err) {
      console.error('Registration failed:', err);
      const detail = err.message || err.response?.data?.detail;
      setError(typeof detail === 'string' ? detail : t('auth.registerFailed', 'Unable to complete registration. This email might already be registered.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-140px)] flex items-center justify-center px-4 py-12 bg-hero-glow">
      <div className="w-full max-w-lg">
        
        {/* Header */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-surface border border-accent/40 text-accent-text mb-4 shadow-sm">
            <Sparkles className="w-6 h-6" />
          </div>
          <h1 className="font-serif text-3xl font-bold text-ink tracking-tight mb-2">
            {t('auth.registerTitle', 'Join the Ensemble')}
          </h1>
          <p className="text-sm text-muted font-light">
            {t('auth.registerSubtitle', 'Whether on stage or behind the camera, connect with Maharashtra’s leading creative voices.')}
          </p>
        </div>

        {/* Card */}
        <div className="bg-surface border border-line rounded-card p-6 sm:p-8 shadow-warm">
          
          {/* Role selection toggle (4 public roles) */}
          <div className="mb-6">
            <label className="block text-xs font-semibold text-muted mb-2">
              {t('auth.joiningAsLabel', 'I am joining as:')}
            </label>
            <div className="grid grid-cols-2 gap-2.5">
              {[
                { id: 'artist', title: t('auth.roleArtistTitle', 'Performing Artist'), desc: t('auth.roleArtistDesc', 'Actors, singers, writers, crew') },
                { id: 'producer', title: t('auth.roleProducerTitle', 'Producer / Casting'), desc: t('auth.roleProducerDesc', 'Production houses & directors') },
                { id: 'teacher', title: t('auth.roleTeacherTitle', 'Teacher / Mentor'), desc: t('auth.roleTeacherDesc', 'Dance, vocal, acting & dialect coaches') },
                { id: 'venue_owner', title: t('auth.roleVenueTitle', 'Venue / Set Owner'), desc: t('auth.roleVenueDesc', 'Wadas, studios, cafes & shoot locations') },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setRole(opt.id)}
                  className={`p-3 rounded-2xl text-left border transition-all cursor-pointer ${
                    role === opt.id
                      ? 'border-accent bg-accent/15 text-ink shadow-xs'
                      : 'border-line bg-surface-2 text-muted hover:border-line/80'
                  }`}
                >
                  <div className="font-serif font-bold text-sm mb-0.5 text-ink">{opt.title}</div>
                  <div className="text-[11px] text-muted font-light leading-snug">{opt.desc}</div>
                </button>
              ))}
            </div>
          </div>

          {error && (
            <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-ink mb-1.5" htmlFor="name">
                {role === 'producer' ? t('auth.fullOrProductionNameLabel', 'Full Name or Production House Name *') : t('auth.fullNameLabel', 'Full Name *')}
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="name"
                  name="name"
                  type="text"
                  value={formData.name}
                  onChange={handleChange}
                  placeholder={role === 'artist' ? t('auth.artistNamePlaceholder', 'e.g. Rohini Gore') : t('auth.houseNamePlaceholder', 'e.g. Sahyadri Talkies')}
                  className="w-full pl-10 pr-4 py-2.5 bg-surface-2 border border-line rounded-xl text-sm text-ink placeholder-muted focus-visible:outline-none focus-visible:border-accent font-medium"
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-ink mb-1.5" htmlFor="email">
                {t('auth.emailRequiredLabel', 'Email Address *')}
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="email"
                  name="email"
                  type="email"
                  value={formData.email}
                  onChange={handleChange}
                  placeholder={t('auth.contactEmailPlaceholder', 'contact@domain.com')}
                  className="w-full pl-10 pr-4 py-2.5 bg-surface-2 border border-line rounded-xl text-sm text-ink placeholder-muted focus-visible:outline-none focus-visible:border-accent font-medium"
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-ink mb-1.5" htmlFor="city">
                  {t('auth.baseCityHubLabel', 'Base City Hub *')}
                </label>
                <div className="relative">
                  <MapPin className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <select
                    id="city"
                    name="city"
                    value={formData.city}
                    onChange={handleChange}
                    className="w-full pl-10 pr-4 py-2.5 bg-surface-2 border border-line rounded-xl text-sm text-ink font-semibold focus-visible:outline-none focus-visible:border-accent cursor-pointer"
                  >
                    <option value="Pune">{translateLabel('Pune')}</option>
                    <option value="Mumbai">{translateLabel('Mumbai')}</option>
                    <option value="Kolhapur">{translateLabel('Kolhapur')}</option>
                    <option value="Nashik">{translateLabel('Nashik')}</option>
                    <option value="Nagpur">{translateLabel('Nagpur')}</option>
                    <option value="Satara">{translateLabel('Satara')}</option>
                  </select>
                </div>
              </div>

              {role === 'artist' && (
                <div>
                  <label className="block text-xs font-semibold text-ink mb-1.5" htmlFor="profession">
                    {t('auth.primaryCraftLabel', 'Primary Craft *')}
                  </label>
                  <select
                    id="profession"
                    name="profession"
                    value={formData.profession}
                    onChange={handleChange}
                    className="w-full px-4 py-2.5 bg-surface-2 border border-line rounded-xl text-sm text-ink font-semibold focus-visible:outline-none focus-visible:border-accent cursor-pointer"
                  >
                    <option value="Actor">{t('home.optActors', 'Actor (Screen / Stage)')}</option>
                    <option value="Singer">{t('auth.optSinger', 'Singer / Vocalist')}</option>
                    <option value="Dancer">{t('home.optDancers', 'Dancer / Choreographer')}</option>
                    <option value="Cinematographer">{t('home.optDop', 'Cinematographer (DoP)')}</option>
                    <option value="Writer">{t('home.optWriters', 'Writer / Screenplay')}</option>
                    <option value="Music Director">{t('auth.optMusicDirector', 'Music Director / Composer')}</option>
                    <option value="Editor">{t('home.optEditors', 'Film / Video Editor')}</option>
                  </select>
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-ink mb-1.5" htmlFor="password">
                {t('auth.passwordMinLabel', 'Password (min 8 characters) *')}
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="password"
                  name="password"
                  type="password"
                  value={formData.password}
                  onChange={handleChange}
                  placeholder={t('auth.passwordMinPlaceholder', 'At least 8 characters')}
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
                  {t('auth.creatingAccount', 'Creating Account...')}
                </span>
              ) : (
                <span className="flex items-center justify-center gap-2">
                  {t('auth.createAccountBtn', 'Create Account & Continue')}
                  <ArrowRight className="w-4 h-4" />
                </span>
              )}
            </Button>
          </form>

          <div className="mt-6 text-center text-xs text-muted">
            {t('auth.alreadyHaveAccount', 'Already have an account?')}{' '}
            <Link to="/login" className="text-accent-text hover:underline font-bold">
              {t('nav.signIn', 'Sign in')}
            </Link>
          </div>
        </div>

      </div>
    </div>
  );
};
