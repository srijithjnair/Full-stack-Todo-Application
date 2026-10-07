export type Priority = 'Low' | 'Normal' | 'High';

export interface Task {
  id: number;
  title: string;
  date: string;       // ISO string, e.g. "2026-09-01T00:00:00.000Z"
  priority: Priority;
  completed: boolean;
  createdAt: string;
  updatedAt: string;
}