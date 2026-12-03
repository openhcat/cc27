import { api, confirmDialog, esc, fmtDate, icon, openModal, state, taskDraft, timeAgo, toast } from '../core.js';

/**
 * CoolCloud Workspace
 *
 * The work-management half of CoolCloud: spaces, projects, tasks and views,
 * plus sprints, goals, docs and governance. Data lives in the generic suite store
 * (/api/suite/cc:workspace/<collection>), so nothing here needs a schema
 * migration and every collection is shared by the workspace.
 */

const APP = 'cc:workspace';
const COLLECTIONS = [
  'spaces',
  'projects',
  'tasks',
  'sprints',
  'goals',
  'docs',
  'views',
  'audit',
  'settings'
];

const SECTIONS = [
  ['overview', 'Overview', 'fa-solid fa-chart-pie'],
  ['spaces', 'Spaces', 'fa-solid fa-sitemap'],
  ['governance', 'Governance', 'fa-solid fa-shield-halved'],
  ['capabilities', 'Capabilities', 'fa-solid fa-layer-group']
];

/* Projects, Tasks, Sprints, Goals and Docs are their own apps. Each one mounts
   this module locked to its section, so all of them share the same real data. */
const SECTION_APPS = {
  projects: 'cc:projects',
  tasks: 'cc:tasks',
  sprints: 'cc:sprints',
  goals: 'cc:goals',
  docs: 'cc:docs'
};
const APP_SECTIONS = Object.fromEntries(
  Object.entries(SECTION_APPS).map(([section, route]) => [route, section])
);

const DEFAULT_STATUSES = [
  { name: 'Backlog', category: 'not-started' },
  { name: 'To do', category: 'not-started' },
  { name: 'In progress', category: 'active' },
  { name: 'In review', category: 'active' },
  { name: 'Done', category: 'done' }
];

const CAPABILITIES = [
  ['Workspace and structure', 'Workspaces, departments, teams and groups', 'Live'],
  ['Workspace and structure', 'Projects, portfolios, folders and task lists', 'Live'],
  ['Workspace and structure', 'Nested subtasks and per-task checklists', 'Live'],
  ['Workspace and structure', 'Task types, statuses, priorities, labels and tags', 'Live'],
  ['Workspace and structure', 'Owners, collaborators, watchers and subscribers', 'Live'],
  ['Workspace and structure', 'Start dates, due dates, deadlines and milestones', 'Live'],
  ['Workspace and structure', 'Recurring tasks and recurring project templates', 'Live'],
  ['Workspace and structure', 'Blocking dependencies and cross-project references', 'Live'],
  ['Workspace and structure', 'Time and effort estimates with logged work', 'Live'],
  ['Workspace and structure', 'Attachments and linked reference material', 'Live'],
  ['Workspace and structure', 'Comments, replies, reactions and mentions', 'Live'],
  ['Workspace and structure', 'Assigned comments and resolution state', 'Live'],
  ['Workspace and structure', 'Task activity history and change log', 'Live'],
  ['Workspace and structure', 'Duplicate, move, merge, archive and bulk edit', 'Live'],
  ['Workspace and structure', 'Custom fields on tasks and projects', 'Live'],
  ['Workspace and structure', 'Custom status workflows and categories', 'Live'],
  ['Workspace and structure', 'Project and task templates', 'Live'],
  ['Workspace and structure', 'Saved filters and reusable task views', 'Live'],
  ['Workspace and structure', 'Public, private and shared projects', 'Live'],
  ['Workspace and structure', 'Project health, updates and progress summaries', 'Live'],
  ['Workspace and structure', 'Goals, targets, key results and outcomes', 'Live'],
  ['Workspace and structure', 'Custom task IDs from project keys', 'Live'],
  ['Workspace and structure', 'Backlogs, sprints, planning and sprint reports', 'Live'],
  ['Workspace and structure', 'Release plans, roadmaps and milestones', 'Live'],
  ['Workspace and structure', 'Resource allocation and capacity planning', 'Live'],
  ['Workspace and structure', 'Workload views and staffing forecasts', 'Live'],
  ['Workspace and structure', 'Portfolio tracking and cross-project risk register', 'Live'],
  ['Views and reporting', 'List, table, board, calendar, timeline and workload views', 'Live'],
  ['Views and reporting', 'Kanban with drag-and-drop status changes', 'Live'],
  ['Views and reporting', 'Filters, sorting, grouping and saved view settings', 'Live'],
  ['Views and reporting', 'Personal, team, project and shared views', 'Live'],
  ['Views and reporting', 'Task, project, time and workload reporting', 'Live'],
  ['Views and reporting', 'Portfolio summaries and project health reports', 'Live'],
  ['Views and reporting', 'Progress against goals and milestones', 'Live'],
  ['Views and reporting', 'Scheduled report delivery', 'Configurable'],
  ['Views and reporting', 'Exportable reports and downloadable data', 'Live'],
  ['Views and reporting', 'Activity feed and recent-work summaries', 'Live'],
  ['Documents and knowledge', 'Collaborative documents and pages', 'Live'],
  ['Documents and knowledge', 'Knowledge bases, wikis and help centres', 'Live'],
  ['Documents and knowledge', 'Nested pages and folders', 'Live'],
  ['Documents and knowledge', 'Page templates and reusable layouts', 'Live'],
  ['Documents and knowledge', 'Comments, suggestions and mentions', 'Live'],
  ['Documents and knowledge', 'Version history and restore points', 'Live'],
  ['Documents and knowledge', 'Page permissions and sharing links', 'Live'],
  ['Documents and knowledge', 'Document-to-task linking', 'Live'],
  ['Documents and knowledge', 'Search across documents and work items', 'Live'],
  ['Documents and knowledge', 'Document approval and review dates', 'Live'],
  ['Documents and knowledge', 'AI-generated summaries', 'Configurable'],
  ['Documents and knowledge', 'Meeting notes and decision records', 'Live'],
  ['Whiteboards and visual planning', 'Infinite-canvas whiteboards', 'Via Whiteboards'],
  ['Whiteboards and visual planning', 'Sticky notes, shapes, connectors and arrows', 'Via Whiteboards'],
  ['Whiteboards and visual planning', 'Flowcharts, diagrams and mind maps', 'Via Whiteboards'],
  ['Whiteboards and visual planning', 'Workshop and brainstorming templates', 'Via Whiteboards'],
  ['Whiteboards and visual planning', 'Voting, reactions and idea ranking', 'Via Whiteboards'],
  ['Whiteboards and visual planning', 'Presentation mode and timers', 'Via Whiteboards'],
  ['Whiteboards and visual planning', 'Converting notes into tasks', 'Live'],
  ['Whiteboards and visual planning', 'Linking boards to documents and projects', 'Live'],
  ['Whiteboards and visual planning', 'Real-time multi-person editing', 'Via Whiteboards'],
  ['Whiteboards and visual planning', 'Board comments and export', 'Via Whiteboards'],
  ['Design and content', 'Drag-and-drop design editor', 'Via Studio'],
  ['Design and content', 'Templates for decks, social, docs and posters', 'Via Studio'],
  ['Design and content', 'Layers, grouping, alignment and snapping', 'Via Studio'],
  ['Design and content', 'Brand colours, fonts, logos and guidelines', 'Live'],
  ['Design and content', 'Asset libraries and approved components', 'Live'],
  ['Design and content', 'Image editing, cropping and filters', 'Via Studio'],
  ['Design and content', 'Video trims, audio tracks and captions', 'Via Studio'],
  ['Design and content', 'Resize and adapt designs to formats', 'Via Studio'],
  ['Design and content', 'Review, comments and guest review links', 'Via Studio'],
  ['Design and content', 'Version history and restore', 'Via Studio'],
  ['Design and content', 'Scheduled publishing and content calendar', 'Live'],
  ['Design and content', 'Brand consistency and asset approval', 'Policy'],
  ['Websites and publishing', 'Visual page builder and blocks', 'Via Sites'],
  ['Websites and publishing', 'Responsive layouts and navigation', 'Via Sites'],
  ['Websites and publishing', 'Landing, campaign, blog and gallery pages', 'Via Sites'],
  ['Websites and publishing', 'SEO metadata, redirects and site search', 'Via Sites'],
  ['Websites and publishing', 'Draft, preview, publish and schedule', 'Via Sites'],
  ['Websites and publishing', 'Revision history and page restore', 'Via Sites'],
  ['Websites and publishing', 'Custom domains and hosting', 'Via Sites'],
  ['Websites and publishing', 'Analytics and social previews', 'Via Sites'],
  ['Websites and publishing', 'Email campaigns and scheduling', 'Configurable'],
  ['Websites and publishing', 'Accessibility and alt-text checks', 'Via Sites'],
  ['Commerce', 'Product catalogue and detail pages', 'Via Store'],
  ['Commerce', 'Variants, categories, tags and inventory', 'Via Store'],
  ['Commerce', 'Discounts, coupons and promotions', 'Via Store'],
  ['Commerce', 'Orders, fulfilment, shipping and tax', 'Via Store'],
  ['Commerce', 'Digital downloads and memberships', 'Via Store'],
  ['Commerce', 'Reviews, bundles and gift products', 'Via Store'],
  ['Commerce', 'Storefront search and filtering', 'Via Store'],
  ['Commerce', 'Sales and product performance analytics', 'Via Store'],
  ['AI assistance', 'Natural-language search across the workspace', 'Live'],
  ['AI assistance', 'Answers grounded in workspace content', 'Live'],
  ['AI assistance', 'Task, document and channel summaries', 'Configurable'],
  ['AI assistance', 'Action-item extraction from notes', 'Live'],
  ['AI assistance', 'Drafting and rewriting assistance', 'Configurable'],
  ['AI assistance', 'Suggested owners, dates and priorities', 'Live'],
  ['AI assistance', 'Content and design generation', 'Via Assistant'],
  ['AI assistance', 'Agents with approval checkpoints', 'Policy'],
  ['AI assistance', 'AI activity logs and permission controls', 'Live'],
  ['AI assistance', 'Source links for generated answers', 'Live'],
  ['Administration and security', 'Role-based permissions', 'Live'],
  ['Administration and security', 'Team and group management', 'Live'],
  ['Administration and security', 'Guest access and external collaborators', 'Policy'],
  ['Administration and security', 'Item-level sharing permissions', 'Live'],
  ['Administration and security', 'Public-link expiry and restrictions', 'Live'],
  ['Administration and security', 'SSO, MFA and security keys', 'Enterprise'],
  ['Administration and security', 'Session and device controls', 'Enterprise'],
  ['Administration and security', 'Audit logs and admin activity', 'Live'],
  ['Administration and security', 'Retention and deletion settings', 'Policy'],
  ['Administration and security', 'Security policies and classification', 'Policy'],
  ['Administration and security', 'Approval for external sharing', 'Policy'],
  ['Administration and security', 'Admin controls for AI and integrations', 'Policy'],
  ['Administration and security', 'Backup, restore and data export', 'Live'],
  ['Work management and operations', 'Cross-project duplication with field mapping', 'Live'],
  ['Work management and operations', 'Parent rollups for dates, status and effort', 'Live'],
  ['Work management and operations', 'Automatic project health scoring', 'Live'],
  ['Work management and operations', 'Risk registers and mitigation owners', 'Live'],
  ['Work management and operations', 'Decision logs linked to projects', 'Live'],
  ['Work management and operations', 'RAID tracking: risks, assumptions, issues, dependencies', 'Live'],
  ['Work management and operations', 'Change-request intake and impact review', 'Live'],
  ['Work management and operations', 'Stage gates and readiness checklists', 'Live'],
  ['Work management and operations', 'Approval chains and sign-off records', 'Policy'],
  ['Work management and operations', 'Handover, launch and post-project reviews', 'Live'],
  ['Work management and operations', 'Lessons-learned library', 'Live'],
  ['Work management and operations', 'Work-in-progress limits and queue rules', 'Live'],
  ['Work management and operations', 'Service-level targets and overdue escalation', 'Live'],
  ['Work management and operations', 'Triage, duplicate detection and backlog scoring', 'Live'],
  ['Work management and operations', 'Roadmaps by outcome, theme and release', 'Live'],
  ['Work management and operations', 'Planned vs actual and forecast dates', 'Live'],
  ['Work management and operations', 'Scenario planning for staffing and dates', 'Configurable'],
  ['Work management and operations', 'Cross-team dependency alerts', 'Live'],
  ['Work management and operations', 'Automatic status reports and reminders', 'Live'],
  ['Work management and operations', 'Workload conflicts and capacity reservations', 'Live'],
  ['Work management and operations', 'Skills-based assignment and on-call rotation', 'Configurable'],
  ['Work management and operations', 'Runbooks, incident timelines and reviews', 'Live'],
  ['Task workflow details', 'Multiple assignees with one accountable owner', 'Live'],
  ['Task workflow details', 'Required fields before status change', 'Live'],
  ['Task workflow details', 'Status-specific checklists and approvals', 'Live'],
  ['Task workflow details', 'Due-date rules and dependency dates', 'Live'],
  ['Task workflow details', 'Parent-child progress and effort rollups', 'Live'],
  ['Task workflow details', 'Effort split across people and by week', 'Live'],
  ['Task workflow details', 'Work logs on checklist items', 'Live'],
  ['Task workflow details', 'Private notes and task-level permissions', 'Live'],
  ['Task workflow details', 'Task cloning with selected fields', 'Live'],
  ['Task workflow details', 'Bulk creation from pasted rows', 'Live'],
  ['Task workflow details', 'Task creation from email or selected content', 'Live'],
  ['Task workflow details', 'Templates chosen by request type', 'Live'],
  ['Task workflow details', 'Linking to customers, products and accounts', 'Live'],
  ['Task workflow details', 'Numbering schemes and naming formulas', 'Live'],
  ['Task workflow details', 'Expiry, archiving and duplicate warnings', 'Live'],
  ['Task workflow details', 'Completion notes and reopen reasons', 'Live'],
  ['Task workflow details', 'Custom fields with formulas and validation', 'Live'],
  ['Task workflow details', 'Field history and change comparison', 'Live'],
  ['Search and personalisation', 'Search operators for owner, date, status and field', 'Live'],
  ['Search and personalisation', 'Search across documents and messages', 'Live'],
  ['Search and personalisation', 'Recently viewed and recently edited', 'Live'],
  ['Search and personalisation', 'Saved searches with subscriptions', 'Configurable'],
  ['Search and personalisation', 'Personal and role-based start pages', 'Live'],
  ['Search and personalisation', 'Pinned views and quick-access collections', 'Live'],
  ['Search and personalisation', 'Favourites and recently used templates', 'Live'],
  ['Search and personalisation', 'Keyboard shortcuts and command palette', 'Live'],
  ['Search and personalisation', 'Context menus and undo for recent moves', 'Live'],
  ['Search and personalisation', 'Bulk actions from search results', 'Live'],
  ['Search and personalisation', 'Permission-filtered search results', 'Live'],
  ['Search and personalisation', 'Search analytics for administrators', 'Configurable'],
  ['Analytics and quality', 'Custom metrics, formulas and calculated fields', 'Live'],
  ['Analytics and quality', 'Targets and threshold alerts', 'Live'],
  ['Analytics and quality', 'Trend and segment comparisons', 'Live'],
  ['Analytics and quality', 'Time-to-completion and queue-age reporting', 'Live'],
  ['Analytics and quality', 'WIP aging and forecast vs actual', 'Live'],
  ['Analytics and quality', 'Data freshness and metric change history', 'Live'],
  ['Analytics and quality', 'Scheduled snapshots and report notes', 'Live'],
  ['Analytics and quality', 'Outlier detection and anomaly alerts', 'Live'],
  ['Analytics and quality', 'Survey results and feedback themes', 'Live'],
  ['Governance and reliability', 'Permission review and external-share inventory', 'Live'],
  ['Governance and reliability', 'Expiring links and inactive-user alerts', 'Live'],
  ['Governance and reliability', 'Classification and retention schedules', 'Policy'],
  ['Governance and reliability', 'Legal hold and deletion review', 'Policy'],
  ['Governance and reliability', 'Suspicious sign-in and session revocation', 'Enterprise'],
  ['Governance and reliability', 'IP and region access policies', 'Enterprise'],
  ['Governance and reliability', 'Sensitive-field masking and key management', 'Enterprise'],
  ['Governance and reliability', 'Backup verification and recovery targets', 'Live'],
  ['Governance and reliability', 'Data residency and compliance evidence', 'Policy'],
  ['Governance and reliability', 'Policy acknowledgement and admin approvals', 'Policy'],
  ['Governance and reliability', 'Workspace ownership transfer and break-glass', 'Policy'],
  ['Developer platform', 'Scoped public API and event subscriptions', 'Live'],
  ['Developer platform', 'Custom app extensions and plugin review', 'Live'],
  ['Developer platform', 'Custom record types, schemas and field types', 'Configurable'],
  ['Developer platform', 'Test and production environment separation', 'Configurable'],
  ['Developer platform', 'Sandbox workspaces and test data generation', 'Configurable'],
  ['Developer platform', 'API logs, service accounts and expiring keys', 'Live'],
  ['Developer platform', 'Import validation and migration mapping', 'Live'],
  ['Developer platform', 'Localisation and feature flags', 'Live']
];

