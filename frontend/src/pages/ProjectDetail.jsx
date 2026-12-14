import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useLanguage } from '../context/LanguageContext';
import { Button } from '../components/common/Button';
import { Badge } from '../components/common/Badge';
import { 
  Clapperboard, 
  MapPin, 
  Plus, 
  ChevronRight, 
  ChevronLeft, 
  Users, 
  Layers, 
  X,
  Sparkles
} from 'lucide-react';
import api from '../services/api';

export const ProjectDetail = () => {
  const { id } = useParams();
  const { user } = useAuth();
  const { showToast } = useToast();
  const { t, formatNumber, translateLabel } = useLanguage();

  const [project, setProject] = useState(null);
  const [loading, setLoading] = useState(true);
  const [roleModalOpen, setRoleModalOpen] = useState(false);
  const [addingRole, setAddingRole] = useState(false);

  const [newRole, setNewRole] = useState({
    title: '',
    requirement_text: '',
    gender_preference: '',
    age_min: 22,
    age_max: 35,
    languages: ['Marathi'],
    skills: ['Actor'],
    locations: ['Pune'],
    experience_types: ['theatre']
  });

  const loadProject = async () => {
    setLoading(true);
    try {
      const data = await api.getProjectDetail(id);
      setProject(data);
    } catch (err) {
      showToast(t('producer.loadProjectDetailError', "Unable to load production details."), "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProject();
  }, [id]);

  const handleAddRole = async (e) => {
    e.preventDefault();
    if (!newRole.title.trim()) {
      showToast(t('producer.provideRoleTitle', "Please provide a role title."), "warning");
      return;
    }

    setAddingRole(true);
    try {
      const createdRole = await api.addRole(id, newRole);
      setProject(prev => ({
        ...prev,
        roles: [...(prev.roles || []), createdRole]
      }));
      setRoleModalOpen(false);
      showToast(t('producer.roleCreatedToast', "Role '{{title}}' created and added to pipeline!", { title: createdRole.title }), "success");
      setNewRole({
        title: '',
        requirement_text: '',
        gender_preference: '',
        age_min: 22,
        age_max: 35,
        languages: ['Marathi'],
        skills: ['Actor'],
        locations: ['Pune'],
        experience_types: ['theatre']
      });
    } catch (err) {
      showToast(err.message || t('producer.addRoleError', "Failed to add role."), "error");
    } finally {
      setAddingRole(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-20 text-center">
        <div className="w-10 h-10 border-2 border-accent border-t-transparent rounded-full animate-spin mx-auto mb-4" />
        <p className="text-xs text-muted font-medium">{t('producer.loadingProdSpecs', 'Loading production specifications...')}</p>
      </div>
    );
  }

  if (!project) {
    return (
      <div className="max-w-md mx-auto px-4 py-20 text-center space-y-4">
        <h2 className="font-serif text-2xl text-ink font-bold">{t('producer.prodNotFoundTitle', 'Production Not Found')}</h2>
        <p className="text-xs text-muted">{t('producer.prodNotFoundDesc', 'This project may have concluded or is restricted.')}</p>
        <Link to="/projects"><Button variant="primary" size="sm">{t('producer.backToProductions', 'Back to Productions')}</Button></Link>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      
      {/* Top Breadcrumb */}
      <div>
        <Link to="/projects" className="inline-flex items-center text-xs text-muted hover:text-accent-text transition-colors">
          <ChevronLeft className="w-4 h-4 mr-1" /> {t('producer.backToProductions', 'Back to Productions')}
        </Link>
      </div>

      {/* Production Banner */}
      <div className="p-6 sm:p-8 rounded-card bg-surface border border-line shadow-warm flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <Badge variant="saffron" size="xs">{project.type}</Badge>
            <Badge variant="success" size="xs">{project.status ? translateLabel(project.status) : t('producer.activeCastingStatus', 'Active Casting')}</Badge>
          </div>
          <h1 className="font-serif text-3xl sm:text-4xl font-bold text-ink">
            {project.title}
          </h1>
          <p className="text-xs sm:text-sm text-muted flex items-center gap-2">
            <MapPin className="w-3.5 h-3.5 text-accent-text" />
            <span>{translateLabel(project.location)}</span>
            <span>•</span>
            <span>{t('producer.producerPrefix', 'Producer:')} {project.producer_name || "Aura Motion Pictures"}</span>
          </p>
        </div>

        <Button variant="primary" size="sm" onClick={() => setRoleModalOpen(true)}>
          <Plus className="w-4 h-4 mr-1.5" /> {t('producer.postNewCastingRoleBtn', 'Post New Casting Role')}
        </Button>
      </div>

      {/* Project Description */}
      <div className="p-6 rounded-card bg-surface border border-line shadow-warm space-y-2">
        <h3 className="font-serif text-base font-bold text-ink">{t('producer.prodSynopsisHeading', 'Production Synopsis & Intent')}</h3>
        <p className="text-xs sm:text-sm text-muted leading-relaxed font-normal">
          {project.description || t('producer.noSynopsisProvided', "No specific synopsis provided for this regional production.")}
        </p>
      </div>

      {/* Roles & Kanban Pipeline Links */}
      <div className="space-y-4">
        <div className="flex items-center justify-between pb-2 border-b border-line">
          <h2 className="font-serif text-xl font-bold text-ink flex items-center gap-2">
            <Layers className="w-5 h-5 text-accent-text" />
            {t('producer.castingRolesCountHeader', 'Casting Roles & Pipelines ({{count}})', { count: formatNumber(project.roles?.length || 0) })}
          </h2>
        </div>

        {project.roles?.length === 0 ? (
          <div className="p-10 text-center rounded-card bg-surface-2 border border-line space-y-3">
            <p className="text-xs text-muted">{t('producer.noRolesAddedProd', 'No roles have been added to this production yet.')}</p>
            <Button variant="primary" size="sm" onClick={() => setRoleModalOpen(true)}>
              {t('producer.addFirstRoleBtn', '+ Add First Role')}
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {project.roles?.map((role) => (
              <div
                key={role.id}
                className="p-6 rounded-card bg-surface border border-line shadow-warm hover:shadow-warm-hover transition-all flex flex-col justify-between space-y-4"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] uppercase tracking-wider text-accent-text font-bold">
                      {t('producer.openAuditionRoleTag', 'Open Audition Role')}
                    </span>
                    <Badge variant="neutral" size="xs">
                      {t('producer.shortlistedCountBadge', '{{count}} Shortlisted', { count: formatNumber(role.shortlisted_count || 0) })}
                    </Badge>
                  </div>

                  <h3 className="font-serif text-lg font-bold text-ink">
                    {role.title}
                  </h3>

                  <p className="text-xs text-muted line-clamp-3 leading-relaxed">
                    {role.requirement_text || role.requirement}
                  </p>
                </div>

                <div className="pt-3 border-t border-line flex items-center justify-between">
                  <span className="text-[11px] text-muted">
                    {role.languages?.map(l => translateLabel(l)).join(', ') || translateLabel('Marathi')}
                  </span>
                  <Link to={`/projects/${project.id}/roles/${role.id}`}>
                    <Button variant="primary" size="xs">
                      {t('producer.openKanbanCopilotBtn', 'Open Kanban & Copilot')} <ChevronRight className="w-3 h-3 ml-1" />
                    </Button>
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Add Role Modal */}
      {roleModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink/50 backdrop-blur-sm">
          <div className="relative w-full max-w-lg bg-surface border border-line rounded-card shadow-warm-hover p-6 sm:p-8 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-line">
              <h3 className="font-serif text-xl font-bold text-ink">
                {t('producer.addRoleToTitle', 'Add Role to {{title}}', { title: project.title })}
              </h3>
              <button onClick={() => setRoleModalOpen(false)} aria-label={t('common.close', 'Close')} className="text-muted hover:text-ink">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAddRole} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-ink mb-1.5" htmlFor="roleTitle">
                  {t('producer.roleTitleLabel', 'Role Title / Character Name *')}
                </label>
                <input
                  id="roleTitle"
                  type="text"
                  required
                  value={newRole.title}
                  onChange={(e) => setNewRole({ ...newRole, title: e.target.value })}
                  placeholder={t('producer.roleTitlePlaceholder', 'e.g. Anandi (Lead Female, 24-30)')}
                  className="w-full px-3.5 py-2.5 bg-surface-2 border border-line rounded-xl text-xs sm:text-sm text-ink focus-visible:outline-none focus-visible:border-accent"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-ink mb-1.5" htmlFor="roleReq">
                  {t('producer.reqDescLabel', 'Requirement Description *')}
                </label>
                <textarea
                  id="roleReq"
                  rows={3}
                  required
                  value={newRole.requirement_text}
                  onChange={(e) => setNewRole({ ...newRole, requirement_text: e.target.value })}
                  placeholder={t('producer.reqDescPlaceholder', 'e.g. Marathi-speaking female actor from Pune with classical stage experience...')}
                  className="w-full px-3.5 py-2.5 bg-surface-2 border border-line rounded-xl text-xs sm:text-sm text-ink focus-visible:outline-none focus-visible:border-accent"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-ink mb-1.5">
                    {t('producer.genderPrefLabel', 'Gender Preference')}
                  </label>
                  <select
                    value={newRole.gender_preference}
                    onChange={(e) => setNewRole({ ...newRole, gender_preference: e.target.value })}
                    className="w-full px-3.5 py-2.5 bg-surface-2 border border-line rounded-xl text-xs sm:text-sm text-ink focus-visible:outline-none focus-visible:border-accent"
                  >
                    <option value="">{t('producer.anyGender', 'Any Gender')}</option>
                    <option value="Female">{t('artist.genderFemale', 'Female')}</option>
                    <option value="Male">{t('artist.genderMale', 'Male')}</option>
                    <option value="Non-Binary">{t('artist.genderNonBinary', 'Non-Binary')}</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-ink mb-1.5">
                    {t('producer.targetLanguageLabel', 'Target Language')}
                  </label>
                  <select
                    value={newRole.languages[0] || 'Marathi'}
                    onChange={(e) => setNewRole({ ...newRole, languages: [e.target.value] })}
                    className="w-full px-3.5 py-2.5 bg-surface-2 border border-line rounded-xl text-xs sm:text-sm text-ink focus-visible:outline-none focus-visible:border-accent"
                  >
                    <option value="Marathi">{translateLabel('Marathi')}</option>
                    <option value="Hindi">{translateLabel('Hindi')}</option>
                    <option value="Konkani">{translateLabel('Konkani')}</option>
                    <option value="English">{translateLabel('English')}</option>
                  </select>
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-3 border-t border-line">
                <Button variant="ghost" size="sm" onClick={() => setRoleModalOpen(false)}>
                  {t('common.cancel', 'Cancel')}
                </Button>
                <Button type="submit" variant="primary" size="sm" disabled={addingRole}>
                  {addingRole ? t('producer.addingBtn', "Adding...") : t('producer.addRoleBtn', "Add Role")}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
};
