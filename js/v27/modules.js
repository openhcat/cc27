/**
 * Route table for the 27 shell. Same modules as 26, loaded lazily so the new
 * chrome costs nothing until an app is opened.
 */

import { PHASE1_APPS } from '../apps/suite-phase1.js';

export const MODULES = {
  search: () => import('../apps/search.js'),
  'cc:workspace': () => import('../apps/workspace.js'),
  me: () => import('../apps/me.js'),
  admin: () => import('../apps/admin.js'),
  store: () => import('../apps/store.js'),
  viewer: () => import('../apps/viewer.js'),
  'cc:files': () => import('../apps/files.js'),
  'cc:calendar': () => import('../apps/calendar.js'),
  'cc:mail': () => import('../apps/mail.js'),
  'cc:contacts': () => import('../apps/contacts.js'),
  'cc:editor': () => import('../apps/editor.js'),
  'cc:projects': () => import('../apps/workspace.js'),
  'cc:tasks': () => import('../apps/workspace.js'),
  'cc:sprints': () => import('../apps/workspace.js'),
  'cc:docs': () => import('../apps/workspace.js'),
  'cc:connect': () => import('../apps/connect.js'),
  'cc:media': () => import('../apps/media.js'),
  'cc:assistant': () => import('../apps/assistant.js'),
  'cc:goals': () => import('../apps/workspace.js'),
  'cc:time': () => import('../apps/suite.js'),
  'cc:forms': () => import('../apps/suite.js'),
  'cc:automations': () => import('../apps/suite.js'),
  'cc:dashboards': () => import('../apps/suite.js'),
  'cc:booking': () => import('../apps/suite.js'),
  'cc:templates': () => import('../apps/suite.js'),
  'cc:whiteboards': () => import('../apps/whiteboards.js'),
  'cc:notes': () => import('../apps/suite.js'),
  'cc:eng-tracker': () => import('../apps/suite.js'),
  'cc:backlog': () => import('../apps/suite.js'),
  'cc:issues': () => import('../apps/suite.js'),
  'cc:code-review': () => import('../apps/suite.js'),
  'cc:release-manager': () => import('../apps/suite.js'),
  'cc:api-catalog': () => import('../apps/suite.js'),
  'cc:adr': () => import('../apps/suite.js'),
  'cc:dev-portal': () => import('../apps/suite.js'),
  'cc:oncall': () => import('../apps/suite.js'),
  'cc:feature-flags': () => import('../apps/suite.js'),
  'cc:tech-debt': () => import('../apps/suite.js'),
  'cc:eng-capacity': () => import('../apps/suite.js'),
  'cc:meet': () => import('../apps/meet.js'),
  'cc:uem': () => import('../apps/uem.js'),
  advisor: () => import('../apps/advisor.js'),
  meet: () => import('../apps/meet.js'),
  uem: () => import('../apps/uem.js')
};

export const TITLES = {
  search: 'Search',
  me: 'Account',
  admin: 'Admin',
  store: 'App Store',
  viewer: 'Preview',
  advisor: 'Defender',
  meet: 'Meet',
  uem: 'Devices',
  'cc:goals': 'Goals',
  'cc:projects': 'Projects',
  'cc:tasks': 'Tasks',
  'cc:sprints': 'Sprints',
  'cc:docs': 'Docs',
  'cc:time': 'Time tracking',
  'cc:forms': 'Intake forms',
  'cc:automations': 'Automations',
  'cc:dashboards': 'Dashboards',
  'cc:booking': 'Booking',
  'cc:templates': 'Templates',
  'cc:whiteboards': 'Whiteboards',
  'cc:notes': 'Notepad',
  'cc:eng-tracker': 'Engineering projects',
  'cc:backlog': 'Backlog & sprint planning',
  'cc:issues': 'Bug & incident tracker',
  'cc:code-review': 'Code review hub',
  'cc:release-manager': 'Release manager',
  'cc:api-catalog': 'API catalog',
  'cc:adr': 'Architecture decisions',
  'cc:dev-portal': 'Developer portal',
  'cc:oncall': 'On-call handoff',
  'cc:feature-flags': 'Feature flags & rollouts',
  'cc:tech-debt': 'Technical debt',
  'cc:eng-capacity': 'Engineering capacity',
  'cc:meet': 'Meet',
  'cc:uem': 'Devices',
  'cc:workspace': 'Workspace',
  'cc:assistant': 'Cody'
};

for (const app of PHASE1_APPS) {
  MODULES[app.id] = () => import('../apps/suite.js');
  TITLES[app.id] = app.title;
}

export const FULL_BLEED = new Set(['viewer', 'cc:connect', 'cc:meet', 'meet']);

export function titleFor(app, params, apps = []) {
  if (app === 'viewer') {
    const path = params.get('path') || '';
    return path.split('/').pop() || 'Preview';
  }
  if (app === 'cc:editor') {
    const file = params.get('file') || '';
    if (file) return file.split('/').pop();
  }
  if (app === 'cc:connect') {
    const room = params.get('room') || '';
    return room ? `#${room.replace(/^dm-/, '')}` : 'Connect';
  }
  const meta = apps.find((item) => item.id === app);
  return meta?.name || TITLES[app] || String(app || '').replace(/^cc:/, '');
}