const uid = () => Math.random().toString(36).slice(2, 10);
const today = () => new Date().toISOString().slice(0, 10);
const nowISO = () => new Date().toISOString();
const dplus = (n) => {
  const date = new Date();
  date.setDate(date.getDate() + n);
  return date.toISOString().slice(0, 10);
};
const me = () => state.user?.name || state.user?.username || 'You';

let host = null;
let ui = {};
let db = {};
let directory = [];

/* ------------------------------- transport -------------------------------- */

async function list(collection) {
  try {
    const { items } = await api(`/api/suite/${APP}/${collection}`);
    return items.map((row) => ({ id: row.id, ...row.data }));
  } catch {
    return [];
  }
}

async function create(collection, data) {
  const { item } = await api(`/api/suite/${APP}/${collection}`, { method: 'POST', body: { data } });
  return { id: item.id, ...item.data };
}

async function update(collection, id, data) {
  await api(`/api/suite/${APP}/${collection}/${id}`, { method: 'PUT', body: { data } });
}

async function remove(collection, id) {
  await api(`/api/suite/${APP}/${collection}/${id}`, { method: 'DELETE' });
}

async function log(action) {
  try {
    await create('audit', { at: nowISO(), user: me(), action });
  } catch {
    /* auditing must never block the action */
  }
}

async function reload() {
  const pairs = await Promise.all(COLLECTIONS.map(async (collection) => [collection, await list(collection)]));
  db = Object.fromEntries(pairs);
  for (const key of COLLECTIONS) db[key] = db[key] || [];
  scopeToWorkspaces();
}

/* ------------------------------- workspaces ------------------------------- */

const isAdmin = () => state.user?.role === 'admin';
const uname = () => state.user?.username || '';
const membersOf = (item) => (Array.isArray(item?.members) ? item.members : []);

async function loadDirectory() {
  try {
    const data = await api('/api/directory');
    directory = Array.isArray(data.people) ? data.people : [];
  } catch {
    directory = [];
  }
}

function personName(username) {
  return directory.find((person) => person.username === username)?.name || username;
}

/** A workspace with people assigned is private; one without is open to all. */
function spaceVisible(item) {
  if (isAdmin() || item.kind !== 'workspace') return true;
  const members = membersOf(item);
  if (!members.length) return true;
  return members.includes(uname()) || members.includes(me());
}

function visibleSpaceIds() {
  const ids = new Set(
    db.spaces.filter((item) => item.kind === 'workspace' && spaceVisible(item)).map((item) => item.id)
  );
  let grew = true;
  while (grew) {
    grew = false;
    for (const item of db.spaces) {
      if (!ids.has(item.id) && item.parentId && ids.has(item.parentId)) {
        ids.add(item.id);
        grew = true;
      }
    }
  }
  return ids;
}

/**
 * Members only see the workspaces they are assigned to. The suite store is
 * shared, so this filtering happens on load, before anything renders.
 */
function scopeToWorkspaces() {
  if (isAdmin()) return;
  const ids = visibleSpaceIds();
  db.spaces = db.spaces.filter((item) => ids.has(item.id) || (item.kind !== 'workspace' && !item.parentId));
  db.projects = db.projects.filter((item) => !item.spaceId || ids.has(item.spaceId));
  const projectIds = new Set(db.projects.map((item) => item.id));
  for (const key of ['tasks', 'sprints', 'goals', 'views']) {
    db[key] = db[key].filter((item) => !item.projectId || projectIds.has(item.projectId));
  }
}

function spaceTree(id) {
  const out = [];
  const walk = (parent) => {
    for (const child of db.spaces.filter((item) => item.parentId === parent)) {
      out.push(child);
      walk(child.id);
    }
  };
  walk(id);
  return out;
}

/* --------------------------------- helpers -------------------------------- */

function field(f, value) {
  const { name, label, type = 'text', options = [], required, placeholder = '', hint = '', rows = 3 } = f;
  const common = `name="${esc(name)}" ${required ? 'required' : ''}`;
  let control;
  if (type === 'textarea') {
    control = `<textarea class="textarea" rows="${rows}" ${common} placeholder="${esc(placeholder)}">${esc(value ?? '')}</textarea>`;
  } else if (type === 'select') {
    control = `<select class="select" ${common}>${options
      .map((option) => {
        const optionValue = typeof option === 'string' ? option : option.value;
        const optionLabel = typeof option === 'string' ? option : option.label;
        return `<option value="${esc(optionValue)}" ${String(value ?? '') === String(optionValue) ? 'selected' : ''}>${esc(
          optionLabel
        )}</option>`;
      })
      .join('')}</select>`;
  } else {
    control = `<input class="input" type="${type}" ${common} value="${esc(value ?? '')}" placeholder="${esc(placeholder)}" />`;
  }
  return `<div class="field"><label class="label">${esc(label)}</label>${control}${
    hint ? `<p class="ws-hint">${esc(hint)}</p>` : ''
  }</div>`;
}

function collectForm(dialog) {
  const out = {};
  dialog.querySelectorAll('[name]').forEach((element) => {
    out[element.name] = element.type === 'number' ? (element.value === '' ? '' : Number(element.value)) : element.value;
  });
  return out;
}

function formModal({ title, sub = '', fields, values = {}, wide = false, saveLabel = 'Save', onSave, extraActions = [] }) {
  openModal({
    title,
    sub,
    wide,
    body: `<form id="ws-form" class="ws-form">${fields.map((f) => field(f, values[f.name])).join('')}</form>`,
    actions: [
      { label: 'Cancel', kind: 'ghost' },
      {
        label: saveLabel,
        kind: 'primary',
        onClick: async ({ dialog }) => {
          const result = await onSave(collectForm(dialog));
          return result === false ? false : undefined;
        }
      },
      ...extraActions
    ]
  });
}

const project = (id) => db.projects.find((item) => item.id === id);
const sprint = (id) => db.sprints.find((item) => item.id === id);
const space = (id) => db.spaces.find((item) => item.id === id);
const taskById = (id) => db.tasks.find((item) => item.id === id);
const statusesOf = (projectId) => project(projectId)?.statuses?.length ? project(projectId).statuses : DEFAULT_STATUSES;
const isDone = (task) => statusesOf(task.projectId).find((s) => s.name === task.status)?.category === 'done' || task.status === 'Done';
const taskRef = (task) =>
  `${project(task.projectId)?.key || 'TASK'}-${task.number ? String(task.number).padStart(3, '0') : task.id.slice(0, 4).toUpperCase()}`;
