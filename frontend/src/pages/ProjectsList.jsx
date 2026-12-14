import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useLanguage } from '../context/LanguageContext';
import { Button } from '../components/common/Button';
import { Badge } from '../components/common/Badge';
import { 
  FolderPlus, 
  Clapperboard, 
  MapPin, 
  Clock, 
  Users, 
  ChevronRight, 
  Layers, 
  Plus, 
  X,
  Sparkles
} from 'lucide-react';
import api from '../services/api';

export const ProjectsList = () => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const { t, formatNumber, translateLabel } = useLanguage();

  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [creating, setCreating] = useState(false);

  // New project form state
  const [newProject, setNewProject] = useState({
    title: '',
    type: 'Feature Film',
    description: '',
    location: 'Pune',
    roles: [
      {
        title: '',
        requirement_text: '',
        gender_preference: '',
        age_min: 20,
        age_max: 35,
        languages: ['Marathi'],
        skills: ['Actor'],
        locations: ['Pune', 'Mumbai'],
        experience_types: ['theatre']
      }
    ]
  });

  const loadProjects = async () => {
    setLoading(true);
    try {
      const data = await api.getProjects();
      setProjects(data || []);
    } catch (err) {
      showToast(t('producer.loadProjectsError', "Unable to load productions from server."), "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProjects();
  }, []);

  const handleCreateProject = async (e) => {
    e.preventDefault();
    if (!newProject.title.trim()) {
      showToast(t('producer.provideProjectTitle', "Please provide a production title."), "warning");
      return;
    }

    setCreating(true);
    try {
      const created = await api.createProject(newProject);
      setProjects([created, ...projects]);
      setModalOpen(false);
      showToast(t('producer.projectCreatedToast', "Production '{{title}}' initialized with active casting!", { title: created.title }), "success");
      setNewProject({
        title: '',
        type: 'Feature Film',
        description: '',
        location: 'Pune',
        roles: []
      });
    } catch (err) {
      showToast(err.message || t('producer.createProjectError', "Failed to create project"), "error");
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-line">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs text-accent-text font-semibold uppercase tracking-wider mb-1">
            <Clapperboard className="w-3.5 h-3.5" />
            <span>{t('producer.projectsKicker', 'Active Casting Portfolio')}</span>
          </div>
          <h1 className="font-serif text-3xl font-bold text-ink">
            {t('producer.projectsTitle', 'Productions & Film Projects')}
          </h1>
          <p className="text-xs text-muted mt-0.5">
            {t('producer.projectsSubtitle', 'Manage your regional film, theatre, and web series casting calls.')}
          </p>
        </div>

        <Button variant="primary" size="md" onClick={() => setModalOpen(true)}>
          <FolderPlus className="w-4 h-4 mr-2" />
          {t('producer.createNewProdBtn', 'Create New Production')}
        </Button>
      </div>

      {/* Grid of Projects */}
      {loading ? (
        <div className="py-20 text-center">
          <div className="w-10 h-10 border-2 border-accent border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="text-xs text-muted font-medium">{t('producer.loadingActiveProductions', 'Loading active productions...')}</p>
        </div>
      ) : projects.length === 0 ? (
        <div className="p-12 text-center rounded-card bg-surface border border-line shadow-warm space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-accent/15 text-accent-text flex items-center justify-center mx-auto">
            <Clapperboard className="w-6 h-6" />
          </div>
          <h3 className="font-serif text-xl font-bold text-ink">{t('producer.noCreatedProjectsTitle', 'No Productions Created Yet')}</h3>
          <p className="text-xs text-muted max-w-sm mx-auto">
            {t('producer.noCreatedProjectsDesc', 'Start by creating your first regional film or theatre casting call to begin receiving auditions.')}
          </p>
          <Button variant="primary" size="sm" onClick={() => setModalOpen(true)}>
            <Plus className="w-4 h-4 mr-1.5" /> {t('producer.postFirstProjectBtn', 'Post First Project')}
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {projects.map((proj) => (
            <div
              key={proj.id}
              className="p-6 rounded-card bg-surface border border-line shadow-warm hover:shadow-warm-hover transition-all flex flex-col justify-between space-y-4"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between">
                  <Badge variant="saffron" size="xs">
                    {proj.type}
                  </Badge>
                  <Badge variant="success" size="xs">
                    {proj.status ? translateLabel(proj.status) : t('producer.activeCastingStatus', 'Active Casting')}
                  </Badge>
                </div>

                <div>
                  <h3 className="font-serif text-xl font-bold text-ink">
                    {proj.title}
                  </h3>
                  <div className="flex items-center gap-2 text-xs text-muted mt-1">
                    <MapPin className="w-3.5 h-3.5 text-accent-text" />
                    <span>{translateLabel(proj.location)}</span>
                    <span>•</span>
                    <Clock className="w-3.5 h-3.5 text-muted" />
                    <span>{t('producer.createdRecently', 'Created recently')}</span>
                  </div>
                </div>

                <p className="text-xs text-muted line-clamp-2 leading-relaxed">
                  {proj.description || t('producer.defaultProjDesc', "Active regional production casting verified artists.")}
                </p>
              </div>

              {/* Roles Breakdown */}
              <div className="pt-4 border-t border-line space-y-2">
                <div className="flex items-center justify-between text-xs font-semibold text-muted">
                  <span>{t('producer.rolesOpenCount', 'Roles Open ({{count}}):', { count: formatNumber(proj.roles?.length || 0) })}</span>
                  <Link
                    to={`/projects/${proj.id}`}
                    className="text-accent-text hover:underline inline-flex items-center gap-1 font-bold"
                  >
                    {t('producer.manageRolesLink', 'Manage Roles')} <ChevronRight className="w-3 h-3" />
                  </Link>
                </div>

                <div className="space-y-1.5">
                  {proj.roles?.slice(0, 2).map((r) => (
                    <div
                      key={r.id}
                      className="p-2.5 rounded-xl bg-surface-2 border border-line flex items-center justify-between text-xs"
                    >
                      <span className="font-semibold text-ink">{r.title}</span>
                      <Link
                        to={`/projects/${proj.id}/roles/${r.id}`}
                        className="text-[11px] text-accent-text hover:underline font-semibold"
                      >
                        {t('producer.kanbanPipelineLink', 'Kanban Pipeline →')}
                      </Link>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create Project Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink/50 backdrop-blur-sm">
          <div className="relative w-full max-w-lg bg-surface border border-line rounded-card shadow-warm-hover p-6 sm:p-8 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-line">
              <h3 className="font-serif text-xl font-bold text-ink">
                {t('producer.createNewProdBtn', 'Create New Production')}
              </h3>
              <button onClick={() => setModalOpen(false)} aria-label={t('common.close', 'Close')} className="text-muted hover:text-ink">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateProject} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-ink mb-1.5" htmlFor="title">
                  {t('producer.productionTitleLabel', 'Production Title *')}
                </label>
                <input
                  id="title"
                  type="text"
                  required
                  value={newProject.title}
                  onChange={(e) => setNewProject({ ...newProject, title: e.target.value })}
                  placeholder={t('producer.productionTitlePlaceholder', 'e.g. Sarangicha Sur (सारंगीचा सूर)')}
                  className="w-full px-3.5 py-2.5 bg-surface-2 border border-line rounded-xl text-xs sm:text-sm text-ink focus-visible:outline-none focus-visible:border-accent"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-ink mb-1.5">
                    {t('producer.productionFormatLabel', 'Production Format')}
                  </label>
                  <select
                    value={newProject.type}
                    onChange={(e) => setNewProject({ ...newProject, type: e.target.value })}
                    className="w-full px-3.5 py-2.5 bg-surface-2 border border-line rounded-xl text-xs sm:text-sm text-ink focus-visible:outline-none focus-visible:border-accent"
                  >
                    <option value="Feature Film">{t('artist.prodType_film', 'Feature Film')}</option>
                    <option value="Theatre / Natak">{t('artist.prodType_theatre', 'Theatre / Natak')}</option>
                    <option value="Web Series">{t('artist.prodType_web', 'Web Series / OTT')}</option>
                    <option value="Short Film">{t('producer.formatShortFilm', 'Short Film')}</option>
                    <option value="Commercial">{t('artist.prodType_commercial', 'Commercial / Ad')}</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-ink mb-1.5">
                    {t('producer.productionBaseLabel', 'Production Base / City')}
                  </label>
                  <select
                    value={newProject.location}
                    onChange={(e) => setNewProject({ ...newProject, location: e.target.value })}
                    className="w-full px-3.5 py-2.5 bg-surface-2 border border-line rounded-xl text-xs sm:text-sm text-ink focus-visible:outline-none focus-visible:border-accent"
                  >
                    <option value="Pune">{translateLabel('Pune')}</option>
                    <option value="Mumbai">{translateLabel('Mumbai')}</option>
                    <option value="Kolhapur">{translateLabel('Kolhapur')}</option>
                    <option value="Nashik">{translateLabel('Nashik')}</option>
                    <option value="Konkan">{translateLabel('Konkan')}</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-ink mb-1.5" htmlFor="desc">
                  {t('producer.synopsisLabel', 'Synopsis / Casting Overview')}
                </label>
                <textarea
                  id="desc"
                  rows={3}
                  value={newProject.description}
                  onChange={(e) => setNewProject({ ...newProject, description: e.target.value })}
                  placeholder={t('producer.synopsisPlaceholder', 'Describe the aesthetic, genre, and casting themes of this production...')}
                  className="w-full px-3.5 py-2.5 bg-surface-2 border border-line rounded-xl text-xs sm:text-sm text-ink focus-visible:outline-none focus-visible:border-accent"
                />
              </div>

              <div className="flex justify-end gap-3 pt-3 border-t border-line">
                <Button variant="ghost" size="sm" onClick={() => setModalOpen(false)}>
                  {t('common.cancel', 'Cancel')}
                </Button>
                <Button type="submit" variant="primary" size="sm" disabled={creating}>
                  {creating ? t('producer.creatingBtn', "Creating...") : t('producer.saveProductionBtn', "Save Production")}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
};
