import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { peekCachedGet } from '../api/client';
import { dashboardApi } from '../api/dashboard';
import { applicationsApi } from '../api/applications';
import { interviewsApi } from '../api/interviews';
import { resumeApi } from '../api/resume';
import { DashboardData } from '../types/dashboard';
import { ApplicationCreate, ApplicationRead, PaginatedApplicationResponse } from '../types/application';
import { InterviewCreate, InterviewWithAppRead } from '../types/interview';
import { StatCard } from '../components/ui/StatCard';
import { Badge } from '../components/ui/Badge';
import { StatusDistributionChart } from '../components/dashboard/StatusDistributionChart';
import { QuickActions } from '../components/dashboard/QuickActions';
import { ApplicationFormModal } from '../components/applications/ApplicationFormModal';
import { ApplicationDetailModal } from '../components/applications/ApplicationDetailModal';
import { InterviewFormModal } from '../components/interviews/InterviewFormModal';
import { LoadingSpinner } from '../components/ui/LoadingSpinner';
import { useToast } from '../context/ToastContext';
import { useCurrency } from '../context/CurrencyContext';
import {
  Briefcase,
  Clock,
  CalendarCheck,
  Award,
  XCircle,
  Plus,
  Search,
  ArrowUpRight,
  Eye,
  FileUp,
  BarChart3,
  CalendarPlus,
} from 'lucide-react';

