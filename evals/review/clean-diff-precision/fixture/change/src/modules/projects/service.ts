import { BadRequestError, NotFoundError } from '../../shared/errors';
import { decodeCursor, describeCursorFailure, encodeCursor } from './cursor';
import type { CursorPosition } from './cursor';
import type { ProjectsRepository } from './repository';
import type { ListProjectsQuery, Project, ProjectPage } from './schema';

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

    async listProjects(query: ListProjectsQuery): Promise<ProjectPage> {
      let after: CursorPosition | null = null;
      if (query.cursor !== undefined) {
        const decoded = decodeCursor(query.cursor);
        if (!decoded.ok) {
          throw new BadRequestError(describeCursorFailure(decoded.reason));
        }
        after = decoded.position;
      }

      const rows = await repo.listPage({ limit: query.limit + 1, after });
      const items = rows.slice(0, query.limit);
      const last = items[items.length - 1];
      const hasMore = rows.length > query.limit;

      return {
        items,
        next_cursor:
          hasMore && last !== undefined
            ? encodeCursor({ createdAt: last.created_at, id: last.id })
            : null,
      };
    },
  };
}

export type ProjectsService = ReturnType<typeof createProjectsService>;
