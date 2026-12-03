/**
 * CoolCloud 27 app spaces.
 *
 * 27 collapses the catalogue into eight working spaces. A space owns the
 * sidebar while one of its apps is open, and each space is built from apps
 * that already ship with CoolCloud instead of a second copy of their code.
 */

export const SPACES = [
  {
    id: 'files',
    name: 'Files',
    icon: 'ri-folder-3-fill',
    accent: '#2f6f8f',
    blurb: 'Every file, folder, share, version and scan in one place.',
    apps: ['cc:files', 'cc:file-hub', 'cc:file-activity', 'cc:secure-sharing', 'cc:pdf-tools', 'cc:media-library', 'cc:templates-library', 'cc:version-compare', 'cc:backup-restore', 'cc:media-inbox'],
    nav: [
      { id: 'all', label: 'All files', icon: 'ri-folder-3-line', route: 'cc:files' },
      { id: 'recent', label: 'Recent', icon: 'ri-history-line', route: 'cc:file-activity' },
      { id: 'shared', label: 'Shared', icon: 'ri-share-forward-line', route: 'cc:secure-sharing' },
      { id: 'templates', label: 'Templates', icon: 'ri-file-copy-2-line', route: 'cc:templates-library' },
      { id: 'trash', label: 'Trash', icon: 'ri-delete-bin-6-line', action: 'files:trash' },
      { id: 'junk', label: 'Junk', icon: 'ri-spam-2-line', route: 'cc:media-inbox' },
      { id: 'versions', label: 'Versions', icon: 'ri-git-branch-line', route: 'cc:version-compare' },
      { id: 'defender', label: 'Defender', icon: 'ri-shield-check-line', route: 'advisor' },
      { id: 'blocked', label: 'Blocked', icon: 'ri-forbid-2-line', action: 'blocked' },
      { id: 'backup', label: 'Backup', icon: 'ri-archive-2-line', route: 'cc:backup-restore' }
    ]
  },
  {
    id: 'mail',
    name: 'Mail',
    icon: 'ri-mail-fill',
    accent: '#4a6485',
    blurb: 'Inbox, compose, drafts and the people behind every thread.',
    apps: ['cc:mail', 'cc:contacts'],
    nav: [
      { id: 'inbox', label: 'Inbox', icon: 'ri-inbox-line', route: 'cc:mail', click: '[data-view="inbox"]' },
      { id: 'sent', label: 'Sent', icon: 'ri-send-plane-line', route: 'cc:mail', click: '[data-view="sent"]' },
      { id: 'drafts', label: 'Drafts', icon: 'ri-draft-line', route: 'cc:mail', click: '[data-view="drafts"]' },
      { id: 'settings', label: 'Mail settings', icon: 'ri-settings-3-line', route: 'cc:mail', click: '[data-view="settings"]' },
      { id: 'contacts', label: 'Contacts', icon: 'ri-contacts-book-2-line', route: 'cc:contacts' }
    ]
  },
  {
    id: 'calendar',
    name: 'Calendar',
    icon: 'ri-calendar-2-fill',
    accent: '#3c6ea5',
    blurb: 'Month, week and the bookings that other people make with you.',
    apps: ['cc:calendar', 'cc:booking', 'cc:resource-booking'],
    nav: [
      { id: 'month', label: 'Month', icon: 'ri-calendar-line', route: 'cc:calendar', click: '[data-view="month"]' },
      { id: 'week', label: 'Week', icon: 'ri-calendar-2-line', route: 'cc:calendar', click: '[data-view="week"]' },
      { id: 'booking', label: 'Booking links', icon: 'ri-calendar-check-line', route: 'cc:booking' },
      { id: 'resources', label: 'Resources', icon: 'ri-building-4-line', route: 'cc:resource-booking' }
    ]
  },
  {
    id: 'work',
    name: 'Work',
    icon: 'ri-layout-grid-fill',
    accent: '#2f7f95',
    blurb: 'Tasks, projects, docs, whiteboards and everything in between.',
    apps: [
      'cc:tasks', 'cc:projects', 'cc:docs', 'cc:workspace', 'cc:sprints', 'cc:goals', 'cc:notes',
      'cc:whiteboards', 'cc:time', 'cc:forms', 'cc:templates', 'cc:automations', 'cc:dashboards',
      'cc:calendar'
    ],
    nav: [
      { id: 'tasks', label: 'Tasks', icon: 'ri-checkbox-circle-line', route: 'cc:tasks' },
      { id: 'projects', label: 'Projects', icon: 'ri-folder-chart-line', route: 'cc:projects' },
      { id: 'docs', label: 'Docs', icon: 'ri-file-text-line', route: 'cc:docs' },
      { id: 'whiteboards', label: 'Whiteboards', icon: 'ri-artboard-line', route: 'cc:whiteboards' },
      { id: 'goals', label: 'Goals', icon: 'ri-focus-3-line', route: 'cc:goals' },
      { id: 'sprints', label: 'Sprints', icon: 'ri-run-line', route: 'cc:sprints' },
      { id: 'time', label: 'Time', icon: 'ri-timer-line', route: 'cc:time' },
      { id: 'forms', label: 'Forms', icon: 'ri-survey-line', route: 'cc:forms' },
      { id: 'automations', label: 'Automations', icon: 'ri-flashlight-line', route: 'cc:automations' },
      { id: 'dashboards', label: 'Dashboards', icon: 'ri-bar-chart-box-line', route: 'cc:dashboards' }
    ]
  },
  {
    id: 'connect',
    name: 'Connect',
    icon: 'ri-chat-3-fill',
    accent: '#2b6fb5',
    blurb: 'Channels, direct messages and rooms that turn into meetings.',
    apps: ['cc:connect', 'cc:meet', 'meet'],
    nav: [
      { id: 'channels', label: 'Channels', icon: 'ri-hashtag', route: 'cc:connect' },
      { id: 'meet', label: 'Meet', icon: 'ri-vidicon-line', route: 'cc:meet' },
      { id: 'members', label: 'People', icon: 'ri-group-line', route: 'cc:contacts' }
    ]
  },
  {
    id: 'customers',
    name: 'Customers',
    icon: 'ri-team-fill',
    accent: '#7a5b3f',
    blurb: 'CRM, help desk, surveys and the portal your customers use.',
    apps: [
      'cc:crm', 'cc:helpdesk', 'cc:support-portal', 'cc:help-center', 'cc:feedback-board',
      'cc:surveys', 'cc:customer-community', 'cc:customer-training', 'cc:status-page',
      'cc:service-request', 'cc:service-dashboard', 'cc:quality-checks', 'cc:nonprofit-ops'
    ],
    nav: [
      { id: 'crm', label: 'CRM', icon: 'ri-contacts-line', route: 'cc:crm' },
      { id: 'helpdesk', label: 'Help desk', icon: 'ri-customer-service-2-line', route: 'cc:helpdesk' },
      { id: 'portal', label: 'Support portal', icon: 'ri-door-open-line', route: 'cc:support-portal' },
      { id: 'help', label: 'Help center', icon: 'ri-question-answer-line', route: 'cc:help-center' },
      { id: 'feedback', label: 'Feedback', icon: 'ri-feedback-line', route: 'cc:feedback-board' },
      { id: 'surveys', label: 'Surveys', icon: 'ri-survey-line', route: 'cc:surveys' },
      { id: 'status', label: 'Status page', icon: 'ri-signal-tower-line', route: 'cc:status-page' }
    ]
  },
  {
    id: 'developer',
    name: 'Developer',
    icon: 'ri-code-s-slash-fill',
    accent: '#55679b',
    blurb: 'Backlog, releases, on-call, API catalog and device fleet.',
    apps: [
      'cc:eng-tracker', 'cc:backlog', 'cc:issues', 'cc:code-review', 'cc:release-manager',
      'cc:api-catalog', 'cc:adr', 'cc:dev-portal', 'cc:oncall', 'cc:feature-flags',
      'cc:tech-debt', 'cc:eng-capacity', 'uem'
    ],
    nav: [
      { id: 'backlog', label: 'Backlog', icon: 'ri-list-check-3', route: 'cc:backlog' },
      { id: 'issues', label: 'Issues', icon: 'ri-bug-line', route: 'cc:issues' },
      { id: 'reviews', label: 'Code review', icon: 'ri-git-pull-request-line', route: 'cc:code-review' },
      { id: 'releases', label: 'Releases', icon: 'ri-rocket-line', route: 'cc:release-manager' },
      { id: 'apis', label: 'API catalog', icon: 'ri-plug-line', route: 'cc:api-catalog' },
      { id: 'adr', label: 'Decisions', icon: 'ri-git-commit-line', route: 'cc:adr' },
      { id: 'flags', label: 'Feature flags', icon: 'ri-toggle-line', route: 'cc:feature-flags' },
      { id: 'oncall', label: 'On-call', icon: 'ri-alarm-warning-line', route: 'cc:oncall' },
      { id: 'devices', label: 'Devices', icon: 'ri-device-line', route: 'uem' }
    ]
  },
  {
    id: 'cody',
    name: 'Cody',
    icon: 'ri-sparkling-2-fill',
    accent: '#4facfe',
    blurb: 'One AI assistant with the whole workspace, review-first and cited.',
    apps: ['cc:assistant'],
    nav: []
  }
];

