import React, { useState, useEffect } from 'react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useLanguage } from '../context/LanguageContext';
import { Button } from '../components/common/Button';
import { Badge } from '../components/common/Badge';
import { Calendar, Clock, MapPin, Download, CheckCircle2, XCircle, RefreshCw } from 'lucide-react';

export const Auditions = () => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const { t, formatDateTime, translateLabel } = useLanguage();

  const [auditions, setAuditions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [counterModal, setCounterModal] = useState(null);
  const [counterDate, setCounterDate] = useState('');

  const loadAuditions = async () => {
    setLoading(true);
    try {
      const res = await api.getMyAuditions();
      setAuditions(res?.items || []);
    } catch (err) {
      showToast(err.message || t('auditions.loadError', 'Could not load auditions.'), 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAuditions();
  }, []);

  const handleRespond = async (id, action, chosenSlot = null, counterSlots = []) => {
    try {
      await api.respondToAudition(id, {
        action,
        chosen_slot: chosenSlot,
        counter_slots: counterSlots,
      });
      const actionKey = action === 'accept' ? 'auditions.confirmedToast' : action === 'decline' ? 'auditions.declinedToast' : 'auditions.rescheduledToast';
      showToast(t(actionKey, `Audition ${action}ed!`), 'success');
      setCounterModal(null);
      loadAuditions();
    } catch (err) {
      showToast(err.message || t('auditions.actionFailed', 'Action failed.'), 'error');
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="p-6 sm:p-8 rounded-card bg-surface border border-line shadow-warm">
        <Badge variant="saffron" size="xs" className="mb-2">
          <Calendar className="w-3 h-3 mr-1" /> {t('auditions.kicker', 'Audition Scheduling')}
        </Badge>
        <h1 className="font-serif text-3xl font-bold text-ink">
          {t('auditions.titlePrefix', 'Your')}{' '}
          <span className="text-accent-text italic">{t('auditions.titleHighlight', 'Audition Calendar')}</span>
        </h1>
        <p className="text-xs sm:text-sm text-muted mt-1">
          {t('pages.auditionsSub', 'Accept slots, propose an alternate date, or export .ics calendar invitations.')}
        </p>
      </div>

      {loading ? (
        <div className="py-12 text-center text-xs text-muted">{t('auditions.loading', 'Loading schedule...')}</div>
      ) : auditions.length === 0 ? (
        <div className="p-12 text-center rounded-card bg-surface border border-dashed border-line">
          <Calendar className="w-10 h-10 text-accent-text/60 mx-auto mb-3" />
          <h2 className="font-serif text-lg font-bold text-ink">{t('auditions.emptyTitle', 'No Auditions Scheduled Yet')}</h2>
          <p className="text-xs text-muted mt-1">
            {user?.role === 'producer'
              ? t('auditions.emptyProducer', 'Propose audition slots directly from any role Kanban board or shortlisted artist.')
              : t('auditions.emptyArtist', 'When producers invite you to audition, slots appear here for confirmation.')}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {auditions.map((aud) => (
            <div key={aud.id} className="p-6 rounded-card bg-surface border border-line shadow-warm space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <Badge variant={aud.status === 'confirmed' ? 'success' : aud.status === 'declined' ? 'neutral' : 'saffron'} size="xs" className="capitalize">
                      {translateLabel(aud.status)}
                    </Badge>
                    <span className="text-xs text-muted">
                      {user?.role === 'artist'
                        ? t('auditions.producerLabel', 'Producer: {{name}}', { name: aud.producer_name })
                        : t('auditions.candidateLabel', 'Candidate: {{name}}', { name: aud.artist_name })}
                    </span>
                  </div>
                  <h3 className="font-serif text-xl font-bold text-ink">{aud.title}</h3>
                  <p className="text-xs text-muted flex items-center gap-1 mt-1">
                    <MapPin className="w-3.5 h-3.5 text-accent-text" /> {aud.location}
                  </p>
                </div>

                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => api.downloadAuthenticatedFile(`/auditions/${aud.id}/ics`, `audition_${aud.id}.ics`)}
                >
                  <Download className="w-3.5 h-3.5 mr-1.5" /> {t('auditions.addToCalendarBtn', 'Add to Calendar (.ics)')}
                </Button>
              </div>

              {aud.notes && (
                <p className="text-xs text-ink p-3 rounded-xl bg-surface-2 border border-line/60">{aud.notes}</p>
              )}

              <div className="space-y-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-muted block">
                  {aud.confirmed_slot ? t('auditions.confirmedSlotLabel', 'Confirmed Slot') : t('auditions.proposedSlotsLabel', 'Proposed Slots')}
                </span>
                <div className="flex flex-wrap gap-2">
                  {aud.confirmed_slot ? (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-900 text-xs font-semibold">
                      <CheckCircle2 className="w-3.5 h-3.5" /> {formatDateTime(aud.confirmed_slot)}
                    </span>
                  ) : (
                    (aud.proposed_slots || []).map((slot, idx) => (
                      <div key={idx} className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-surface-2 border border-line text-xs">
                        <Clock className="w-3.5 h-3.5 text-accent-text" />
                        <span>{formatDateTime(slot)}</span>
                        {user?.role === 'artist' && aud.status !== 'declined' && (
                          <Button variant="primary" size="xs" onClick={() => handleRespond(aud.id, 'accept', slot)}>
                            {t('auditions.acceptBtn', 'Accept')}
                          </Button>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </div>

              {user?.role === 'artist' && aud.status !== 'confirmed' && aud.status !== 'declined' && (
                <div className="flex flex-wrap gap-2 pt-2 border-t border-line">
                  <Button variant="outline" size="sm" onClick={() => setCounterModal(aud)}>
                    <RefreshCw className="w-3.5 h-3.5 mr-1.5" /> {t('auditions.proposeAlternateBtn', 'Propose Another Time')}
                  </Button>
                  <Button variant="ghost" size="sm" className="text-red-600" onClick={() => handleRespond(aud.id, 'decline')}>
                    <XCircle className="w-3.5 h-3.5 mr-1.5" /> {t('auditions.declineBtn', 'Decline')}
                  </Button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {counterModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink/60 backdrop-blur-sm">
          <div className="w-full max-w-sm bg-surface border border-line rounded-3xl p-6 space-y-4 shadow-warm-hover">
            <h3 className="font-serif text-lg font-bold text-ink">{t('auditions.proposeModalTitle', 'Propose Alternate Slot')}</h3>
            <input
              type="datetime-local"
              value={counterDate}
              onChange={(e) => setCounterDate(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-surface-2 border border-line text-sm"
            />
            <div className="flex justify-end gap-2">
              <Button variant="ghost" size="sm" onClick={() => setCounterModal(null)}>{t('common.cancel', 'Cancel')}</Button>
              <Button
                variant="primary"
                size="sm"
                onClick={() => {
                  if (!counterDate) return;
                  handleRespond(counterModal.id, 'counter', null, [counterDate]);
                }}
              >
                {t('auditions.sendAlternateBtn', 'Send Alternate Time')}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
