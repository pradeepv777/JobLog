import React, { useState, useEffect, useCallback } from 'react';
import { peekCachedGet } from '../api/client';
import { resumeApi } from '../api/resume';
import { ResumeMetadata } from '../types/resume';
import { ResumeUploader } from '../components/resume/ResumeUploader';
import { LoadingSpinner } from '../components/ui/LoadingSpinner';
import { useToast } from '../context/ToastContext';
import { FileText, Check, Upload, Download, Trash2 } from 'lucide-react';

const MAX_PDF_SIZE = 5 * 1024 * 1024;

export const ResumePage: React.FC = () => {
  const initialResume = peekCachedGet<ResumeMetadata>('/resume');
  const [resume, setResume] = useState<ResumeMetadata | null>(() => (initialResume?.filename ? initialResume : null));
  const [isLoading, setIsLoading] = useState<boolean>(() => !initialResume);
  const [isUploading, setIsUploading] = useState<boolean>(false);
  const [isDownloading, setIsDownloading] = useState<boolean>(false);
  const [isDeleting, setIsDeleting] = useState<boolean>(false);

  const { showSuccess, showError } = useToast();

  const fetchResume = useCallback(async () => {
    if (!peekCachedGet('/resume')) {
      setIsLoading(true);
    }
    try {
      const data = await resumeApi.getResume();
      setResume(data.filename ? data : null);
    } catch (err: any) {
      showError('Resume Error', err.message || 'Could not fetch resume metadata.');
    } finally {
      setIsLoading(false);
    }
  }, [showError]);

  useEffect(() => {
    fetchResume();
  }, [fetchResume]);

  const handleUpload = async (file: File) => {
    if (file.type !== 'application/pdf') {
      showError('Invalid File', 'Only PDF files are allowed.');
      return;
    }
    if (file.size > MAX_PDF_SIZE) {
      showError('File Too Large', 'Resume must be 5 MB or smaller.');
      return;
    }
    setIsUploading(true);
    try {
      const res = await resumeApi.uploadResume(file);
      showSuccess('Resume Uploaded', res.message || 'Resume saved successfully.');
      setResume({ filename: res.filename });
    } catch (err: any) {
      showError('Upload Failed', err.message || 'Could not upload PDF resume.');
    } finally {
      setIsUploading(false);
    }
  };

  const handleDownload = async () => {
    if (!resume?.filename) return;
    setIsDownloading(true);
    try {
      await resumeApi.downloadResume(resume.filename);
      showSuccess('Download Started', 'Your PDF resume is downloading.');
    } catch (err: any) {
      showError('Download Failed', err.message || 'Could not download resume.');
    } finally {
      setIsDownloading(false);
    }
  };

  const handleDelete = async () => {
    setIsDeleting(true);
    try {
      await resumeApi.deleteResume();
      showSuccess('Resume Deleted', 'Resume removed from server.');
      setResume(null);
    } catch (err: any) {
      showError('Delete Failed', err.message || 'Could not delete resume.');
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div>
      <div style={{ marginBottom: '1.75rem' }}>
        <div className="page-eyebrow-mobile" style={{ fontSize: '0.66rem', fontWeight: 700, letterSpacing: '0.12em', color: 'var(--text-subtle)', marginBottom: '0.25rem' }}>
          WORKSPACE / DOCUMENTS
        </div>
        <h2 style={{ fontSize: '1.75rem', fontWeight: 800, color: 'var(--text-main)', letterSpacing: '-0.03em' }}>
          Resume Manager
        </h2>
        <p style={{ fontSize: '0.875rem', color: 'var(--text-muted)', marginTop: '0.2rem' }}>
          Upload your master PDF resume (max 5 MB) for quick reuse and ATS keyword matching.
        </p>
      </div>

      {isLoading ? (
        <LoadingSpinner message="Checking resume status..." />
      ) : (
        <>
          <div className="card mobile-resume-card">
            <div className="mobile-resume-preview">
              <div className="mobile-resume-preview-icon">
                <FileText size={24} />
              </div>
              <span className="mobile-resume-preview-label">MASTER PDF</span>
            </div>
            <div className="mobile-resume-info">
              <h3 className="mobile-resume-heading">
                {resume?.filename ? 'Master Resume on File' : 'No Master Resume Yet'}
              </h3>
              <p className="mobile-resume-filename">
                {resume?.filename || 'Upload a PDF (max 5 MB) to reuse across applications.'}
              </p>
              {resume?.filename && (
                <div className="mobile-resume-verified">
                  <Check size={14} />
                  <span>PDF verified</span>
                </div>
              )}
            </div>
            <div className="mobile-resume-actions">
              <label className="mobile-resume-primary-btn">
                <Upload size={16} />
                <span>{isUploading ? 'Uploading...' : resume?.filename ? 'Replace PDF' : 'Upload PDF'}</span>
                <input
                  type="file"
                  accept="application/pdf"
                  hidden
                  disabled={isUploading}
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    e.target.value = '';
                    if (file) handleUpload(file);
                  }}
                />
              </label>
              {resume?.filename && (
                <>
                  <button
                    type="button"
                    className="mobile-resume-secondary-btn"
                    onClick={handleDownload}
                    disabled={isDownloading}
                  >
                    <Download size={16} />
                    <span>{isDownloading ? 'Downloading...' : 'Download Resume'}</span>
                  </button>
                  <button
                    type="button"
                    className="mobile-resume-danger-btn"
                    onClick={handleDelete}
                    disabled={isDeleting}
                  >
                    <Trash2 size={15} />
                    <span>{isDeleting ? 'Removing...' : 'Remove resume'}</span>
                  </button>
                </>
              )}
            </div>
          </div>
          <div className="desktop-only-block">
            <ResumeUploader
              resume={resume}
              onUpload={handleUpload}
              onDownload={handleDownload}
              onDelete={handleDelete}
              isUploading={isUploading}
              isDownloading={isDownloading}
              isDeleting={isDeleting}
            />
          </div>
        </>
      )}
    </div>
  );
};
