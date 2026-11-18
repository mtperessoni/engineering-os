import { assertNever } from '../../shared/assert';

export type TaskStatus = 'open' | 'in_progress' | 'done';

export type Task = {
  id: string;
  title: string;
  status: TaskStatus;
};

export function statusLabel(status: TaskStatus): string {
  switch (status) {
    case 'open':
      return 'Open';
    case 'in_progress':
      return 'In progress';
    case 'done':
      return 'Done';
    default:
      return assertNever(status);
  }
}

export function isFinished(task: Task): boolean {
  return task.status === 'done';
}
