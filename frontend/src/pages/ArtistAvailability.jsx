import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useLanguage } from '../context/LanguageContext';
import { Button } from '../components/common/Button';
import { Badge } from '../components/common/Badge';
import { Calendar, Clock, CheckCircle2, AlertCircle, Save, Sparkles } from 'lucide-react';
import api from '../services/api';

export const ArtistAvailability = () => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const { t, translateLabel } = useLanguage();
  const [availability, setAvailability] = useState('Available Immediately');
  const [touringNotes, setTouringNotes] = useState('');
  const [preferredDays, setPreferredDays] = useState(['Weekdays', 'Weekends']);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadProfile = async () => {
      try {
        const prof = await api.getMyProfile();
        if (prof?.availability) {
          setAvailability(prof.availability);
        }
      } catch (e) {
        // quiet fallback
      } finally {
        setLoading(false);
      }
    };
    loadProfile();
  }, []);

  const handleDayToggle = (day) => {
    setPreferredDays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]
    );
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.updateMyProfile({ availability });
      showToast(t('artist.availabilitySavedToast', "Availability status synchronized with casting directory!"), "success");
    } catch (err) {
      showToast(err.message || t('artist.availabilitySaveError', "Failed to update availability"), "error");
    } finally {
      setSaving(false);
    }
  };

  const options = [
    {
      title: "Available Immediately",
      desc: t('artist.availOptImmediateDesc', "Open for casting calls, audition sides, and immediate rehearsal schedules.")
    },
    {
      title: "Available for Weekend Shoots",
      desc: t('artist.availOptWeekendDesc', "Available Saturdays and Sundays for indie features, commercials, and student shorts.")
    },
    {
      title: "Booking for Next Quarter",
      desc: t('artist.availOptQuarterDesc', "Currently wrapped in rehearsal; open to booking dates starting in 6-8 weeks.")
    },
    {
      title: "Currently Touring with Repertory",
      desc: t('artist.availOptTouringDesc', "Actively staging Natak productions across Maharashtra; limited screen availability.")
    },
  ];

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-20 text-center">
        <div className="w-10 h-10 border-2 border-accent border-t-transparent rounded-full animate-spin mx-auto mb-4" />
        <p className="text-xs text-muted">{t('artist.loadingSchedule', 'Loading schedule settings...')}</p>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-line">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs text-accent-text font-semibold uppercase tracking-wider mb-1">
            <Calendar className="w-3.5 h-3.5" />
            <span>{t('artist.availKicker', 'Schedule & Audition Windows')}</span>
          </div>
          <h1 className="font-serif text-3xl font-bold text-ink">
            {t('artist.availTitle', 'Artist Availability Manager')}
          </h1>
          <p className="text-xs text-muted mt-0.5">
            {t('artist.availSubtitle', 'Keep your casting readiness updated so directors in Pune & Mumbai know when you can audition.')}
          </p>
        </div>
        <Badge variant="success" size="sm">
          {translateLabel(availability)}
        </Badge>
      </div>

      <form onSubmit={handleSave} className="space-y-6">
        
        {/* Availability Status Options */}
        <div className="p-6 sm:p-8 rounded-card bg-surface border border-line shadow-warm space-y-4">
          <h3 className="font-serif text-lg font-bold text-ink">
            {t('artist.currentReadinessTitle', 'Current Audition & Shoot Readiness')}
          </h3>

          <div className="space-y-3">
            {options.map((opt) => (
              <label
                key={opt.title}
                className={`flex items-start gap-3.5 p-4 rounded-2xl border cursor-pointer transition-all ${
                  availability === opt.title
                    ? 'border-accent bg-accent/10 shadow-xs'
                    : 'border-line bg-surface-2 hover:border-accent/40'
                }`}
              >
                <input
                  type="radio"
                  name="availability"
                  value={opt.title}
                  checked={availability === opt.title}
                  onChange={(e) => setAvailability(e.target.value)}
                  className="accent-accent mt-0.5"
                />
                <div>
                  <div className="text-xs sm:text-sm font-bold text-ink">{translateLabel(opt.title)}</div>
                  <p className="text-xs text-muted leading-relaxed mt-0.5 font-normal">{opt.desc}</p>
                </div>
              </label>
            ))}
          </div>
        </div>

        {/* Shoot Days & Notes */}
        <div className="p-6 sm:p-8 rounded-card bg-surface border border-line shadow-warm space-y-4">
          <h3 className="font-serif text-lg font-bold text-ink">
            {t('artist.rehearsalPrefsTitle', 'Rehearsal & Call Preferences')}
          </h3>

          <div>
            <label className="block text-xs font-semibold text-ink mb-2">{t('artist.preferredShootDaysLabel', 'Preferred Shoot Days')}</label>
            <div className="flex flex-wrap gap-2">
              {[
                { key: 'Weekdays', tKey: 'artist.dayWeekdays' },
                { key: 'Weekends', tKey: 'artist.dayWeekends' },
                { key: 'Evening Rehearsals', tKey: 'artist.dayEveningRehearsals' },
                { key: 'Outstation Shoots (Pune / Mumbai)', tKey: 'artist.dayOutstation' },
              ].map((dayObj) => (
                <button
                  key={dayObj.key}
                  type="button"
                  onClick={() => handleDayToggle(dayObj.key)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all ${
                    preferredDays.includes(dayObj.key)
                      ? 'bg-accent/20 border-accent text-accent-text'
                      : 'bg-surface-2 border-line text-muted hover:border-accent/40'
                  }`}
                >
                  {t(dayObj.tKey, dayObj.key)}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-ink mb-1.5" htmlFor="touringNotes">
              {t('artist.touringNotesLabel', 'Custom Tour or Notice Period (Optional)')}
            </label>
            <textarea
              id="touringNotes"
              rows={3}
              value={touringNotes}
              onChange={(e) => setTouringNotes(e.target.value)}
              placeholder={t('artist.touringNotesPlaceholder', 'e.g. Touring with Natak troupe in Kolhapur from Dec 10-18; available for zoom self-tests throughout.')}
              className="w-full px-3.5 py-2.5 bg-surface-2 border border-line rounded-xl text-xs text-ink placeholder-muted focus-visible:outline-none focus-visible:border-accent"
            />
          </div>
        </div>

        <div className="flex justify-end gap-3 pt-2">
          <Button type="submit" variant="primary" size="md" disabled={saving}>
            <Save className="w-4 h-4 mr-1.5" />
            {saving ? t('artist.savingChangesBtn', "Saving Changes...") : t('artist.saveAvailabilityBtn', "Save Availability")}
          </Button>
        </div>

      </form>

    </div>
  );
};