export const SPACE_BY_ID = Object.fromEntries(SPACES.map((space) => [space.id, space]));

const APP_TO_SPACE = new Map();
for (const space of SPACES) for (const app of space.apps) APP_TO_SPACE.set(app, space.id);

export function spaceForApp(appId) {
  const id = String(appId || '');
  if (APP_TO_SPACE.has(id)) return SPACE_BY_ID[APP_TO_SPACE.get(id)];
  if (id === 'home') return SPACE_BY_ID.files;
  return null;
}

/** Remix icons for the installed apps, keyed by route id. */
export const APP_ICONS = {
  home: 'ri-home-5-fill',
  files: 'ri-folder-3-fill',
  'cc:files': 'ri-folder-3-fill',
  'cc:file-hub': 'ri-folders-fill',
  'cc:file-activity': 'ri-pulse-line',
  'cc:secure-sharing': 'ri-share-forward-fill',
  'cc:pdf-tools': 'ri-file-pdf-2-fill',
  'cc:media-library': 'ri-gallery-fill',
  'cc:templates-library': 'ri-file-copy-2-fill',
  'cc:version-compare': 'ri-git-branch-fill',
  'cc:backup-restore': 'ri-archive-2-fill',
  'cc:media-inbox': 'ri-inbox-unarchive-fill',
  'cc:mail': 'ri-mail-fill',
  'cc:contacts': 'ri-contacts-book-2-fill',
  'cc:calendar': 'ri-calendar-2-fill',
  'cc:booking': 'ri-calendar-check-fill',
  'cc:resource-booking': 'ri-building-4-fill',
  'cc:tasks': 'ri-checkbox-circle-fill',
  'cc:projects': 'ri-folder-chart-fill',
  'cc:docs': 'ri-file-text-fill',
  'cc:workspace': 'ri-layout-grid-fill',
  'cc:sprints': 'ri-run-fill',
  'cc:goals': 'ri-focus-3-fill',
  'cc:notes': 'ri-sticky-note-fill',
  'cc:whiteboards': 'ri-artboard-fill',
  'cc:time': 'ri-timer-fill',
  'cc:forms': 'ri-survey-fill',
  'cc:templates': 'ri-file-copy-fill',
  'cc:automations': 'ri-flashlight-fill',
  'cc:dashboards': 'ri-bar-chart-box-fill',
  'cc:connect': 'ri-chat-3-fill',
  'cc:meet': 'ri-vidicon-fill',
  meet: 'ri-vidicon-fill',
  'cc:crm': 'ri-contacts-fill',
  'cc:helpdesk': 'ri-customer-service-2-fill',
  'cc:support-portal': 'ri-door-open-fill',
  'cc:help-center': 'ri-question-answer-fill',
  'cc:feedback-board': 'ri-feedback-fill',
  'cc:surveys': 'ri-survey-fill',
  'cc:customer-community': 'ri-group-2-fill',
  'cc:customer-training': 'ri-graduation-cap-fill',
  'cc:status-page': 'ri-signal-tower-fill',
  'cc:service-request': 'ri-service-fill',
  'cc:service-dashboard': 'ri-dashboard-2-fill',
  'cc:quality-checks': 'ri-check-double-fill',
  'cc:nonprofit-ops': 'ri-heart-3-fill',
  'cc:eng-tracker': 'ri-code-box-fill',
  'cc:backlog': 'ri-list-check-3',
  'cc:issues': 'ri-bug-fill',
  'cc:code-review': 'ri-git-pull-request-fill',
  'cc:release-manager': 'ri-rocket-fill',
  'cc:api-catalog': 'ri-plug-fill',
  'cc:adr': 'ri-git-commit-fill',
  'cc:dev-portal': 'ri-terminal-box-fill',
  'cc:oncall': 'ri-alarm-warning-fill',
  'cc:feature-flags': 'ri-toggle-fill',
  'cc:tech-debt': 'ri-scales-3-fill',
  'cc:eng-capacity': 'ri-speed-up-fill',
  uem: 'ri-device-fill',
  'cc:assistant': 'ri-sparkling-2-fill',
  cody: 'ri-sparkling-2-fill',
  admin: 'ri-settings-5-fill',
  store: 'ri-store-3-fill',
  apps: 'ri-apps-2-fill',
  setup: 'ri-route-fill',
  me: 'ri-user-settings-fill',
  search: 'ri-search-line',
  viewer: 'ri-eye-line'
};

