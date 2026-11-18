import { Router } from 'express';
import { parseInput } from '../../shared/validate';
import type { ProjectsService } from './service';
import { createProjectBody, listProjectsQuery, projectIdParams } from './schema';

export function createProjectsRouter(service: ProjectsService) {
  const router = Router();

  router.get('/', async (req, res, next) => {
    try {
      const query = parseInput(listProjectsQuery, req.query);
      const page = await service.listProjects(query);
      res.status(200).json(page);
    } catch (err) {
      next(err);
    }
  });

  router.get('/:id', async (req, res, next) => {
    try {
      const { id } = parseInput(projectIdParams, req.params);
      res.status(200).json(await service.getProject(id));
    } catch (err) {
      next(err);
    }
  });

  router.post('/', async (req, res, next) => {
    try {
      const { name } = parseInput(createProjectBody, req.body);
      res.status(201).json(await service.createProject(name));
    } catch (err) {
      next(err);
    }
  });

  return router;
}
