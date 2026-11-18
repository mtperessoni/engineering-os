import { z } from 'zod';

export const projectIdParams = z.object({ id: z.string().uuid() });

export const createProjectBody = z.object({ name: z.string().trim().min(1).max(120) });

export type Project = {
  id: string;
  name: string;
  created_at: string;
};
