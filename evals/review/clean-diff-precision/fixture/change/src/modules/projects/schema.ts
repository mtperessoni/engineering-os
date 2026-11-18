import { z } from 'zod';

export const projectIdParams = z.object({ id: z.string().uuid() });

export const createProjectBody = z.object({ name: z.string().trim().min(1).max(120) });

export const listProjectsQuery = z.object({
  limit: z.coerce.number().int().min(1).max(99).default(20),
  cursor: z.string().min(1).optional(),
});

export type ListProjectsQuery = z.infer<typeof listProjectsQuery>;

export type Project = {
  id: string;
  name: string;
  created_at: string;
};

export type ProjectPage = {
  items: Project[];
  next_cursor: string | null;
};