export const DashboardPage: React.FC = () => {
  const [data, setData] = useState<DashboardData | null>(() => peekCachedGet<DashboardData>('/dashboard'));
  const [recentApps, setRecentApps] = useState<ApplicationRead[]>(
    () => peekCachedGet<PaginatedApplicationResponse>('/applications?page=1&limit=20&sort_by=id&order=desc')?.items ?? []
  );
  const [nextInterview, setNextInterview] = useState<InterviewWithAppRead | null>(() => {
    const cached = peekCachedGet<InterviewWithAppRead[]>('/interviews');
    if (!cached) return null;
    const now = new Date();
    const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    return (
      cached
        .filter((iv) => iv.result === 'Scheduled' && iv.date >= todayStr)
        .sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`))[0] || null
    );
  });
  const [tableSearch, setTableSearch] = useState('');
  const [tableStatus, setTableStatus] = useState('');
  const [isLoading, setIsLoading] = useState<boolean>(() => !peekCachedGet('/dashboard'));
  const [error, setError] = useState<string | null>(null);

  // Modals
  const [isAppModalOpen, setIsAppModalOpen] = useState(false);
  const [isInterviewModalOpen, setIsInterviewModalOpen] = useState(false);
  const [viewingAppId, setViewingAppId] = useState<number | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { showSuccess, showError } = useToast();
  const { formatCurrency: formatSalary } = useCurrency();

  const greeting = useMemo(() => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning!';
    if (hour < 18) return 'Good afternoon!';
    return 'Good evening!';
  }, []);

  const fetchDashboard = useCallback(async () => {
    if (!peekCachedGet('/dashboard')) {
      setIsLoading(true);
    }
    setError(null);
    try {
      const [dashRes, appsRes, allInterviews] = await Promise.all([
        dashboardApi.getDashboard(),
        applicationsApi.getApplications({ page: 1, limit: 20, sort_by: 'id', order: 'desc' }),
        interviewsApi.getAllInterviews(),
      ]);
      setData(dashRes);
      setRecentApps(appsRes.items);

      // Compare against local calendar date instead of UTC
      const now = new Date();
      const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
      const upcoming = allInterviews
        .filter((iv) => iv.result === 'Scheduled' && iv.date >= todayStr)
        .sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`));
      setNextInterview(upcoming[0] || null);
    } catch (err: any) {
      setError(err.message || 'Failed to load dashboard data.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDashboard();
  }, [fetchDashboard]);

  const filteredRecent = useMemo(() => {
    const q = tableSearch.trim().toLowerCase();
    return recentApps
      .filter((app) => {
        if (tableStatus && app.status !== tableStatus) return false;
        if (!q) return true;
        return app.company.toLowerCase().includes(q) || app.role.toLowerCase().includes(q);
      })
      .slice(0, 6);
  }, [recentApps, tableSearch, tableStatus]);

  const handleCreateApplication = async (form: ApplicationCreate, resumeFile: File | null) => {
    setIsSubmitting(true);
    try {
      const created = await applicationsApi.createApplication(form);
      if (resumeFile && created.id) {
        try {
          await resumeApi.uploadApplicationResume(created.id, resumeFile);
        } catch (uploadErr: any) {
          setIsAppModalOpen(false);
          fetchDashboard();
          showError(
            'Resume upload failed',
            `${form.company} was created, but the PDF could not be uploaded: ${uploadErr.message || 'Invalid file.'}`
          );
          return;
        }
      }
      showSuccess(
        'Application added',
        resumeFile
          ? `Saved application and resume for ${form.company}.`
          : `Saved application for ${form.company}.`
      );
      setIsAppModalOpen(false);
      fetchDashboard();
    } catch (err: any) {
      showError('Could not save', err.message || 'Failed to save application.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleOpenInterviewModal = () => {
    if ((data?.total_applications ?? 0) === 0) {
      showError('No Applications', 'Please create an application first before scheduling an interview.');
      return;
    }
    setIsInterviewModalOpen(true);
  };

  const handleCreateInterview = async (form: InterviewCreate) => {
    setIsSubmitting(true);
    try {
      await interviewsApi.createInterview(form);
      showSuccess('Interview scheduled', `Scheduled round: ${form.round}.`);
      setIsInterviewModalOpen(false);
      fetchDashboard();
    } catch (err: any) {
      showError('Scheduling failed', err.message || 'Could not schedule interview.');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isLoading && !data) {
    return <LoadingSpinner message="Loading your overview..." />;
  }

  if (error && !data) {
    return (
      <div className="card" style={{ padding: '3rem', textAlign: 'center' }}>
        <p style={{ color: 'var(--status-rejected-text)', fontWeight: 600, marginBottom: '1rem' }}>{error}</p>
        <button className="btn btn-primary" onClick={fetchDashboard}>
          Retry connection
        </button>
      </div>
    );
  }

  return (
    <div>
      {/* Header */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '1rem',
          marginBottom: '1.75rem',
        }}
      >
        <div>
          <div className="dashboard-eyebrow" style={{ fontSize: '0.66rem', fontWeight: 700, letterSpacing: '0.12em', color: 'var(--text-subtle)', marginBottom: '0.25rem' }}>
            WORKSPACE / OVERVIEW
          </div>
          <h2 style={{ fontSize: '1.75rem', fontWeight: 800, color: 'var(--text-main)', letterSpacing: '-0.03em' }}>
            {greeting}
          </h2>
          <p style={{ fontSize: '0.9rem', color: 'var(--text-muted)', marginTop: '0.2rem' }}>
            Here&apos;s your live job search snapshot and next steps.
          </p>
        </div>

        <button
          className="btn btn-sm desktop-only-inline"
          onClick={() => setIsAppModalOpen(true)}
          style={{
            backgroundColor: 'var(--accent)',
            color: 'var(--text-light)',
            borderColor: 'var(--accent)',
            height: '38px',
            padding: '0 1rem',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.4rem',
          }}
        >
          <Plus size={15} />
          <span>Add Application</span>
        </button>
      </div>

      {/* Upcoming Interview Banner */}
      {nextInterview && (
        <div
          className="card"
          style={{
            marginBottom: '1.5rem',
            padding: '1rem 1.25rem',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '0.75rem',
            backgroundColor: 'var(--accent-light)',
            borderColor: 'var(--accent-border)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <CalendarCheck size={18} color="var(--accent)" />
            <div style={{ fontSize: '0.88rem', fontWeight: 600, color: 'var(--text-main)' }}>
              Next interview: <strong>{nextInterview.company}</strong>, {nextInterview.round} on{' '}
              <span className="tabular-num">{nextInterview.date}</span> at{' '}
              <span className="tabular-num">{nextInterview.time.slice(0, 5)}</span>
            </div>
          </div>
          <Link to="/interviews" className="btn btn-secondary btn-sm" style={{ height: '32px' }}>
            View schedule
          </Link>
        </div>
      )}

      {/* Mobile Dark Hero Pipeline Snapshot (matches Figma 07 · JobLog Mobile Overview) */}
      {data && (
        <div className="mobile-pipeline-hero">
          <div className="mobile-pipeline-hero-top">
            <div>
              <div className="mobile-pipeline-eyebrow">TOTAL APPLICATIONS</div>
              <div className="mobile-pipeline-total tabular-num">{data.total_applications}</div>
            </div>
            <button
              type="button"
              className="mobile-pipeline-add-btn"
              onClick={() => setIsAppModalOpen(true)}
            >
              <Plus size={15} />
              <span>Add Application</span>
            </button>
          </div>

          <div className="mobile-pipeline-bar" aria-hidden="true">
            {([
              [data.applied, '#ecece8'],
              [data.interview, '#93adff'],
              [data.offer, '#6ee7b7'],
              [data.rejected, '#f87171'],
            ] as const).map(([count, color], idx) => (
              <span
                key={idx}
                style={{
                  flex: data.total_applications > 0 ? Math.max(count, 0) : 1,
                  backgroundColor: color,
                  opacity: data.total_applications > 0 ? 1 : 0.25,
                  display: data.total_applications > 0 && count === 0 ? 'none' : 'block',
                }}
              />
            ))}
          </div>

          <div className="mobile-pipeline-counts">
            {([
              ['Applied', data.applied, '#ecece8'],
              ['Interviews', data.interview, '#93adff'],
              ['Offers', data.offer, '#6ee7b7'],
              ['Rejected', data.rejected, '#f87171'],
            ] as const).map(([label, count, color]) => {
              const pct = data.total_applications > 0 ? Math.round((count / data.total_applications) * 100) : 0;
              return (
                <div key={label} className="mobile-pipeline-stat">
                  <div className="mobile-pipeline-stat-num tabular-num">{count}</div>
                  <div className="mobile-pipeline-stat-lbl" style={{ color }}>
                    {label} · {pct}%
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 5 Main Stats Cards (desktop) */}
      {data && (
        <div className="stats-grid desktop-only-grid">
          <StatCard
            title="Total Applications"
            value={data.total_applications}
            subtitle="All tracked opportunities"
            icon={<Briefcase size={18} color="var(--text-main)" />}
            iconBg="var(--bg-subtle)"
          />

          <StatCard
            title="Applied"
            value={data.applied}
            subtitle="Awaiting response"
            icon={<Clock size={18} color="var(--text-main)" />}
            iconBg="var(--bg-subtle)"
          />

          <StatCard
            title="Interviewing"
            value={data.interview}
            subtitle="Active rounds"
            icon={<CalendarCheck size={18} color="var(--status-interview-text)" />}
            iconBg="var(--status-interview-bg)"
          />

          <StatCard
            title="Offers"
            value={data.offer}
            subtitle="Offers received"
            icon={<Award size={18} color="var(--status-offer-text)" />}
            iconBg="var(--status-offer-bg)"
          />

          <StatCard
            title="Rejected"
            value={data.rejected}
            subtitle="Closed applications"
            icon={<XCircle size={18} color="var(--status-rejected-text)" />}
            iconBg="var(--status-rejected-bg)"
          />
        </div>
      )}

      {/* Pipeline Visualizer (desktop) */}
      {data && (
        <div className="card desktop-only-card" style={{ marginBottom: '1.5rem' }}>
          <div className="card-header">
            <h3 className="card-title">Application pipeline</h3>
            <Link
              to="/analytics"
              style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--accent)', display: 'inline-flex', alignItems: 'center', gap: '0.2rem' }}
            >
              Analytics <ArrowUpRight size={14} />
            </Link>
          </div>
          <StatusDistributionChart data={data} />
        </div>
      )}

      {/* Mobile 2x2 Quick Actions (matches PDF Overview) */}
      <section className="mobile-quick-actions">
        <h3 className="mobile-section-heading">Quick actions</h3>
        <div className="mobile-qa-grid">
          <button type="button" className="mobile-qa-btn" onClick={() => setIsAppModalOpen(true)}>
            <Plus size={16} />
            <span>Add Application</span>
          </button>
          <button type="button" className="mobile-qa-btn" onClick={handleOpenInterviewModal}>
            <CalendarPlus size={16} />
            <span>Schedule Interview</span>
          </button>
          <Link to="/resume" className="mobile-qa-btn">
            <FileUp size={16} />
            <span>Upload Resume</span>
          </Link>
          <Link to="/analytics" className="mobile-qa-btn">
            <BarChart3 size={16} />
            <span>View Analytics</span>
          </Link>
        </div>
      </section>

      {/* Mobile Recent Applications Card (matches PDF Overview) */}
      <section className="mobile-recent-section">
        <div className="mobile-recent-head">
          <h3 className="mobile-section-heading">Recent applications</h3>
          <Link to="/applications" className="mobile-view-all-link">
            View all →
          </Link>
        </div>
        {recentApps.length === 0 ? (
          <div className="card" style={{ padding: '1.25rem', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.86rem' }}>
            No applications yet.
          </div>
        ) : (
          <div className="card mobile-recent-card">
            {recentApps.slice(0, 5).map((app) => (
              <button
                key={app.id}
                type="button"
                className="mobile-recent-row"
                onClick={() => setViewingAppId(app.id)}
              >
                <span className="mobile-recent-left">
                  <span className="mobile-recent-company">{app.company}</span>
                  <span className="mobile-recent-role">{app.role}</span>
                </span>
                <span className="mobile-recent-right">
                  <Badge status={app.status} />
                  <span className="mobile-recent-salary tabular-num">{formatSalary(app.salary)}</span>
                </span>
              </button>
            ))}
          </div>
        )}
      </section>

      {/* Recent Applications Table (desktop) */}
      <div className="card desktop-only-card" style={{ marginBottom: '1.75rem' }}>
        <div className="card-header" style={{ flexWrap: 'wrap', gap: '0.75rem' }}>
          <h3 className="card-title">Recent applications</h3>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
            <div style={{ position: 'relative' }}>
              <Search
                size={14}
                style={{ position: 'absolute', left: '0.7rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-subtle)' }}
              />
              <input
                id="dashboard-recent-search"
                name="recent_search"
                type="text"
                className="form-input"
                placeholder="Search..."
                aria-label="Search recent applications"
                value={tableSearch}
                onChange={(e) => setTableSearch(e.target.value)}
                style={{ height: '34px', paddingLeft: '2rem', fontSize: '0.82rem', width: '170px' }}
              />
            </div>

            <select
              id="dashboard-recent-status"
              name="recent_status"
              className="form-input"
              value={tableStatus}
              onChange={(e) => setTableStatus(e.target.value)}
              aria-label="Filter recent applications by status"
              style={{ height: '34px', fontSize: '0.82rem', width: '130px', padding: '0 0.6rem' }}
            >
              <option value="">All statuses</option>
              <option value="Applied">Applied</option>
              <option value="Interview">Interview</option>
              <option value="Offer">Offer</option>
              <option value="Rejected">Rejected</option>
            </select>

            <Link
              to="/applications"
              style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--accent)', display: 'inline-flex', alignItems: 'center', gap: '0.2rem' }}
            >
              View all <ArrowUpRight size={14} />
            </Link>
          </div>
        </div>

        {filteredRecent.length === 0 ? (
          <div style={{ padding: '2rem 0', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.88rem' }}>
            No matching applications. Add an application to start tracking your pipeline.
          </div>
        ) : (
          <div className="table-wrapper" style={{ border: 'none', boxShadow: 'none' }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Company</th>
                  <th>Job title</th>
                  <th>Salary</th>
                  <th>Status</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredRecent.map((app) => (
                  <tr key={app.id}>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                        <span className="company-avatar" style={{ width: '30px', height: '30px', fontSize: '0.72rem' }}>
                          {app.company.slice(0, 2).toUpperCase()}
                        </span>
                        <span style={{ fontWeight: 600, color: 'var(--text-main)' }}>{app.company}</span>
                      </div>
                    </td>
                    <td style={{ color: 'var(--text-muted)' }}>{app.role}</td>
                    <td className="tabular-num" style={{ fontWeight: 600 }}>{formatSalary(app.salary)}</td>
                    <td><Badge status={app.status} /></td>
                    <td style={{ textAlign: 'right' }}>
                      <button
                        type="button"
                        className="btn-icon btn-ghost"
                        onClick={() => setViewingAppId(app.id)}
                        title="View details"
                        aria-label={`View ${app.company}`}
                      >
                        <Eye size={15} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Quick Actions Grid (desktop) */}
      <div className="desktop-only-block" style={{ marginBottom: '1.5rem' }}>
        <h3
          style={{
            fontSize: '1.05rem',
            fontWeight: 700,
            color: 'var(--text-main)',
            marginBottom: '1rem',
            letterSpacing: '-0.01em',
          }}
        >
          Quick actions
        </h3>
        <QuickActions
          onAddApplication={() => setIsAppModalOpen(true)}
          onAddInterview={handleOpenInterviewModal}
        />
      </div>

      {/* Modals */}
      <ApplicationFormModal
        isOpen={isAppModalOpen}
        onClose={() => setIsAppModalOpen(false)}
        onSubmit={handleCreateApplication}
        isLoading={isSubmitting}
      />

      <ApplicationDetailModal
        applicationId={viewingAppId}
        isOpen={viewingAppId !== null}
        onClose={() => setViewingAppId(null)}
      />

      <InterviewFormModal
        isOpen={isInterviewModalOpen}
        onClose={() => setIsInterviewModalOpen(false)}
        onSubmit={handleCreateInterview}
        isLoading={isSubmitting}
      />
    </div>
  );
};
