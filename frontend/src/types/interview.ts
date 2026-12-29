export type InterviewResult = 'Scheduled' | 'Completed' | 'Cancelled';

export interface InterviewCreate {
  application_id: number;
  round: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:MM:SS
  interviewer: string;
  notes: string;
  result: InterviewResult;
}

export type InterviewUpdate = Omit<InterviewCreate, 'application_id'>;

export interface InterviewRead extends InterviewCreate {
  id: number;
}

export interface InterviewWithAppRead extends InterviewRead {
  company: string;
  role: string;
}
