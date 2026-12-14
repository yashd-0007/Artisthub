import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../../services/api';
import { Button } from './Button';
import { Badge } from './Badge';
import { Sparkles, CheckCircle2, AlertCircle, GraduationCap, ArrowRight, MapPin } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';

export const SkillGapCoach = ({ initialCallId = '' }) => {
  const { t, formatNumber, formatCurrency, translateLabel } = useLanguage();
  const [castingCalls, setCastingCalls] = useState([]);
  const [selectedCallId, setSelectedCallId] = useState(initialCallId);
  const [roleText, setRoleText] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api.getCastingCalls().then((res) => {
      if (res?.items) setCastingCalls(res.items);
    }).catch(() => {});
  }, []);

  const handleAnalyze = async (e) => {
    e && e.preventDefault();
    if (!selectedCallId && !roleText.trim()) {
      setError(t('artist.skillGapEmptyError', 'Choose a casting call or paste a role description first.'));
      return;
    }
    setLoading(true);
    setError('');
    try {
      const data = await api.analyzeSkillGap({
        ...(selectedCallId ? { casting_call_id: selectedCallId } : {}),
        ...(roleText.trim() ? { role_text: roleText.trim() } : {}),
      });
      setResult(data);
    } catch (err) {
      setError(err.message || t('artist.skillGapError', 'Unable to analyze skill gaps.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="p-6 rounded-card bg-surface border border-line shadow-warm space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <Badge variant="saffron" size="xs" className="mb-1.5">
            <Sparkles className="w-3 h-3 mr-1" /> {t('artist.skillGapBadge', 'AI Skill-Gap Coach')}
          </Badge>
          <h3 className="font-serif text-xl font-bold text-ink">{t('artist.skillGapTitle', 'Compare Your Craft to Any Role')}</h3>
          <p className="text-xs text-muted">
            {t('artist.skillGapSubtitle', 'Select an active casting call or paste a brief. Recommendations come strictly from verified mentors in our Learn directory.')}
          </p>
        </div>
      </div>

      <form onSubmit={handleAnalyze} className="space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-muted mb-1">{t('artist.pickCastingCall', 'Pick a Casting Call')}</label>
            <select
              value={selectedCallId}
              onChange={(e) => setSelectedCallId(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl bg-surface-2 border border-line text-sm text-ink focus:outline-none focus:border-accent"
            >
              <option value="">{t('artist.orCustomBriefOption', '-- Or paste custom brief --')}</option>
              {castingCalls.map((c) => (
                <option key={c.id} value={c.id}>{c.role_title} ({c.project_title})</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-muted mb-1">{t('artist.pasteRequirementsLabel', 'Or Paste Role Requirements')}</label>
            <input
              type="text"
              value={roleText}
              onChange={(e) => setRoleText(e.target.value)}
              placeholder={t('artist.pasteRequirementsPlaceholder', 'e.g. Lavani dance, crisp Marathi diction, screen acting...')}
              className="w-full px-3 py-2.5 rounded-xl bg-surface-2 border border-line text-sm text-ink focus:outline-none focus:border-accent"
            />
          </div>
        </div>

        {error && <p className="text-xs text-red-700 font-medium">{error}</p>}

        <Button type="submit" variant="primary" size="sm" disabled={loading}>
          {loading ? t('artist.analyzingSkillGap', 'Analyzing Profile & Mentors...') : t('artist.analyzeSkillGapBtn', 'Analyze Skill Gaps')}
        </Button>
      </form>

      {result && (
        <div className="pt-4 border-t border-line space-y-4">
          <div className="p-4 rounded-2xl bg-surface-2 border border-line flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-xs text-ink leading-relaxed">{result.coach_summary}</p>
            <div className="flex-shrink-0 text-center px-4 py-2 rounded-xl bg-surface border border-line">
              <div className="font-serif text-2xl font-bold text-accent-text tabular-nums">{formatNumber(result.readiness_score)}%</div>
              <div className="text-[10px] uppercase tracking-wider text-muted font-semibold">{t('artist.readinessLabel', 'Readiness')}</div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="p-3.5 rounded-xl bg-emerald-50/60 border border-emerald-200">
              <div className="text-xs font-bold text-emerald-900 mb-2 flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" /> {t('artist.youAlreadyHave', 'You Already Have')}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {result.matched_skills.length > 0 ? result.matched_skills.map((s) => (
                  <span key={s} className="text-[11px] px-2 py-0.5 rounded-full bg-white border border-emerald-200 text-emerald-900 font-medium">{s}</span>
                )) : <span className="text-xs text-muted">{t('artist.updateStudioSkillsHint', 'Update your studio skills to show matches.')}</span>}
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-amber-50/70 border border-amber-200">
              <div className="text-xs font-bold text-amber-900 mb-2 flex items-center gap-1.5">
                <AlertCircle className="w-3.5 h-3.5 text-amber-700" /> {t('artist.skillsToBuild', 'Skills to Build')}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {result.missing_skills.length > 0 ? result.missing_skills.map((s) => (
                  <span key={s} className="text-[11px] px-2 py-0.5 rounded-full bg-white border border-amber-300 text-amber-900 font-medium">{s}</span>
                )) : <span className="text-xs text-emerald-800">{t('artist.allSkillsCovered', 'All listed skills covered!')}</span>}
              </div>
            </div>
          </div>

          {result.recommended_teachers && result.recommended_teachers.length > 0 && (
            <div className="space-y-2.5">
              <h4 className="text-xs font-bold uppercase tracking-wider text-muted flex items-center gap-1.5">
                <GraduationCap className="w-4 h-4 text-accent-text" /> {t('artist.recommendedMentorsTitle', 'Recommended Mentors from Our Directory')}
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {result.recommended_teachers.map((mentor) => (
                  <Link
                    key={mentor.id}
                    to={`/learn/${mentor.id}`}
                    className="p-3 rounded-2xl bg-surface-2 border border-line hover:border-accent transition-all flex items-center gap-3 group"
                  >
                    <div className="w-12 h-12 rounded-xl overflow-hidden bg-surface border border-line flex-shrink-0">
                      {mentor.avatar ? (
                        <img src={mentor.avatar} alt={mentor.name} className="w-full h-full object-cover object-top" />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center font-serif font-bold text-accent-text">{mentor.name?.[0]}</div>
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="font-serif font-bold text-sm text-ink truncate group-hover:text-accent-text">{mentor.name}</div>
                      <div className="text-[11px] text-accent-text font-medium truncate">
                        {t('artist.coversSkill', 'Covers: {{skill}}', { skill: mentor.recommended_for_skill })}
                      </div>
                      <div className="text-[10px] text-muted flex items-center gap-2">
                        <span className="flex items-center gap-0.5"><MapPin className="w-2.5 h-2.5" /> {translateLabel(mentor.city)}</span>
                        <span>• {formatCurrency(mentor.fee_per_month)}{t('common.perMonth', '/mo')}</span>
                      </div>
                    </div>
                    <ArrowRight className="w-4 h-4 text-muted group-hover:text-accent-text flex-shrink-0" />
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
