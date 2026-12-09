import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { projectsService } from './services/projects';
import { reportsService } from './services/reports';

type ProjectSummary = {
  id: string;
  title: string;
  description?: string | null;
  processingStatus: string;
  updatedAt: string;
  createdAt?: string;
  mapReady?: boolean;
};

type ProjectDetailExtras = {
  issueCounts?: Record<string, number>;
  sessions?: any[];
};

const pad2 = (n: number) => String(Math.max(0, n)).padStart(2, '0');

function workflowMeta(project: ProjectSummary, extras?: ProjectDetailExtras) {
  const status = project.processingStatus;
  const hasSessions = (extras?.sessions?.length || 0) > 0;

  if (status === 'map_ready' || status === 'testing') {
    if (hasSessions) {
      return {
        step: 4,
        stageLabel: 'Defense practice · Step 4 of 4',
        badge: 'ACTIVE',
        isActive: true,
        to: `/projects/${project.id}/sessions/new`,
        cta: 'Continue project',
      };
    }
    return {
      step: 3,
      stageLabel: 'Integrity review · Step 3 of 4',
      badge: 'ACTIVE',
      isActive: true,
      to: `/projects/${project.id}/stress-tests`,
      cta: 'Continue project',
    };
  }
  if (status === 'analyzed' || status === 'map_building') {
    return {
      step: 2,
      stageLabel:
        status === 'map_building'
          ? 'Building integrity map · Step 2 of 4'
          : 'Document review · Step 2 of 4',
      badge: 'ACTIVE',
      isActive: true,
      to: `/projects/${project.id}/analysis`,
      cta: 'Continue project',
    };
  }
  if (status === 'extracting') {
    return {
      step: 1,
      stageLabel: 'Extracting document · Step 1 of 4',
      badge: 'ACTIVE',
      isActive: true,
      to: `/projects/${project.id}/analysis`,
      cta: 'Continue project',
    };
  }
  return {
    step: 1,
    stageLabel:
      status === 'failed'
        ? 'Analysis needs retry · Step 1 of 4'
        : 'Document review · Ready to continue',
    badge: 'DRAFT',
    isActive: false,
    to: `/projects/${project.id}/analysis`,
    cta: 'Open',
  };
}

function openGapCount(issueCounts?: Record<string, number>) {
  if (!issueCounts) return 0;
  return (
    Number(issueCounts.open || 0) +
    Number(issueCounts.in_progress || 0) +
    Number(issueCounts.needs_external_verification || 0)
  );
}

