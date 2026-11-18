import type { Db } from '../../shared/db';
import { createProjectsRepository } from './repository';
import { createProjectsRouter } from './routes';
import { createProjectsService } from './service';

export type { Project, ProjectPage } from './schema';

export function createProjectsModule(db: Db) {
  const service = createProjectsService(createProjectsRepository(db));
  return { service, router: createProjectsRouter(service) };
}
