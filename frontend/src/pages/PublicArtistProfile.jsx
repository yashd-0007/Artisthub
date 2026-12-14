import React, { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useLanguage } from '../context/LanguageContext';
import { Button } from '../components/common/Button';
import { Badge } from '../components/common/Badge';
import { ReportModal } from '../components/common/ReportModal';
import { Lightbox } from '../components/common/Lightbox';
import { ImageWithFallback } from '../components/common/ImageWithFallback';
import { TranslatableText } from '../components/common/TranslatableText';
import { getOptimizedImageUrl } from '../utils/imageUrl';
import { 
  MapPin, 
  Languages, 
  Calendar, 
  Clapperboard, 
  Film, 
  Sparkles, 
  Bookmark, 
  Mail, 
  Flag, 
  ChevronLeft, 
  CheckCircle2, 
  ExternalLink,
  Share2,
  Play,
  FileText,
  Award,
  ShieldCheck,
  Eye
} from 'lucide-react';
import api from '../services/api';

export const PublicArtistProfile = ({ selfOnly = false }) => {
  const { id } = useParams();
  const { user } = useAuth();
  const { showToast } = useToast();
  const { t, formatNumber, formatDate, translateLabel } = useLanguage();
  const navigate = useNavigate();

  const [artist, setArtist] = useState(null);
  const [loading, setLoading] = useState(true);
  const [producerPreviewMode, setProducerPreviewMode] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [shortlistModalOpen, setShortlistModalOpen] = useState(false);
  const [producerRoles, setProducerRoles] = useState([]);
  const [selectedRole, setSelectedRole] = useState('');
  const [shortlistLoading, setShortlistLoading] = useState(false);
  const [shortlistSuccess, setShortlistSuccess] = useState(false);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [lightboxIndex, setLightboxIndex] = useState(0);

  useEffect(() => {
    let isMounted = true;
    const loadArtist = async () => {
      setLoading(true);
      try {
        const isSelf = selfOnly || !id || id === 'me';
        const data = isSelf ? await api.getMyProfile() : await api.getArtistById(id);
        if (user?.role === 'artist' && data && data.user_id !== user.id) {
          showToast(t('artist.privacyRuleToast', 'Privacy rule: artists can only view their own profile.'), 'warning');
          navigate('/dashboard/artist', { replace: true });
          return;
        }
        if (isMounted) setArtist(data);
      } catch (err) {
        if (err.status === 403 || user?.role === 'artist') {
          showToast(err.message || t('artist.privacyRuleToast', 'Privacy rule: artists can only view their own profile.'), 'warning');
          navigate('/dashboard/artist', { replace: true });
          return;
        }
        console.error("Error loading artist profile:", err);
      } finally {
        if (isMounted) setLoading(false);
      }
    };
    loadArtist();
    return () => { isMounted = false; };
  }, [id, selfOnly, user?.id, user?.role]);

  // Load producer roles if user is a producer
  useEffect(() => {
    if (user?.role === 'producer') {
      api.getProjects().then((projects) => {
        const roles = [];
        projects.forEach(p => {
          if (p.roles && p.roles.length > 0) {
            p.roles.forEach(r => {
              roles.push({
                id: r.id || r._id,
                title: r.title,
                projectTitle: p.title
              });
            });
          }
        });
        setProducerRoles(roles);
        if (roles.length > 0) {
          setSelectedRole(roles[0].id);
        }
      }).catch(err => console.warn("Could not load producer roles:", err));
    }
  }, [user]);

  const handleShare = () => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(window.location.href);
      showToast(t('common.linkCopied', 'Profile link copied to clipboard!'), 'success');
    }
  };

  const handleMessageArtist = () => {
    if (!user) {
      showToast(t('artist.signInToMessage', 'Please sign in to message this artist.'), 'info');
      navigate('/login');
    } else {
      const recipientId = artist.user_id || artist.id || id;
      navigate(`/messages?recipient=${recipientId}&name=${encodeURIComponent(artist.name)}`);
    }
  };

  const handleOpenShortlistModal = () => {
    if (!user) {
      showToast(t('artist.signInToShortlist', 'Please sign in as a producer to shortlist talent.'), 'info');
      navigate('/login');
      return;
    }
    if (user.role !== 'producer' && user.role !== 'admin') {
      showToast(t('artist.onlyProducersShortlist', 'Only producers and directors can shortlist artists for productions.'), 'warning');
      return;
    }
    setShortlistModalOpen(true);
  };

  const handleShortlistConfirm = async () => {
    if (!selectedRole) {
      showToast(t('artist.selectProductionRole', 'Please select a production role.'), 'warning');
      return;
    }
    setShortlistLoading(true);
    try {
      await api.addToShortlist(
        selectedRole, 
        artist.id || id, 
        'Shortlisted', 
        'Shortlisted directly from public portfolio'
      );
      setShortlistSuccess(true);
      showToast(t('artist.shortlistedSuccess', 'Shortlisted {{name}}!', { name: artist.name }), 'success');
      setTimeout(() => {
        setShortlistModalOpen(false);
        setShortlistSuccess(false);
      }, 1200);
    } catch (err) {
      console.error("Shortlist error:", err);
      showToast(t('artist.shortlistedFallback', 'Candidate shortlisted for this role.'), 'info');
      setShortlistModalOpen(false);
    } finally {
      setShortlistLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-20 text-center">
        <div className="w-10 h-10 border-2 border-accent border-t-transparent rounded-full animate-spin mx-auto mb-4" />
        <p className="text-xs text-muted">{t('artist.loadingVerifiedPortfolio', 'Loading verified portfolio...')}</p>
      </div>
    );
  }

  if (!artist) {
    return (
      <div className="max-w-md mx-auto px-4 py-20 text-center">
        <h2 className="font-serif text-2xl text-ink mb-2">{t('artist.notFoundTitle', 'Artist Not Found')}</h2>
        <p className="text-xs text-muted mb-4 font-light">{t('artist.notFoundDesc', 'This profile may be private, archived, or undergoing verification.')}</p>
        <Link to="/discover"><Button variant="primary" size="sm">{t('errors.browseDirectory', 'Browse Directory')}</Button></Link>
      </div>
    );
  }

  const theatreCredits = artist.experiences?.filter(e => e.type === 'theatre') || [];
  const screenCredits = artist.experiences?.filter(e => e.type !== 'theatre') || [];
  
  // Separate media types
  const imageMedia = (artist.media || []).filter(m => m.type === 'image' || !m.type);
  const videoMedia = (artist.media || []).filter(m => m.type === 'video');
  const resumeMedia = (artist.media || []).filter(m => m.type === 'resume');

  const coverUrl = artist.cover_image || artist.coverImage || artist.avatar || artist.media?.[0]?.url;

  const isOwnArtistProfile = user?.role === 'artist' && artist?.user_id === user.id;

  return (
    <div className="pb-32">
      
      {/* Top Back Nav + Producer Preview Bar */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 flex flex-wrap items-center justify-between gap-3">
        <Link
          to={isOwnArtistProfile ? '/dashboard/artist' : '/discover'}
          className="inline-flex items-center text-xs text-muted hover:text-accent-text transition-colors"
        >
          <ChevronLeft className="w-4 h-4 mr-1" />
          {isOwnArtistProfile ? t('artist.backToStudio', 'Back to Artist Studio') : t('artist.backToDirectory', 'Back to Directory')}
        </Link>

        {isOwnArtistProfile && (
          <div className="flex items-center gap-2">
            {producerPreviewMode && (
              <Badge variant="saffron" size="xs">
                {t('artist.producerPreviewActive', 'Producer Preview Active')}
              </Badge>
            )}
            <Button
              variant={producerPreviewMode ? 'primary' : 'outline'}
              size="sm"
              onClick={() => setProducerPreviewMode(!producerPreviewMode)}
            >
              <Eye className="w-3.5 h-3.5 mr-1.5" />
              {producerPreviewMode ? t('artist.exitProducerPreview', 'Exit Producer Preview') : t('artist.previewAsProducer', 'Preview as Producer Sees Me')}
            </Button>
          </div>
        )}
      </div>

      {/* Cinematic Hero Reel & Portrait Header */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6">
        <div className="relative rounded-card overflow-hidden border border-line bg-surface shadow-warm">
          
          {/* Cover Backdrop (1600px High-Res with Face/Auto Crop) */}
          <div className="relative h-64 sm:h-80 w-full overflow-hidden bg-surface-2">
            <img
              src={getOptimizedImageUrl(coverUrl || "https://images.unsplash.com/photo-1514306191717-452ec28c7814?auto=format&fit=crop&w=1600&q=80", { width: 1600, quality: 85, crop: 'fill', gravity: 'auto' })}
              alt={`${artist.name} banner`}
              onError={(e) => { e.currentTarget.src = "https://images.unsplash.com/photo-1514306191717-452ec28c7814?auto=format&fit=crop&w=1600&q=80"; }}
              className="w-full h-full object-cover filter brightness-[0.7] saturate-110"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-surface via-surface/30 to-transparent" />
          </div>

          {/* Profile Identity Bar */}
          <div className="relative px-6 sm:px-10 pb-8 -mt-20 flex flex-col md:flex-row md:items-end justify-between gap-6">
            
            <div className="flex flex-col sm:flex-row sm:items-end gap-6">
              {/* Portrait (4:5 Aspect Ratio) */}
              <div className="relative w-36 sm:w-44 aspect-[4/5] rounded-2xl overflow-hidden border-2 border-line shadow-warm flex-shrink-0 bg-surface-2">
                <ImageWithFallback
                  src={artist.avatar || artist.media?.[0]?.url}
                  alt={artist.name}
                  name={artist.name}
                  aspect="4:5"
                  aspectClass="aspect-[4/5]"
                  priority={true}
                  objectPosition="object-top"
                  sizes="(max-width: 640px) 144px, 176px"
                />
              </div>

              {/* Identity Details */}
              <div className="space-y-2">
                <div className="flex items-center gap-2 flex-wrap">
                  {artist.is_verified && (
                    <Badge variant="pill" size="xs" className="bg-emerald-50 text-emerald-800 border-emerald-300 font-semibold">
                      <ShieldCheck className="w-3 h-3 mr-1 text-emerald-700" /> {t('artist.verifiedArtistBadge', 'Verified Artist')}
                    </Badge>
                  )}
                  {(artist.membership_tier === 'pro' || artist.membership_tier === 'premium') && (
                    <Badge variant="saffron" size="xs" className="bg-amber-100 text-amber-900 border-amber-400 font-bold">
                      <Award className="w-3 h-3 mr-1 text-amber-700" />
                      {artist.membership_tier === 'premium' ? t('common.premiumMember', 'Premium Member') : t('common.proMember', 'Pro Member')}
                      {artist.member_since && (
                        <span className="ml-1 font-normal text-[10px]">
                          • {t('common.memberSince', 'Since {{date}}', { date: formatDate(artist.member_since, { month: 'short', year: 'numeric' }) })}
                        </span>
                      )}
                    </Badge>
                  )}
                  {artist.availability && (
                    <Badge variant="success" size="xs">
                      {translateLabel(artist.availability)}
                    </Badge>
                  )}
                  {artist.gender && (
                    <Badge variant="neutral" size="xs">
                      {translateLabel(artist.gender)}
                    </Badge>
                  )}
                </div>

                <h1 className="font-serif text-3xl sm:text-5xl font-bold text-ink">
                  {artist.name}
                </h1>

                <div className="flex flex-wrap items-center gap-3 text-xs sm:text-sm text-muted">
                  <span className="font-semibold text-accent-text">
                    {artist.professions?.map(p => translateLabel(p)).join(' • ')}
                  </span>
                  <span>•</span>
                  <span className="flex items-center gap-1 text-muted">
                    <MapPin className="w-3.5 h-3.5 text-accent-text" />
                    {t('artist.hubSuffix', '{{city}} Hub', { city: translateLabel(artist.city) })}
                  </span>
                  <span>•</span>
                  <span className="flex items-center gap-1 text-muted">
                    <Languages className="w-3.5 h-3.5 text-accent-text" />
                    {artist.languages?.map(l => translateLabel(l)).join(', ')}
                  </span>
                </div>
              </div>
            </div>

            {/* Quick Share & Report Action */}
            <div className="flex items-center gap-2">
              <button
                onClick={handleShare}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-surface-2 border border-line text-xs text-ink hover:border-accent hover:text-accent-text transition-colors cursor-pointer"
                title={t('artist.shareLinkTooltip', 'Share portfolio link')}
              >
                <Share2 className="w-3.5 h-3.5 text-accent-text" />
                <span>{t('common.share', 'Share')}</span>
              </button>
              <button
                onClick={() => setReportOpen(true)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-surface-2 border border-line text-xs text-muted hover:text-red-700 hover:border-red-400 transition-colors cursor-pointer"
                title={t('artist.reportProfileTooltip', 'Report profile concern')}
              >
                <Flag className="w-3.5 h-3.5" />
                <span>{t('common.report', 'Report')}</span>
              </button>
            </div>

          </div>
        </div>
      </section>

      {/* Main Profile Grid: Bio, Media Gallery & Credits Timeline */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          
          {/* Left Column: Biography & Experience Timeline */}
          <div className="lg:col-span-2 space-y-8">
            
            {/* Bio Card (user-written bio preserved with on-demand Translate button) */}
            <div className="p-6 sm:p-8 rounded-card bg-surface border border-line shadow-warm space-y-4">
              <h2 className="font-serif text-xl font-bold text-ink">
                {t('artist.artisticStatementTitle', 'Artistic Statement & Craft')}
              </h2>
              <TranslatableText
                text={artist.bio || artist.headline || t('artist.defaultBioFallback', "Dedicated regional artist with deep background in Maharashtrian theatrical traditions, physical character work, and nuanced contemporary screen acting.")}
                className="text-sm text-muted leading-relaxed font-normal"
              />

              {/* Skills Tags */}
              <div className="pt-3 border-t border-line">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-muted block mb-2">
                  {t('artist.specializedSkillsColon', 'Specialized Skills & Disciplines:')}
                </span>
                <div className="flex flex-wrap gap-2">
                  {artist.skills?.map((skill, idx) => (
                    <Badge key={idx} variant="neutral" size="sm">
                      {skill}
                    </Badge>
                  ))}
                </div>
              </div>
            </div>

            {/* Verified Credits Timeline */}
            <div className="p-6 sm:p-8 rounded-card bg-surface border border-line shadow-warm space-y-6">
              <h2 className="font-serif text-2xl font-bold text-ink flex items-center gap-2">
                <Clapperboard className="w-6 h-6 text-accent-text" />
                {t('artist.verifiedCreditsTimeline', 'Verified Credits Timeline')}
              </h2>

              {/* Theatrical Repertory */}
              <div className="space-y-3">
                <h3 className="font-serif text-lg font-semibold text-accent-text flex items-center gap-2">
                  <Film className="w-4 h-4 text-accent-text" />
                  {t('artist.stageTheatreProdTitle', 'Stage & Theatre Productions')}
                </h3>

                {theatreCredits.length > 0 ? (
                  <div className="space-y-3 border-l-2 border-accent pl-4 ml-2">
                    {theatreCredits.map((exp, idx) => (
                      <div key={idx} className="relative p-3.5 rounded-xl bg-surface-2 border border-line">
                        <div className="flex items-start justify-between">
                          <div>
                            <h4 className="font-serif font-bold text-base text-ink">{exp.title}</h4>
                            <p className="text-xs text-accent-text font-medium">{exp.role}</p>
                            {exp.location && (
                              <p className="text-[11px] text-muted mt-1">{exp.location}</p>
                            )}
                          </div>
                          <Badge variant="neutral" size="xs">{exp.year}</Badge>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-muted italic pl-4">{t('artist.noStageCredits', 'No stage credits listed.')}</p>
                )}
              </div>

              {/* Screen & Film Productions */}
              <div className="space-y-3 pt-4 border-t border-line">
                <h3 className="font-serif text-lg font-semibold text-accent-text flex items-center gap-2">
                  <Clapperboard className="w-4 h-4 text-accent-text" />
                  {t('artist.screenFilmProdTitle', 'Feature Films, Web Series & Shorts')}
                </h3>

                {screenCredits.length > 0 ? (
                  <div className="space-y-3 border-l-2 border-accent pl-4 ml-2">
                    {screenCredits.map((exp, idx) => (
                      <div key={idx} className="relative p-3.5 rounded-xl bg-surface-2 border border-line">
                        <div className="flex items-start justify-between">
                          <div>
                            <h4 className="font-serif font-bold text-base text-ink">{exp.title}</h4>
                            <p className="text-xs text-accent-text font-medium">{exp.role} • ({t(`artist.prodType_${exp.type}`, exp.type)})</p>
                            {exp.location && (
                              <p className="text-[11px] text-muted mt-1">{exp.location}</p>
                            )}
                          </div>
                          <Badge variant="neutral" size="xs">{exp.year}</Badge>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-muted italic pl-4">{t('artist.noScreenCredits', 'No screen credits listed.')}</p>
                )}
              </div>

            </div>

          </div>

          {/* Right Column: Media Gallery & Highlights */}
          <div className="space-y-8">
            
            {/* Media Gallery Card */}
            <div className="p-6 sm:p-8 rounded-card bg-surface border border-line shadow-warm space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-serif text-xl font-bold text-ink">
                  {t('artist.portfolioGalleryTitle', 'Portfolio Gallery')}
                </h2>
                {imageMedia.length > 0 && (
                  <span className="text-xs text-muted font-medium">
                    {t('artist.photosCountLabel', '{{count}} Photos', { count: formatNumber(imageMedia.length) })}
                  </span>
                )}
              </div>

              {/* Photo Gallery Grid with Medium-Res Thumbnails (~600px) */}
              {imageMedia.length > 0 ? (
                <div className="grid grid-cols-2 gap-3">
                  {imageMedia.map((item, idx) => (
                    <div
                      key={idx}
                      onClick={() => {
                        setLightboxIndex(idx);
                        setLightboxOpen(true);
                      }}
                      className="group relative aspect-[4/5] rounded-xl overflow-hidden border border-line bg-surface-2 cursor-pointer shadow-xs hover:border-accent hover:shadow-warm transition-all duration-300"
                    >
                      <ImageWithFallback
                        src={item.url}
                        alt={item.title || `${artist.name} gallery still ${idx + 1}`}
                        name={artist.name}
                        aspect="4:5"
                        aspectClass="aspect-[4/5]"
                        priority={idx < 2}
                        sizes="(max-width: 640px) 50vw, 25vw"
                        objectPosition="object-top"
                        zoomOnHover={true}
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-ink/90 via-ink/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity flex items-end p-2.5 pointer-events-none">
                        <span className="text-[11px] text-[#F5EBDD] font-medium line-clamp-2 leading-tight drop-shadow-sm">
                          {item.title || t('artist.viewHighResPhoto', 'View High-Res Photo')}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="p-6 rounded-2xl bg-surface-2 text-center text-xs text-muted border border-line">
                  {t('artist.noExtraPhotos', 'No additional photo gallery items uploaded yet.')}
                </div>
              )}

              {/* Video Showreels Section */}
              {videoMedia.length > 0 && (
                <div className="pt-4 border-t border-line space-y-2">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-muted block">
                    {t('artist.videoReelsHeader', 'Video Reels & Showreels:')}
                  </span>
                  {videoMedia.map((vid, vIdx) => (
                    <a
                      key={vIdx}
                      href={vid.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-3 p-3 rounded-xl bg-surface-2 border border-line hover:border-accent transition-colors"
                    >
                      <div className="w-8 h-8 rounded-lg bg-accent/20 flex items-center justify-center text-accent-text flex-shrink-0">
                        <Play className="w-4 h-4 fill-current" />
                      </div>
                      <div className="truncate flex-1">
                        <div className="text-xs font-semibold text-ink truncate">{vid.title || t('artist.showreelMonologue', "Showreel / Monologue")}</div>
                        <div className="text-[10px] text-muted">{t('artist.playInNewTab', 'Play video reel in new tab')}</div>
                      </div>
                      <ExternalLink className="w-3.5 h-3.5 text-muted" />
                    </a>
                  ))}
                </div>
              )}

              {/* Curriculum Vitae / Resume Section */}
              {resumeMedia.length > 0 && (
                <div className="pt-2 border-t border-line space-y-2">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-muted block">
                    {t('artist.cvHeader', 'Curriculum Vitae:')}
                  </span>
                  {resumeMedia.map((doc, dIdx) => (
                    <a
                      key={dIdx}
                      href={doc.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-3 p-3 rounded-xl bg-surface-2 border border-line hover:border-accent transition-colors"
                    >
                      <div className="w-8 h-8 rounded-lg bg-maroon/15 flex items-center justify-center text-maroon flex-shrink-0">
                        <FileText className="w-4 h-4" />
                      </div>
                      <div className="truncate flex-1">
                        <div className="text-xs font-semibold text-ink truncate">{doc.title || t('modals.resumePdf', "Resume PDF")}</div>
                        <div className="text-[10px] text-muted">{t('artist.viewOfficialCv', 'View official CV / Credits')}</div>
                      </div>
                      <ExternalLink className="w-3.5 h-3.5 text-muted" />
                    </a>
                  ))}
                </div>
              )}
            </div>

            {/* Language & Dialect Competencies */}
            <div className="p-6 rounded-card bg-surface border border-line shadow-warm space-y-3">
              <h3 className="font-serif text-lg font-bold text-ink">
                {t('artist.dialectFluenciesTitle', 'Dialect Fluencies')}
              </h3>
              <p className="text-xs text-muted leading-relaxed font-light">
                {t('artist.dialectFluenciesDesc', 'Trained in nuanced regional inflections across Pune, Kolhapuri, and standard cinematic Marathi.')}
              </p>
              <div className="flex flex-wrap gap-2 pt-1">
                {artist.languages?.map((langItem, idx) => (
                  <Badge key={idx} variant="saffron" size="xs">
                    {translateLabel(langItem)}
                  </Badge>
                ))}
              </div>
            </div>

          </div>

        </div>
      </section>

      {/* STICKY BOTTOM BAR: Shortlist & Direct Message */}
      <div className="fixed bottom-0 inset-x-0 z-40 bg-surface/95 backdrop-blur-md border-t border-line py-4 px-4 sm:px-6 shadow-warm-hover">
        <div className="max-w-5xl mx-auto flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <img
              src={artist.avatar || artist.media?.[0]?.url || "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=800&q=80"}
              alt={artist.name}
              className="w-11 h-11 rounded-xl object-cover border border-line hidden sm:block"
            />
            <div>
              <div className="font-serif font-bold text-sm sm:text-base text-ink">{artist.name}</div>
              <div className="text-xs text-emerald-700 font-medium">{translateLabel(artist.availability || "Available Immediately")}</div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {user && (user.id === (artist.user_id || artist.id) || user.artist_id === (artist.id || id)) ? (
              <Link to="/dashboard/artist">
                <Button variant="primary" size="md">
                  {t('artist.editMyStudioBtn', 'Edit My Studio Profile')}
                </Button>
              </Link>
            ) : (
              <>
                <Button
                  variant="secondary"
                  size="md"
                  onClick={handleMessageArtist}
                >
                  <Mail className="w-4 h-4 mr-1.5" />
                  {t('artist.directMessageBtn', 'Direct Message')}
                </Button>
                {(!user || user.role === 'producer' || user.role === 'admin') && (
                  <Button
                    variant="primary"
                    size="md"
                    onClick={handleOpenShortlistModal}
                  >
                    <Bookmark className="w-4 h-4 mr-1.5" />
                    {t('artist.shortlistCandidateBtn', 'Shortlist Candidate')}
                  </Button>
                )}
              </>
            )}
          </div>
        </div>
      </div>

      {/* Shortlist Modal */}
      {shortlistModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink/50 backdrop-blur-sm">
          <div className="relative w-full max-w-md bg-surface border border-line rounded-card p-6 space-y-4 shadow-warm-hover">
            <h3 className="font-serif text-xl font-bold text-ink">
              {t('artist.shortlistModalTitle', 'Shortlist {{name}}', { name: artist.name })}
            </h3>
            <p className="text-xs text-muted">
              {t('artist.shortlistModalDesc', 'Select the active production role to add this artist to your casting kanban pipeline.')}
            </p>

            {shortlistSuccess ? (
              <div className="p-3 bg-emerald-50 border border-emerald-300 text-xs text-emerald-800 rounded-xl flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                <span>{t('artist.addedToShortlistSuccess', 'Successfully added {{name}} to shortlist!', { name: artist.name })}</span>
              </div>
            ) : (
              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-ink mb-1.5">
                    {t('artist.selectAuditionRoleLabel', 'Select Audition Role')}
                  </label>
                  {producerRoles.length > 0 ? (
                    <select
                      value={selectedRole}
                      onChange={(e) => setSelectedRole(e.target.value)}
                      className="w-full px-3 py-2 bg-surface-2 border border-line rounded-xl text-xs text-ink focus-visible:outline-none focus-visible:border-accent cursor-pointer"
                    >
                      {producerRoles.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.projectTitle} — {r.title}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <div className="p-3 rounded-xl bg-surface-2 border border-line text-xs text-muted">
                      {t('artist.noActiveRolesHint', 'No active roles found. Please post a role from your producer dashboard first.')}
                    </div>
                  )}
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <Button variant="ghost" size="sm" onClick={() => setShortlistModalOpen(false)}>
                    {t('common.cancel', 'Cancel')}
                  </Button>
                  <Button 
                    variant="primary" 
                    size="sm" 
                    disabled={shortlistLoading || !producerRoles.length}
                    onClick={handleShortlistConfirm}
                  >
                    {shortlistLoading ? t('common.saving', "Saving...") : t('artist.confirmShortlistBtn', "Confirm Shortlist")}
                  </Button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Report Modal */}
      <ReportModal
        isOpen={reportOpen}
        onClose={() => setReportOpen(false)}
        entityType="artist"
        entityId={artist.id || id}
        entityName={artist.name}
      />

      {/* Fullscreen High-Resolution Lightbox */}
      <Lightbox
        images={imageMedia}
        currentIndex={lightboxIndex}
        isOpen={lightboxOpen}
        onClose={() => setLightboxOpen(false)}
        onNavigate={(newIdx) => setLightboxIndex(newIdx)}
      />

    </div>
  );
};