export default function DashboardPage() {
  const { t } = useTranslation();
  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [detailsById, setDetailsById] = useState<Record<string, ProjectDetailExtras>>({});
  const [progress, setProgress] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showAllProjects, setShowAllProjects] = useState(false);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError('');
      try {
        const [projectsRes, progressRes] = await Promise.all([
          projectsService.list(),
          reportsService.progress(10).catch(() => null),
        ]);
        if (!active) return;

        const list = (projectsRes.data || []) as ProjectSummary[];
        setProjects(list);
        setProgress(progressRes);

        const topProjects = list.slice(0, 6);
        if (topProjects.length > 0) {
          const settled = await Promise.allSettled(
            topProjects.map((p) => projectsService.get(p.id))
          );
          if (!active) return;
          const map: Record<string, ProjectDetailExtras> = {};
          settled.forEach((res, idx) => {
            if (res.status === 'fulfilled' && res.value?.data) {
              map[topProjects[idx].id] = {
                issueCounts: res.value.data.issueCounts,
                sessions: res.value.data.sessions,
              };
            }
          });
          setDetailsById(map);
        }
      } catch (e: any) {
        if (active) setError(e.message || t('error'));
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [t]);

  const projectCount = projects.length;
  const recentSessions: any[] = progress?.recentSessions || [];
  const totalSessions =
    progress?.sessions?.total ??
    Object.values(detailsById).reduce((sum, d) => sum + (d.sessions?.length || 0), 0);
  const totalOpenGaps = Object.values(detailsById).reduce(
    (sum, d) => sum + openGapCount(d.issueCounts),
    0
  );

  const visibleProjects = showAllProjects ? projects : projects.slice(0, 2);
  const topProject = projects[0];
  const topExtras = topProject ? detailsById[topProject.id] : undefined;
  const topMeta = topProject ? workflowMeta(topProject, topExtras) : null;

  const projectWithGaps = projects.find((p) => openGapCount(detailsById[p.id]?.issueCounts) > 0);
  const latestFinishedWithScore = recentSessions.find(
    (s) => s.status === 'finished' && s.readinessScore !== null && s.readinessScore !== undefined
  );
  const latestReadiness = latestFinishedWithScore?.readinessScore ?? null;
  const projectMapReady = projects.find((p) => p.mapReady || p.processingStatus === 'map_ready');

  const projectTitleById = new Map(projects.map((p) => [p.id, p.title]));

  let nextBestStep: {
    kicker: string;
    title: string;
    cta: string;
    to: string;
  };
  if (!topProject) {
    nextBestStep = {
      kicker: 'NEXT BEST STEP · GET STARTED',
      title: 'Upload a document or describe your idea to begin',
      cta: 'Start project',
      to: '/projects/new',
    };
  } else if (projectWithGaps) {
    nextBestStep = {
      kicker: 'NEXT BEST STEP · HIGH PRIORITY',
      title: `Address open gaps in ${projectWithGaps.title}`,
      cta: 'Open remediation',
      to: `/projects/${projectWithGaps.id}/remediation`,
    };
  } else if (topProject.processingStatus === 'map_ready') {
    nextBestStep = {
      kicker: 'NEXT BEST STEP · DEFENSE PRACTICE',
      title: `Run a practice session for ${topProject.title}`,
      cta: 'Start session',
      to: `/projects/${topProject.id}/sessions/new`,
    };
  } else {
    nextBestStep = {
      kicker: 'NEXT BEST STEP · PROJECT WORKFLOW',
      title: `Continue reviewing ${topProject.title}`,
      cta: 'Continue project',
      to: `/projects/${topProject.id}/analysis`,
    };
  }

  return (
    <div className="dashboard-page">
      <div className="dashboard-head">
        <div>
          <span className="dashboard-kicker">DASHBOARD</span>
          <h1>Welcome back. Pick up where you left off.</h1>
          <p>Your projects, practice sessions, and next steps—together in one place.</p>
        </div>
        <div className="dashboard-head-actions">
          <span className="workspace-pill">WORKSPACE OVERVIEW</span>
          <Link className="dashboard-new-btn" to="/projects/new">
            <span>+ New project</span>
            <span aria-hidden="true">→</span>
          </Link>
        </div>
      </div>

      {error && (
        <p className="dashboard-error" role="alert">
          {error}
        </p>
      )}

      <section className="dashboard-kpis" aria-label="Workspace summary">
        <article className="kpi-card">
          <strong>{loading ? '—' : pad2(projectCount)}</strong>
          <span>Projects</span>
        </article>
        <article className="kpi-card">
          <strong>{loading ? '—' : pad2(totalSessions)}</strong>
          <span>Sessions</span>
        </article>
        <article className="kpi-card">
          <strong>{loading ? '—' : pad2(totalOpenGaps)}</strong>
          <span>Open gaps</span>
        </article>
      </section>

      <div className="dashboard-grid">
        <div className="dashboard-col">
          <section className="dashboard-section">
            <div className="section-head">
              <h2>Your projects</h2>
              {projects.length > 2 && (
                <button
                  type="button"
                  className="section-link-btn"
                  onClick={() => setShowAllProjects((v) => !v)}
                >
                  {showAllProjects ? 'Show less' : 'View all'}
                </button>
              )}
            </div>

            {loading ? (
              <div className="dash-card dash-empty">{t('loading')}</div>
            ) : projects.length === 0 ? (
              <div className="dash-card dash-empty">
                <p>No projects yet. Create your first project to map claims and test your defense.</p>
                <Link className="dash-inline-link" to="/projects/new">
                  Start with your project →
                </Link>
              </div>
            ) : (
              <div className="project-list">
                {visibleProjects.map((project) => {
                  const extras = detailsById[project.id];
                  const meta = workflowMeta(project, extras);
                  const gaps = openGapCount(extras?.issueCounts);
                  return (
                    <article className="dash-card project-row-card" key={project.id}>
                      <div className="project-row-top">
                        <h3>
                          <Link to={meta.to}>{project.title}</Link>
                        </h3>
                        <span className={`status-pill ${meta.isActive ? 'active' : 'draft'}`}>
                          {meta.badge}
                        </span>
                      </div>
                      <div className="project-row-mid">
                        <span>{meta.stageLabel}</span>
                        <div className="step-dots" aria-label={`Step ${meta.step} of 4`}>
                          {[1, 2, 3, 4].map((dot) => (
                            <i
                              key={dot}
                              className={
                                dot < meta.step
                                  ? 'done'
                                  : dot === meta.step
                                    ? 'current'
                                    : ''
                              }
                            />
                          ))}
                        </div>
                      </div>
                      <div className="project-row-bottom">
                        {gaps > 0 ? (
                          <span className="gap-alert">
                            <b>{pad2(gaps)}</b> priority {gaps === 1 ? 'gap needs' : 'gaps need'}{' '}
                            follow-up
                          </span>
                        ) : (
                          <span className="gap-muted">
                            {project.description
                              ? project.description.slice(0, 68) +
                                (project.description.length > 68 ? '…' : '')
                              : 'Ready for your next review'}
                          </span>
                        )}
                        <Link
                          className={`project-action-link${meta.isActive ? ' primary' : ''}`}
                          to={meta.to}
                        >
                          {meta.cta} →
                        </Link>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>

          <section className="dashboard-section">
            <div className="section-head">
              <h2>Recent sessions</h2>
              <Link className="section-link" to="/progress">
                Session history
              </Link>
            </div>

            <div className="dash-card sessions-card">
              {loading ? (
                <div className="dash-empty-inner">{t('loading')}</div>
              ) : recentSessions.length === 0 ? (
                <div className="dash-empty-inner">
                  <p>No defense sessions recorded yet.</p>
                </div>
              ) : (
                recentSessions.slice(0, 3).map((session, index) => {
                  const projectTitle = projectTitleById.get(session.projectId) || 'Project';
                  const contextLabel = t(`context_${session.context}`, {
                    defaultValue: session.context,
                  });
                  const isFinished = session.status === 'finished';
                  const target = isFinished
                    ? `/sessions/${session.id}/readiness-report`
                    : `/sessions/${session.id}`;
                  return (
                    <Link className="session-row" to={target} key={session.id}>
                      <div className="session-row-info">
                        <strong>
                          {projectTitle} · {contextLabel}
                        </strong>
                        <span>
                          {index === 0 ? 'Latest' : 'Previous'} ·{' '}
                          {isFinished ? 'Completed' : 'In progress'} · {session.questionCount}{' '}
                          questions
                        </span>
                      </div>
                      <div className="session-row-right">
                        {isFinished &&
                        session.readinessScore !== null &&
                        session.readinessScore !== undefined ? (
                          <div className="session-score">
                            <b>{Math.round(session.readinessScore)}/100</b>
                            <small>Estimated readiness</small>
                          </div>
                        ) : (
                          <span className={`status-pill ${isFinished ? 'draft' : 'active'}`}>
                            {isFinished ? 'COMPLETED' : 'IN PROGRESS'}
                          </span>
                        )}
                      </div>
                    </Link>
                  );
                })
              )}
            </div>
          </section>
        </div>

        <div className="dashboard-col">
          <section className="dashboard-section">
            <div className="section-head">
              <h2>Progress at a glance</h2>
              <a className="section-link" href="#tracks-note">
                Two separate tracks
              </a>
            </div>

            <div className="progress-pair">
              <article className="dash-card stat-mini">
                <div className="stat-mini-top">
                  <span>PROJECT WORKFLOW</span>
                  <strong>{topMeta ? `${topMeta.step} / 4` : '0 / 4'}</strong>
                </div>
                <div className="stat-bar">
                  <i
                    className="warm"
                    style={{ width: `${topMeta ? (topMeta.step / 4) * 100 : 0}%` }}
                  />
                </div>
                <small>{topMeta ? topMeta.stageLabel.split(' · ')[0] : 'No active project'}</small>
              </article>

              <article className="dash-card stat-mini">
                <div className="stat-mini-top">
                  <span>LATEST READINESS</span>
                  <strong>
                    {latestReadiness !== null ? `${Math.round(latestReadiness)} / 100` : '— / 100'}
                  </strong>
                </div>
                <div className="stat-bar">
                  <i
                    className="cool"
                    style={{
                      width: `${latestReadiness !== null ? Math.min(100, Math.max(0, latestReadiness)) : 0}%`,
                    }}
                  />
                </div>
                <small>
                  {latestReadiness !== null ? 'Presenter estimate only' : 'Complete a session'}
                </small>
              </article>
            </div>

            <div className="next-step-card">
              <div>
                <span>{nextBestStep.kicker}</span>
                <strong>{nextBestStep.title}</strong>
              </div>
              <Link to={nextBestStep.to}>{nextBestStep.cta} →</Link>
            </div>
          </section>

          <section className="dashboard-section">
            <div className="section-head">
              <h2>Your reports</h2>
              <Link className="section-link" to="/progress">
                View all
              </Link>
            </div>

            <div className="reports-pair">
              <Link
                className="dash-card report-mini"
                to={
                  projectMapReady
                    ? `/projects/${projectMapReady.id}/integrity-report`
                    : topProject
                      ? `/projects/${topProject.id}/analysis`
                      : '/projects/new'
                }
              >
                <strong>Project integrity</strong>
                <span>Review claims &amp; evidence →</span>
              </Link>

              <Link
                className="dash-card report-mini"
                to={
                  latestFinishedWithScore
                    ? `/sessions/${latestFinishedWithScore.id}/readiness-report`
                    : '/progress'
                }
              >
                <strong>Defense readiness</strong>
                <span>
                  {latestReadiness !== null
                    ? `Latest estimate · ${Math.round(latestReadiness)}/100 →`
                    : 'View readiness history →'}
                </span>
              </Link>
            </div>

            <p className="tracks-note" id="tracks-note">
              <strong>Two separate tracks.</strong> Project integrity reviews claims and evidence.
              Readiness estimates reflect the presenter&apos;s answers, not project quality.
            </p>
          </section>
        </div>
      </div>

      <footer className="dashboard-footer">
        <span className="info-dot" aria-hidden="true">
          i
        </span>
        <span>
          Project integrity and presenter readiness are tracked separately. Readiness scores are
          estimates, not proof of project quality.
        </span>
      </footer>
    </div>
  );
}