export function iconFor(appId) {
  return APP_ICONS[appId] || 'ri-apps-2-line';
}

export function accentFor(appId) {
  const space = spaceForApp(appId);
  if (space) return space.accent;
  return '#2c6e8f';
}

/** The eight apps a new v27 workspace starts with, in order. */
export const STARTER_SPACES = SPACES.filter((space) => space.id !== 'cody');
export const BASIC_APPS = ['cc:files', 'cc:mail', 'cc:calendar', 'cc:tasks', 'cc:projects', 'cc:connect', 'meet', 'cc:assistant'];

/**
 * Consumer and hobby apps that 27 leaves out of the business workspace. They
 * stay installed for anyone who opens 26; 27 simply does not surface them.
 * Anything merged into a space is hidden as well, so the catalogue shows the
 * space instead of two copies of the same idea.
 */
export const HIDDEN_APPS = new Set([
  'cc:file-hub',
  'cc:file-activity',
  'cc:media-library',
  'cc:templates-library',
  'cc:version-compare',
  'cc:media-inbox',
  'cc:media',
  'cc:media-diary',
  'cc:automation-library',
  'cc:backup-checklist',
  'cc:emergency-info',
  'cc:family-calendar',
  'cc:family-media',
  'cc:game-library',
  'cc:home-inventory',
  'cc:home-lab-changelog',
  'cc:home-lab-inventory',
  'cc:home-maintenance',
  'cc:household-chores',
  'cc:maintenance-calendar',
  'cc:meal-planner',
  'cc:music-library',
  'cc:neighborhood-requests',
  'cc:personal-admin',
  'cc:personal-media',
  'cc:pet-care',
  'cc:photos-memories',
  'cc:podcast-shelf',
  'cc:reading-library',
  'cc:music-library',
  'cc:service-directory',
  'cc:trip-organizer',
  'cc:vehicle-manager',
  'cc:volunteer-coordinator',
  'cc:watchlist',
  'cc:club-hub',
  'cc:event-operations',
  'cc:resource-booking'
]);

const CONSUMER_CATEGORIES = new Set(['Personal & home', 'Community & groups', 'Self-hosting']);

export function isHidden(app) {
  if (!app) return false;
  const id = app.id;
  if (HIDDEN_APPS.has(id)) return true;
  if (CONSUMER_CATEGORIES.has(app.category)) return true;
  return false;
}

/** Name of the space an app belongs to, for a breadcrumb. */
export function spaceName(appId, apps = []) {
  const space = spaceForApp(appId);
  if (space) return space.name;
  const meta = apps.find((app) => app.id === appId);
  if (meta) return meta.name;
  const map = { home: 'Home', apps: 'All apps', setup: 'Setup', search: 'Search', admin: 'Admin', me: 'Account' };
  return map[appId] || String(appId || '').replace(/^cc:/, '');
}