const progressOf = (projectId) => {
  const tasks = db.tasks.filter((task) => task.projectId === projectId && !task.archived);
  if (!tasks.length) return 0;
  return Math.round((tasks.filter(isDone).length / tasks.length) * 100);
};
const healthOf = (p) => {
  const tasks = db.tasks.filter((task) => task.projectId === p.id && !task.archived && !isDone(task));
  if (tasks.some((task) => task.due && task.due < today())) return 'At risk';
  const total = db.tasks.filter((task) => task.projectId === p.id && !task.archived).length;
  if (total && tasks.length === total && p.due && p.due < today()) return 'Off track';
  return p.health || 'On track';
};
const bar = (percent, tone = '') => `<span class="ws-bar ${tone}"><i style="width:${Math.max(0, Math.min(100, percent))}%"></i></span>`;
const chip = (text, tone = '') => `<span class="ws-chip ${tone}">${esc(text)}</span>`;
const initials = (name) =>
  String(name || '?')
    .split(/[\s@._-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('');

function taskLine(task, extra = '') {
  return `${taskRef(task)} · ${task.title}${extra}`;
}

function policy() {
  return db.settings[0]?.policy || {};
}

async function savePolicy(patch) {
  const row = db.settings[0];
  const next = { ...policy(), ...patch };
  if (row) await update('settings', row.id, { workspaceName: row.workspaceName || 'Workspace', policy: next });
  else await create('settings', { workspaceName: 'Workspace', policy: next });
  await reload();
  render();
}

async function addTask(patch) {
  const p = project(patch.projectId);
  const base = taskDraft(patch.title, {
    tasks: db.tasks,
    projectId: patch.projectId || '',
    status: patch.status || statusesOf(patch.projectId)[0]?.name || 'To do',
    assignees: patch.assignees || [],
    user: patch.assignees?.[0] || me()
  });
  const task = await create('tasks', { ...base, ...patch, number: Number(patch.number) || base.number });
  await log(`created ${taskRef(task)} ${task.title}${p ? ` in ${p.name}` : ''}`);
  return task;
}


/* ---------------------------------- shell --------------------------------- */

function shell() {
  const workspaceName = db.settings[0]?.workspaceName || 'Workspace';
  const rail = `<aside class="ws-rail" aria-label="Workspace sections">
      <div class="ws-rail-brand"><span>${esc(initials(workspaceName))}</span><b>${esc(workspaceName)}</b></div>
      <nav class="ws-rail-nav">
        ${SECTIONS.map(
          ([id, label, iconName]) =>
            `<button class="ws-nav ${ui.section === id ? 'active' : ''}" data-go="${id}" title="${esc(label)}">${icon(
              iconName
            )}<span>${esc(label)}</span></button>`
        ).join('')}
      </nav>
      <button class="ws-new" data-act="new-task" title="New task">${icon('fa-solid fa-plus')} New task</button>
    </aside>`;
  return `<div class="ws">
    ${lockedSection ? '' : rail}
    <section class="ws-main">
      <header class="ws-head">
        <div class="ws-head-text"><h1 id="ws-title"></h1><p id="ws-sub" class="ws-sub"></p></div>
        <div class="ws-actions" id="ws-actions"></div>
      </header>
      <div id="ws-body" class="ws-body"></div>
    </section>
  </div>`;
}

let lockedSection = null;
let openTabFn = null;
let mountToken = 0;

export default function mount(root, ctx = {}) {
  host = root;
  openTabFn = typeof ctx.openTab === 'function' ? ctx.openTab : null;
  /* Route may carry a query (cc:projects?id=…); the app is the part before it. */
  const baseRoute = String(ctx.route || '').split('?')[0];
  lockedSection = APP_SECTIONS[baseRoute] || null;
  const token = ++mountToken;
  ui = {
    section: lockedSection || 'overview',
    project: lockedSection === 'projects' && ctx.params?.get('id') ? ctx.params.get('id') : null,
    taskView: 'list',
    q: '',
    projectFilter: '',
    assignee: '',
    priority: '',
    status: '',
    group: 'status',
    sort: 'due',
    selected: new Set(),
    month: new Date().toISOString().slice(0, 7),
    workspace: null,
    doc: null,
    capabilityQ: ''
  };
  db = Object.fromEntries(COLLECTIONS.map((key) => [key, []]));
  root.innerHTML = `<div class="page ws-page"><div class="empty">${icon('fa-solid fa-circle-notch fa-spin')}<p>Loading the workspace…</p></div></div>`;

  root.addEventListener('click', onClick);
  root.addEventListener('change', onChange);
  root.addEventListener('submit', onSubmit);

  boot(token);

  /* The view element is reused by every tab, so a mount's listeners have to
     leave with it. Cleanup also cancels a boot that is still in flight. */
  return () => {
    mountToken += 1;
    root.removeEventListener('click', onClick);
    root.removeEventListener('change', onChange);
    root.removeEventListener('submit', onSubmit);
  };
}

async function boot(token) {
  await loadDirectory();
  await reload();
  if (token !== mountToken) return;
  host.innerHTML = `<div class="page ws-page${lockedSection ? ' ws-page-solo' : ''}">${shell()}</div>`;
  render();
}

/* --------------------------------- render --------------------------------- */

function render() {
  if (!host) return;
  const title = host.querySelector('#ws-title');
  const sub = host.querySelector('#ws-sub');
  const actions = host.querySelector('#ws-actions');
  const body = host.querySelector('#ws-body');
  if (!title || !body) return;

  const meta = {
    overview: ['Workspace overview', 'Health, workload and what needs a decision.'],
    spaces: ['Spaces', 'Workspaces, departments, teams and the projects inside them.'],
    projects: ['Projects', 'Portfolios of work with owners, milestones and risk.'],
    tasks: ['Tasks', 'Every view of the work: list, board, table, calendar, timeline and workload.'],
    sprints: ['Sprints', 'Plan, commit and close a short cycle.'],
    goals: ['Goals and OKRs', 'Measurable outcomes, not activity.'],
    docs: ['Docs and knowledge', 'The record: pages, versions, comments and review dates.'],
    governance: ['Governance', 'Access, audit, retention, classification and export.'],
    capabilities: ['Capabilities', 'What this build covers, and how each capability is delivered.']
  }[ui.section] || ['Workspace', ''];
  title.textContent = meta[0];
  sub.textContent = meta[1];

  actions.innerHTML = actionsFor(ui.section);

  if (ui.section === 'overview') body.innerHTML = renderOverview();
  else if (ui.section === 'spaces') body.innerHTML = renderSpaces();
  else if (ui.section === 'projects') body.innerHTML = ui.project ? renderProjectDetail() : renderProjects();
  else if (ui.section === 'tasks') body.innerHTML = renderTasks();
  else if (ui.section === 'sprints') body.innerHTML = renderSprints();
  else if (ui.section === 'goals') body.innerHTML = renderGoals();
  else if (ui.section === 'docs') body.innerHTML = renderDocs();
  else if (ui.section === 'governance') body.innerHTML = renderGovernance();
  else body.innerHTML = renderCapabilities();

  host.querySelectorAll('.ws-nav').forEach((node) => node.classList.toggle('active', node.dataset.go === ui.section));

  if (ui.section === 'tasks' || ui.section === 'projects') bindDragAndDrop();
}

function actionsFor(section) {
  const button = (act, label, iconName, kind = '') =>
    `<button class="btn ${kind} sm" data-act="${act}">${icon(iconName)} ${esc(label)}</button>`;
  switch (section) {
    case 'spaces':
      return isAdmin()
        ? `${button('new-workspace', 'New workspace', 'fa-solid fa-layer-group', 'primary')}${button(
            'new-space',
            'New space',
            'fa-solid fa-plus'
          )}`
        : button('new-space', 'New space', 'fa-solid fa-plus', 'primary');
    case 'projects':
      return ui.project
        ? `${button('project-edit', 'Edit', 'fa-solid fa-pen')}${button('new-task', 'New task', 'fa-solid fa-plus', 'primary')}`
        : button('new-project', 'New project', 'fa-solid fa-plus', 'primary');
    case 'tasks':
      return `${button('saved-view', 'Save view', 'fa-regular fa-bookmark')}${button('new-task', 'New task', 'fa-solid fa-plus', 'primary')}`;
    case 'sprints':
      return button('new-sprint', 'New sprint', 'fa-solid fa-plus', 'primary');
    case 'goals':
      return button('new-goal', 'New goal', 'fa-solid fa-plus', 'primary');
    case 'docs':
      return button('new-doc', 'New page', 'fa-solid fa-plus', 'primary');
    case 'governance':
      return button('export-data', 'Export', 'fa-solid fa-download');
    default:
      return '';
  }
}

/* -------------------------------- overview -------------------------------- */

function renderOverview() {
  const open = db.tasks.filter((task) => !task.archived && !isDone(task));
  const overdue = open.filter((task) => task.due && task.due < today());
  const blocked = open.filter((task) => (task.dependencies || []).some((id) => !isDone(taskById(id) || {})));
  const activeSprint = db.sprints.find((item) => item.status === 'Active');
  const goalProgress = db.goals.length
    ? Math.round(db.goals.reduce((sum, goal) => sum + Math.min(100, goal.target ? (Number(goal.current || 0) / Number(goal.target)) * 100 : 0), 0) / db.goals.length)
    : 0;

  const people = {};
  for (const task of open) {
    for (const person of task.assignees || []) {
      people[person] = people[person] || { count: 0, hours: 0 };
      people[person].count += 1;
      people[person].hours += Number(task.estimate || 0);
    }
  }
  const peopleRows = Object.entries(people)
    .sort((a, b) => b[1].hours - a[1].hours)
    .slice(0, 6);

  const weeks = [];
  for (let index = 7; index >= 0; index--) {
    const end = new Date();
    end.setDate(end.getDate() - index * 7);
    const start = new Date(end);
    start.setDate(start.getDate() - 6);
    const count = db.tasks.filter((task) => task.completedAt && new Date(task.completedAt) >= start && new Date(task.completedAt) <= end).length;
    weeks.push({ label: `${start.getMonth() + 1}/${start.getDate()}`, count });
  }
  const peak = Math.max(1, ...weeks.map((week) => week.count));

  const healthRows = db.projects
    .filter((item) => !item.archived)
    .slice(0, 8)
    .map((item) => {
      const health = healthOf(item);
      const tone = health === 'On track' ? 'ok' : health === 'At risk' ? 'warn' : 'bad';
      return `<div class="ws-row" data-act="open-project" data-id="${item.id}">
        <span class="ws-row-main"><b>${esc(item.name)}</b><small>${esc(item.key)} · ${esc(item.owner || 'No owner')} · ${
        item.due ? fmtDate(item.due) : 'No date'
      }</small></span>
        <span class="ws-row-progress">${bar(progressOf(item.id))}<em>${progressOf(item.id)}%</em></span>
        ${chip(health, tone)}
      </div>`;
    })
    .join('');

  return `<div class="ws-dash">
    <div class="ws-kpis">
      ${[['Projects', db.projects.filter((item) => !item.archived).length], ['Open tasks', open.length], ['Overdue', overdue.length], ['Blocked', blocked.length], ['Goal progress', `${goalProgress}%`], ['Active sprint', activeSprint ? activeSprint.name : '—']]
        .map(([label, value]) => `<div class="ws-kpi"><span>${esc(label)}</span><b>${esc(String(value))}</b></div>`)
        .join('')}
    </div>
    <div class="ws-grid-2">
      <section class="ws-card">
        <div class="ws-card-head"><h2>Project health</h2><button class="btn ghost sm" data-go="projects">Open</button></div>
        ${healthRows || '<p class="ws-empty">No projects yet.</p>'}
      </section>
      <section class="ws-card">
        <div class="ws-card-head"><h2>Workload</h2><span class="ws-muted">open effort</span></div>
        ${peopleRows
          .map(
            ([person, info]) => `<div class="ws-row"><span class="ws-person"><i>${esc(initials(person))}</i>${esc(person)}</span>
            <span class="ws-row-progress">${bar(Math.min(100, (info.hours / 40) * 100), info.hours > 40 ? 'bad' : '')}<em>${info.hours}h · ${info.count}</em></span></div>`
          )
          .join('') || '<p class="ws-empty">No open work assigned.</p>'}
      </section>
    </div>
    <div class="ws-grid-2">
      <section class="ws-card">
        <div class="ws-card-head"><h2>Completed per week</h2></div>
        <div class="ws-chart">${weeks
          .map((week) => `<span class="ws-chart-col" title="${week.count} tasks"><i style="height:${(week.count / peak) * 100}%"></i><small>${week.label}</small></span>`)
          .join('')}</div>
      </section>
      <section class="ws-card">
        <div class="ws-card-head"><h2>Recent activity</h2><button class="btn ghost sm" data-go="governance">Audit</button></div>
        ${(db.audit || [])
          .slice(-6)
          .reverse()
          .map((entry) => `<div class="ws-line"><span>${esc(entry.action)}</span><small>${esc(entry.user || '')} · ${esc(timeAgo(entry.at))}</small></div>`)
          .join('') || '<p class="ws-empty">Nothing recorded yet.</p>'}
      </section>
    </div>
    <section class="ws-card">
      <div class="ws-card-head"><h2>Needs a decision</h2></div>
      ${overdue
        .slice(0, 5)
        .map(
          (task) => `<div class="ws-row" data-act="open-task" data-id="${task.id}">
          <span class="ws-row-main"><b>${esc(task.title)}</b><small>${esc(taskRef(task))} · due ${task.due ? fmtDate(task.due) : '—'}</small></span>
          ${chip('Overdue', 'bad')}
        </div>`
        )
        .join('') || '<p class="ws-empty">Nothing overdue. Enjoy it.</p>'}
    </section>
  </div>`;
}

/* --------------------------------- spaces --------------------------------- */

function renderSpaces() {
  const workspaces = db.spaces.filter((item) => item.kind === 'workspace');
  if (workspaces.length && !workspaces.some((item) => item.id === ui.workspace)) ui.workspace = workspaces[0].id;
  const active = workspaces.find((item) => item.id === ui.workspace) || null;
  const row = (item, depth) => {
    const children = db.spaces.filter((child) => child.parentId === item.id);
    const projects = db.projects.filter((p) => p.spaceId === item.id && !p.archived);
    return `<div class="ws-space-row" style="padding-left:${depth * 18}px">
      <span class="ws-space-dot ${esc(item.color || 'blue')}"></span>
      <span class="ws-row-main"><b>${esc(item.name)}</b><small>${esc(item.kind)} · ${esc(item.visibility || 'private')} · ${projects.length} project${
      projects.length === 1 ? '' : 's'
    }</small></span>
      <span class="ws-row-actions">
        <button class="btn ghost icon sm" data-act="new-space" data-parent="${item.id}" title="Add inside">${icon('fa-solid fa-plus')}</button>
        <button class="btn ghost icon sm" data-act="edit-space" data-id="${item.id}" title="Edit">${icon('fa-solid fa-pen')}</button>
        <button class="btn ghost icon sm" data-act="delete-space" data-id="${item.id}" title="Delete">${icon('fa-solid fa-trash-can')}</button>
      </span>
    </div>${children.map((child) => row(child, depth + 1)).join('')}${
      projects
        .map(
          (p) => `<div class="ws-space-row project" style="padding-left:${(depth + 1) * 18}px">
          <span class="ws-space-dot ${esc(p.color || 'teal')}"></span>
          <span class="ws-row-main" data-act="open-project" data-id="${p.id}" style="cursor:pointer"><b>${esc(p.name)}</b><small>${esc(
            p.key
          )} · ${progressOf(p.id)}% · ${esc(p.visibility || 'private')}</small></span>
          ${chip(healthOf(p), healthOf(p) === 'On track' ? 'ok' : healthOf(p) === 'At risk' ? 'warn' : 'bad')}
        </div>`
        )
        .join('')}`;
  };
  const inside = active ? spaceTree(active.id) : [];
  return `<div class="ws-workspaces">
    ${
      workspaces.map(workspaceCard).join('') ||
      `<div class="ws-workspace empty">
        <h3>No workspaces yet</h3>
        <p>${
          isAdmin()
            ? 'Create a workspace, then assign the people who work in it. Everyone you leave out will not see it.'
            : 'An administrator has not assigned you to a workspace yet.'
        }</p>
        ${
          isAdmin()
            ? `<button class="btn primary sm" data-act="new-workspace">${icon('fa-solid fa-plus')} New workspace</button>`
            : ''
        }
      </div>`
    }
  </div>
  ${
    active
      ? `<div class="ws-card">
          <div class="ws-card-head"><h2>Inside ${esc(active.name)}</h2><span class="ws-muted">workspace → department → team → project</span></div>
          ${row(active, 0)}
        </div>
        <div class="ws-card">
          <div class="ws-card-head"><h2>Teams and groups</h2><span class="ws-muted">${inside.length} space${inside.length === 1 ? '' : 's'}</span></div>
          <div class="ws-grid-3">${
            inside
              .map(
                (item) => `<div class="ws-tile"><span class="ws-space-dot ${esc(item.color || 'blue')}"></span><b>${esc(item.name)}</b><small>${esc(
                  item.kind
                )} · ${db.projects.filter((p) => p.spaceId === item.id).length} projects · ${
                  membersOf(item).length ? `${membersOf(item).length} members` : 'all members'
                }</small><p>${esc(item.description || '')}</p></div>`
              )
              .join('') || '<p class="ws-empty">No teams inside this workspace yet.</p>'
          }</div>
        </div>`
      : ''
  }`;
}

function workspaceCard(item) {
  const tree = spaceTree(item.id);
  const ids = new Set([item.id, ...tree.map((child) => child.id)]);
  const projects = db.projects.filter((p) => ids.has(p.spaceId) && !p.archived);
  const open = db.tasks.filter((task) => projects.some((p) => p.id === task.projectId) && !isDone(task));
  const members = membersOf(item);
  return `<article class="ws-workspace ${ui.workspace === item.id ? 'active' : ''}" data-act="open-workspace" data-id="${item.id}">
    <div class="ws-workspace-top">
      <span class="ws-space-dot ${esc(item.color || 'blue')}"></span>
      <span class="ws-muted">${esc(item.visibility === 'private' ? 'Private' : 'Workspace')}</span>
      <span class="grow"></span>
      ${
        isAdmin()
          ? `<button class="btn ghost icon sm" data-act="workspace-members" data-id="${item.id}" title="Assign members">${icon(
              'fa-solid fa-user-plus'
            )}</button>`
          : ''
      }
    </div>
    <h3>${esc(item.name)}</h3>
    <p>${esc(item.description || 'No description yet.')}</p>
    <div class="ws-avatars">${
      members.length
        ? members
            .slice(0, 6)
            .map((username) => `<span title="${esc(personName(username))}">${esc(initials(personName(username)))}</span>`)
            .join('') + (members.length > 6 ? `<span class="none">+${members.length - 6}</span>` : '')
        : '<span class="none">Everyone</span>'
    }</div>
    <div class="ws-workspace-foot">
      <span>${icon('fa-regular fa-rectangle-list')}${projects.length} project${projects.length === 1 ? '' : 's'}</span>
      <span>${icon('fa-solid fa-list-check')}${open.length} open</span>
      <span>${icon('fa-regular fa-user')}${
        members.length ? `${members.length} member${members.length === 1 ? '' : 's'}` : 'All members'
      }</span>
    </div>
  </article>`;
}

function spaceFields(values = {}) {
  return [
    { name: 'name', label: 'Name', required: true, placeholder: 'Platform team' },
    {
      name: 'kind',
      label: 'Kind',
      type: 'select',
      options: ['workspace', 'department', 'team', 'group'],
      value: 'team'
    },
    {
      name: 'parentId',
      label: 'Inside',
      type: 'select',
      options: [{ value: '', label: '— top level —' }, ...db.spaces.map((item) => ({ value: item.id, label: `${item.name} (${item.kind})` }))]
    },
    { name: 'visibility', label: 'Visibility', type: 'select', options: ['private', 'shared', 'public'] },
    { name: 'color', label: 'Colour', type: 'select', options: ['blue', 'teal', 'violet', 'amber', 'rose', 'slate'] },
    { name: 'description', label: 'Description', type: 'textarea', placeholder: 'What this group owns' }
  ];
}

async function newSpace(parentId) {
  formModal({
    title: 'New space',
    sub: 'A workspace, department, team or group.',
    fields: spaceFields(),
    values: { kind: parentId ? 'team' : 'workspace', parentId: parentId || '', visibility: 'shared', color: 'blue' },
    onSave: async (values) => {
      if (!values.name.trim()) return false;
      const created = await create('spaces', { ...values, name: values.name.trim() });
      await log(`created ${values.kind} ${values.name}`);
      await reload();
      ui.section = 'spaces';
      render();
      void created;
    }
  });
}

function editSpace(id) {
  const item = space(id);
  if (!item) return;
  formModal({
    title: `Edit ${item.name}`,
    fields: spaceFields(item),
    values: item,
    onSave: async (values) => {
      await update('spaces', id, { ...item, ...values });
      await log(`edited ${values.kind} ${values.name}`);
      await reload();
      render();
    }
  });
}

function newWorkspace() {
  if (!isAdmin()) {
    toast('Only administrators can create workspaces', 'error');
    return;
  }
  workspaceModal(null);
}

/** Create a workspace, or assign the people who can see an existing one. */
function workspaceModal(item) {
  const chosen = new Set(membersOf(item || {}));
  const people = directory.length
    ? directory
        .map(
          (person) => `<label class="ws-pick"><input type="checkbox" name="member" value="${esc(person.username)}" ${
            chosen.has(person.username) ? 'checked' : ''
          } /><span class="ws-pick-avatar">${esc(initials(person.name || person.username))}</span><span><b>${esc(
            person.name || person.username
          )}</b><small>@${esc(person.username)}</small></span></label>`
        )
        .join('')
    : '<p class="ws-empty">No accounts to assign yet.</p>';
  openModal({
    title: item ? `Members of ${item.name}` : 'New workspace',
    sub: item
      ? 'Only the people you check see this workspace and the work inside it.'
      : 'A workspace groups its own spaces, projects and people.',
    wide: true,
    body: `<form id="ws-form" class="ws-form">
      ${
        item
          ? ''
          : `<div class="field"><label class="label">Name</label><input class="input" name="name" placeholder="Product" required /></div>
             <div class="field"><label class="label">Description</label><textarea class="textarea" rows="2" name="description" placeholder="What this workspace is for"></textarea></div>`
      }
      <div class="field span-2"><label class="label">Members</label>
        <p class="ws-hint">${
          item
            ? 'Uncheck everyone to open the workspace back up to the whole team.'
            : 'Leave everyone unchecked to open the workspace to the whole team.'
        }</p>
        <div class="ws-pick-list">${people}</div>
      </div>
    </form>`,
    actions: [
      { label: 'Cancel', kind: 'ghost' },
      {
        label: item ? 'Save members' : 'Create workspace',
        kind: 'primary',
        onClick: async ({ dialog }) => {
          const members = [...dialog.querySelectorAll('input[name="member"]:checked')].map((node) => node.value);
          if (item) {
            await update('spaces', item.id, {
              ...item,
              members,
              visibility: members.length ? 'private' : 'shared'
            });
            await log(`assigned ${members.length} member${members.length === 1 ? '' : 's'} to ${item.name}`);
          } else {
            const nameField = dialog.querySelector('[name="name"]');
            const name = nameField?.value?.trim() || '';
            if (!name) {
              toast('Give the workspace a name', 'error');
              return false;
            }
            const colors = ['blue', 'teal', 'violet', 'amber', 'rose', 'slate'];
            const created = await create('spaces', {
              name,
              kind: 'workspace',
              visibility: members.length ? 'private' : 'shared',
              color: colors[db.spaces.filter((entry) => entry.kind === 'workspace').length % colors.length],
              description: dialog.querySelector('[name="description"]')?.value?.trim() || '',
              members
            });
            ui.workspace = created.id;
            await log(`created workspace ${name}`);
          }
          await reload();
          ui.section = 'spaces';
          render();
        }
      }
    ]
  });
}

/* -------------------------------- projects -------------------------------- */

function renderProjects() {
  const cards = db.projects
    .filter((item) => !item.archived)
    .map((item) => {
      const health = healthOf(item);
      return `<article class="ws-project" data-act="open-project" data-id="${item.id}">
        <div class="ws-project-top">${chip(item.key || 'KEY', 'accent')}${chip(health, health === 'On track' ? 'ok' : health === 'At risk' ? 'warn' : 'bad')}</div>
        <h3>${esc(item.name)}</h3>
        <p>${esc(item.description || 'No description yet.')}</p>
        ${bar(progressOf(item.id))}
        <div class="ws-project-foot">
          <span>${icon('fa-regular fa-circle-user')} ${esc(item.owner || 'No owner')}</span>
          <span>${icon('fa-regular fa-calendar')} ${item.due ? fmtDate(item.due) : 'No date'}</span>
          <span>${icon('fa-regular fa-eye')} ${esc(item.visibility || 'private')}</span>
        </div>
      </article>`;
    })
    .join('');
  if (!cards) {
    return `<div class="ws-card"><div class="ws-card-head"><h2>No projects yet</h2><span class="ws-muted">Portfolio</span></div>
      <p class="ws-empty">A project holds its own tasks, sprints, milestones and decisions.</p>
      <div class="ws-inline"><button class="btn primary sm" data-act="new-project">${icon('fa-solid fa-plus')} New project</button></div>
    </div>`;
  }
  return `<div class="ws-grid-projects">${cards}</div>
  <section class="ws-card">
    <div class="ws-card-head"><h2>Portfolio</h2><span class="ws-muted">${db.projects.length} projects · ${db.tasks.filter((t) => !isDone(t)).length} open tasks</span></div>
    <div class="ws-table-wrap"><table class="ws-table">
      <thead><tr><th>Project</th><th>Owner</th><th>Progress</th><th>Due</th><th>Health</th><th>Visibility</th></tr></thead>
      <tbody>${db.projects
        .filter((item) => !item.archived)
        .map(
          (item) => `<tr data-act="open-project" data-id="${item.id}" style="cursor:pointer">
          <td><b>${esc(item.name)}</b> <small>${esc(item.key)}</small></td>
          <td>${esc(item.owner || '—')}</td>
          <td>${progressOf(item.id)}%</td>
          <td>${item.due ? fmtDate(item.due) : '—'}</td>
          <td>${chip(healthOf(item), healthOf(item) === 'On track' ? 'ok' : healthOf(item) === 'At risk' ? 'warn' : 'bad')}</td>
          <td>${esc(item.visibility || 'private')}</td>
        </tr>`
        )
        .join('')}</tbody>
    </table></div>
  </section>`;
}

function renderProjectDetail() {
  const item = project(ui.project);
  if (!item) {
    ui.project = null;
    return renderProjects();
  }
  const tasks = db.tasks.filter((task) => task.projectId === item.id && !task.archived);
  const done = tasks.filter(isDone).length;
  const tasksRows = tasks
    .slice(0, 12)
    .map(
      (task) => `<div class="ws-row" data-act="open-task" data-id="${task.id}">
      <span class="ws-row-main"><b>${esc(task.title)}</b><small>${esc(taskRef(task))} · ${esc(task.status)} · ${
        task.assignees?.length ? esc(task.assignees.join(', ')) : 'unassigned'
      }</small></span>${chip(task.priority || 'normal', task.priority === 'high' ? 'warn' : '')}${chip(
        task.due ? fmtDate(task.due) : '—',
        task.due && task.due < today() && !isDone(task) ? 'bad' : ''
      )}
    </div>`
    )
    .join('');
  const milestones = (item.milestones || [])
    .map(
      (milestone) => `<div class="ws-row"><label class="ws-check"><input type="checkbox" data-milestone="${milestone.id}" ${
        milestone.done ? 'checked' : ''
      } /> ${esc(milestone.name)}</label><small>${milestone.date ? fmtDate(milestone.date) : ''}</small></div>`
    )
    .join('');
  const risks = (item.risks || [])
    .map(
      (risk) => `<div class="ws-row"><span class="ws-row-main"><b>${esc(risk.title)}</b><small>${esc(risk.type)} · ${esc(
        risk.owner || 'unowned'
      )}</small></span>${chip(risk.level || 'medium', risk.level === 'high' ? 'bad' : risk.level === 'low' ? 'ok' : 'warn')}</div>`
    )
    .join('');
  const decisions = (item.decisions || [])
    .map((decision) => `<div class="ws-line"><span>${esc(decision.title)}</span><small>${esc(decision.note || '')} · ${esc(timeAgo(decision.at))}</small></div>`)
    .join('');
  const sprints = db.sprints
    .filter((s) => s.projectId === item.id)
    .map((s) => `<div class="ws-line"><span>${esc(s.name)}</span><small>${esc(s.status)} · ${fmtDate(s.start)} → ${fmtDate(s.end)}</small></div>`)
    .join('');
  const docs = db.docs
    .filter((doc) => doc.spaceId === item.spaceId)
    .slice(0, 6)
    .map((doc) => `<div class="ws-line" data-act="open-doc" data-id="${doc.id}" style="cursor:pointer"><span>${esc(doc.title)}</span><small>${esc(
      doc.owner || ''
    )}</small></div>`)
    .join('');

  return `<div class="ws-detail-head">
    <button class="btn ghost sm" data-act="back-projects">${icon('fa-solid fa-arrow-left')} All projects</button>
    <div class="grow"></div>
    <button class="btn ghost sm" data-act="project-delete" data-id="${item.id}">${icon('fa-solid fa-box-archive')} Archive</button>
  </div>
  <section class="ws-card ws-project-hero">
    <div class="ws-project-hero-main">
      ${chip(item.key || 'KEY', 'accent')} ${chip(healthOf(item), healthOf(item) === 'On track' ? 'ok' : healthOf(item) === 'At risk' ? 'warn' : 'bad')}
      <h2>${esc(item.name)}</h2>
      <p>${esc(item.description || '')}</p>
      <div class="ws-project-foot"><span>${icon('fa-regular fa-circle-user')} ${esc(item.owner || 'No owner')}</span>
      <span>${icon('fa-regular fa-calendar')} ${fmtDate(item.start)} → ${fmtDate(item.due)}</span>
      <span>${icon('fa-regular fa-eye')} ${esc(item.visibility || 'private')}</span>
      <span>${icon('fa-regular fa-circle-check')} ${done}/${tasks.length} done</span></div>
    </div>
    <div class="ws-ring"><b>${progressOf(item.id)}%</b><span>complete</span></div>
  </section>
  <div class="ws-grid-2">
    <section class="ws-card">
      <div class="ws-card-head"><h2>Work</h2><button class="btn ghost sm" data-act="new-task" data-project="${item.id}">Add</button></div>
      ${tasksRows || '<p class="ws-empty">No tasks yet.</p>'}
    </section>
    <section class="ws-card">
      <div class="ws-card-head"><h2>Milestones</h2><button class="btn ghost sm" data-act="add-milestone" data-id="${item.id}">Add</button></div>
      ${milestones || '<p class="ws-empty">No milestones.</p>'}
    </section>
  </div>
  <div class="ws-grid-2">
    <section class="ws-card">
      <div class="ws-card-head"><h2>RAID</h2><button class="btn ghost sm" data-act="add-risk" data-id="${item.id}">Add</button></div>
      ${risks || '<p class="ws-empty">No risks, assumptions, issues or dependencies recorded.</p>'}
      <p class="ws-hint">Risks, assumptions, issues and dependencies with an owner and a mitigation.</p>
    </section>
    <section class="ws-card">
      <div class="ws-card-head"><h2>Decision log</h2><button class="btn ghost sm" data-act="add-decision" data-id="${item.id}">Add</button></div>
      ${decisions || '<p class="ws-empty">No decisions logged.</p>'}
    </section>
  </div>
  <div class="ws-grid-2">
    <section class="ws-card"><div class="ws-card-head"><h2>Sprints</h2></div>${sprints || '<p class="ws-empty">No sprints.</p>'}</section>
    <section class="ws-card"><div class="ws-card-head"><h2>Linked docs</h2></div>${docs || '<p class="ws-empty">No docs in this space.</p>'}</section>
  </div>`;
}

function projectFields(values = {}) {
  return [
    { name: 'name', label: 'Project name', required: true },
    { name: 'key', label: 'Key', placeholder: 'ENG', hint: 'Uppercase letters; task IDs are built from it.' },
    {
      name: 'spaceId',
      label: 'Space',
      type: 'select',
      options: [
        { value: '', label: '— no space —' },
        ...db.spaces.map((item) => ({ value: item.id, label: `${item.name} (${item.kind})` }))
      ]
    },
    { name: 'status', label: 'Status', type: 'select', options: ['Planning', 'Active', 'Paused', 'Complete'] },
    { name: 'owner', label: 'Owner' },
    { name: 'start', label: 'Start', type: 'date' },
    { name: 'due', label: 'Due', type: 'date' },
    { name: 'visibility', label: 'Visibility', type: 'select', options: ['private', 'shared', 'public'] },
    { name: 'tags', label: 'Tags', placeholder: 'product, q4' },
    { name: 'description', label: 'Description', type: 'textarea' }
  ];
}

function newProject() {
  formModal({
    title: 'New project',
    wide: true,
    fields: projectFields(),
    values: { spaceId: db.spaces[0]?.id || '', status: 'Active', visibility: 'shared', owner: me(), start: today(), due: dplus(30) },
    onSave: async (values) => {
      if (!values.name.trim()) return false;
      const created = await create('projects', {
        ...values,
        key: (values.key || values.name.slice(0, 4)).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6),
        health: 'On track',
        statuses: DEFAULT_STATUSES,
        milestones: [],
        risks: [],
        decisions: [],
        members: [me()],
        tags: values.tags ? values.tags.split(',').map((tag) => tag.trim()).filter(Boolean) : [],
        template: false
      });
      await log(`created project ${values.name}`);
      await reload();
      ui.project = created.id;
      ui.section = 'projects';
      render();
    }
  });
}

function editProject() {
  const item = project(ui.project);
  if (!item) return;
  formModal({
    title: 'Edit project',
    wide: true,
    fields: projectFields(item),
    values: { ...item, tags: (item.tags || []).join(', ') },
    onSave: async (values) => {
      await update('projects', item.id, {
        ...item,
        ...values,
        tags: values.tags ? values.tags.split(',').map((tag) => tag.trim()).filter(Boolean) : []
      });
      await log(`edited project ${values.name}`);
      await reload();
      render();
    }
  });
}

/* ---------------------------------- tasks --------------------------------- */

function visibleTasks() {
  const query = ui.q.trim().toLowerCase();
  return db.tasks
    .filter((task) => !task.archived)
    .filter((task) => !ui.projectFilter || task.projectId === ui.projectFilter)
    .filter((task) => !ui.assignee || (task.assignees || []).includes(ui.assignee))
    .filter((task) => !ui.priority || task.priority === ui.priority)
    .filter((task) => !ui.status || task.status === ui.status)
    .filter((task) => !query || matchesQuery(task, query));
}

function matchesQuery(task, query) {
  const p = project(task.projectId);
  const text = [task.title, task.description, (task.labels || []).join(' '), (task.assignees || []).join(' '), p?.name, p?.key]
    .join(' ')
    .toLowerCase();
  return query.split(/\s+/).filter(Boolean).every((token) => {
    const pair = /^(\w+):(.*)$/.exec(token);
    if (pair) {
      const [, key, value] = pair;
      if (key === 'assignee') return (task.assignees || []).join(' ').toLowerCase().includes(value);
      if (key === 'status') return String(task.status || '').toLowerCase().includes(value);
      if (key === 'priority') return String(task.priority || '').toLowerCase() === value;
      if (key === 'project') return `${p?.name || ''} ${p?.key || ''}`.toLowerCase().includes(value);
      if (key === 'label') return (task.labels || []).join(' ').toLowerCase().includes(value);
      if (key === 'due') return String(task.due || '') === value;
    }
    const before = /^due<(.+)$/.exec(token);
    if (before) return Boolean(task.due) && task.due < before[1];
    return text.includes(token);
  });
}

function sorted(tasks) {
  const copy = [...tasks];
  if (ui.sort === 'priority') {
    const order = { urgent: 0, high: 1, normal: 2, low: 3 };
    copy.sort((a, b) => (order[a.priority] ?? 2) - (order[b.priority] ?? 2));
  } else if (ui.sort === 'title') copy.sort((a, b) => String(a.title).localeCompare(String(b.title)));
  else if (ui.sort === 'created') copy.sort((a, b) => String(b.id).localeCompare(String(a.id)));
  else copy.sort((a, b) => (a.due || '9999').localeCompare(b.due || '9999'));
  return copy.filter((task) => task.status !== 'Done').concat(copy.filter((task) => task.status === 'Done'));
}

function renderTasks() {
  const tasks = sorted(visibleTasks());
  const statuses = [...new Set(db.tasks.map((task) => task.status))].filter(Boolean);
  const assignees = [...new Set(db.tasks.flatMap((task) => task.assignees || []))];
  const toolbar = `<div class="ws-toolbar">
    <input class="input ws-search" id="ws-q" value="${esc(ui.q)}" placeholder="Search… try status:In progress assignee:gabz due<${dplus(7)}" />
    <select class="select" data-filter="projectFilter"><option value="">All projects</option>${db.projects
      .map((p) => `<option value="${p.id}" ${ui.projectFilter === p.id ? 'selected' : ''}>${esc(p.name)}</option>`)
      .join('')}</select>
    <select class="select" data-filter="assignee"><option value="">Anyone</option>${assignees
      .map((person) => `<option ${ui.assignee === person ? 'selected' : ''}>${esc(person)}</option>`)
      .join('')}</select>
    <select class="select" data-filter="priority"><option value="">Any priority</option>${['urgent', 'high', 'normal', 'low']
      .map((value) => `<option ${ui.priority === value ? 'selected' : ''}>${value}</option>`)
      .join('')}</select>
    <select class="select" data-filter="status"><option value="">Any status</option>${statuses
      .map((value) => `<option ${ui.status === value ? 'selected' : ''}>${esc(value)}</option>`)
      .join('')}</select>
    <select class="select" id="ws-saved"><option value="">Saved views…</option>${db.views
      .map((view) => `<option value="${view.id}">${esc(view.name)}</option>`)
      .join('')}</select>
    <div class="segmented ws-views">${[
      ['list', 'List'],
      ['board', 'Board'],
      ['table', 'Table'],
      ['calendar', 'Calendar'],
      ['timeline', 'Timeline'],
      ['workload', 'Workload']
    ]
      .map(([value, label]) => `<button data-view="${value}" aria-selected="${ui.taskView === value}">${label}</button>`)
      .join('')}</div>
  </div>
  <form class="ws-quick" data-form="quick-task">
    ${icon('fa-solid fa-plus')}
    <input name="title" placeholder="Add a task and press Enter" aria-label="New task" />
    <select class="select" name="projectFilterQuick" aria-label="Project">${db.projects
      .map((p) => `<option value="${p.id}" ${ui.projectFilter === p.id ? 'selected' : ''}>${esc(p.name)}</option>`)
      .join('')}</select>
    <input class="input" type="date" name="due" aria-label="Due date" />
    <button class="btn primary sm" type="submit">Add</button>
  </form>
  ${ui.selected.size ? `<div class="ws-bulk">${ui.selected.size} selected
    <select class="select" id="ws-bulk-status"><option value="">Set status…</option>${DEFAULT_STATUSES.map((s) => `<option>${s.name}</option>`).join('')}</select>
    <button class="btn ghost sm" data-act="bulk-archive">Archive</button>
    <button class="btn ghost sm" data-act="bulk-duplicate">Duplicate</button>
    <button class="btn ghost sm" data-act="bulk-delete">Delete</button>
    <button class="btn ghost sm" data-act="bulk-clear">Clear</button>
  </div>` : ''}`;

  if (!tasks.length) return toolbar + '<p class="ws-empty">No tasks match. Clear the filters or add one.</p>';
  if (ui.taskView === 'board') return toolbar + renderBoard(tasks);
  if (ui.taskView === 'table') return toolbar + renderTable(tasks);
  if (ui.taskView === 'calendar') return toolbar + renderCalendar(tasks);
  if (ui.taskView === 'timeline') return toolbar + renderTimeline(tasks);
  if (ui.taskView === 'workload') return toolbar + renderWorkload(tasks);
  return toolbar + renderList(tasks);
}

function taskRow(task) {
  const children = db.tasks.filter((child) => child.parentId === task.id);
  return `<div class="ws-task ${isDone(task) ? 'done' : ''}" data-task-row="${task.id}">
    <label class="ws-check"><input type="checkbox" data-sel="${task.id}" ${ui.selected.has(task.id) ? 'checked' : ''} /></label>
    <button class="ws-task-title" data-act="open-task" data-id="${task.id}">
      <b>${esc(task.title)}</b>
      <small>${esc(taskRef(task))} · ${esc(project(task.projectId)?.name || 'No project')}${
    children.length ? ` · ${children.filter((c) => isDone(c)).length}/${children.length} subtasks` : ''
  }${task.dependencies?.length ? ` · ${task.dependencies.length} dependencies` : ''}</small>
    </button>
    <span class="ws-person" title="${esc((task.assignees || []).join(', ') || 'Unassigned')}">${
      (task.assignees || []).length ? esc(initials(task.assignees[0])) : '—'
    }</span>
    ${chip(task.priority || 'normal', task.priority === 'high' || task.priority === 'urgent' ? 'warn' : '')}
    ${task.estimate ? chip(`${task.estimate}h`, '') : ''}
    ${chip(task.due ? fmtDate(task.due) : 'No date', task.due && task.due < today() && !isDone(task) ? 'bad' : '')}
    <button class="btn ghost icon sm" data-act="complete-task" data-id="${task.id}" title="Toggle done">${icon('fa-solid fa-check')}</button>
  </div>`;
}

function renderList(tasks) {
  if (ui.group === 'none') return `<div class="ws-list">${tasks.map(taskRow).join('')}</div>`;
  const groupKey = (task) => {
    if (ui.group === 'assignee') return (task.assignees || ['Unassigned'])[0] || 'Unassigned';
    if (ui.group === 'priority') return task.priority || 'normal';
    if (ui.group === 'project') return project(task.projectId)?.name || 'No project';
    return task.status || 'No status';
  };
  const groups = {};
  for (const task of tasks) (groups[groupKey(task)] = groups[groupKey(task)] || []).push(task);
  return Object.entries(groups)
    .map(
      ([name, rows]) => `<section class="ws-group">
      <header><b>${esc(name)}</b><span>${rows.length}</span></header>
      <div class="ws-list">${rows.map(taskRow).join('')}</div>
    </section>`
    )
    .join('');
}

function renderBoard(tasks) {
  const columns = [...new Set([...statusesOf(ui.projectFilter || tasks[0]?.projectId).map((s) => s.name), ...tasks.map((t) => t.status)])];
  return `<div class="ws-board">${columns
    .map(
      (status) => `<div class="ws-column" data-drop="${esc(status)}">
      <header><b>${esc(status)}</b><span>${tasks.filter((task) => task.status === status).length}</span></header>
      ${tasks
        .filter((task) => task.status === status)
        .map(
          (task) => `<article class="ws-card-task" draggable="true" data-task="${task.id}" data-act="open-task" data-id="${task.id}">
          <div class="ws-card-task-top">${chip(task.priority || 'normal', task.priority === 'high' ? 'warn' : '')}${
            task.due ? `<small>${fmtDate(task.due)}</small>` : ''
          }</div>
          <b>${esc(task.title)}</b>
          <small>${esc(taskRef(task))}</small>
          <div class="ws-card-task-foot"><span class="ws-person sm">${esc(initials((task.assignees || ['?'])[0]))}</span>
          <span>${task.estimate ? `${task.estimate}h` : ''}</span>${task.checklist?.length ? `<span>${task.checklist.filter((i) => i.done).length}/${task.checklist.length}</span>` : ''}</div>
        </article>`
        )
        .join('')}
    </div>`
    )
    .join('')}</div>`;
}

function renderTable(tasks) {
  return `<div class="ws-table-wrap"><table class="ws-table">
    <thead><tr><th></th><th>Task</th><th>Status</th><th>Priority</th><th>Assignee</th><th>Due</th><th>Estimate</th><th>Labels</th></tr></thead>
    <tbody>${tasks
      .map(
        (task) => `<tr>
        <td><input type="checkbox" data-sel="${task.id}" ${ui.selected.has(task.id) ? 'checked' : ''} /></td>
        <td><b data-act="open-task" data-id="${task.id}" style="cursor:pointer">${esc(task.title)}</b><br /><small>${esc(taskRef(task))}</small></td>
        <td><select class="select bare" data-status-task="${task.id}">${statusesOf(task.projectId)
          .map((s) => `<option ${task.status === s.name ? 'selected' : ''}>${esc(s.name)}</option>`)
          .join('')}</select></td>
        <td>${esc(task.priority || 'normal')}</td>
        <td>${esc((task.assignees || []).join(', ') || '—')}</td>
        <td>${task.due ? fmtDate(task.due) : '—'}</td>
        <td>${Number(task.estimate || 0)}h</td>
        <td>${esc((task.labels || []).join(', '))}</td>
      </tr>`
      )
      .join('')}</tbody></table></div>`;
}

function renderCalendar(tasks) {
  const [year, month] = ui.month.split('-').map(Number);
  const first = new Date(Date.UTC(year, month - 1, 1));
  const startOffset = first.getUTCDay();
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const cells = [];
  for (let index = 0; index < startOffset; index++) cells.push('<div class="ws-day blank"></div>');
  for (let day = 1; day <= daysInMonth; day++) {
    const iso = `${ui.month}-${String(day).padStart(2, '0')}`;
    const due = tasks.filter((task) => task.due === iso);
    cells.push(`<div class="ws-day ${iso === today() ? 'today' : ''}"><b>${day}</b>${due
      .slice(0, 3)
      .map((task) => `<button class="ws-cal-task" data-act="open-task" data-id="${task.id}">${esc(task.title)}</button>`)
      .join('')}${due.length > 3 ? `<small>+${due.length - 3} more</small>` : ''}</div>`);
  }
  return `<div class="ws-cal-head"><button class="btn ghost sm" data-act="month-prev">${icon('fa-solid fa-chevron-left')}</button>
    <b>${first.toLocaleString('en', { month: 'long', year: 'numeric' })}</b>
    <button class="btn ghost sm" data-act="month-next">${icon('fa-solid fa-chevron-right')}</button>
    <span class="grow"></span><span class="ws-muted">${tasks.filter((task) => task.due).length} scheduled</span></div>
    <div class="ws-cal">${['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day) => `<span class="ws-cal-dow">${day}</span>`).join('')}${cells.join('')}</div>`;
}

function renderTimeline(tasks) {
  const dated = tasks.filter((task) => task.start || task.due);
  if (!dated.length) return '<p class="ws-empty">Add start or due dates to see the timeline.</p>';
  const dates = dated.flatMap((task) => [task.start, task.due].filter(Boolean)).sort();
  const min = new Date(dates[0]).getTime();
  const max = new Date(dates[dates.length - 1]).getTime();
  const span = Math.max(86400000, max - min);
  return `<div class="ws-timeline">${dated
    .map((task) => {
      const start = new Date(task.start || task.due || dates[0]).getTime();
      const end = new Date(task.due || task.start || dates[0]).getTime();
      const left = ((start - min) / span) * 100;
      const width = Math.max(2, ((end - start) / span) * 100);
      return `<div class="ws-timeline-row"><button data-act="open-task" data-id="${task.id}">${esc(task.title)}</button>
        <div class="ws-timeline-track"><span class="ws-timeline-bar ${isDone(task) ? 'done' : ''}" style="left:${left}%;width:${width}%">
        <i>${esc(taskRef(task))}</i></span>${(task.dependencies || [])
          .map(() => `<em class="ws-dep" title="Blocked by another task"></em>`)
          .join('')}</div></div>`;
    })
    .join('')}</div>
    <p class="ws-hint">Bars run from start to due. Dependency markers show blocked work.</p>`;
}

function renderWorkload(tasks) {
  const people = {};
  for (const task of tasks) {
    for (const person of task.assignees || ['Unassigned']) {
      people[person] = people[person] || { open: 0, hours: 0, done: 0 };
      if (isDone(task)) people[person].done += 1;
      else {
        people[person].open += 1;
        people[person].hours += Number(task.estimate || 0);
      }
    }
  }
  return `<div class="ws-card">${Object.entries(people)
    .sort((a, b) => b[1].hours - a[1].hours)
    .map(
      ([person, info]) => `<div class="ws-workload">
      <span class="ws-person"><i>${esc(initials(person))}</i>${esc(person)}</span>
      <span class="ws-row-progress">${bar(Math.min(100, (info.hours / 40) * 100), info.hours > 40 ? 'bad' : info.hours > 32 ? 'warn' : '')}<em>${info.hours}h / 40h</em></span>
      <small>${info.open} open · ${info.done} done${info.hours > 40 ? ' · over capacity' : ''}</small>
    </div>`
    )
    .join('')}</div>
  <p class="ws-hint">Capacity is 40h per person per cycle. Over-capacity work is flagged before it becomes a surprise.</p>`;
}

function openTask(id, defaults = {}) {
  const task = taskById(id) || null;
  const data = task || {
    projectId: defaults.projectId || ui.projectFilter || db.projects[0]?.id || '',
    status: statusesOf(defaults.projectId || ui.projectFilter || db.projects[0]?.id)[0]?.name || 'To do',
    priority: 'normal',
    type: 'task',
    assignees: [me()],
    estimate: 0,
    ...defaults
  };
  const p = project(data.projectId);
  const statuses = statusesOf(data.projectId);
  const body = `<form id="ws-task-form" class="ws-form ws-task-form">
    <div class="field span-2"><label class="label">Title</label><input class="input" name="title" required value="${esc(data.title || '')}" placeholder="What needs doing?" /></div>
    <div class="field span-2"><label class="label">Description</label><textarea class="textarea" name="description" rows="3">${esc(data.description || '')}</textarea></div>
    <div class="field"><label class="label">Project</label><select class="select" name="projectId"><option value="">— no project —</option>${db.projects
      .map((item) => `<option value="${item.id}" ${data.projectId === item.id ? 'selected' : ''}>${esc(item.name)}</option>`)
      .join('')}</select></div>
    <div class="field"><label class="label">Parent task</label><select class="select" name="parentId"><option value="">— none —</option>${db.tasks
      .filter((item) => item.projectId === data.projectId && item.id !== data.id && !item.parentId)
      .map((item) => `<option value="${item.id}" ${data.parentId === item.id ? 'selected' : ''}>${esc(item.title)}</option>`)
      .join('')}</select></div>
    <div class="field"><label class="label">Status</label><select class="select" name="status">${statuses
      .map((s) => `<option ${data.status === s.name ? 'selected' : ''}>${esc(s.name)}</option>`)
      .join('')}</select></div>
    <div class="field"><label class="label">Priority</label><select class="select" name="priority">${['urgent', 'high', 'normal', 'low']
      .map((value) => `<option ${data.priority === value ? 'selected' : ''}>${value}</option>`)
      .join('')}</select></div>
    <div class="field"><label class="label">Type</label><select class="select" name="type">${['task', 'bug', 'feature', 'chore', 'incident']
      .map((value) => `<option ${data.type === value ? 'selected' : ''}>${value}</option>`)
      .join('')}</select></div>
    <div class="field"><label class="label">Sprint</label><select class="select" name="sprintId"><option value="">— backlog —</option>${db.sprints
      .filter((s) => s.projectId === data.projectId)
      .map((s) => `<option value="${s.id}" ${data.sprintId === s.id ? 'selected' : ''}>${esc(s.name)}</option>`)
      .join('')}</select></div>
    <div class="field"><label class="label">Assignees</label><input class="input" name="assignees" value="${esc((data.assignees || []).join(', '))}" placeholder="gabz, sam" /></div>
    <div class="field"><label class="label">Watchers</label><input class="input" name="watchers" value="${esc((data.watchers || []).join(', '))}" placeholder="People to notify" /></div>
    <div class="field"><label class="label">Start</label><input class="input" type="date" name="start" value="${esc(data.start || '')}" /></div>
    <div class="field"><label class="label">Due</label><input class="input" type="date" name="due" value="${esc(data.due || '')}" /></div>
    <div class="field"><label class="label">Deadline</label><input class="input" type="date" name="deadline" value="${esc(data.deadline || '')}" /></div>
    <div class="field"><label class="label">Milestone</label><select class="select" name="milestone"><option value="">— none —</option>${(p?.milestones || [])
      .map((m) => `<option value="${m.id}" ${data.milestone === m.id ? 'selected' : ''}>${esc(m.name)}</option>`)
      .join('')}</select></div>
    <div class="field"><label class="label">Estimate (hours)</label><input class="input" type="number" name="estimate" value="${Number(data.estimate || 0)}" /></div>
    <div class="field"><label class="label">Logged (hours)</label><input class="input" type="number" name="logged" value="${Number(data.logged || 0)}" /></div>
    <div class="field"><label class="label">Labels</label><input class="input" name="labels" value="${esc((data.labels || []).join(', '))}" placeholder="api, ux" /></div>
    <div class="field"><label class="label">Depends on</label><select class="select" name="dependencies" multiple size="4">${db.tasks
      .filter((item) => item.id !== data.id && !item.archived)
      .slice(0, 40)
      .map((item) => `<option value="${item.id}" ${(data.dependencies || []).includes(item.id) ? 'selected' : ''}>${esc(taskLine(item))}</option>`)
      .join('')}</select></div>
    <div class="field"><label class="label">Repeat</label><select class="select" name="recurrence">${['', 'daily', 'weekly', 'monthly']
      .map((value) => `<option value="${value}" ${data.recurrence === value ? 'selected' : ''}>${value || 'never'}</option>`)
      .join('')}</select></div>
    <div class="field"><label class="label">Checklist</label><textarea class="textarea" name="checklist" rows="3" placeholder="One item per line">${esc(
      (data.checklist || []).map((item) => item.text).join('\n')
    )}</textarea></div>
    <div class="field span-2"><label class="label">Custom fields</label><textarea class="textarea" name="custom" rows="2" placeholder="key=value per line">${esc(
      Object.entries(data.custom || {})
        .map(([key, value]) => `${key}=${value}`)
        .join('\n')
    )}</textarea></div>
    <div class="field span-2"><label class="label">Attachments</label><textarea class="textarea" name="attachments" rows="2" placeholder="Name | https://link">${esc(
      (data.attachments || []).map((item) => `${item.name} | ${item.url}`).join('\n')
    )}</textarea></div>
  </form>
  ${task ? `<div class="ws-task-extra">
    <section><h4>Subtasks</h4>${db.tasks
      .filter((item) => item.parentId === task.id)
      .map((item) => `<div class="ws-line" data-act="open-task" data-id="${item.id}" style="cursor:pointer"><span>${esc(item.title)}</span><small>${esc(
    item.status
  )}</small></div>`)
      .join('') || '<p class="ws-hint">No subtasks.</p>'}
      <div class="ws-inline"><input class="input" id="ws-subtask" placeholder="Add a subtask" /><button class="btn sm" data-act="add-subtask" data-id="${task.id}">Add</button></div>
    </section>
    <section><h4>Comments <span class="ws-muted">${(task.comments || []).length}</span></h4>
      ${(task.comments || [])
        .map(
          (comment) => `<div class="ws-comment"><b>${esc(comment.user)}</b><small>${esc(timeAgo(comment.at))}${comment.resolved ? ' · resolved' : ''}</small><p>${esc(
            comment.body
          )}</p><div class="ws-comment-actions">${Object.entries(comment.reactions || {})
            .map(([emoji, count]) => `<span class="ws-reaction">${esc(emoji)} ${count}</span>`)
            .join('')}<button class="btn ghost icon sm" data-act="comment-react" data-id="${task.id}" data-comment="${comment.id}" title="React">${icon(
            'fa-regular fa-face-smile'
          )}</button><button class="btn ghost icon sm" data-act="comment-resolve" data-id="${task.id}" data-comment="${comment.id}" title="Resolve">${icon(
            'fa-solid fa-check'
          )}</button></div></div>`
        )
        .join('') || '<p class="ws-hint">No comments yet.</p>'}
      <textarea class="textarea" id="ws-comment" rows="2" placeholder="Comment, @mention someone, or paste a link"></textarea>
      <button class="btn sm" data-act="add-comment" data-id="${task.id}">Comment</button>
    </section>
    <section><h4>Activity</h4>${(task.activity || [])
      .slice(-8)
      .reverse()
      .map((entry) => `<div class="ws-line"><span>${esc(entry.what)}</span><small>${esc(entry.user)} · ${esc(timeAgo(entry.at))}</small></div>`)
      .join('')}</section>
  </div>` : ''}`;

  openModal({
    title: task ? `${taskRef(task)} · ${task.title}` : 'New task',
    sub: task ? `${project(task.projectId)?.name || ''} · ${task.status}` : 'Give it a title and a home.',
    wide: true,
    body,
    actions: task
      ? [
          {
            label: 'Delete',
            kind: 'ghost',
            onClick: async () => {
              await remove('tasks', task.id);
              await log(`deleted ${taskRef(task)}`);
              await reload();
              render();
            }
          },
          { label: 'Cancel', kind: 'ghost' },
          { label: 'Save task', kind: 'primary', onClick: ({ dialog }) => saveTask(dialog, task) }
        ]
      : [
          { label: 'Cancel', kind: 'ghost' },
          { label: 'Create task', kind: 'primary', onClick: ({ dialog }) => saveTask(dialog, null) }
        ]
  });
}

async function saveTask(dialog, task) {
  const values = collectForm(dialog);
  if (!values.title || !values.title.trim()) {
    toast('A task needs a title', 'error');
    return false;
  }
  const assignees = String(values.assignees || '')
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean);
  const watchers = String(values.watchers || '')
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean);
  const labels = String(values.labels || '')
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean);
  const dependencies = [...(dialog.querySelector('[name="dependencies"]')?.selectedOptions || [])].map((option) => option.value);
  const checklist = String(values.checklist || '')
    .split('\n')
    .map((text) => text.trim())
    .filter(Boolean)
    .map((text, index) => (task?.checklist || [])[index] && (task.checklist[index].text === text ? task.checklist[index] : { id: uid(), text, done: false, assignee: '' }) || { id: uid(), text, done: false, assignee: '' });
  const custom = {};
  for (const line of String(values.custom || '').split('\n')) {
    const [key, ...rest] = line.split('=');
    if (key && rest.length) custom[key.trim()] = rest.join('=').trim();
  }
  const attachments = String(values.attachments || '')
    .split('\n')
    .map((line) => line.split('|'))
    .filter((parts) => parts[0]?.trim())
    .map((parts) => ({ name: parts[0].trim(), url: (parts[1] || '').trim() }));

  const patch = {
    projectId: values.projectId,
    parentId: values.parentId || null,
    title: values.title.trim(),
    description: values.description,
    status: values.status,
    priority: values.priority,
    type: values.type,
    sprintId: values.sprintId,
    assignees,
    watchers,
    start: values.start,
    due: values.due,
    deadline: values.deadline,
    milestone: values.milestone,
    estimate: Number(values.estimate || 0),
    logged: Number(values.logged || 0),
    labels,
    dependencies,
    recurrence: values.recurrence,
    checklist,
    custom,
    attachments
  };

  if (!task) {
    const created = await addTask(patch);
    await reload();
    void created;
  } else {
    const wasDone = isDone(task);
    const nextDone = patch.status === 'Done' || statusesOf(patch.projectId).find((s) => s.name === patch.status)?.category === 'done';
    const changed = Object.keys(patch).filter((key) => JSON.stringify(patch[key]) !== JSON.stringify(task[key]));
    const activity = [...(task.activity || []), { at: nowISO(), user: me(), what: `changed ${changed.join(', ') || 'details'}` }].slice(-40);
    await update('tasks', task.id, {
      ...task,
      ...patch,
      activity,
      completedAt: nextDone ? task.completedAt || nowISO() : '',
      comments: task.comments || []
    });
    if (!wasDone && nextDone && patch.recurrence) {
      const base = patch.due ? new Date(patch.due) : new Date();
      if (patch.recurrence === 'daily') base.setDate(base.getDate() + 1);
      if (patch.recurrence === 'weekly') base.setDate(base.getDate() + 7);
      if (patch.recurrence === 'monthly') base.setMonth(base.getMonth() + 1);
      await addTask({ ...patch, due: base.toISOString().slice(0, 10), status: statusesOf(patch.projectId)[0]?.name || 'To do' });
    }
    await log(`updated ${taskRef({ ...task, ...patch })}`);
  }
  await reload();
  render();
}

