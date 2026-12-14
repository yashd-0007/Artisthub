import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useLanguage } from '../context/LanguageContext';
import { Button } from '../components/common/Button';
import { Badge } from '../components/common/Badge';
import { ProfileBuilderModal } from '../components/artist/ProfileBuilderModal';
import { MediaUploadModal } from '../components/common/MediaUploadModal';
import { 
  Sparkles, 
  Eye, 
  Bookmark, 
  Mail, 
  MapPin, 
  Languages, 
  Clapperboard, 
  Upload, 
  CheckCircle2, 
  AlertCircle, 
  ExternalLink, 
  Film, 
  FileText,
  Calendar,
  Play,
  Trash2,
  ChevronLeft,
  ChevronRight,
  Star,
  Camera,
  Check,
  Award,
  ShieldCheck,
  GraduationCap
} from 'lucide-react';
import { Link } from 'react-router-dom';
import api from '../services/api';
import { ImageWithFallback } from '../components/common/ImageWithFallback';
import { AvatarFallback } from '../components/common/AvatarFallback';
import { SkillGapCoach } from '../components/common/SkillGapCoach';

export const ArtistDashboard = () => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const { t, formatNumber, formatDate, translateLabel } = useLanguage();

  const [artist, setArtist] = useState(null);
  const [loading, setLoading] = useState(true);
  const [profileBuilderOpen, setProfileBuilderOpen] = useState(false);
  const [mediaUploadOpen, setMediaUploadOpen] = useState(false);
  const [completenessScore, setCompletenessScore] = useState(70);
  const [checklist, setChecklist] = useState([]);
  const [analytics, setAnalytics] = useState({ profile_views: 0, shortlist_count: 0, search_appearances: 0 });
  const [threads, setThreads] = useState([]);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [mediaToDelete, setMediaToDelete] = useState(null);
  const [verifyModalOpen, setVerifyModalOpen] = useState(false);
  const [verifyForm, setVerifyForm] = useState({ id_proof_type: 'IMDB/Credit Link', proof_url: '', notes: '' });
  const [verifySubmitting, setVerifySubmitting] = useState(false);

  const loadProfile = async () => {
    setLoading(true);
    try {
      const [data, compData, analyticsData] = await Promise.all([
        api.getMyProfile(),
        api.getMyCompleteness().catch(() => null),
        api.getMyAnalytics().catch(() => null),
      ]);
      if (data) {
        setArtist(data);
        setCompletenessScore(data.completeness || compData?.score || 75);
      }
      if (compData?.checklist) setChecklist(compData.checklist);
      if (analyticsData) setAnalytics(analyticsData);
    } catch (err) {
      console.warn("Could not load artist profile:", err);
    } finally {
      setLoading(false);
    }
  };

  const loadThreads = async () => {
    try {
      const threadList = await api.getThreads();
      if (threadList) {
        setThreads(threadList);
      }
    } catch (err) {
      console.warn("Could not load threads:", err);
    }
  };

  useEffect(() => {
    loadProfile();
    loadThreads();
  }, []);

  const handleProfileSaved = (updated) => {
    setArtist(updated);
    if (updated.completeness) {
      setCompletenessScore(updated.completeness);
    }
    showToast(t('artist.profileUpdatedToast', "Profile successfully updated!"), "success");
  };

  const handleMediaUploaded = async (mediaAsset) => {
    if (!artist) return;
    const newMediaList = [mediaAsset, ...(artist.media || [])];
    try {
      const updated = await api.updateMyProfile({ media: newMediaList });
      setArtist(updated);
      setCompletenessScore(updated.completeness || 85);
      showToast(t('artist.mediaAddedToast', "Media asset added to your portfolio!"), "success");
    } catch (err) {
      console.error("Failed to save uploaded media to profile:", err);
      setArtist(prev => ({ ...prev, media: newMediaList }));
    }
  };

  const handleSetProfilePhoto = async (photoUrl) => {
    try {
      const updated = await api.updateMyProfile({ avatar: photoUrl });
      setArtist(updated);
      if (updated.completeness) setCompletenessScore(updated.completeness);
      showToast(t('artist.profilePhotoUpdatedToast', "Primary profile photo updated!"), "success");
    } catch (err) {
      console.error("Failed to update profile photo:", err);
      showToast(t('artist.profilePhotoUpdateError', "Failed to update profile photo."), "error");
    }
  };

  const handleMoveMedia = async (index, direction) => {
    if (!artist || !artist.media) return;
    const newIndex = index + direction;
    if (newIndex < 0 || newIndex >= artist.media.length) return;

    const newMedia = [...artist.media];
    const [movedItem] = newMedia.splice(index, 1);
    newMedia.splice(newIndex, 0, movedItem);

    try {
      const updated = await api.updateMyProfile({ media: newMedia });
      setArtist(updated);
      if (updated.completeness) setCompletenessScore(updated.completeness);
      showToast(t('artist.galleryOrderUpdatedToast', "Gallery order updated!"), "success");
    } catch (err) {
      console.error("Failed to reorder media:", err);
      showToast(t('artist.galleryOrderError', "Failed to update gallery order."), "error");
    }
  };

  const confirmDeleteMedia = async () => {
    if (!artist || !mediaToDelete) return;
    const newMedia = (artist.media || []).filter(m => m.url !== mediaToDelete.url);
    
    // If deleting current avatar, reset to next available photo
    let newAvatar = artist.avatar;
    if (artist.avatar === mediaToDelete.url) {
      const nextImg = newMedia.find(m => m.type === 'image' || !m.type);
      newAvatar = nextImg ? nextImg.url : null;
    }

    try {
      const updated = await api.updateMyProfile({ media: newMedia, avatar: newAvatar });
      setArtist(updated);
      if (updated.completeness) setCompletenessScore(updated.completeness);
      showToast(t('artist.mediaRemovedToast', "Media item removed from portfolio."), "info");
    } catch (err) {
      console.error("Failed to delete media:", err);
      showToast(t('artist.mediaRemoveError', "Failed to remove media item."), "error");
    } finally {
      setDeleteModalOpen(false);
      setMediaToDelete(null);
    }
  };

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 text-center">
        <div className="w-10 h-10 border-2 border-accent border-t-transparent rounded-full animate-spin mx-auto mb-4" />
        <p className="text-xs text-muted">{t('artist.loadingStudio', 'Loading your artist studio...')}</p>
      </div>
    );
  }

  const currentArtist = artist || {
    name: user?.name || "Artist",
    avatar: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=800&q=80",
    professions: ["Actor"],
    city: user?.city || "Pune",
    availability: "Available Immediately",
    experiences: [],
    languages: ["Marathi", "Hindi"],
    skills: ["Classical Monologue", "Improvisation"],
    media: []
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      
      {/* Top Banner / Welcome */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-6 sm:p-8 rounded-card bg-surface border border-line shadow-warm">
        <div className="flex items-center gap-5">
          <div className="relative w-20 sm:w-24 aspect-[4/5] rounded-2xl overflow-hidden border-2 border-line shadow-warm bg-surface-2 flex-shrink-0">
            <ImageWithFallback
              src={currentArtist.avatar || currentArtist.media?.[0]?.url}
              alt={currentArtist.name}
              name={currentArtist.name}
              aspect="4:5"
              aspectClass="aspect-[4/5]"
              priority={true}
              objectPosition="object-top"
            />
            <span className="absolute bottom-1 right-1 w-3.5 h-3.5 rounded-full bg-emerald-500 border-2 border-surface z-10" title="Online & Available" />
          </div>

          <div>
            <div className="flex items-center gap-2 mb-1 flex-wrap">
              <h1 className="font-serif text-2xl sm:text-3xl font-bold text-ink">
                {currentArtist.name}
              </h1>
              {currentArtist.is_verified && (
                <Badge variant="pill" size="xs" className="bg-emerald-50 text-emerald-800 border-emerald-300 font-semibold">
                  <ShieldCheck className="w-3 h-3 mr-1 text-emerald-700" /> {t('artist.verifiedArtistBadge', 'Verified Artist')}
                </Badge>
              )}
              {(currentArtist.membership_tier === 'pro' || currentArtist.membership_tier === 'premium') && (
                <Badge variant="saffron" size="xs" className="bg-amber-100 text-amber-900 border-amber-400 font-bold">
                  <Award className="w-3 h-3 mr-1 text-amber-700" />
                  {currentArtist.membership_tier === 'premium' ? t('common.premiumMember', 'Premium Member') : t('common.proMember', 'Pro Member')}
                  {currentArtist.member_since && (
                    <span className="ml-1 font-normal text-[10px]">
                      • {t('common.memberSince', 'Since {{date}}', { date: formatDate(currentArtist.member_since, { month: 'short', year: 'numeric' }) })}
                    </span>
                  )}
                </Badge>
              )}
              {!currentArtist.is_verified && currentArtist.verification_status !== 'pending' && (
                <button
                  type="button"
                  onClick={() => setVerifyModalOpen(true)}
                  className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-surface-2 border border-line text-accent-text hover:border-accent cursor-pointer"
                >
                  {t('artist.applyVerifiedBtn', 'Apply for Verified Badge')}
                </button>
              )}
              {currentArtist.verification_status === 'pending' && (
                <Badge variant="neutral" size="xs">{t('artist.verificationPendingBadge', 'Verification Pending Review')}</Badge>
              )}
            </div>
            <p className="text-xs sm:text-sm text-muted flex items-center gap-2 flex-wrap">
              <span className="font-medium text-ink">{currentArtist.professions?.map(p => translateLabel(p)).join(', ')}</span>
              <span>•</span>
              <span className="flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 text-accent-text" />
                {t('artist.hubSuffix', '{{city}} Hub', { city: translateLabel(currentArtist.city) })}
              </span>
              <span>•</span>
              <span className="text-emerald-700 font-medium">{translateLabel(currentArtist.availability || "Available Immediately")}</span>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          <Link to="/me/profile">
            <Button variant="outline" size="sm">
              <Eye className="w-3.5 h-3.5 mr-1.5" />
              {t('artist.previewAsProducer', 'Preview as Producer Sees Me')}
            </Button>
          </Link>
          <Button variant="primary" size="sm" onClick={() => setProfileBuilderOpen(true)}>
            {t('artist.editFullProfile', 'Edit Full Profile')}
          </Button>
        </div>
      </div>

      {/* Profile Strength Score Ring + Actionable Checklist */}
      {(() => {
        const radius = 34;
        const circ = 2 * Math.PI * radius;
        const dashOffset = circ - (completenessScore / 100) * circ;

        return (
          <div className="p-6 rounded-card bg-surface-2 border border-line shadow-warm space-y-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
              <div className="flex items-center gap-5">
                <div className="relative w-20 h-20 flex-shrink-0">
                  <svg className="w-20 h-20 -rotate-90" viewBox="0 0 80 80">
                    <circle cx="40" cy="40" r={radius} stroke="#E3D3AE" strokeWidth="7" fill="none" />
                    <circle
                      cx="40"
                      cy="40"
                      r={radius}
                      stroke="#E8A33D"
                      strokeWidth="7"
                      strokeLinecap="round"
                      fill="none"
                      strokeDasharray={circ}
                      strokeDashoffset={dashOffset}
                      className="transition-all duration-700"
                    />
                  </svg>
                  <div className="absolute inset-0 flex items-center justify-center font-serif font-bold text-lg text-ink tabular-nums">
                    {formatNumber(completenessScore)}%
                  </div>
                </div>
                <div>
                  <span className="text-xs font-semibold text-accent-text uppercase tracking-wider flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5" />
                    {t('artist.strengthScoreLabel', 'Profile Strength Score')}
                  </span>
                  <h2 className="font-serif text-lg font-bold text-ink mt-0.5">
                    {completenessScore >= 90
                      ? t('artist.auditionReadyTitle', 'Audition Ready Portfolio')
                      : t('artist.strengthenVisibilityTitle', 'Strengthen Your Casting Visibility')}
                  </h2>
                  <p className="text-xs text-muted">{t('artist.strengthTip', 'Complete every item below to unlock 100% strength & better casting call matches.')}</p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <Button variant="secondary" size="sm" onClick={() => setMediaUploadOpen(true)}>
                  <Upload className="w-3.5 h-3.5 mr-1.5" />
                  {t('artist.uploadPhotoReelBtn', 'Upload Photo / Reel')}
                </Button>
              </div>
            </div>

            {checklist.length > 0 && (
              <div className="pt-3 border-t border-line grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs">
                {checklist.map((item) => (
                  <div
                    key={item.key}
                    className={`p-2.5 rounded-xl border flex items-start gap-2 ${
                      item.completed ? 'bg-emerald-50/50 border-emerald-200 text-emerald-900' : 'bg-surface border-line text-muted'
                    }`}
                  >
                    {item.completed ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0 mt-0.5" />
                    ) : (
                      <AlertCircle className="w-4 h-4 text-accent-text flex-shrink-0 mt-0.5" />
                    )}
                    <div>
                      <div className="font-semibold text-ink">{t(`artist.check_${item.key}_label`, item.label)}</div>
                      {!item.completed && <div className="text-[11px] text-muted mt-0.5">{t(`artist.check_${item.key}_tip`, item.tip)}</div>}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      })()}

      {/* Real Profile Analytics Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
        <div className="p-5 rounded-card bg-surface border border-line shadow-warm flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-accent/10 border border-accent/20 text-accent-text flex items-center justify-center">
            <Eye className="w-6 h-6" />
          </div>
          <div>
            <div className="font-serif tabular-nums text-2xl font-bold text-ink">{formatNumber(analytics.profile_views)}</div>
            <div className="text-xs text-muted">{t('artist.producerViewsCount', 'Producer Views ({{count}} search appearances)', { count: formatNumber(analytics.search_appearances) })}</div>
          </div>
        </div>

        <div className="p-5 rounded-card bg-surface border border-line shadow-warm flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-accent/10 border border-accent/20 text-accent-text flex items-center justify-center">
            <Bookmark className="w-6 h-6" />
          </div>
          <div>
            <div className="font-serif tabular-nums text-2xl font-bold text-ink">{formatNumber(analytics.shortlist_count)}</div>
            <div className="text-xs text-muted">{t('artist.shortlistedInProductions', 'Shortlisted in Productions')}</div>
          </div>
        </div>

        <div className="p-5 rounded-card bg-surface border border-line shadow-warm flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-accent/10 border border-accent/20 text-accent-text flex items-center justify-center">
            <Mail className="w-6 h-6" />
          </div>
          <div>
            <div className="font-serif tabular-nums text-2xl font-bold text-ink">{formatNumber(threads.length)}</div>
            <div className="text-xs text-muted">{t('artist.directProducerThreads', 'Direct Producer Threads')}</div>
          </div>
        </div>
      </div>

      {/* AI Skill-Gap Coach */}
      <SkillGapCoach />

      {/* Main Studio Feeds */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* Left Column: Recent Auditions / Inquiries Feed */}
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-surface border border-line rounded-card p-6 shadow-warm">
            <div className="flex items-center justify-between mb-6 pb-3 border-b border-line">
              <h2 className="font-serif text-xl font-bold text-ink flex items-center gap-2">
                <Clapperboard className="w-5 h-5 text-accent-text" />
                {t('artist.activeCastingInquiries', 'Active Casting Inquiries')}
              </h2>
              <Link to="/messages" className="text-xs font-semibold text-accent-text hover:underline">
                {t('artist.viewAllInMessages', 'View All in Messages →')}
              </Link>
            </div>

            <div className="space-y-4">
              {threads.length > 0 ? (
                threads.map((thread, idx) => (
                  <div key={idx} className="p-4 rounded-2xl bg-surface-2 border border-line hover:border-accent transition-all space-y-3">
                    <div className="flex items-start justify-between">
                      <div>
                        <span className="text-[11px] font-semibold text-accent-text uppercase tracking-wider">
                          {thread.contact_role === 'producer' ? t('artist.productionInquiryTag', 'Production Inquiry') : t('artist.directMessageTag', 'Direct Message')}
                        </span>
                        <h3 className="font-serif text-base font-semibold text-ink mt-0.5">
                          {thread.contact_name}
                        </h3>
                      </div>
                      {thread.unread_count > 0 ? (
                        <Badge variant="saffron" size="xs">{t('artist.newUnreadCount', '{{count}} New', { count: formatNumber(thread.unread_count) })}</Badge>
                      ) : (
                        <Badge variant="neutral" size="xs">{t('artist.activeThreadBadge', 'Active Thread')}</Badge>
                      )}
                    </div>
                    <p className="text-xs text-muted leading-relaxed bg-surface p-3 rounded-xl border border-line">
                      "{thread.last_message}"
                    </p>
                    <div className="flex items-center justify-between text-xs pt-1">
                      <span className="text-muted">
                        {formatDate(thread.last_message_at, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                      </span>
                      <Link to={`/messages?recipient=${thread.contact_id}`}>
                        <Button variant="primary" size="sm">{t('artist.replyInMessagesBtn', 'Reply in Messages')}</Button>
                      </Link>
                    </div>
                  </div>
                ))
              ) : (
                <div className="p-4 rounded-2xl bg-surface-2 border border-line hover:border-accent transition-all space-y-3">
                  <div className="flex items-start justify-between">
                    <div>
                      <span className="text-[11px] font-semibold text-accent-text uppercase tracking-wider">
                        {t('artist.sampleThreadTag', 'Feature Film • Pune')}
                      </span>
                      <h3 className="font-serif text-base font-semibold text-ink mt-0.5">
                        {t('artist.sampleThreadTitle', 'Sarangicha Sur (सारंगीचा सूर)')}
                      </h3>
                      <p className="text-xs text-muted">Aura Motion Pictures</p>
                    </div>
                    <Badge variant="saffron" size="xs">{translateLabel('Shortlisted')}</Badge>
                  </div>
                  <p className="text-xs text-muted leading-relaxed bg-surface p-3 rounded-xl border border-line">
                    "{t('artist.sampleThreadBody', "Namaskar, we loved your stage work in Wada Chirebandi at Bharat Natya Mandir. We have a lead role 'Anandi' and would like to share the scene breakdown.")}"
                  </p>
                  <div className="flex items-center justify-between text-xs pt-1">
                    <span className="text-muted">{t('artist.activeRoleAudition', 'Active Role Audition')}</span>
                    <Link to="/messages">
                      <Button variant="primary" size="sm">{t('artist.openConversationBtn', 'Open Conversation')}</Button>
                    </Link>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Experience Credits Section */}
          <div className="bg-surface border border-line rounded-card p-6 shadow-warm">
            <div className="flex items-center justify-between mb-4 pb-3 border-b border-line">
              <h2 className="font-serif text-xl font-bold text-ink">
                {t('artist.verifiedCreditsTitle', 'Verified Stage & Screen Credits')}
              </h2>
              <Button variant="ghost" size="sm" onClick={() => setProfileBuilderOpen(true)}>
                {t('artist.editCreditsBtn', '+ Edit Credits')}
              </Button>
            </div>

            <div className="space-y-3">
              {currentArtist.experiences && currentArtist.experiences.length > 0 ? (
                currentArtist.experiences.map((exp, idx) => (
                  <div key={idx} className="p-3.5 rounded-xl bg-surface-2 border border-line flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-lg bg-surface flex items-center justify-center text-accent-text border border-line">
                        {exp.type === 'theatre' ? <Film className="w-4 h-4" /> : <Clapperboard className="w-4 h-4" />}
                      </div>
                      <div>
                        <h4 className="text-sm font-semibold text-ink">{exp.title}</h4>
                        <p className="text-xs text-muted">{exp.role} • {exp.location}</p>
                      </div>
                    </div>
                    <Badge variant="neutral" size="xs">{exp.year}</Badge>
                  </div>
                ))
              ) : (
                <div className="p-6 text-center text-xs text-muted">
                  {t('artist.noCreditsDashboard', 'No credits added yet. Click "+ Edit Credits" to list your theatrical and screen work.')}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right Column: Profile Craft Details & Media Assets */}
        <div className="space-y-6">
          
          <div className="bg-surface border border-line rounded-card p-6 shadow-warm space-y-4">
            <h3 className="font-serif text-lg font-bold text-ink pb-2 border-b border-line">
              {t('artist.craftDetailsTitle', 'Craft Details')}
            </h3>

            <div>
              <span className="text-[11px] font-semibold text-muted uppercase tracking-wider block mb-2">
                {t('artist.languagesDialectsLabel', 'Languages & Dialects')}
              </span>
              <div className="flex flex-wrap gap-1.5">
                {currentArtist.languages?.map((langItem, i) => (
                  <Badge key={i} variant="saffron" size="xs">{translateLabel(langItem)}</Badge>
                ))}
              </div>
            </div>

            <div>
              <span className="text-[11px] font-semibold text-muted uppercase tracking-wider block mb-2">
                {t('artist.skillsFindMentorsLabel', 'Specialized Skills (Click to find mentors)')}
              </span>
              <div className="flex flex-wrap gap-1.5">
                {currentArtist.skills?.map((skill, i) => (
                  <Link
                    key={i}
                    to={`/learn?search=${encodeURIComponent(skill)}`}
                    className="inline-flex items-center gap-1 text-[11px] px-2.5 py-1 rounded-full bg-surface-2 border border-line hover:border-accent text-ink hover:text-accent-text font-medium transition-colors"
                    title={t('artist.findMentorsTooltip', 'Find mentors for {{skill}}', { skill })}
                  >
                    <GraduationCap className="w-3 h-3 text-accent-text" />
                    <span>{skill}</span>
                  </Link>
                ))}
              </div>
            </div>

            <div className="pt-2 border-t border-line space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs text-ink font-medium">{t('artist.publicAuditionReady', 'Public & Audition Ready')}</span>
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
              </div>
              <label className="flex items-center justify-between gap-2 text-xs text-muted cursor-pointer pt-1">
                <span>{t('artist.allowDossierExportLabel', 'Allow shortlisted PDF dossier export')}</span>
                <input
                  type="checkbox"
                  checked={currentArtist.allow_dossier_export !== false}
                  onChange={async (e) => {
                    const val = e.target.checked;
                    try {
                      const updated = await api.updateMyProfile({ allow_dossier_export: val });
                      setArtist(updated);
                      showToast(val ? t('artist.dossierEnabledToast', 'Included in producer shortlist dossiers') : t('artist.dossierDisabledToast', 'Opted out of producer dossier exports'), 'info');
                    } catch (err) {}
                  }}
                  className="rounded border-line text-accent focus:ring-accent"
                />
              </label>
            </div>
          </div>

          {/* Comprehensive Artist Media Manager */}
          <div className="bg-surface border border-line rounded-card p-6 shadow-warm space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-line">
              <div>
                <h3 className="font-serif text-lg font-bold text-ink">
                  {t('artist.mediaPortfolioTitle', 'Media Portfolio & Headshots')}
                </h3>
                <span className="text-xs text-muted">
                  {t('artist.mediaCountHint', '{{count}} photos • Reorder, select primary avatar, or remove', { count: formatNumber((currentArtist.media || []).filter(m => m.type === 'image' || !m.type).length) })}
                </span>
              </div>
              <Button variant="secondary" size="sm" onClick={() => setMediaUploadOpen(true)}>
                <Upload className="w-3.5 h-3.5 mr-1.5" />
                {t('artist.uploadNewBtn', '+ Upload New')}
              </Button>
            </div>

            {/* Gallery Images List */}
            {(() => {
              const imageItems = (currentArtist.media || []).filter(m => m.type === 'image' || !m.type);
              const otherMedia = (currentArtist.media || []).filter(m => m.type === 'video' || m.type === 'resume');

              return (
                <div className="space-y-4">
                  {imageItems.length > 0 ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      {imageItems.map((img, idx) => {
                        const isPrimary = currentArtist.avatar === img.url || (!currentArtist.avatar && idx === 0);

                        return (
                          <div
                            key={idx}
                            className={`relative rounded-2xl overflow-hidden border transition-all p-3 space-y-2.5 ${
                              isPrimary
                                ? 'bg-amber-500/5 border-accent shadow-sm'
                                : 'bg-surface-2 border-line hover:border-line/90'
                            }`}
                          >
                            {/* Card Image Frame (4:5 Ratio) */}
                            <div className="relative aspect-[4/5] w-full rounded-xl overflow-hidden bg-black/10 border border-line/60">
                              <ImageWithFallback
                                src={img.url}
                                alt={img.title || t('artist.portfolioPhotoAlt', 'Portfolio photo {{num}}', { num: formatNumber(idx + 1) })}
                                name={currentArtist.name}
                                aspect="4:5"
                                aspectClass="aspect-[4/5]"
                                sizes="(max-width: 640px) 100vw, 300px"
                                objectPosition="object-top"
                              />

                              {/* Primary Headshot Badge */}
                              {isPrimary && (
                                <div className="absolute top-2 left-2 z-10 pointer-events-none">
                                  <Badge variant="saffron" size="xs" className="shadow-md">
                                    <Star className="w-3 h-3 fill-current mr-1 text-amber-700" />
                                    {t('artist.primaryAvatarBadge', 'Primary Avatar')}
                                  </Badge>
                                </div>
                              )}
                            </div>

                            {/* Caption & Controls */}
                            <div className="space-y-2">
                              <div className="flex items-center justify-between gap-1">
                                <span className="text-xs font-semibold text-ink truncate flex-1" title={img.title}>
                                  {img.title || t('artist.photoFallbackTitle', 'Photo {{num}}', { num: formatNumber(idx + 1) })}
                                </span>
                                
                                {/* Reorder Buttons */}
                                <div className="flex items-center gap-1 flex-shrink-0">
                                  <button
                                    type="button"
                                    disabled={idx === 0}
                                    onClick={() => handleMoveMedia(idx, -1)}
                                    className="p-1 rounded-md border border-line bg-surface hover:bg-surface-2 text-muted hover:text-ink disabled:opacity-30 disabled:pointer-events-none cursor-pointer"
                                    title={t('artist.moveEarlierTooltip', 'Move earlier in gallery')}
                                    aria-label={t('artist.moveEarlierTooltip', 'Move earlier in gallery')}
                                  >
                                    <ChevronLeft className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    disabled={idx === imageItems.length - 1}
                                    onClick={() => handleMoveMedia(idx, 1)}
                                    className="p-1 rounded-md border border-line bg-surface hover:bg-surface-2 text-muted hover:text-ink disabled:opacity-30 disabled:pointer-events-none cursor-pointer"
                                    title={t('artist.moveLaterTooltip', 'Move later in gallery')}
                                    aria-label={t('artist.moveLaterTooltip', 'Move later in gallery')}
                                  >
                                    <ChevronRight className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </div>

                              {/* Action Buttons: Set as Profile Photo & Delete */}
                              <div className="flex items-center justify-between gap-2 pt-1 border-t border-line/50">
                                {!isPrimary ? (
                                  <button
                                    type="button"
                                    onClick={() => handleSetProfilePhoto(img.url)}
                                    className="text-[11px] font-medium text-accent-text hover:text-accent-hover flex items-center gap-1 cursor-pointer"
                                  >
                                    <Camera className="w-3 h-3" />
                                    <span>{t('artist.setAsProfilePhotoBtn', 'Set as Profile Photo')}</span>
                                  </button>
                                ) : (
                                  <span className="text-[11px] text-emerald-700 flex items-center gap-1 font-medium">
                                    <Check className="w-3 h-3" />
                                    <span>{t('artist.mainHeadshotLabel', 'Main Headshot')}</span>
                                  </span>
                                )}

                                <button
                                  type="button"
                                  onClick={() => {
                                    setMediaToDelete(img);
                                    setDeleteModalOpen(true);
                                  }}
                                  className="p-1 text-muted hover:text-red-600 transition-colors cursor-pointer"
                                  title={t('artist.deletePhotoTooltip', 'Delete photo from portfolio')}
                                  aria-label={t('artist.deletePhotoTooltip', 'Delete photo from portfolio')}
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="p-8 rounded-2xl bg-surface-2 text-center text-xs text-muted border border-dashed border-line">
                      {t('artist.noPhotosUploaded', 'No photos uploaded yet. Upload at least 3 photos to earn 100% profile completeness.')}
                    </div>
                  )}

                  {/* Video Reels & Documents Section */}
                  {otherMedia.length > 0 && (
                    <div className="pt-3 border-t border-line space-y-2">
                      <span className="text-xs font-semibold uppercase tracking-wider text-muted block">
                        {t('artist.reelsDocumentsHeader', 'Reels & Documents')}
                      </span>
                      {otherMedia.map((asset, oIdx) => (
                        <div key={oIdx} className="flex items-center justify-between p-2.5 rounded-xl bg-surface-2 border border-line">
                          <div className="flex items-center gap-2.5 truncate">
                            <div className="w-7 h-7 rounded-lg bg-accent/20 flex items-center justify-center text-accent-text flex-shrink-0">
                              {asset.type === 'video' ? <Play className="w-3.5 h-3.5 fill-current" /> : <FileText className="w-3.5 h-3.5" />}
                            </div>
                            <span className="text-xs font-medium text-ink truncate">{asset.title || asset.type}</span>
                          </div>
                          
                          <div className="flex items-center gap-2">
                            <a
                              href={asset.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-[11px] text-accent-text hover:underline"
                            >
                              {t('artist.openAssetLink', 'Open')}
                            </a>
                            <button
                              type="button"
                              onClick={() => {
                                setMediaToDelete(asset);
                                setDeleteModalOpen(true);
                              }}
                              className="p-1 text-muted hover:text-red-600 transition-colors cursor-pointer"
                              aria-label={t('common.delete', 'Delete')}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })()}
          </div>

        </div>

      </div>

      {/* Delete Confirmation Modal */}
      {deleteModalOpen && mediaToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink/60 backdrop-blur-sm">
          <div className="relative w-full max-w-sm bg-surface border border-line rounded-card shadow-warm-hover p-6 space-y-4">
            <h3 className="font-serif text-lg font-bold text-ink">
              {t('artist.removeMediaTitle', 'Remove Portfolio Media?')}
            </h3>
            <p className="text-xs text-muted leading-relaxed">
              {t('artist.removeMediaMsg', 'Are you sure you want to remove "{{title}}"? If this is your active profile photo, your avatar will automatically switch to your next available photo.', { title: mediaToDelete.title || t('artist.thisAsset', 'this asset') })}
            </p>
            <div className="flex justify-end gap-2.5 pt-2 border-t border-line">
              <Button variant="ghost" size="sm" onClick={() => setDeleteModalOpen(false)}>
                {t('common.cancel', 'Cancel')}
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="text-red-600 border-red-200 hover:bg-red-50 hover:border-red-400"
                onClick={confirmDeleteMedia}
              >
                {t('artist.deleteAssetBtn', 'Delete Asset')}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Multi-step Profile Builder Modal */}
      <ProfileBuilderModal
        isOpen={profileBuilderOpen}
        onClose={() => setProfileBuilderOpen(false)}
        initialData={currentArtist}
        onSaved={handleProfileSaved}
      />

      {/* Media Upload Modal */}
      <MediaUploadModal
        isOpen={mediaUploadOpen}
        onClose={() => setMediaUploadOpen(false)}
        onUploaded={handleMediaUploaded}
      />

      {/* Verified Badge Application Modal */}
      {verifyModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink/60 backdrop-blur-sm">
          <div className="w-full max-w-md bg-surface border border-line rounded-3xl shadow-warm-hover p-6 space-y-4">
            <h3 className="font-serif text-xl font-bold text-ink">{t('artist.verifyModalTitle', 'Apply for Verified Artist Badge')}</h3>
            <p className="text-xs text-muted">
              {t('artist.verifyModalSubtitle', 'Submit an IMDb / theatre program link or masked guild/ID proof. An admin will verify and approve your badge.')}
            </p>
            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-ink mb-1">{t('artist.proofTypeLabel', 'Proof Type')}</label>
                <select
                  value={verifyForm.id_proof_type}
                  onChange={(e) => setVerifyForm({ ...verifyForm, id_proof_type: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-surface-2 border border-line"
                >
                  <option value="IMDB/Credit Link">{t('artist.proofImdb', 'IMDB / Credit Link')}</option>
                  <option value="CINTAA/Guild Card">{t('artist.proofGuild', 'CINTAA / Guild Card')}</option>
                  <option value="Theatre Program">{t('artist.proofProgram', 'Theatre Program / Playbill')}</option>
                  <option value="Aadhaar/PAN Masked">{t('artist.proofId', 'Masked Government ID')}</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold text-ink mb-1">{t('artist.proofUrlLabel', 'Proof URL or Reference')}</label>
                <input
                  type="text"
                  value={verifyForm.proof_url}
                  onChange={(e) => setVerifyForm({ ...verifyForm, proof_url: e.target.value })}
                  placeholder={t('artist.proofUrlPlaceholder', 'https://imdb.com/name/... or credit reference')}
                  className="w-full px-3 py-2 rounded-xl bg-surface-2 border border-line"
                />
              </div>
              <div>
                <label className="block font-semibold text-ink mb-1">{t('artist.notesLabel', 'Notes')}</label>
                <textarea
                  rows={2}
                  value={verifyForm.notes}
                  onChange={(e) => setVerifyForm({ ...verifyForm, notes: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-surface-2 border border-line"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-line">
              <Button variant="ghost" size="sm" onClick={() => setVerifyModalOpen(false)}>{t('common.cancel', 'Cancel')}</Button>
              <Button
                variant="primary"
                size="sm"
                disabled={verifySubmitting}
                onClick={async () => {
                  if (!verifyForm.proof_url.trim()) {
                    showToast(t('artist.verifyUrlRequired', 'Please provide a proof link or reference.'), 'error');
                    return;
                  }
                  setVerifySubmitting(true);
                  try {
                    await api.submitVerification(verifyForm);
                    showToast(t('artist.verifySubmittedToast', 'Verification request submitted for admin review!'), 'success');
                    setVerifyModalOpen(false);
                    loadProfile();
                  } catch (err) {
                    showToast(err.message || t('artist.verifySubmitFailed', 'Submission failed.'), 'error');
                  } finally {
                    setVerifySubmitting(false);
                  }
                }}
              >
                {verifySubmitting ? t('common.submitting', 'Submitting...') : t('artist.submitApplicationBtn', 'Submit Application')}
              </Button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
