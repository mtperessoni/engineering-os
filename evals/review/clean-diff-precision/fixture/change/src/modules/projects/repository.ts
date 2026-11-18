import type { Db } from '../../shared/db';
import type { CursorPosition } from './cursor';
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

    // Keyset on (created_at, id) instead of OFFSET: projects created while a
    // client is paging would shift every later OFFSET page and repeat or skip
    // rows, and OFFSET reads and discards every row before the page. The id
    // breaks ties between projects created in the same instant.
    async listPage(args: { limit: number; after: CursorPosition | null }): Promise<Project[]> {
      if (args.after === null) {
        return db.query<Project>(
          `SELECT id, name, created_at FROM projects
           ORDER BY created_at DESC, id DESC
           LIMIT $1`,
          [args.limit],
        );
      }
      return db.query<Project>(
        `SELECT id, name, created_at FROM projects
         WHERE (created_at, id) < ($1, $2)
         ORDER BY created_at DESC, id DESC
         LIMIT $3`,
        [args.after.createdAt, args.after.id, args.limit],
      );
    },
  };
}

export type ProjectsRepository = ReturnType<typeof createProjectsRepository>;
