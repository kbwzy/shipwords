import { createCore } from '@shipwords/core/server';
import { createJobs } from '@shipwords/jobs/handlers';
import { sendGa4Purchase } from '~/lib/ga4-mp.server';
import site from '../site.config';
import models from '../site.models';

// Server singleton: route files only delegate; business logic lives in packages.
export const core = createCore(site, {
  onPaymentGranted: (event) => sendGa4Purchase(event, { db: core.db, env: core.env }),
});
export const jobsApi = createJobs(core, models);
