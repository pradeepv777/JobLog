import React, { useState, useEffect } from 'react';
import { Modal } from '../ui/Modal';
import { Input } from '../ui/Input';
import { Select } from '../ui/Select';
import { Button } from '../ui/Button';
import { ApplicationCreate, ApplicationRead, ApplicationStatus } from '../../types/application';
import { getResumeDisplayName } from '../../api/resume';
import { useCurrency } from '../../context/CurrencyContext';
import { FileText, Upload } from 'lucide-react';

interface ApplicationFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: ApplicationCreate, resumeFile: File | null) => Promise<void>;
  initialData?: ApplicationRead | null;
  isLoading?: boolean;
}

const statusOptions = [
  { value: 'Applied', label: 'Applied' },
  { value: 'Interview', label: 'Interview' },
  { value: 'Offer', label: 'Offer' },
  { value: 'Rejected', label: 'Rejected' },
];

const MAX_PDF_SIZE = 5 * 1024 * 1024;

export const ApplicationFormModal: React.FC<ApplicationFormModalProps> = ({
  isOpen,
  onClose,
  onSubmit,
  initialData,
  isLoading = false,
}) => {
  const { currency } = useCurrency();
  const [company, setCompany] = useState('');
  const [role, setRole] = useState('');
  const [salary, setSalary] = useState('');
  const [status, setStatus] = useState<ApplicationStatus>('Applied');
  const [jobDescription, setJobDescription] = useState('');
  const [jobUrl, setJobUrl] = useState('');
  const [location, setLocation] = useState('');
  const [appliedDate, setAppliedDate] = useState('');
  const [notes, setNotes] = useState('');
  const [resumeFile, setResumeFile] = useState<File | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (initialData) {
      setCompany(initialData.company);
      setRole(initialData.role);
      setSalary(initialData.salary.toString());
      setStatus(initialData.status);
      setJobDescription(initialData.job_description || '');
      setJobUrl(initialData.job_url || '');
      setLocation(initialData.location || '');
      setAppliedDate(initialData.applied_date || '');
      setNotes(initialData.notes || '');
    } else {
      setCompany('');
      setRole('');
      setSalary('');
      setStatus('Applied');
      setJobDescription('');
      setJobUrl('');
      setLocation('');
      setAppliedDate('');
      setNotes('');
    }
    setResumeFile(null);
    setErrors({});
  }, [initialData, isOpen]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] || null;
    if (!file) {
      setResumeFile(null);
      return;
    }
    if (file.type !== 'application/pdf') {
      setErrors((prev) => ({ ...prev, resume: 'Only PDF files are allowed' }));
      setResumeFile(null);
      return;
    }
    if (file.size > MAX_PDF_SIZE) {
      setErrors((prev) => ({ ...prev, resume: 'Resume must be 5 MB or smaller' }));
      setResumeFile(null);
      return;
    }
    setErrors((prev) => {
      const next = { ...prev };
      delete next.resume;
      return next;
    });
    setResumeFile(file);
  };

  const validate = (): boolean => {
    const errs: Record<string, string> = {};

    if (!company.trim() || company.trim().length < 2) {
      errs.company = 'Company must be at least 2 characters';
    } else if (company.trim().length > 100) {
      errs.company = 'Company must be at most 100 characters';
    }

    if (!role.trim() || role.trim().length < 3) {
      errs.role = 'Role must be at least 3 characters';
    } else if (role.trim().length > 100) {
      errs.role = 'Role must be at most 100 characters';
    }

    const salaryNum = parseInt(salary, 10);
    if (isNaN(salaryNum) || salaryNum <= 10000) {
      errs.salary = 'Salary must be greater than 10,000';
    }

    if (!status) {
      errs.status = 'Status is required';
    }

    if (jobUrl.trim() && !/^https?:\/\/\S+/i.test(jobUrl.trim())) {
      errs.job_url = 'Job URL must start with http:// or https://';
    }

    // Require a separate resume PDF when adding a new application
    if (!initialData && !resumeFile) {
      errs.resume = 'Attach a resume PDF for this application';
    }

    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;

    await onSubmit(
      {
        company: company.trim(),
        role: role.trim(),
        salary: parseInt(salary, 10),
        status,
        job_description: jobDescription.trim() || null,
        job_url: jobUrl.trim() || null,
        location: location.trim() || null,
        applied_date: appliedDate || null,
        notes: notes.trim() || null,
      },
      resumeFile
    );
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={initialData ? 'Edit Application' : 'Add New Application'}
    >
      <form onSubmit={handleSubmit} className="auth-form" style={{ gap: '1rem' }}>
        <Input
          label="Company Name"
          placeholder="e.g. Google, Microsoft, Stripe"
          value={company}
          onChange={(e) => setCompany(e.target.value)}
          error={errors.company}
          required
        />

        <Input
          label="Role / Title"
          placeholder="e.g. Software Engineer, Tech Lead"
          value={role}
          onChange={(e) => setRole(e.target.value)}
          error={errors.role}
          required
        />

        <Input
          label={`Annual Salary (${currency})`}
          type="number"
          placeholder="e.g. 1200000"
          value={salary}
          onChange={(e) => setSalary(e.target.value)}
          error={errors.salary}
          helperText="Minimum salary > 10,000"
          required
        />

        <Select
          label="Application Status"
          options={statusOptions}
          value={status}
          onChange={(e) => setStatus(e.target.value as ApplicationStatus)}
          error={errors.status}
        />

        <div className="form-group">
          <label className="form-label" htmlFor="application-resume-input">
            Resume PDF {initialData ? '(optional replacement)' : '*'}
          </label>
          <label
            htmlFor="application-resume-input"
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '0.75rem',
              padding: '0.65rem 0.9rem',
              borderRadius: 'var(--radius-md)',
              border: `2px dashed ${errors.resume ? '#e11d48' : 'var(--border-subtle)'}`,
              backgroundColor: 'var(--bg-subtle)',
              cursor: 'pointer',
              fontSize: '0.85rem',
              color: 'var(--text-main)',
            }}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem', minWidth: 0 }}>
              <FileText size={16} />
              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {resumeFile
                  ? resumeFile.name
                  : initialData?.resume_path
                    ? `Current: ${getResumeDisplayName(initialData.resume_path)}`
                    : 'Choose PDF file (max 5 MB)'}
              </span>
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem', fontWeight: 600, color: 'var(--accent)', flexShrink: 0 }}>
              <Upload size={14} />
              Browse
            </span>
          </label>
          <input
            id="application-resume-input"
            type="file"
            accept="application/pdf"
            onChange={handleFileChange}
            style={{ display: 'none' }}
          />
          {errors.resume && <span className="form-error">{errors.resume}</span>}
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '0.85rem' }}>
          <Input
            label="Location (optional)"
            placeholder="e.g. Remote, Bengaluru"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
          />
          <Input
            label="Applied Date (optional)"
            type="date"
            value={appliedDate}
            onChange={(e) => setAppliedDate(e.target.value)}
          />
        </div>

        <Input
          label="Job URL (optional)"
          type="url"
          placeholder="https://company.com/careers/role"
          value={jobUrl}
          onChange={(e) => setJobUrl(e.target.value)}
          error={errors.job_url}
        />

        <div className="form-group">
          <label className="form-label" htmlFor="application-notes-input">
            Follow-up Notes (optional)
          </label>
          <textarea
            id="application-notes-input"
            className="form-input"
            placeholder="Referral contact, deadlines, interview takeaways..."
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={2}
            style={{ height: 'auto', padding: '0.65rem 0.9rem', resize: 'vertical' }}
          />
        </div>

        <div className="form-group">
          <label className="form-label" htmlFor="application-jd-input">
            Job Description (optional)
          </label>
          <textarea
            id="application-jd-input"
            className="form-input"
            placeholder="Paste job requirements or skills here..."
            value={jobDescription}
            onChange={(e) => setJobDescription(e.target.value)}
            rows={3}
            style={{ height: 'auto', padding: '0.65rem 0.9rem', resize: 'vertical' }}
          />
          <span style={{ fontSize: '0.775rem', color: 'var(--text-subtle)' }}>
            Optional. Lets you run ATS keyword matching against your attached resume PDF.
          </span>
        </div>

        <div className="modal-actions">
          <Button variant="secondary" type="button" onClick={onClose} disabled={isLoading}>
            Cancel
          </Button>
          <Button variant="primary" type="submit" isLoading={isLoading}>
            {initialData ? 'Update Application' : 'Create Application'}
          </Button>
        </div>
      </form>
    </Modal>
  );
};
