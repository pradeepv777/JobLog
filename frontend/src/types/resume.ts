export interface ResumeMetadata {
  filename: string | null;
}

export interface ResumeUploadResponse {
  message: string;
  filename: string;
  resume_path?: string;
}