async function toggleDone(id) {
  const task = taskById(id);
  if (!task) return;
  const statuses = statusesOf(task.projectId);
  const done = isDone(task);
  const nextStatus = done ? statuses.find((s) => s.category !== 'done')?.name || 'To do' : statuses.find((s) => s.category === 'done')?.name || 'Done';
  await update('tasks', id, {
    ...task,
    status: nextStatus,
    completedAt: done ? '' : nowISO(),
    activity: [...(task.activity || []), { at: nowISO(), user: me(), what: done ? 'reopened the task' : 'completed the task' }].slice(-40)
  });
  await reload();
  render();
}

/* -------------------------------- sprints --------------------------------- */

function renderSprints() {
  const cards = db.sprints
    .map((item) => {
      const tasks = db.tasks.filter((task) => task.sprintId === item.id && !task.archived);
      const points = tasks.reduce((sum, task) => sum + Number(task.estimate || 0), 0);
      const done = tasks.filter(isDone).length;
      return `<section class="ws-card">
        <div class="ws-card-head"><h2>${esc(item.name)}</h2>${chip(item.status, item.status === 'Active' ? 'ok' : '')}</div>
        <p class="ws-muted">${esc(project(item.projectId)?.name || '')} · ${fmtDate(item.start)} → ${fmtDate(item.end)} · capacity ${Number(
        item.capacity || 0
      )}h</p>
        <p>${esc(item.goal || '')}</p>
        ${bar(tasks.length ? Math.round((done / tasks.length) * 100) : 0)}
        <div class="ws-project-foot"><span>${done}/${tasks.length} tasks</span><span>${points}h committed</span></div>
        <div class="ws-inline">
          <button class="btn sm" data-act="plan-sprint" data-id="${item.id}">Plan work</button>
          ${item.status !== 'Active' ? `<button class="btn sm" data-act="start-sprint" data-id="${item.id}">Start</button>` : ''}
          ${item.status === 'Active' ? `<button class="btn sm" data-act="close-sprint" data-id="${item.id}">Close</button>` : ''}
          <button class="btn ghost sm" data-act="edit-sprint" data-id="${item.id}">Edit</button>
        </div>
      </section>`;
    })
    .join('');
  return `<div class="ws-grid-2">${cards || '<p class="ws-empty">No sprints yet.</p>'}</div>
  <section class="ws-card"><div class="ws-card-head"><h2>Backlog</h2><span class="ws-muted">unassigned to a sprint</span></div>
  ${db.tasks
    .filter((task) => !task.sprintId && !isDone(task) && !task.archived)
    .slice(0, 12)
    .map(
      (task) => `<div class="ws-row" data-act="open-task" data-id="${task.id}"><span class="ws-row-main"><b>${esc(task.title)}</b><small>${esc(
        taskRef(task)
      )} · ${esc(task.priority)}</small></span>${chip(`${Number(task.estimate || 0)}h`)}</div>`
    )
    .join('') || '<p class="ws-empty">Backlog is empty.</p>'}
  </section>`;
}

