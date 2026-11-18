import type { Db } from '../../shared/db';
import type { Project } from './schema';

export function createProjectsRepository(db: Db) {
  return {
    async findById(id: string): Promise<Project | null> {
      const rows = await db.query<Project>(
        'SELECT id, name, created_at FROM projects WHERE id = $1',
        [id],
      );
      return rows[0] ?? null;
    },

    async insert(name: string): Promise<Project> {
      const rows = await db.query<Project>(
        'INSERT INTO projects (name) VALUES ($1) RETURNING id, name, created_at',
        [name],
      );
      return rows[0] as Project;
    },

    async listAll(): Promise<Project[]> {
      return db.query<Project>(
        'SELECT id, name, created_at FROM projects ORDER BY created_at DESC, id DESC',
        [],
      );
    },
  };
}

export type ProjectsRepository = ReturnType<typeof createProjectsRepository>;
