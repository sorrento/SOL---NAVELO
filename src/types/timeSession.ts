export type TimeSessionSource = 'timer' | 'manual';

export interface TimeSession {
  id: string;
  projectName: string;
  subSection?: string;
  note?: string;
  devId: string;
  devName: string;
  devEmail?: string;
  startedAt: string; // ISO 8601
  endedAt?: string;  // ISO 8601 (undefined mientras el timer está corriendo)
  source: TimeSessionSource;
  createdAt: string;
  updatedAt: string;
}