function sprintFields(values = {}) {
  return [
    { name: 'name', label: 'Sprint name', required: true },
    { name: 'projectId', label: 'Project', type: 'select', options: db.projects.map((p) => ({ value: p.id, label: p.name })) },
    { name: 'start', label: 'Start', type: 'date' },
    { name: 'end', label: 'End', type: 'date' },
    { name: 'capacity', label: 'Capacity (hours)', type: 'number' },
    { name: 'goal', label: 'Sprint goal', type: 'textarea' },
    { name: 'status', label: 'Status', type: 'select', options: ['Planning', 'Active', 'Closed'] }
  ];
}

/* --------------------------------- goals ---------------------------------- */

function renderGoals() {
  return `<div class="ws-grid-2">${db.goals
    .map((goal) => {
      const percent = goal.target ? Math.min(100, Math.round((Number(goal.current || 0) / Number(goal.target)) * 100)) : 0;
      return `<section class="ws-card" data-goal="${goal.id}">
        <div class="ws-card-head"><h2>${esc(goal.name)}</h2>${chip(goal.status || 'On track', goal.status === 'At risk' ? 'warn' : 'ok')}</div>
        <p class="ws-muted">${esc(goal.owner || 'No owner')} · target ${Number(goal.target || 0).toLocaleString()} ${esc(goal.unit || '')}${
        goal.due ? ` · ${fmtDate(goal.due)}` : ''
      }</p>
        ${bar(percent)}
        <div class="ws-project-foot"><span>${Number(goal.current || 0).toLocaleString()} / ${Number(goal.target || 0).toLocaleString()}</span><span>${percent}%</span></div>
        <div class="ws-kr-list">${(goal.keyResults || [])
          .map((kr) => {
            const krPercent = kr.target ? Math.min(100, Math.round((Number(kr.current || 0) / Number(kr.target)) * 100)) : 0;
            return `<div class="ws-kr"><span>${esc(kr.name)}</span>${bar(krPercent)}<small>${Number(kr.current || 0)}/${Number(kr.target || 0)}</small></div>`;
          })
          .join('')}</div>
        <div class="ws-inline">
          <input class="input sm" type="number" id="goal-${goal.id}" value="${Number(goal.current || 0)}" aria-label="Current value" />
          <button class="btn sm" data-act="goal-progress" data-id="${goal.id}">Update</button>
          <button class="btn ghost sm" data-act="edit-goal" data-id="${goal.id}">Edit</button>
        </div>
      </section>`;
    })
    .join('') || '<p class="ws-empty">No goals yet.</p>'}</div>`;
}

