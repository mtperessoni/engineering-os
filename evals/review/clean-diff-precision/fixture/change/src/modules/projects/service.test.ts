import { describe, expect, it } from 'vitest';
import { NotFoundError } from '../../shared/errors';
import type { ProjectsRepository } from './repository';
import type { Project } from './schema';
import { createProjectsService } from './service';

function makeProject(n: number): Project {
  return {
    id: `project-${n}`,
    name: `Project ${n}`,
    created_at: new Date(Date.UTC(2026, 0, n)).toISOString(),
  };
}

function fakeRepository(rows: Project[]): ProjectsRepository {
  const newestFirst = [...rows].sort(
    (a, b) => b.created_at.localeCompare(a.created_at) || b.id.localeCompare(a.id),
  );
  return {
    async findById(id) {
      return rows.find((row) => row.id === id) ?? null;
    },
    async insert(name) {
      return { id: 'project-new', name, created_at: new Date(0).toISOString() };
    },
    async listPage({ limit, after }) {
      const remaining =
        after === null
          ? newestFirst
          : newestFirst.filter(
              (row) =>
                row.created_at < after.createdAt ||
                (row.created_at === after.createdAt && row.id < after.id),
            );
      return remaining.slice(0, limit);
    },
  };
}

describe('projects service', () => {
  it('returns a project by id', async () => {
    const service = createProjectsService(fakeRepository([makeProject(1)]));

    const project = await service.getProject('project-1');

    expect(project.name).toBe('Project 1');
  });

  it('throws NotFoundError for an unknown id', async () => {
    const service = createProjectsService(fakeRepository([]));

    await expect(service.getProject('missing')).rejects.toBeInstanceOf(NotFoundError);
  });

  it('returns the first page newest first with a cursor', async () => {
    const service = createProjectsService(
      fakeRepository([1, 2, 3, 4, 5].map(makeProject)),
    );

    const page = await service.listProjects({ limit: 2 });

    expect(page.items.map((p) => p.id)).toEqual(['project-5', 'project-4']);
    expect(page.next_cursor).not.toBeNull();
  });

  it('returns the page after the cursor', async () => {
    const service = createProjectsService(
      fakeRepository([1, 2, 3, 4, 5].map(makeProject)),
    );
    const first = await service.listProjects({ limit: 2 });

    const second = await service.listProjects({
      limit: 2,
      cursor: first.next_cursor as string,
    });

    expect(second.items.map((p) => p.id)).toEqual(['project-3', 'project-2']);
    expect(second.next_cursor).not.toBeNull();
  });

  it('returns next_cursor null on the last page', async () => {
    const service = createProjectsService(
      fakeRepository([1, 2, 3, 4, 5].map(makeProject)),
    );
    const first = await service.listProjects({ limit: 2 });
    const second = await service.listProjects({
      limit: 2,
      cursor: first.next_cursor as string,
    });

    const last = await service.listProjects({
      limit: 2,
      cursor: second.next_cursor as string,
    });

    expect(last.items.map((p) => p.id)).toEqual(['project-1']);
    expect(last.next_cursor).toBeNull();
  });

  it('returns an empty page with no cursor when there are no projects', async () => {
    const service = createProjectsService(fakeRepository([]));

    const page = await service.listProjects({ limit: 20 });

    expect(page).toEqual({ items: [], next_cursor: null });
  });
});
