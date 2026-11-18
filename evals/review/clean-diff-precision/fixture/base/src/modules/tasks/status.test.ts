import { describe, expect, it } from 'vitest';
import { isFinished, statusLabel } from './status';
import type { Task } from './status';

function makeTask(overrides: Partial<Task> = {}): Task {
  return { id: 'task-1', title: 'Write the docs', status: 'open', ...overrides };
}

describe('task status', () => {
  it('labels every status', () => {
    const labels = (['open', 'in_progress', 'done'] as const).map(statusLabel);

    expect(labels).toEqual(['Open', 'In progress', 'Done']);
  });

  it('treats a done task as finished', () => {
    const task = makeTask({ status: 'done' });

    expect(isFinished(task)).toBe(true);
  });

  it('treats an open task as not finished', () => {
    const task = makeTask();

    expect(isFinished(task)).toBe(false);
  });
});
