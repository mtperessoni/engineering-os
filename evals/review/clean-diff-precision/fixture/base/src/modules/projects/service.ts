import { NotFoundError } from '../../shared/errors';
import type { ProjectsRepository } from './repository';
import type { Project } from './schema';

export function createProjectsService(repo: ProjectsRepository) {
  return {
    async getProject(id: string): Promise<Project> {
      const project = await repo.findById(id);
      if (project === null) {
        throw new NotFoundError(`project ${id} not found`);
      }
      return project;
    },

    async createProject(name: string): Promise<Project> {
      return repo.insert(name);
    },

    async listProjects(): Promise<{ items: Project[] }> {
      return { items: await repo.listAll() };
    },
  };
}

export type ProjectsService = ReturnType<typeof createProjectsService>;