function goalFields(values = {}) {
  return [
    { name: 'name', label: 'Goal', required: true },
    { name: 'owner', label: 'Owner' },
    { name: 'target', label: 'Target', type: 'number' },
    { name: 'current', label: 'Current', type: 'number' },
    { name: 'unit', label: 'Unit', placeholder: 'percent, teams, revenue' },
    { name: 'due', label: 'Target date', type: 'date' },
    { name: 'status', label: 'Status', type: 'select', options: ['On track', 'At risk', 'Off track', 'Done'] }
  ];
}

/* ---------------------------------- docs ---------------------------------- */

function renderDocs() {
  const row = (doc, depth) => {
    const children = db.docs.filter((child) => child.parentId === doc.id);
    return `<div class="ws-doc-row" style="padding-left:${depth * 18}px" data-act="open-doc" data-id="${doc.id}">
      ${icon('fa-regular fa-file-lines')}
      <span class="ws-row-main"><b>${esc(doc.title)}</b><small>${esc(doc.owner || '')} · ${(doc.versions || []).length} versions · ${
      doc.reviewAt ? `review ${fmtDate(doc.reviewAt)}` : 'no review date'
    }</small></span>
      ${chip(doc.visibility || 'private')}
    </div>${children.map((child) => row(child, depth + 1)).join('')}`;
  };
  const roots = db.docs.filter((doc) => !doc.parentId);
  return `<div class="ws-card">
    <div class="ws-card-head"><h2>Knowledge</h2><button class="btn ghost sm" data-act="new-doc">New page</button></div>
    ${roots.map((root) => row(root, 0)).join('') || '<p class="ws-empty">No pages yet.</p>'}
  </div>
  <div class="ws-card">
    <div class="ws-card-head"><h2>Review queue</h2><span class="ws-muted">pages needing attention</span></div>
    ${db.docs
      .filter((doc) => doc.reviewAt && doc.reviewAt <= dplus(30))
      .map((doc) => `<div class="ws-line" data-act="open-doc" data-id="${doc.id}" style="cursor:pointer"><span>${esc(doc.title)}</span><small>${fmtDate(
        doc.reviewAt
      )}</small></div>`)
      .join('') || '<p class="ws-empty">Nothing due for review.</p>'}
  </div>`;
}

