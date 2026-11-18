import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import { BadRequestError, NotFoundError } from './shared/errors';
import { createProjectsModule } from './modules/projects';
import { query } from './shared/db';

export function createApp() {
  const app = express();
  app.use(express.json());

  const projects = createProjectsModule({ query });
  app.use('/projects', projects.router);

  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof BadRequestError) {
      res.status(400).json({ error: err.message });
      return;
    }
    if (err instanceof NotFoundError) {
      res.status(404).json({ error: err.message });
      return;
    }
    res.status(500).json({ error: 'internal error' });
  });

  return app;
}
