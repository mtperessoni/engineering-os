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
  return {
    async findById(id) {
      return rows.find((row) => row.id === id) ?? null;
    },
    async insert(name) {
      return { id: 'project-new', name, created_at: new Date(0).toISOString() };
    },
    async listAll() {
      return [...rows].sort((a, b) => b.created_at.localeCompare(a.created_at));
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

  it('lists projects newest first', async () => {
    const service = createProjectsService(fakeRepository([makeProject(1), makeProject(2)]));

    const page = await service.listProjects();

    expect(page.items.map((p) => p.id)).toEqual(['project-2', 'project-1']);
  });
});