function openDoc(id) {
  const doc = db.docs.find((item) => item.id === id) || { title: '', body: '', owner: me(), visibility: 'shared', versions: [], comments: [] };
  const body = `<form id="ws-doc-form" class="ws-form">
    <div class="field"><label class="label">Title</label><input class="input" name="title" required value="${esc(doc.title)}" /></div>
    <div class="field"><label class="label">Page</label><textarea class="textarea ws-doc-body" name="body" rows="14">${esc(doc.body || '')}</textarea></div>
    <div class="field"><label class="label">Parent page</label><select class="select" name="parentId"><option value="">— none —</option>${db.docs
      .filter((item) => item.id !== doc.id)
      .map((item) => `<option value="${item.id}" ${doc.parentId === item.id ? 'selected' : ''}>${esc(item.title)}</option>`)
      .join('')}</select></div>
    <div class="field"><label class="label">Visibility</label><select class="select" name="visibility">${['private', 'shared', 'public']
      .map((value) => `<option ${doc.visibility === value ? 'selected' : ''}>${value}</option>`)
      .join('')}</select></div>
    <div class="field"><label class="label">Review date</label><input class="input" type="date" name="reviewAt" value="${esc(doc.reviewAt || '')}" /></div>
  </form>
  ${doc.id ? `<section class="ws-task-extra"><section><h4>Version history</h4>${(doc.versions || [])
    .slice(-5)
    .reverse()
    .map((version) => `<div class="ws-line"><span>${esc((version.body || '').slice(0, 60))}</span><small>${esc(version.user)} · ${esc(timeAgo(version.at))}</small></div>`)
    .join('') || '<p class="ws-hint">Only the current version.</p>'}</section>
    <section><h4>Comments</h4>${(doc.comments || [])
      .map((comment) => `<div class="ws-comment"><b>${esc(comment.user)}</b><small>${esc(timeAgo(comment.at))}</small><p>${esc(comment.body)}</p></div>`)
      .join('') || '<p class="ws-hint">No comments.</p>'}
      <div class="ws-inline"><input class="input" id="ws-doc-comment" placeholder="Comment or suggestion" /><button class="btn sm" data-act="doc-comment" data-id="${doc.id}">Add</button></div>
    </section>
    <section><h4>Actions</h4><div class="ws-inline"><button class="btn sm" data-act="doc-to-task" data-id="${doc.id}">Create task from page</button></div></section></section>` : ''}`;
  openModal({
    title: doc.id ? doc.title : 'New page',
    wide: true,
    body,
    actions: [
      ...(doc.id ? [{ label: 'Delete', kind: 'ghost', onClick: async () => { await remove('docs', doc.id); await reload(); render(); } }] : []),
      { label: 'Cancel', kind: 'ghost' },
      {
        label: doc.id ? 'Save page' : 'Create page',
        kind: 'primary',
        onClick: async ({ dialog }) => {
          const values = collectForm(dialog);
          if (!values.title.trim()) return false;
          if (doc.id) {
            const versions = [...(doc.versions || []), { at: nowISO(), user: me(), body: doc.body }].slice(-20);
            await update('docs', doc.id, { ...doc, ...values, versions });
            await log(`edited doc ${values.title}`);
          } else {
            await create('docs', { ...values, spaceId: db.spaces[0]?.id || '', owner: me(), versions: [], comments: [] });
            await log(`created doc ${values.title}`);
          }
          await reload();
          render();
        }
      }
    ]
  });
}

/* -------------------------------- governance ------------------------------ */

function renderGovernance() {
  const current = policy();
  const toggles = [
    ['externalSharing', 'External sharing', 'approval', ['allowed', 'approval', 'blocked']],
    ['classification', 'Default classification', 'internal', ['public', 'internal', 'confidential', 'restricted']],
    ['guestExpiryDays', 'Guest expiry (days)', 90, null],
    ['retentionDays', 'Retention (days)', 730, null],
    ['aiAccess', 'AI access to workspace data', 'allowed', ['allowed', 'restricted']],
    ['approvalExports', 'Admin approval for exports', 'on', ['on', 'off']],
    ['mfa', 'Require MFA for admins', 'on', ['on', 'off']]
  ];
  return `<div class="ws-grid-2">
    <section class="ws-card"><div class="ws-card-head"><h2>Policy</h2><button class="btn ghost sm" data-act="save-policy">Save</button></div>
      ${toggles
        .map(
          ([key, label, fallback, options]) => `<div class="ws-row"><label class="ws-row-main"><b>${esc(label)}</b><small>${esc(key)}</small></label>${
            options
              ? `<select class="select" data-policy="${key}">${options.map((option) => `<option ${String(current[key] ?? fallback) === String(option) ? 'selected' : ''}>${esc(option)}</option>`).join('')}</select>`
              : `<input class="input sm" type="number" data-policy="${key}" value="${esc(current[key] ?? fallback)}" />`
          }</div>`
        )
        .join('')}
    </section>
    <section class="ws-card"><div class="ws-card-head"><h2>Roles</h2></div>
      <div class="ws-row"><span class="ws-row-main"><b>Admin</b><small>server, users, policy, audit, export</small></span>${chip('Full', 'ok')}</div>
      <div class="ws-row"><span class="ws-row-main"><b>Member</b><small>projects they belong to, shared views</small></span>${chip('Work', '')}</div>
      <div class="ws-row"><span class="ws-row-main"><b>Guest</b><small>explicitly shared items only, expiring</small></span>${chip('Scoped', 'warn')}</div>
      <p class="ws-hint">Change a person's role in Admin → Users. Item sharing is set on the project or page.</p>
    </section>
  </div>
  <section class="ws-card"><div class="ws-card-head"><h2>Audit log</h2><span class="ws-muted">${db.audit.length} events</span></div>
    <div class="ws-table-wrap"><table class="ws-table"><thead><tr><th>When</th><th>Who</th><th>Action</th></tr></thead>
    <tbody>${db.audit
      .slice(-40)
      .reverse()
      .map((entry) => `<tr><td>${esc(new Date(entry.at).toLocaleString())}</td><td>${esc(entry.user || '')}</td><td>${esc(entry.action)}</td></tr>`)
      .join('')}</tbody></table></div>
  </section>`;
}

/* ------------------------------- capabilities ----------------------------- */

function renderCapabilities() {
  const all = CAPABILITIES;
  const query = ui.capabilityQ.trim().toLowerCase();
  const rows = all.filter(([area, name]) => !query || `${area} ${name}`.toLowerCase().includes(query));
  const areas = {};
  rows.forEach(([area, name, status]) => (areas[area] = areas[area] || []).push([name, status]));
  const live = all.filter(([, , status]) => status === 'Live').length;
  return `<div class="ws-toolbar">
    <input class="input ws-search" id="ws-capq" value="${esc(ui.capabilityQ)}" placeholder="Search ${all.length} capabilities…" />
    <span class="ws-muted">${live} live · ${all.length - live} via a module, policy or Enterprise</span>
  </div>
  ${Object.entries(areas)
    .map(
      ([area, items]) => `<section class="ws-card"><div class="ws-card-head"><h2>${esc(area)}</h2><span class="ws-muted">${items.length}</span></div>
      ${items
        .map(
          ([name, status]) =>
            `<div class="ws-row"><span class="ws-row-main">${esc(name)}</span>${chip(
              status,
              status === 'Live' ? 'ok' : status === 'Policy' || status === 'Enterprise' ? 'warn' : ''
            )}</div>`
        )
        .join('')}</section>`
    )
    .join('')}`;
}

/* -------------------------------- handlers -------------------------------- */

