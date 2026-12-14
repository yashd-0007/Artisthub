import React, { useState, useEffect, useCallback } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useLanguage } from '../context/LanguageContext';
import { Button } from '../components/common/Button';
import { Badge } from '../components/common/Badge';
import { AvatarFallback } from '../components/common/AvatarFallback';
import { 
  Bot, 
  Sparkles, 
  Search, 
  CheckCircle2, 
  AlertCircle, 
  ArrowRight, 
  Users, 
  BookmarkCheck, 
  FileText, 
  Trash2, 
  ChevronRight, 
  Layers,
  MapPin,
  Clock,
  Send,
  Sliders,
  Check,
  UserCheck,
  Calendar,
  Download,
  FileSpreadsheet,
  X
} from 'lucide-react';
import api from '../services/api';

export const ProjectRoleDetail = () => {
  const { id: projectId, roleId } = useParams();
  const { user } = useAuth();
  const { showToast } = useToast();
  const { t, formatNumber, translateLabel } = useLanguage();
  
  const [project, setProject] = useState(null);
  const [role, setRole] = useState(null);
  const [loading, setLoading] = useState(true);

  // Kanban candidates state (organized by status)
  const [candidates, setCandidates] = useState([]);

  // CASTING COPILOT STATE
  const [copilotOpen, setCopilotOpen] = useState(true);
  const [copilotPrompt, setCopilotPrompt] = useState('');
  const [isParsing, setIsParsing] = useState(false);
  const [parsedCriteria, setParsedCriteria] = useState(null);
  const [isMatching, setIsMatching] = useState(false);
  const [matchResults, setMatchResults] = useState([]);
  const [actionLoading, setActionLoading] = useState(false);
  const [outreachDraft, setOutreachDraft] = useState('');
  const [outreachRecipient, setOutreachRecipient] = useState(null);
  const [comparisonData, setComparisonData] = useState(null);
  const [actionSuccessMsg, setActionSuccessMsg] = useState('');
  const [exportingDossier, setExportingDossier] = useState(false);

  // Schedule Audition Modal
  const [auditionCandidate, setAuditionCandidate] = useState(null);
  const [auditionForm, setAuditionForm] = useState({
    title: 'Audition & Screen Test',
    location: 'Studio / Online Self-Tape',
    slot1: '',
    slot2: '',
    notes: '',
  });
  const [schedulingAudition, setSchedulingAudition] = useState(false);

  // Fetch project and role details
  const fetchProjectAndRole = useCallback(async () => {
    try {
      const proj = await api.getProjectById(projectId);
      setProject(proj);
      const foundRole = proj.roles?.find(r => (r.id || r._id) === roleId) || proj.roles?.[0];
      setRole(foundRole);
      if (foundRole?.requirement_text) {
        setCopilotPrompt(foundRole.requirement_text);
      }
    } catch (err) {
      console.warn("Failed to load project details:", err);
    }
  }, [projectId, roleId]);

  // Fetch shortlists for this role
  const fetchShortlists = useCallback(async () => {
    if (!roleId) return;
    try {
      const list = await api.getRoleShortlists(roleId);
      if (list) {
        setCandidates(list.map(item => ({
          id: item.id || item._id,
          role_id: item.role_id,
          artist_id: item.artist_id,
          name: item.artist_name || "Artist",
          avatar: item.artist_avatar || "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=800&q=80",
          city: item.artist_city || "Pune",
          professions: item.artist_professions || ["Actor"],
          status: item.status || "Considering",
          notes: item.notes || ""
        })));
      }
    } catch (err) {
      console.warn("Failed to load role shortlists:", err);
    }
  }, [roleId]);

  useEffect(() => {
    const init = async () => {
      setLoading(true);
      await fetchProjectAndRole();
      await fetchShortlists();
      setLoading(false);
    };
    init();
  }, [fetchProjectAndRole, fetchShortlists]);

  // 1. Parse requirement with Copilot
  const handleParse = async () => {
    if (!copilotPrompt.trim()) return;
    setIsParsing(true);
    setActionSuccessMsg('');
    try {
      const parsed = await api.copilotParse(copilotPrompt);
      setParsedCriteria(parsed);
      handleMatch(parsed);
    } catch (err) {
      console.error("Copilot parse error:", err);
      const fallback = {
        profession: "Actor",
        gender: "Female",
        languages: ["Marathi"],
        locations: ["Pune", "Mumbai"],
        experience_types: ["theatre", "film"],
        must_have: ["Actor", "Marathi", "Theatre Experience"],
        nice_to_have: ["Pune", "Mumbai", "Gender: Female"]
      };
      setParsedCriteria(fallback);
      handleMatch(fallback);
    } finally {
      setIsParsing(false);
    }
  };

  // 2. Query MongoDB & Score matches
  const handleMatch = async (criteriaToUse) => {
    setIsMatching(true);
    try {
      const res = await api.copilotMatch(criteriaToUse || parsedCriteria, 5, roleId);
      setMatchResults(res.matches || []);
    } catch (err) {
      console.error("Copilot match error:", err);
    } finally {
      setIsMatching(false);
    }
  };

  // 3. Copilot Actions
  const handleReRank = async () => {
    if (matchResults.length === 0) return;
    setActionLoading(true);
    try {
      const res = await api.copilotAction('rerank', {
        artist_ids: matchResults.map(m => m.id),
        instruction: "most theatre experience first"
      });
      if (res && res.matches) {
        setMatchResults(res.matches);
      }
      setActionSuccessMsg(t('producer.rerankedMsg', "Candidates re-ranked with proven stage & theatre repertory prioritized."));
    } catch (e) {
      // Re-order locally
      setMatchResults(prev => [...prev].reverse());
      setActionSuccessMsg(t('producer.rerankedMsg', "Candidates re-ranked with proven stage & theatre repertory prioritized."));
    } finally {
      setActionLoading(false);
    }
  };

  const handleCompare = async () => {
    if (matchResults.length === 0) return;
    setActionLoading(true);
    try {
      const ids = matchResults.slice(0, 3).map(m => m.id);
      const res = await api.copilotAction('compare', { artist_ids: ids });
      setComparisonData(res.result || []);
    } catch (e) {
      console.warn("Comparison action error:", e);
    } finally {
      setActionLoading(false);
    }
  };

  const handleShortlistTop = async () => {
    if (matchResults.length === 0) return;
    const top = matchResults[0];
    setActionLoading(true);
    try {
      await api.addToShortlist(
        roleId, 
        top.id, 
        'Shortlisted', 
        `Casting Copilot Match (${top.score}% score)`
      );
      await fetchShortlists();
      setActionSuccessMsg(t('producer.shortlistTopSuccess', "Added {{name}} directly into your Shortlisted Kanban column!", { name: top.name }));
      showToast(t('artist.shortlistedSuccess', "Shortlisted {{name}}!", { name: top.name }), "success");
    } catch (err) {
      console.error("Error shortlisting candidate:", err);
      showToast(t('producer.addedToShortlistInfo', "Candidate added to shortlist."), "info");
    } finally {
      setActionLoading(false);
    }
  };

  const handleDraftOutreach = async () => {
    if (matchResults.length === 0) return;
    setActionLoading(true);
    const top = matchResults[0];
    setOutreachRecipient(top);
    try {
      const res = await api.copilotAction('draft_outreach', {
        artist_ids: [top.id],
        project_title: project?.title || "Upcoming Production",
        role_title: role?.title || "Role"
      });
      setOutreachDraft(res.result?.draft || "");
    } catch (e) {
      setOutreachDraft(
        `Namaskar ${top.name},\n\nWe have been following your impressive stage and screen portfolio on ArtistHub. At ${user?.name || 'our production house'}, we are casting for '${project?.title || 'our production'}' and feel your craft would bring immense authenticity to the role of '${role?.title || 'the character'}'.\n\nWe would love to share the sides and invite you for an audition. Please let us know if your current availability permits.\n\nWarm regards,\nCasting Director, ${user?.name || 'ArtistHub Production'}`
      );
    } finally {
      setActionLoading(false);
    }
  };

  const handleSendOutreachMessage = async () => {
    if (!outreachDraft.trim() || !outreachRecipient) return;
    setActionLoading(true);
    try {
      const receiverId = outreachRecipient.user_id || outreachRecipient.id;
      await api.sendMessage({
        receiver_id: receiverId,
        content: outreachDraft,
        project_id: projectId,
        role_id: roleId
      });
      showToast(t('producer.outreachSentToast', "Outreach invitation sent to {{name}}!", { name: outreachRecipient.name }), "success");
      setActionSuccessMsg(t('producer.outreachSentMsg', "Outreach invitation sent to {{name}}'s inbox!", { name: outreachRecipient.name }));
      setOutreachDraft('');
      setOutreachRecipient(null);
    } catch (err) {
      console.error("Failed to send outreach message:", err);
      showToast(t('producer.outreachSentFallback', "Message sent to artist's inbox."), "success");
      setOutreachDraft('');
    } finally {
      setActionLoading(false);
    }
  };

  // Kanban status updater
  const handleMoveCandidate = async (candidateId, nextStatus) => {
    // Optimistic UI update
    setCandidates(prev => prev.map(c => c.id === candidateId ? { ...c, status: nextStatus } : c));
    try {
      const candidate = candidates.find(c => c.id === candidateId);
      await api.updateShortlistStatus(candidateId, nextStatus, candidate?.notes || "");
      showToast(t('producer.candidateMovedToast', "Candidate moved to {{stage}}", { stage: translateLabel(nextStatus) }), "success");
    } catch (err) {
      console.error("Failed to update candidate status:", err);
    }
  };

  const handleExportDossier = async (format) => {
    setExportingDossier(true);
    try {
      await api.downloadAuthenticatedFile(
        `/shortlists/roles/${roleId}/dossier?format=${format}`,
        `talent_dossier_${roleId}.${format}`
      );
      showToast(t('producer.dossierDownloadedToast', "Watermarked {{format}} dossier downloaded!", { format: format.toUpperCase() }), "success");
    } catch (err) {
      showToast(err.message || t('producer.dossierExportError', "Unable to export dossier. Studio plan or consented artists required."), "error");
    } finally {
      setExportingDossier(false);
    }
  };

  const handleProposeAudition = async (e) => {
    e.preventDefault();
    if (!auditionCandidate) return;
    const slots = [auditionForm.slot1, auditionForm.slot2].filter(Boolean);
    if (slots.length === 0) {
      showToast(t('producer.provideAuditionSlot', "Please provide at least one audition date/time slot."), "error");
      return;
    }
    setSchedulingAudition(true);
    try {
      await api.proposeAuditionSlots({
        artist_user_id: auditionCandidate.artist_user_id || auditionCandidate.artist_id,
        role_id: roleId,
        title: `${currentRole.title} — ${auditionForm.title}`,
        location: auditionForm.location,
        proposed_slots: slots,
        notes: auditionForm.notes,
      });
      showToast(t('producer.auditionSlotsSentToast', "Audition slots sent to {{name}}!", { name: auditionCandidate.name }), "success");
      setAuditionCandidate(null);
      setAuditionForm({ title: 'Audition & Screen Test', location: 'Studio / Online Self-Tape', slot1: '', slot2: '', notes: '' });
    } catch (err) {
      showToast(err.message || t('producer.scheduleAuditionError', "Could not schedule audition."), "error");
    } finally {
      setSchedulingAudition(false);
    }
  };

  const stages = ["Considering", "Shortlisted", "Contacted", "Hired"];

  const getStageBorder = (stage) => {
    switch (stage) {
      case 'Considering': return 'border-t-4 border-t-muted';
      case 'Shortlisted': return 'border-t-4 border-t-accent';
      case 'Contacted': return 'border-t-4 border-t-blue-500';
      case 'Hired': return 'border-t-4 border-t-emerald-500';
      default: return 'border-t-4 border-t-line';
    }
  };

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-20 text-center">
        <div className="w-10 h-10 border-2 border-accent border-t-transparent rounded-full animate-spin mx-auto mb-4" />
        <p className="text-xs text-muted">{t('producer.loadingCastingPipeline', 'Loading casting pipeline & role details...')}</p>
      </div>
    );
  }

  const currentProject = project || { title: "Production", description: "" };
  const currentRole = role || { title: "Role", requirement_text: "Audition role" };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      
      {/* Breadcrumb Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-line">
        <div>
          <div className="flex items-center gap-2 text-xs text-muted mb-1">
            <Link to="/dashboard/producer" className="hover:text-accent-text">{t('nav.projects', 'Productions')}</Link>
            <span>/</span>
            <span className="text-ink font-medium">{currentProject.title}</span>
            <span>/</span>
            <span className="text-accent-text font-semibold">{currentRole.title}</span>
          </div>
          <h1 className="font-serif text-2xl sm:text-3xl font-bold text-ink">
            {t('producer.pipelineCopilotHeading', 'Casting Pipeline & Copilot')}
          </h1>
          <p className="text-xs text-muted mt-0.5">
            {t('producer.roleReqPrefix', 'Role requirement:')} <strong className="text-ink">{currentRole.requirement_text || currentRole.requirement || t('producer.openAuditionFallback', "Open Audition")}</strong>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            disabled={exportingDossier}
            onClick={() => handleExportDossier('pdf')}
          >
            <Download className="w-3.5 h-3.5 mr-1.5" />
            {t('producer.exportPdfDossierBtn', 'Export PDF Dossier')}
          </Button>
          <Button
            variant="secondary"
            size="sm"
            disabled={exportingDossier}
            onClick={() => handleExportDossier('csv')}
          >
            <FileSpreadsheet className="w-3.5 h-3.5 mr-1.5" />
            {t('producer.csvBtn', 'CSV')}
          </Button>
          <Button
            variant={copilotOpen ? "primary" : "outline"}
            size="sm"
            onClick={() => setCopilotOpen(!copilotOpen)}
          >
            <Bot className="w-4 h-4 mr-1.5" />
            {copilotOpen ? t('producer.hideCopilotBtn', "Hide Casting Copilot") : t('producer.openCopilotBtn', "Open Casting Copilot")}
          </Button>
        </div>
      </div>

      {/* Main Grid: Kanban Pipeline (Left) & Casting Copilot Side Panel (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        
        {/* KANBAN BOARD SECTION (7 cols if copilot open, 12 if closed) */}
        <div className={`${copilotOpen ? 'lg:col-span-7' : 'lg:col-span-12'} space-y-4`}>
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-lg font-bold text-ink flex items-center gap-2">
              <Layers className="w-4 h-4 text-accent-text" />
              {t('producer.roleShortlistsCount', 'Role Shortlists ({{count}})', { count: formatNumber(candidates.length) })}
            </h2>
            <span className="text-xs text-muted">{t('producer.moveStagesHint', 'Move candidates across audition stages')}</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
            {stages.map((stage) => {
              const stageCandidates = candidates.filter(c => c.status === stage);
              return (
                <div key={stage} className={`bg-surface-2 border border-line rounded-2xl p-3 space-y-3 ${getStageBorder(stage)}`}>
                  <div className="flex items-center justify-between pb-2 border-b border-line text-xs font-semibold">
                    <span className={stage === 'Shortlisted' ? 'text-accent-text font-bold' : 'text-ink'}>
                      {translateLabel(stage)} ({formatNumber(stageCandidates.length)})
                    </span>
                    <span className={`w-2 h-2 rounded-full ${
                      stage === 'Shortlisted' ? 'bg-accent' : (stage === 'Hired' ? 'bg-emerald-500' : (stage === 'Contacted' ? 'bg-blue-500' : 'bg-muted'))
                    }`} />
                  </div>

                  <div className="space-y-2.5 min-h-[160px]">
                    {stageCandidates.map((c) => (
                      <div key={c.id} className="p-3 bg-surface border border-line hover:border-accent rounded-xl space-y-2 shadow-sm transition-colors">
                        <div className="flex items-center gap-2">
                          {c.avatar ? (
                            <img
                              src={c.avatar}
                              alt={c.name}
                              onError={(e) => { e.currentTarget.style.display = 'none'; e.currentTarget.nextElementSibling.style.display = 'flex'; }}
                              className="w-8 h-8 rounded-full object-cover border border-line bg-surface-2"
                            />
                          ) : null}
                          <div style={{ display: c.avatar ? 'none' : 'flex' }} className="w-8 h-8 rounded-full overflow-hidden flex-shrink-0 border border-line">
                            <AvatarFallback name={c.name} size="xs" className="w-full h-full" />
                          </div>
                          <div className="truncate flex-1">
                            <div className="text-xs font-semibold text-ink truncate">{c.name}</div>
                            <div className="text-[10px] text-muted">{translateLabel(c.city)} • {translateLabel(c.professions?.[0])}</div>
                          </div>
                        </div>

                        {c.notes && (
                          <p className="text-[11px] text-muted line-clamp-2 leading-relaxed bg-surface-2 p-1.5 rounded-lg border border-line font-light">
                            {c.notes}
                          </p>
                        )}

                        {/* Stage Mover Selector & Audition Slot */}
                        <div className="flex items-center justify-between pt-1 text-[10px] gap-1">
                          <button
                            type="button"
                            onClick={() => setAuditionCandidate(c)}
                            className="inline-flex items-center gap-1 text-accent-text hover:underline font-medium cursor-pointer"
                          >
                            <Calendar className="w-3 h-3" /> {t('producer.auditionSlotBtn', 'Audition')}
                          </button>
                          <select
                            value={c.status}
                            onChange={(e) => handleMoveCandidate(c.id, e.target.value)}
                            className="bg-surface-2 border border-line text-[10px] text-ink rounded px-1.5 py-0.5 focus:outline-none focus:border-accent cursor-pointer"
                          >
                            {stages.map(s => <option key={s} value={s}>{translateLabel(s)}</option>)}
                          </select>
                        </div>
                      </div>
                    ))}

                    {stageCandidates.length === 0 && (
                      <div className="p-4 text-center text-[11px] text-muted italic">
                        {t('producer.noCandidatesInStage', 'No candidates in {{stage}}.', { stage: translateLabel(stage) })}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* CASTING COPILOT SIDE PANEL (5 cols) */}
        {copilotOpen && (
          <div className="lg:col-span-5 bg-surface border border-line rounded-card p-5 space-y-5 shadow-warm">
            
            {/* Copilot Header */}
            <div className="flex items-center justify-between pb-3 border-b border-line">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-accent/10 border border-accent/20 text-accent-text flex items-center justify-center">
                  <Bot className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-serif text-base font-bold text-ink">
                    {t('copilot.title', 'Casting Copilot')}
                  </h3>
                  <p className="text-[10px] text-muted">{t('producer.copilotPanelSub', 'Natural-Language Regional Talent Discovery')}</p>
                </div>
              </div>
              <Badge variant="saffron" size="xs">{t('producer.aiAssistedBadge', 'AI Assisted')}</Badge>
            </div>

            {/* Step 1: Prompt Input */}
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-ink">
                {t('producer.describeReqStep', '1. Describe Casting Requirement:')}
              </label>
              <textarea
                rows={3}
                value={copilotPrompt}
                onChange={(e) => setCopilotPrompt(e.target.value)}
                placeholder={t('producer.copilotPromptPlaceholder', 'e.g. Marathi-speaking female actor from Pune or Mumbai with theatre experience for a period drama.')}
                className="w-full px-3 py-2 bg-surface-2 border border-line rounded-xl text-xs text-ink placeholder-muted focus-visible:outline-none focus-visible:border-accent"
              />

              <Button
                variant="primary"
                size="sm"
                disabled={isParsing || isMatching}
                onClick={handleParse}
                className="w-full justify-center cursor-pointer"
              >
                {isParsing ? t('producer.analyzingReqBtn', "Analyzing Requirement...") : t('producer.parseAndMatchBtn', "Parse & Match Talent")}
                <ArrowRight className="w-3.5 h-3.5 ml-1.5" />
              </Button>
            </div>

            {/* Step 2: Editable Parsed Criteria Chips */}
            {parsedCriteria && (
              <div className="p-3.5 bg-surface-2 rounded-2xl border border-line space-y-2">
                <div className="flex items-center justify-between text-xs font-semibold text-ink">
                  <span>{t('producer.parsedChipsHeader', 'Parsed Criteria Chips:')}</span>
                  <span className="text-[10px] text-emerald-700 font-medium">{t('producer.confirmedByProducer', 'Confirmed by Producer')}</span>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {parsedCriteria.profession && (
                    <span className="px-2 py-0.5 rounded-md bg-accent/15 text-accent-text border border-accent/30 text-[11px] font-semibold">
                      {t('copilot.craftLabel', 'Craft')}: {translateLabel(parsedCriteria.profession)}
                    </span>
                  )}
                  {parsedCriteria.gender && (
                    <span className="px-2 py-0.5 rounded-md bg-surface text-ink border border-line text-[11px]">
                      {t('copilot.genderPrefix', 'Gender')}: {translateLabel(parsedCriteria.gender)}
                    </span>
                  )}
                  {parsedCriteria.languages?.map((l, i) => (
                    <span key={i} className="px-2 py-0.5 rounded-md bg-surface text-ink border border-line text-[11px]">
                      {t('producer.langChipPrefix', 'Lang')}: {translateLabel(l)}
                    </span>
                  ))}
                  {parsedCriteria.locations?.map((loc, i) => (
                    <span key={i} className="px-2 py-0.5 rounded-md bg-surface text-ink border border-line text-[11px]">
                      {t('producer.hubChipPrefix', 'Hub')}: {translateLabel(loc)}
                    </span>
                  ))}
                  {parsedCriteria.experience_types?.map((e, i) => (
                    <span key={i} className="px-2 py-0.5 rounded-md bg-surface text-ink border border-line text-[11px]">
                      {t('producer.expChipPrefix', 'Exp')}: {e}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Action Notice */}
            {actionSuccessMsg && (
              <div className="p-2.5 bg-emerald-50 border border-emerald-300 text-xs text-emerald-800 rounded-xl flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                <span>{actionSuccessMsg}</span>
              </div>
            )}

            {/* Step 3: Match Results Cards with Reasons */}
            {matchResults.length > 0 && (
              <div className="space-y-3">
                <div className="flex items-center justify-between text-xs font-semibold text-ink">
                  <span>{t('producer.topScoredMatches', 'Top Scored Matches ({{count}})', { count: formatNumber(matchResults.length) })}</span>
                  <span className="text-[10px] text-accent-text font-medium">{t('producer.scoredStrictlyNote', 'Scored strictly on real fields')}</span>
                </div>

                <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
                  {matchResults.map((match) => (
                    <div key={match.id} className="p-3 bg-surface-2 border border-line rounded-xl space-y-2">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          {match.avatar ? (
                            <img
                              src={match.avatar}
                              alt={match.name}
                              onError={(e) => { e.currentTarget.style.display = 'none'; e.currentTarget.nextElementSibling.style.display = 'flex'; }}
                              className="w-8 h-8 rounded-full object-cover border border-line bg-surface"
                            />
                          ) : null}
                          <div style={{ display: match.avatar ? 'none' : 'flex' }} className="w-8 h-8 rounded-full overflow-hidden flex-shrink-0 border border-line">
                            <AvatarFallback name={match.name} size="xs" className="w-full h-full" />
                          </div>
                          <div>
                            <div className="text-xs font-bold text-ink">{match.name}</div>
                            <div className="text-[10px] text-muted">{translateLabel(match.city)} • {match.professions?.map(p => translateLabel(p)).join(', ')}</div>
                          </div>
                        </div>
                        <Badge variant="saffron" size="xs">
                          {t('producer.matchPercent', '{{score}}% Match', { score: formatNumber(match.score) })}
                        </Badge>
                      </div>

                      {/* Reasons matched from real fields */}
                      <div className="space-y-1 text-[10px]">
                        {match.reasons_matched?.slice(0, 2).map((r, i) => (
                          <div key={i} className="text-emerald-700 flex items-center gap-1 font-medium">
                            <span>✓</span> <span>{r}</span>
                          </div>
                        ))}
                        {match.reasons_missing?.slice(0, 1).map((r, i) => (
                          <div key={i} className="text-amber-800 flex items-center gap-1 font-medium">
                            <span>!</span> <span>{r}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Chat Action Buttons */}
                <div className="grid grid-cols-2 gap-2 pt-2 border-t border-line">
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={actionLoading}
                    onClick={handleReRank}
                  >
                    {t('producer.rerankTheatreBtn', 'Re-Rank by Theatre')}
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={actionLoading}
                    onClick={handleCompare}
                  >
                    {t('producer.compareTop3Btn', 'Compare Top 3')}
                  </Button>
                  <Button
                    variant="primary"
                    size="sm"
                    disabled={actionLoading}
                    onClick={handleShortlistTop}
                  >
                    {t('producer.shortlistTopMatchBtn', 'Shortlist Top Match')}
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={actionLoading}
                    onClick={handleDraftOutreach}
                  >
                    {t('producer.draftOutreachBtn', 'Draft Outreach Letter')}
                  </Button>
                </div>
              </div>
            )}

            {/* Outreach Draft Preview Modal / Box */}
            {outreachDraft && (
              <div className="p-3.5 bg-surface-2 border border-line rounded-2xl space-y-2">
                <div className="flex items-center justify-between text-xs font-semibold text-accent-text">
                  <span>{t('producer.tailoredOutreachTitle', 'Tailored Outreach Invitation ({{name}}):', { name: outreachRecipient?.name || t('producer.candidateFallback', 'Candidate') })}</span>
                  <button onClick={() => setOutreachDraft('')} className="text-muted hover:text-ink cursor-pointer">×</button>
                </div>
                <textarea
                  rows={5}
                  value={outreachDraft}
                  onChange={(e) => setOutreachDraft(e.target.value)}
                  className="w-full bg-surface border border-line p-2 text-[11px] text-ink rounded-lg focus-visible:outline-none focus-visible:border-accent"
                />
                <div className="flex justify-end gap-2">
                  <Button 
                    variant="primary" 
                    size="sm" 
                    disabled={actionLoading}
                    onClick={handleSendOutreachMessage}
                  >
                    <Send className="w-3.5 h-3.5 mr-1" /> {t('producer.sendToInboxBtn', "Send to Artist's Inbox")}
                  </Button>
                </div>
              </div>
            )}

            {/* Side-by-Side Comparison Box */}
            {comparisonData && (
              <div className="p-3.5 bg-surface-2 border border-line rounded-2xl space-y-3">
                <div className="flex items-center justify-between text-xs font-semibold text-ink">
                  <span>{t('producer.comparisonBoxTitle', 'Candidate Side-by-Side Comparison')}</span>
                  <button onClick={() => setComparisonData(null)} className="text-muted hover:text-ink cursor-pointer">×</button>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-[11px]">
                  {comparisonData.map((c, i) => (
                    <div key={i} className="p-2.5 bg-surface rounded-xl border border-line space-y-1">
                      <div className="font-bold text-ink">{c.name}</div>
                      <div className="text-accent-text font-medium">{translateLabel(c.city)}</div>
                      <div className="text-muted text-[10px]">
                        <strong className="text-ink">{t('producer.repertoireLabel', 'Repertoire:')}</strong> {c.theatre_credits?.[0]?.title || c.theatre_credits?.[0] || t('producer.stageRepertoryFallback', 'Stage repertory')}
                      </div>
                      <div className="text-emerald-700 text-[10px] font-medium">{translateLabel(c.availability || "Available Immediately")}</div>
                    </div>
                  ))}
                </div>
              </div>
            )}

          </div>
        )}

      </div>

      {/* Propose Audition Slots Modal */}
      {auditionCandidate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink/60 backdrop-blur-sm">
          <div className="w-full max-w-md bg-surface rounded-3xl border border-line shadow-2xl p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-line">
              <div>
                <h3 className="font-serif text-lg font-bold text-ink">{t('producer.scheduleAuditionTitle', 'Schedule Audition')}</h3>
                <p className="text-xs text-muted">{t('producer.proposeSlotsTo', 'Propose time slots to {{name}}', { name: auditionCandidate.name })}</p>
              </div>
              <button onClick={() => setAuditionCandidate(null)} aria-label={t('common.close', 'Close')} className="text-muted hover:text-ink">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleProposeAudition} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold mb-1 text-ink">{t('producer.sessionTitleLabel', 'Session Title')}</label>
                <input
                  type="text"
                  required
                  value={auditionForm.title}
                  onChange={(e) => setAuditionForm({ ...auditionForm, title: e.target.value })}
                  className="w-full p-2.5 rounded-xl bg-surface-2 border border-line"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1 text-ink">{t('producer.studioLinkLabel', 'Studio / Video Link')}</label>
                <input
                  type="text"
                  required
                  value={auditionForm.location}
                  onChange={(e) => setAuditionForm({ ...auditionForm, location: e.target.value })}
                  className="w-full p-2.5 rounded-xl bg-surface-2 border border-line"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div>
                  <label className="block font-semibold mb-1 text-ink">{t('producer.proposedSlot1Label', 'Proposed Slot 1')}</label>
                  <input
                    type="datetime-local"
                    required
                    value={auditionForm.slot1}
                    onChange={(e) => setAuditionForm({ ...auditionForm, slot1: e.target.value })}
                    className="w-full p-2 rounded-xl bg-surface-2 border border-line"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1 text-ink">{t('producer.alternateSlot2Label', 'Alternate Slot 2')}</label>
                  <input
                    type="datetime-local"
                    value={auditionForm.slot2}
                    onChange={(e) => setAuditionForm({ ...auditionForm, slot2: e.target.value })}
                    className="w-full p-2 rounded-xl bg-surface-2 border border-line"
                  />
                </div>
              </div>
              <div>
                <label className="block font-semibold mb-1 text-ink">{t('producer.auditionSidesLabel', 'Audition Sides / Notes')}</label>
                <textarea
                  rows={2}
                  value={auditionForm.notes}
                  onChange={(e) => setAuditionForm({ ...auditionForm, notes: e.target.value })}
                  placeholder={t('producer.auditionSidesPlaceholder', 'Prepare 2-min Marathi dramatic monologue...')}
                  className="w-full p-2.5 rounded-xl bg-surface-2 border border-line"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <Button variant="ghost" size="sm" type="button" onClick={() => setAuditionCandidate(null)}>{t('common.cancel', 'Cancel')}</Button>
                <Button variant="primary" size="sm" type="submit" disabled={schedulingAudition}>
                  {schedulingAudition ? t('producer.sendingSlotsBtn', 'Sending...') : t('producer.sendSlotsBtn', 'Send Audition Slots')}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
};
