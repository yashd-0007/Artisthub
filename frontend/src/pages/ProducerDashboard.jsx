import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { Button } from '../components/common/Button';
import { Badge } from '../components/common/Badge';
import {
  FolderPlus,
  Users,
  Search,
  Clapperboard,
  MapPin,
  Calendar,
  Sparkles,
  ChevronRight,
  SlidersHorizontal,
  BookmarkCheck,
  CheckCircle2,
  Clock,
  Layers
} from 'lucide-react';
import api from '../services/api';
import { ProductionOpsSuite } from '../components/producer/ProductionOpsSuite';

export const ProducerDashboard = () => {
  const { user } = useAuth();
  const { t, formatNumber, translateLabel } = useLanguage();
  const navigate = useNavigate();

  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedProject, setSelectedProject] = useState(null);

  useEffect(() => {
    let isMounted = true;
    const fetchProjects = async () => {
      setLoading(true);
      try {
        const data = await api.getProjects();
        if (isMounted && data) {
          setProjects(data);
          if (data.length > 0) {
            setSelectedProject(data[0]);
          }
        }
      } catch (err) {
        console.warn("Could not load producer projects:", err);
      } finally {
        if (isMounted) setLoading(false);
      }
    };
    fetchProjects();
    return () => { isMounted = false; };
  }, []);

  // Compute live metrics
  const totalRoles = projects.reduce((acc, p) => acc + (p.roles ? p.roles.length : 0), 0);
  const totalShortlisted = projects.reduce((acc, p) => {
    return acc + (p.roles ? p.roles.reduce((rAcc, r) => rAcc + (r.shortlisted_count || r.shortlistedCount || 0), 0) : 0);
  }, 0);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">

      {/* Header Banner */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-6 sm:p-8 rounded-card bg-surface border border-line shadow-warm">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-accent/10 border border-accent/20 text-xs font-semibold text-accent-text mb-2">
            <Clapperboard className="w-3.5 h-3.5" />
            <span>{t('producer.dashboardKicker', 'Producer Casting Suite')}</span>
          </div>
          <h1 className="font-serif text-2xl sm:text-4xl font-bold text-ink">
            {user?.name || t('producer.defaultTitle', "Aura Motion Pictures & Troupes")}
          </h1>
          <p className="text-xs sm:text-sm text-muted mt-1">
            {t('producer.centeredInSubtitle', 'Centred in {{city}} & Maharashtra • Managing active regional feature & theatre auditions', { city: translateLabel(user?.city || 'Pune') })}
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Button variant="secondary" size="md" onClick={() => navigate('/discover')}>
            <Search className="w-4 h-4 mr-2" />
            {t('nav.browseTalent', 'Browse Talent')}
          </Button>
          <Button variant="primary" size="md" onClick={() => navigate('/projects')}>
            <FolderPlus className="w-4 h-4 mr-2" />
            {t('producer.postNewRoleBtn', 'Post New Role')}
          </Button>
        </div>
      </div>

      {/* Production Management & Tracking Suite */}
      <ProductionOpsSuite />

      {/* Metrics Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
        <div className="p-5 rounded-card bg-surface border border-line shadow-warm">
          <div className="text-xs text-muted mb-1">{t('producer.metricActiveProductions', 'Active Productions')}</div>
          <div className="font-serif tabular-nums text-3xl font-bold text-ink">{formatNumber(projects.length)}</div>
          <div className="text-[11px] text-accent-text font-medium mt-1">{t('producer.metricInCasting', 'In casting & development')}</div>
        </div>

        <div className="p-5 rounded-card bg-surface border border-line shadow-warm">
          <div className="text-xs text-muted mb-1">{t('producer.metricRolesOpen', 'Roles Open for Audition')}</div>
          <div className="font-serif tabular-nums text-3xl font-bold text-ink">{formatNumber(totalRoles || 5)}</div>
          <div className="text-[11px] text-emerald-700 font-medium mt-1">{t('producer.metricAcceptingSubs', 'Accepting submissions')}</div>
        </div>

        <div className="p-5 rounded-card bg-surface border border-line shadow-warm">
          <div className="text-xs text-muted mb-1">{t('producer.metricShortlisted', 'Shortlisted Artists')}</div>
          <div className="font-serif tabular-nums text-3xl font-bold text-accent-text">{formatNumber(totalShortlisted || 7)}</div>
          <div className="text-[11px] text-muted mt-1">{t('producer.metricAcrossRoles', 'Across all active roles')}</div>
        </div>

        <div className="p-5 rounded-card bg-surface border border-line shadow-warm">
          <div className="text-xs text-muted mb-1">{t('producer.metricActiveHubs', 'Active Regional Hubs')}</div>
          <div className="font-serif tabular-nums text-3xl font-bold text-ink">{formatNumber(4)}</div>
          <div className="text-[11px] text-muted mt-1">{t('home.statHubsList', 'Pune, Mumbai, Kolhapur, Nashik')}</div>
        </div>
      </div>

      {/* Active Productions & Casting Pipelines */}
      <div className="space-y-6">
        <div className="flex items-center justify-between pb-2 border-b border-line">
          <div>
            <h2 className="font-serif text-2xl font-bold text-ink">
              {t('producer.activeProjectsHeader', 'Active Projects & Audition Calls')}
            </h2>
            <p className="text-xs text-muted">
              {t('producer.activeProjectsSub', 'Select a project to inspect role specifications and shortlisted candidates in the Kanban pipeline.')}
            </p>
          </div>
          <Link to="/projects">
            <Button variant="ghost" size="sm">
              {t('producer.manageAllProjectsLink', 'Manage All Projects →')}
            </Button>
          </Link>
        </div>

        {loading ? (
          <div className="p-12 text-center">
            <div className="w-8 h-8 border-2 border-accent border-t-transparent rounded-full animate-spin mx-auto mb-3" />
            <p className="text-xs text-muted">{t('producer.loadingProjects', 'Loading your production portfolio...')}</p>
          </div>
        ) : projects.length > 0 ? (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {projects.map((proj) => {
              const projId = proj.id || proj._id;
              const isSelected = selectedProject && (selectedProject.id || selectedProject._id) === projId;
              return (
                <div
                  key={projId}
                  onClick={() => setSelectedProject(proj)}
                  className={`p-6 rounded-card bg-surface border transition-all cursor-pointer shadow-warm ${isSelected
                    ? 'border-accent ring-1 ring-accent/50'
                    : 'border-line hover:border-accent/40'
                    }`}
                >
                  <div className="flex items-start justify-between mb-3">
                    <div>
                      <Badge variant="saffron" size="xs" className="mb-1.5">
                        {proj.type}
                      </Badge>
                      <h3 className="font-serif text-xl font-bold text-ink">
                        {proj.title}
                      </h3>
                      <div className="flex items-center gap-2 text-xs text-muted mt-1">
                        <MapPin className="w-3.5 h-3.5 text-accent-text" />
                        <span>{translateLabel(proj.location || "Maharashtra")}</span>
                      </div>
                    </div>
                    <Badge variant="success" size="xs">
                      {proj.status ? translateLabel(proj.status) : t('producer.activeCastingStatus', 'Active Casting')}
                    </Badge>
                  </div>

                  <p className="text-xs text-muted line-clamp-2 leading-relaxed mb-4 font-light">
                    {proj.description}
                  </p>

                  <div className="pt-4 border-t border-line space-y-2">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-muted block">
                      {t('producer.rolesAndPipelines', 'Roles & Pipelines:')}
                    </span>
                    {proj.roles && proj.roles.length > 0 ? (
                      proj.roles.map((r) => {
                        const rId = r.id || r._id;
                        return (
                          <Link
                            key={rId}
                            to={`/projects/${projId}/roles/${rId}`}
                            onClick={(e) => e.stopPropagation()}
                            className="p-2.5 rounded-xl bg-surface-2 border border-line flex items-center justify-between text-xs hover:border-accent transition-colors block"
                          >
                            <div>
                              <strong className="text-ink">{r.title}</strong>
                              <p className="text-[11px] text-muted line-clamp-1">{r.requirement_text || r.requirement}</p>
                            </div>
                            <div className="flex items-center gap-2">
                              <Badge variant="neutral" size="xs">
                                {t('producer.shortlistedCountBadge', '{{count}} Shortlisted', { count: formatNumber(r.shortlisted_count || r.shortlistedCount || 1) })}
                              </Badge>
                              <ChevronRight className="w-3.5 h-3.5 text-muted" />
                            </div>
                          </Link>
                        );
                      })
                    ) : (
                      <p className="text-xs text-muted italic">{t('producer.noRolesAddedYet', 'No casting roles added yet.')}</p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="p-12 text-center rounded-card bg-surface border border-line shadow-sm">
            <Clapperboard className="w-10 h-10 text-muted mx-auto mb-3 opacity-60" />
            <h3 className="font-serif text-xl text-ink font-semibold mb-2">{t('producer.noProjectsTitle', 'No active productions found')}</h3>
            <p className="text-xs text-muted mb-4 font-light max-w-sm mx-auto">
              {t('producer.noProjectsDesc', 'Create your first film, web series, or theatre project to begin casting regional talent.')}
            </p>
            <Button variant="primary" size="sm" onClick={() => navigate('/projects')}>
              <FolderPlus className="w-4 h-4 mr-1.5" /> {t('producer.postFirstProjectBtn', 'Post First Project')}
            </Button>
          </div>
        )}
      </div>

      {/* Selected Project Role Kanban Teaser */}
      {selectedProject && (
        <div className="bg-surface border border-line rounded-card p-6 sm:p-8 shadow-warm space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-line">
            <div>
              <span className="text-xs uppercase tracking-widest text-accent-text font-semibold">
                {t('producer.pipelineOverviewKicker', 'Casting Pipeline Overview')}
              </span>
              <h3 className="font-serif text-2xl font-bold text-ink">
                {selectedProject.title}
              </h3>
            </div>
            {selectedProject.roles && selectedProject.roles.length > 0 && (
              <Link to={`/projects/${selectedProject.id || selectedProject._id}/roles/${selectedProject.roles[0].id || selectedProject.roles[0]._id}`}>
                <Button variant="primary" size="sm">
                  {t('producer.openKanbanCopilotBtn', 'Open Kanban Board & Copilot →')}
                </Button>
              </Link>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-surface-2 border border-line rounded-2xl p-4 border-t-4 border-t-muted">
              <span className="text-xs font-semibold text-ink">{translateLabel('Considering')}</span>
              <p className="text-xs text-muted mt-1">{t('producer.stageConsideringDesc', 'Reviewing profiles from talent directory')}</p>
            </div>
            <div className="bg-surface-2 border border-line rounded-2xl p-4 border-t-4 border-t-accent">
              <span className="text-xs font-semibold text-accent-text">{translateLabel('Shortlisted')}</span>
              <p className="text-xs text-muted mt-1">{t('producer.stageShortlistedDesc', 'Sides shared and self-tape requested')}</p>
            </div>
            <div className="bg-surface-2 border border-line rounded-2xl p-4 border-t-4 border-t-blue-500">
              <span className="text-xs font-semibold text-blue-700">{t('producer.stageContactedTitle', 'Contacted / Audition')}</span>
              <p className="text-xs text-muted mt-1">{t('producer.stageContactedDesc', 'Scheduled for live studio reading')}</p>
            </div>
            <div className="bg-surface-2 border border-line rounded-2xl p-4 border-t-4 border-t-emerald-500">
              <span className="text-xs font-semibold text-emerald-700">{translateLabel('Hired')}</span>
              <p className="text-xs text-muted mt-1">{t('producer.stageHiredDesc', 'Contract and dates locked')}</p>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