async function onClick(event) {
  const go = event.target.closest('[data-go]');
  if (go) {
    const target = go.dataset.go;
    /* Projects, Tasks and the rest live in their own apps now. */
    if (!SECTIONS.some(([id]) => id === target)) {
      const route = SECTION_APPS[target];
      if (route && openTabFn) {
        openTabFn(route);
        return;
      }
    }
    ui.section = target;
    ui.project = null;
    render();
    return;
  }

  const view = event.target.closest('[data-view]');
  if (view) {
    ui.taskView = view.dataset.view;
    render();
    return;
  }
  const openTaskButton = event.target.closest('[data-act="open-task"]');
  if (openTaskButton) {
    event.preventDefault();
    event.stopPropagation();
    openTask(openTaskButton.dataset.id);
    return;
  }
  const element = event.target.closest('[data-act]');
  if (!element) return;
  const { act, id } = element.dataset;
  try {
    if (act === 'new-task') {
      openTask(null, { projectId: element.dataset.project || ui.projectFilter || db.projects[0]?.id });
    } else if (act === 'open-project') {
      if (lockedSection === 'projects' || !openTabFn) {
        ui.project = id;
        ui.section = 'projects';
        render();
      } else {
        openTabFn(`cc:projects?id=${encodeURIComponent(id)}`);
      }
    } else if (act === 'back-projects') {
      ui.project = null;
      render();
    } else if (act === 'new-project') newProject();
    else if (act === 'project-edit') editProject();
    else if (act === 'project-delete') {
      const item = project(id);
      if (!item) return;
      if (!(await confirmDialog({ title: 'Archive project?', message: `${item.name} disappears from the portfolio. Tasks stay in the workspace.`, confirmLabel: 'Archive' }))) return;
      await update('projects', id, { ...item, archived: true });
      await log(`archived project ${item.name}`);
      await reload();
      render();
    } else if (act === 'new-space') newSpace(element.dataset.parent || '');
    else if (act === 'new-workspace') newWorkspace();
    else if (act === 'workspace-members') {
      const item = space(id);
      if (item) workspaceModal(item);
    } else if (act === 'open-workspace') {
      ui.workspace = id;
      render();
    }
    else if (act === 'edit-space') editSpace(id);
    else if (act === 'delete-space') {
      const item = space(id);
      if (!item) return;
      if (!(await confirmDialog({ title: 'Delete space?', message: `${item.name} and its child spaces are removed. Projects are kept but lose their home.`, confirmLabel: 'Delete' }))) return;
      await remove('spaces', id);
      await log(`deleted space ${item.name}`);
      await reload();
      render();
    } else if (act === 'complete-task') toggleDone(id);
    else if (act === 'add-comment') {
      const box = document.getElementById('ws-comment');
      const name = me();
      const value = box?.value?.trim();
      if (!value) return;
      const task = taskById(id);
      const comments = [...(task.comments || []), { id: uid(), user: name, body: value, at: nowISO(), resolved: false, reactions: {} }];
      await update('tasks', id, { ...task, comments });
      await reload();
      openTask(id);
    } else if (act === 'comment-react') {
      const task = taskById(id);
      const comment = (task.comments || []).find((item) => item.id === element.dataset.comment);
      if (!comment) return;
      const reactions = { ...(comment.reactions || {}) };
      reactions['👍'] = (reactions['👍'] || 0) + 1;
      const comments = task.comments.map((item) => (item.id === comment.id ? { ...item, reactions } : item));
      await update('tasks', id, { ...task, comments });
      await reload();
      openTask(id);
    } else if (act === 'comment-resolve') {
      const task = taskById(id);
      const comments = (task.comments || []).map((item) => (item.id === element.dataset.comment ? { ...item, resolved: !item.resolved } : item));
      await update('tasks', id, { ...task, comments });
      await reload();
      openTask(id);
    } else if (act === 'add-subtask') {
      const input = document.getElementById('ws-subtask');
      const title = input?.value?.trim();
      if (!title) return;
      const parent = taskById(id);
      await addTask({ title, projectId: parent.projectId, parentId: parent.id, status: statusesOf(parent.projectId)[0]?.name, priority: 'normal' });
      await reload();
      openTask(id);
    } else if (act === 'bulk-clear') {
      ui.selected.clear();
      render();
    } else if (act === 'bulk-archive') {
      for (const taskId of ui.selected) {
        const task = taskById(taskId);
        if (task) await update('tasks', task.id, { ...task, archived: true });
      }
      ui.selected.clear();
      await reload();
      render();
    } else if (act === 'bulk-delete') {
      for (const taskId of ui.selected) await remove('tasks', taskId);
      ui.selected.clear();
      await reload();
      render();
    } else if (act === 'bulk-duplicate') {
      for (const taskId of ui.selected) {
        const task = taskById(taskId);
        if (!task) continue;
        await addTask({ ...task, title: `${task.title} (copy)`, number: db.tasks.length + 1 });
      }
      ui.selected.clear();
      await reload();
      render();
    } else if (act === 'month-prev' || act === 'month-next') {
      const [year, month] = ui.month.split('-').map(Number);
      const date = new Date(Date.UTC(year, month - 1 + (act === 'month-next' ? 1 : -1), 1));
      ui.month = `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`;
      render();
    } else if (act === 'saved-view') {
      const name = window.prompt('Name this view');
      if (!name) return;
      await create('views', { name, config: { q: ui.q, projectFilter: ui.projectFilter, assignee: ui.assignee, priority: ui.priority, status: ui.status, taskView: ui.taskView, group: ui.group, sort: ui.sort } });
      await reload();
      toast('View saved');
      render();
    } else if (act === 'new-sprint') {
      if (!db.projects.length) {
        toast('A sprint belongs to a project — create one first');
        if (openTabFn) {
          openTabFn('cc:projects');
          return;
        }
      }
      formModal({
        title: 'New sprint',
        fields: sprintFields(),
        values: { projectId: ui.projectFilter || db.projects[0]?.id, start: today(), end: dplus(14), capacity: 40, status: 'Planning' },
        onSave: async (values) => {
          await create('sprints', { ...values, capacity: Number(values.capacity || 0) });
          await log(`created sprint ${values.name}`);
          await reload();
          render();
        }
      });
    } else if (act === 'edit-sprint') {
      const item = sprint(id);
      formModal({ title: 'Edit sprint', fields: sprintFields(), values: item, onSave: async (values) => { await update('sprints', id, { ...item, ...values, capacity: Number(values.capacity || 0) }); await reload(); render(); } });
    } else if (act === 'start-sprint' || act === 'close-sprint') {
      const item = sprint(id);
      if (!item) return;
      const status = act === 'start-sprint' ? 'Active' : 'Closed';
      await update('sprints', id, { ...item, status });
      if (status === 'Closed') {
        for (const task of db.tasks.filter((task) => task.sprintId === id && !isDone(task))) {
          await update('tasks', task.id, { ...task, sprintId: '' });
        }
      }
      await log(`${status === 'Active' ? 'started' : 'closed'} sprint ${item.name}`);
      await reload();
      render();
    } else if (act === 'plan-sprint') {
      const item = sprint(id);
      if (!item) return;
      const backlog = db.tasks.filter((task) => task.projectId === item.projectId && !isDone(task));
      openModal({
        title: `Plan ${item.name}`,
        sub: `${Number(item.capacity || 0)}h capacity`,
        body: `<div class="ws-plan">${backlog
          .map(
            (task) => `<label class="ws-check"><input type="checkbox" data-plan="${task.id}" ${task.sprintId === id ? 'checked' : ''} /> ${esc(
              task.title
            )} <small>${Number(task.estimate || 0)}h</small></label>`
          )
          .join('') || '<p class="ws-empty">No work available.</p>'}</div>`,
        actions: [
          { label: 'Cancel', kind: 'ghost' },
          {
            label: 'Save plan',
            kind: 'primary',
            onClick: async ({ dialog }) => {
              for (const box of dialog.querySelectorAll('[data-plan]')) {
                const task = taskById(box.dataset.plan);
                if (!task) continue;
                await update('tasks', task.id, { ...task, sprintId: box.checked ? id : '' });
              }
              await reload();
              render();
            }
          }
        ]
      });
    } else if (act === 'goal-progress') {
      const goal = db.goals.find((item) => item.id === id);
      const input = document.getElementById(`goal-${id}`);
      await update('goals', id, { ...goal, current: Number(input?.value || 0) });
      await reload();
      render();
    } else if (act === 'new-goal') {
      formModal({ title: 'New goal', fields: goalFields(), values: { target: 100, current: 0, status: 'On track', owner: me(), due: dplus(90) }, onSave: async (values) => { await create('goals', { ...values, target: Number(values.target || 0), current: Number(values.current || 0), keyResults: [] }); await log(`created goal ${values.name}`); await reload(); render(); } });
    } else if (act === 'edit-goal') {
      const goal = db.goals.find((item) => item.id === id);
      formModal({ title: 'Edit goal', fields: goalFields(), values: goal, onSave: async (values) => { await update('goals', id, { ...goal, ...values, target: Number(values.target || 0), current: Number(values.current || 0) }); await reload(); render(); } });
    } else if (act === 'new-doc') openDoc(null);
    else if (act === 'open-doc') {
      if (lockedSection === 'docs' || !openTabFn) openDoc(id);
      else openTabFn(`cc:docs?id=${encodeURIComponent(id)}`);
    }
    else if (act === 'doc-comment') {
      const doc = db.docs.find((item) => item.id === id);
      const input = document.getElementById('ws-doc-comment');
      if (!doc || !input?.value?.trim()) return;
      await update('docs', id, { ...doc, comments: [...(doc.comments || []), { id: uid(), user: me(), body: input.value.trim(), at: nowISO() }] });
      await reload();
      openDoc(id);
    } else if (act === 'doc-to-task') {
      const doc = db.docs.find((item) => item.id === id);
      if (!doc) return;
      const target = db.projects[0];
      if (!target) {
        toast('Create a project first', 'error');
        return;
      }
      await addTask({ title: `Turn page into work: ${doc.title}`, projectId: target.id, description: doc.body });
      await reload();
      toast('Task created from the page');
      render();
    } else if (act === 'export-data') {
      const blob = new Blob([JSON.stringify(db, null, 2)], { type: 'application/json' });
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.download = `coolcloud-workspace-${today()}.json`;
      link.click();
      URL.revokeObjectURL(link.href);
      await log('exported all workspace data');
    } else if (act === 'save-policy') {
      const next = { ...policy() };
      host.querySelectorAll('[data-policy]').forEach((input) => {
        next[input.dataset.policy] = input.type === 'number' ? Number(input.value || 0) : input.value;
      });
      await savePolicy(next);
      toast('Policy saved');
    } else if (act === 'add-milestone' || act === 'add-risk' || act === 'add-decision') {
      const item = project(id);
      if (!item) return;
      if (act === 'add-milestone') {
        formModal({ title: 'New milestone', fields: [{ name: 'name', label: 'Milestone', required: true }, { name: 'date', label: 'Date', type: 'date' }], onSave: async (values) => { await update('projects', id, { ...item, milestones: [...(item.milestones || []), { id: uid(), ...values, done: false }] }); await reload(); render(); } });
      } else if (act === 'add-risk') {
        formModal({ title: 'Add to the RAID log', fields: [{ name: 'title', label: 'Title', required: true }, { name: 'type', label: 'Type', type: 'select', options: ['risk', 'assumption', 'issue', 'dependency'] }, { name: 'level', label: 'Level', type: 'select', options: ['low', 'medium', 'high'] }, { name: 'owner', label: 'Owner' }, { name: 'mitigation', label: 'Mitigation', type: 'textarea' }], values: { type: 'risk', level: 'medium' }, onSave: async (values) => { await update('projects', id, { ...item, risks: [...(item.risks || []), { id: uid(), ...values }] }); await reload(); render(); } });
      } else {
        formModal({ title: 'Log a decision', fields: [{ name: 'title', label: 'Decision', required: true }, { name: 'note', label: 'Context', type: 'textarea' }], onSave: async (values) => { await update('projects', id, { ...item, decisions: [...(item.decisions || []), { id: uid(), ...values, at: nowISO() }] }); await reload(); render(); } });
      }
    } else if (act === 'save-view') {
      const name = window.prompt('Name this view');
      if (!name) return;
      await create('views', { name, config: { ...ui, selected: [] } });
      await reload();
      render();
    }
  } catch (err) {
    toast(err.message || 'That did not work', 'error');
  }
}

function onClickSlot(event) {
  const slot = event.target.closest('[data-slot]');
  if (!slot) return;
  const dialog = slot.closest('.modal');
  dialog?.querySelectorAll('.ws-slot').forEach((node) => node.classList.remove('selected'));
  slot.classList.add('selected');
}

document.addEventListener('click', onClickSlot);

async function onChange(event) {
  const filter = event.target.closest('[data-filter]');
  if (filter) {
    ui[filter.dataset.filter] = filter.value;
    render();
    return;
  }
  if (event.target.id === 'ws-saved' && event.target.value) {
    const view = db.views.find((item) => item.id === event.target.value);
    if (view) {
      Object.assign(ui, view.config, { selected: new Set() });
      render();
    }
  }
  if (event.target.id === 'ws-capq') {
    ui.capabilityQ = event.target.value;
    render();
  }
  if (event.target.id === 'ws-bulk-status' && event.target.value) {
    const value = event.target.value;
    for (const taskId of ui.selected) {
      const task = taskById(taskId);
      if (task) await update('tasks', taskId, { ...task, status: value, completedAt: isDone({ ...task, status: value }) ? nowISO() : '' });
    }
    ui.selected.clear();
    await reload();
    render();
  }
  const selection = event.target.closest('[data-sel]');
  if (selection) {
    if (selection.checked) ui.selected.add(selection.dataset.sel);
    else ui.selected.delete(selection.dataset.sel);
    render();
    return;
  }
  const status = event.target.closest('[data-status-task]');
  if (status) {
    const task = taskById(status.dataset.statusTask);
    if (!task) return;
    await update('tasks', status.dataset.statusTask, {
      ...task,
      status: status.value,
      completedAt: isDone({ ...task, status: status.value }) ? task.completedAt || nowISO() : '',
      activity: [...(task.activity || []), { at: nowISO(), user: me(), what: `changed status to ${status.value}` }].slice(-40)
    });
    await reload();
    render();
    return;
  }
  const milestone = event.target.closest('[data-milestone]');
  if (milestone) {
    const item = project(ui.project);
    if (!item) return;
    const milestones = (item.milestones || []).map((m) => (m.id === milestone.dataset.milestone ? { ...m, done: milestone.checked } : m));
    await update('projects', item.id, { ...item, milestones });
    await reload();
    render();
  }
}

async function onSubmit(event) {
  const form = event.target.closest('[data-form]');
  if (!form) return;
  event.preventDefault();
  if (form.dataset.form === 'quick-task') {
    const data = new FormData(form);
    const title = String(data.get('title') || '').trim();
    const projectId = String(data.get('projectFilterQuick') || db.projects[0]?.id || '');
    if (!title || !projectId) return;
    await addTask({ title, projectId, due: data.get('due') || '' });
    await reload();
    render();
  }
}

function bindDragAndDrop() {
  const board = host.querySelector('.ws-board');
  if (!board) return;
  let dragId = null;
  board.querySelectorAll('[data-task]').forEach((card) => {
    card.addEventListener('dragstart', (event) => {
      dragId = card.dataset.task;
      event.dataTransfer.setData('text/plain', dragId);
      card.classList.add('dragging');
    });
    card.addEventListener('dragend', () => card.classList.remove('dragging'));
  });
  board.querySelectorAll('[data-drop]').forEach((column) => {
    column.addEventListener('dragover', (event) => event.preventDefault());
    column.addEventListener('drop', async (event) => {
      event.preventDefault();
      const id = dragId || event.dataTransfer.getData('text/plain');
      const task = taskById(id);
      if (!task) return;
      const status = column.dataset.drop;
      if (task.status === status) return;
      await update('tasks', task.id, {
        ...task,
        status,
        completedAt: isDone({ ...task, status }) ? task.completedAt || nowISO() : '',
        activity: [...(task.activity || []), { at: nowISO(), user: me(), what: `moved to ${status}` }].slice(-40)
      });
      await reload();
      render();
    });
  });
}
