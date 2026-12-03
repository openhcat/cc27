import { CUSTOMER_APPS } from './suite-phase1/customers.js';
import { COMMUNITY_APPS } from './suite-phase1/community.js';
import { FILES_APPS } from './suite-phase1/files.js';
import { MEDIA_APPS } from './suite-phase1/media.js';
import { PERSONAL_APPS } from './suite-phase1/personal.js';
import { SELFHOST_APPS } from './suite-phase1/selfhost.js';

/** Phase 1 catalogue apps, all served by the same advanced collection surface. */
export const PHASE1_CONFIGS = {
  ...FILES_APPS,
  ...CUSTOMER_APPS,
  ...MEDIA_APPS,
  ...PERSONAL_APPS,
  ...COMMUNITY_APPS,
  ...SELFHOST_APPS
};

export const PHASE1_APPS = Object.entries(PHASE1_CONFIGS).map(([id, config]) => ({
  id,
  title: config.title,
  category: config.category,
  description: config.description,
  icon: config.icon,
  accent: config.accent,
  collection: config.collection
}));
