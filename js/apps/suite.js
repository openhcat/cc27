import { api, esc, fmtDate, icon, openModal, state, toast } from '../core.js';
import { PHASE1_CONFIGS } from './suite-phase1.js';

/**
 * The ClickUp-shaped productivity apps share one small collection surface:
 * Goals, Time tracking, Forms, Automations and Templates. Each one gets its
 * own route, manifest, schema and empty state while reusing the same reliable
 * CRUD/API path.
 */

const CONFIGS = {
  'cc:goals': {
    app: 'cc:goals',
    collection: 'goals',
    title: 'Goals',
    subtitle: 'Set the outcome, track the number and keep the work visible.',
    icon: 'fa-solid fa-bullseye',
    noun: 'goal',
    accent: 'goals',
    fields: [
      { name: 'title', label: 'Goal', type: 'text', required: true, placeholder: 'Reach 100 active teams' },
      { name: 'owner', label: 'Owner', type: 'text', placeholder: 'Team or person' },
      { name: 'target', label: 'Target', type: 'number', value: 100 },
      { name: 'current', label: 'Current', type: 'number', value: 0 },
      { name: 'unit', label: 'Unit', type: 'text', placeholder: 'teams' },
      { name: 'due', label: 'Target date', type: 'date' },
      { name: 'status', label: 'Status', type: 'select', options: ['On track', 'At risk', 'Off track', 'Done'] }
    ],
    card(item) {
      const target = Number(item.target || 0);
      const current = Number(item.current || 0);
      const percent = target > 0 ? Math.min(100, Math.round((current / target) * 100)) : 0;
      return { eyebrow: item.status || 'On track', title: item.title || 'Untitled goal', body: `${current.toLocaleString()} / ${target.toLocaleString()} ${item.unit || ''}`, meta: item.owner || 'No owner', percent };
    }
  },
  'cc:time': {
    app: 'cc:time',
    collection: 'entries',
    title: 'Time tracking',
    subtitle: 'A timer that stays attached to the work, not a separate spreadsheet.',
    icon: 'fa-regular fa-clock',
    noun: 'time entry',
    accent: 'time',
    timer: true,
    fields: [
      { name: 'task', label: 'What did you work on?', type: 'text', required: true, placeholder: 'Design review' },
      { name: 'project', label: 'Project', type: 'text', placeholder: 'CoolCloud' },
      { name: 'contact', label: 'Client contact', type: 'contact', placeholder: 'Pick someone from Contacts' },
      { name: 'minutes', label: 'Minutes', type: 'number', value: 30 },
      { name: 'date', label: 'Date', type: 'date' },
      { name: 'billable', label: 'Billable', type: 'select', options: ['Billable', 'Non-billable'] }
    ],
    card(item) {
      const minutes = Number(item.minutes || 0);
      return { eyebrow: item.project || 'No project', title: item.task || 'Untitled entry', body: `${Math.floor(minutes / 60)}h ${minutes % 60}m`, meta: [item.contact, item.billable || 'Non-billable'].filter(Boolean).join(' · '), stat: `${minutes}m` };
    }
  },
  'cc:forms': {
    app: 'cc:forms',
    collection: 'forms',
    title: 'Forms',
    subtitle: 'Collect structured answers and turn them into work.',
    icon: 'fa-regular fa-rectangle-list',
    noun: 'form',
    accent: 'forms',
    fields: [
      { name: 'title', label: 'Form title', type: 'text', required: true, placeholder: 'Customer intake' },
      { name: 'description', label: 'Description', type: 'textarea', placeholder: 'What is this form for?' },
      { name: 'fields', label: 'Questions (one per line)', type: 'textarea', placeholder: 'Name\nEmail\nWhat do you need?' },
      { name: 'status', label: 'Status', type: 'select', options: ['Draft', 'Live', 'Closed'] }
    ],
    card(item) {
      const questions = String(item.fields || '').split('\n').filter(Boolean).length;
      return { eyebrow: item.status || 'Draft', title: item.title || 'Untitled form', body: `${questions} question${questions === 1 ? '' : 's'}`, meta: item.description || 'No description' };
    }
  },
  'cc:automations': {
    app: 'cc:automations',
    collection: 'rules',
    title: 'Automations',
    subtitle: 'When this happens, do that — keep the routine work moving.',
    icon: 'fa-solid fa-wand-magic-sparkles',
    noun: 'automation',
    accent: 'automations',
    fields: [
      { name: 'name', label: 'Automation name', type: 'text', required: true, placeholder: 'Notify the team about new files' },
      { name: 'trigger', label: 'When', type: 'select', options: ['File uploaded', 'Task created', 'Event created', 'Form submitted', 'Goal completed'] },
      { name: 'action', label: 'Then', type: 'select', options: ['Notify me', 'Notify admins', 'Create a task', 'Send a message', 'Add a tag'] },
      { name: 'enabled', label: 'State', type: 'select', options: ['Enabled', 'Paused'] }
    ],
    card(item) {
      return { eyebrow: item.enabled || 'Enabled', title: item.name || 'Untitled automation', body: `${item.trigger || 'When something happens'} → ${item.action || 'Do something'}`, meta: 'Shared workspace rule' };
    }
  },
  'cc:dashboards': {
    app: 'cc:dashboards',
    collection: 'dashboards',
    title: 'Dashboards',
    subtitle: 'The numbers that matter, saved beside the work they describe.',
    icon: 'fa-solid fa-chart-line',
    noun: 'dashboard',
    accent: 'dashboards',
    fields: [
      { name: 'title', label: 'Dashboard', type: 'text', required: true, placeholder: 'Delivery health' },
      { name: 'scope', label: 'Scope', type: 'select', options: ['Workspace', 'Projects', 'Tasks', 'Sprints', 'Goals'] },
      { name: 'metric', label: 'Primary metric', type: 'text', placeholder: 'Open tasks, on-time delivery' },
      { name: 'owner', label: 'Owner', type: 'text', placeholder: 'Team or person' },
      { name: 'note', label: 'What it answers', type: 'textarea', placeholder: 'The question this dashboard exists to answer' }
    ],
    card(item) {
      return {
        eyebrow: item.scope || 'Workspace',
        title: item.title || 'Untitled dashboard',
        body: item.metric ? `Metric: ${item.metric}` : 'No metric chosen',
        meta: item.owner || 'No owner'
      };
    }
  },
  'cc:booking': {
    app: 'cc:booking',
    collection: 'bookings',
    title: 'Booking',
    subtitle: 'Bookable time for people, rooms and services.',
    icon: 'fa-regular fa-calendar-check',
    noun: 'booking page',
    accent: 'booking',
    fields: [
      { name: 'title', label: 'Booking page', type: 'text', required: true, placeholder: 'Discovery call' },
      { name: 'host', label: 'Host', type: 'text', placeholder: 'Who takes the booking' },
      { name: 'duration', label: 'Duration (minutes)', type: 'number', value: 30 },
      { name: 'window', label: 'Availability', type: 'select', options: ['Weekdays 09:00–17:00', 'Weekdays 08:00–12:00', 'Every day 09:00–18:00'] },
      { name: 'link', label: 'Share link', type: 'text', placeholder: '/book/discovery' },
      { name: 'status', label: 'State', type: 'select', options: ['Live', 'Paused', 'Draft'] }
    ],
    card(item) {
      return {
        eyebrow: item.status || 'Draft',
        title: item.title || 'Untitled booking page',
        body: `${Number(item.duration || 30)} minutes · ${item.window || 'Weekdays 09:00–17:00'}`,
        meta: item.host || 'No host',
        stat: item.link || ''
      };
    }
  },
  'cc:notes': {
    app: 'cc:notes',
    collection: 'notes',
    title: 'Notepad',
    subtitle: 'A quiet place for the thought before it becomes a doc.',
    icon: 'fa-regular fa-note-sticky',
    noun: 'note',
    accent: 'notes',
    fields: [
      { name: 'title', label: 'Title', type: 'text', required: true, placeholder: 'Launch notes' },
      { name: 'body', label: 'Note', type: 'textarea', placeholder: 'Write it down before it disappears…' },
      { name: 'color', label: 'Color', type: 'select', options: ['Default', 'Yellow', 'Blue', 'Green', 'Pink'] }
    ],
    card(item) {
      return { eyebrow: item.color || 'Default', title: item.title || 'Untitled note', body: String(item.body || 'Empty note').slice(0, 150), meta: 'Personal notepad' };
    }
  },
  'cc:templates': {
    app: 'cc:templates',
    collection: 'templates',
    title: 'Templates',
    subtitle: 'Start from the way your team already works.',
    icon: 'fa-regular fa-copy',
    noun: 'template',
    accent: 'templates',
    fields: [
      { name: 'name', label: 'Template name', type: 'text', required: true, placeholder: 'Weekly project brief' },
      { name: 'category', label: 'Category', type: 'text', placeholder: 'Project management' },
      { name: 'description', label: 'Description', type: 'textarea', placeholder: 'What does this template include?' },
      { name: 'body', label: 'Template content', type: 'textarea', placeholder: '## Goal\n\n## Owners\n\n## Milestones' }
    ],
    card(item) {
      return { eyebrow: item.category || 'General', title: item.name || 'Untitled template', body: item.description || 'Reusable starting point', meta: 'Create a document from this template' };
    }
  },
  'cc:eng-tracker': {
    app: 'cc:eng-tracker',
    collection: 'items',
    title: 'Engineering projects',
    subtitle: 'Epics, issues, releases and milestones linked to tasks and dashboards.',
    icon: 'fa-solid fa-diagram-project',
    noun: 'engineering item',
    accent: 'projects',
    fields: [
      { name: 'title', label: 'Title', type: 'text', required: true, placeholder: 'Checkout reliability epic' },
      { name: 'kind', label: 'Type', type: 'select', options: ['Epic', 'Issue', 'Release', 'Milestone'] },
      { name: 'owner', label: 'Owner', type: 'text', placeholder: 'Team or person' },
      { name: 'status', label: 'Status', type: 'select', options: ['Planned', 'In progress', 'Blocked', 'In review', 'Done'] },
      { name: 'linked', label: 'Linked project or task', type: 'text', placeholder: 'Projects / Checkout' },
      { name: 'progress', label: 'Progress %', type: 'number', value: 0 },
      { name: 'due', label: 'Target date', type: 'date' }
    ],
    card(item) {
      const progress = Math.max(0, Math.min(100, Number(item.progress || 0)));
      return { eyebrow: `${item.kind || 'Epic'} · ${item.status || 'Planned'}`, title: item.title || 'Untitled item', body: item.linked ? `Linked to ${item.linked}` : 'No linked project', meta: item.owner || 'No owner', percent: progress };
    }
  },
  'cc:backlog': {
    app: 'cc:backlog',
    collection: 'stories',
    title: 'Backlog & sprint planning',
    subtitle: 'Story points, sprint goals, capacity and carryover in one place.',
    icon: 'fa-solid fa-list-check',
    noun: 'backlog item',
    accent: 'projects',
    fields: [
      { name: 'title', label: 'Story', type: 'text', required: true, placeholder: 'Add saved payment methods' },
      { name: 'sprint', label: 'Sprint', type: 'text', placeholder: 'Sprint 24' },
      { name: 'goal', label: 'Sprint goal', type: 'text', placeholder: 'Reduce checkout drop-off' },
      { name: 'points', label: 'Story points', type: 'number', value: 3 },
      { name: 'capacity', label: 'Team capacity', type: 'number', value: 20 },
      { name: 'carryover', label: 'Carryover', type: 'select', options: ['No', 'Yes'] },
      { name: 'owner', label: 'Owner', type: 'text' },
      { name: 'status', label: 'Status', type: 'select', options: ['Backlog', 'Ready', 'In sprint', 'Done'] }
    ],
    card(item) {
      return { eyebrow: `${item.sprint || 'Backlog'} · ${item.status || 'Backlog'}`, title: item.title || 'Untitled story', body: `${Number(item.points || 0)} points · ${item.carryover === 'Yes' ? 'Carryover' : 'Committed'}`, meta: item.goal || 'No sprint goal' };
    }
  },
  'cc:issues': {
    app: 'cc:issues',
    collection: 'incidents',
    title: 'Bug & incident tracker',
    subtitle: 'Reports, severity, affected service, ownership and follow-up work.',
    icon: 'fa-solid fa-bug',
    noun: 'bug or incident',
    accent: 'projects',
    fields: [
      { name: 'title', label: 'Summary', type: 'text', required: true, placeholder: 'Checkout returns 500 for EU cards' },
      { name: 'severity', label: 'Severity', type: 'select', options: ['SEV-1', 'SEV-2', 'SEV-3', 'SEV-4'] },
      { name: 'service', label: 'Affected service', type: 'text', placeholder: 'payments-api' },
      { name: 'owner', label: 'Owner', type: 'text' },
      { name: 'status', label: 'Status', type: 'select', options: ['New', 'Triaged', 'Investigating', 'Mitigated', 'Closed'] },
      { name: 'report', label: 'Report / reproduction', type: 'textarea', placeholder: 'What happened, steps, impact and links' },
      { name: 'followUp', label: 'Follow-up task', type: 'text', placeholder: 'Add regression test and alert' }
    ],
    card(item) {
      return { eyebrow: `${item.severity || 'SEV-3'} · ${item.status || 'New'}`, title: item.title || 'Untitled report', body: item.service ? `Service: ${item.service}` : 'No service set', meta: item.owner || 'Unassigned' };
    }
  },
  'cc:code-review': {
    app: 'cc:code-review',
    collection: 'reviews',
    title: 'Code review hub',
    subtitle: 'Review requests, approvals, outstanding comments and change links.',
    icon: 'fa-solid fa-code-pull-request',
    noun: 'review',
    accent: 'projects',
    fields: [
      { name: 'title', label: 'Change', type: 'text', required: true, placeholder: 'Add idempotency keys to payments' },
      { name: 'repository', label: 'Repository', type: 'text', placeholder: 'acme/payments-api' },
      { name: 'link', label: 'Change link', type: 'text', placeholder: 'https://github.com/acme/payments-api/pull/42' },
      { name: 'author', label: 'Author', type: 'text' },
      { name: 'reviewer', label: 'Reviewer', type: 'text' },
      { name: 'approvals', label: 'Approvals', type: 'number', value: 0 },
      { name: 'comments', label: 'Open comments', type: 'number', value: 0 },
      { name: 'status', label: 'Status', type: 'select', options: ['Requested', 'In review', 'Changes requested', 'Approved', 'Merged'] }
    ],
    card(item) {
      return { eyebrow: item.status || 'Requested', title: item.title || 'Untitled review', body: `${Number(item.approvals || 0)} approval${Number(item.approvals || 0) === 1 ? '' : 's'} · ${Number(item.comments || 0)} open comment${Number(item.comments || 0) === 1 ? '' : 's'}`, meta: [item.repository, item.reviewer && `Reviewer: ${item.reviewer}`].filter(Boolean).join(' · ') || 'No repository' };
    }
  },
  'cc:release-manager': {
    app: 'cc:release-manager',
    collection: 'releases',
    title: 'Release manager',
    subtitle: 'Version plans, change summaries, testing, approvals and notes.',
    icon: 'fa-solid fa-rocket',
    noun: 'release',
    accent: 'projects',
    fields: [
      { name: 'version', label: 'Version', type: 'text', required: true, placeholder: '2.8.0' },
      { name: 'scope', label: 'Scope', type: 'textarea', placeholder: 'What ships in this version?' },
      { name: 'changes', label: 'Change summary', type: 'textarea', placeholder: 'One line per change' },
      { name: 'testing', label: 'Testing status', type: 'select', options: ['Not started', 'In progress', 'Passed', 'Failed'] },
      { name: 'approvals', label: 'Approvals', type: 'text', placeholder: 'Names or teams' },
      { name: 'notes', label: 'Release notes', type: 'textarea', placeholder: 'Customer-facing notes' },
      { name: 'date', label: 'Release date', type: 'date' },
      { name: 'status', label: 'Status', type: 'select', options: ['Draft', 'Ready', 'Approved', 'Shipped', 'Rolled back'] }
    ],
    card(item) {
      return { eyebrow: `${item.version || 'Version'} · ${item.status || 'Draft'}`, title: `Release ${item.version || ''}`.trim(), body: item.scope || 'No scope recorded', meta: `Testing: ${item.testing || 'Not started'}${item.date ? ` · ${item.date}` : ''}` };
    }
  },
  'cc:api-catalog': {
    app: 'cc:api-catalog',
    collection: 'apis',
    title: 'API catalog',
    subtitle: 'Services, endpoints, owners, versions and reference documentation.',
    icon: 'fa-solid fa-plug-circle-bolt',
    noun: 'API',
    accent: 'projects',
    fields: [
      { name: 'service', label: 'Service', type: 'text', required: true, placeholder: 'payments-api' },
      { name: 'endpoint', label: 'Endpoint', type: 'text', placeholder: 'POST /v1/payments' },
      { name: 'owner', label: 'Owner', type: 'text' },
      { name: 'version', label: 'Version', type: 'text', placeholder: 'v1' },
      { name: 'docs', label: 'Reference docs', type: 'text', placeholder: 'https://docs.example.com/payments' },
      { name: 'status', label: 'Status', type: 'select', options: ['Stable', 'Beta', 'Deprecated', 'Internal'] }
    ],
    card(item) {
      return { eyebrow: `${item.status || 'Stable'} · ${item.version || 'v1'}`, title: item.service || 'Untitled service', body: item.endpoint || 'No endpoint recorded', meta: item.owner || 'No owner' };
    }
  },
  'cc:adr': {
    app: 'cc:adr',
    collection: 'decisions',
    title: 'Architecture decisions',
    subtitle: 'Technical decisions, alternatives considered and follow-up dates.',
    icon: 'fa-solid fa-gavel',
    noun: 'decision record',
    accent: 'projects',
    fields: [
      { name: 'title', label: 'Decision', type: 'text', required: true, placeholder: 'Use queue-based payment capture' },
      { name: 'decision', label: 'What was decided', type: 'textarea' },
      { name: 'context', label: 'Context', type: 'textarea' },
      { name: 'alternatives', label: 'Alternatives considered', type: 'textarea' },
      { name: 'owner', label: 'Owner', type: 'text' },
      { name: 'date', label: 'Decision date', type: 'date' },
      { name: 'followUp', label: 'Follow-up date', type: 'date' },
      { name: 'status', label: 'Status', type: 'select', options: ['Proposed', 'Accepted', 'Superseded', 'Rejected'] }
    ],
    card(item) {
      return { eyebrow: item.status || 'Proposed', title: item.title || 'Untitled decision', body: item.decision || 'No decision text', meta: [item.owner, item.followUp && `Review ${item.followUp}`].filter(Boolean).join(' · ') || 'No owner' };
    }
  },
  'cc:dev-portal': {
    app: 'cc:dev-portal',
    collection: 'services',
    title: 'Developer portal',
    subtitle: 'Service ownership, setup guides, environments and deployment status.',
    icon: 'fa-solid fa-laptop-code',
    noun: 'service',
    accent: 'projects',
    fields: [
      { name: 'service', label: 'Service', type: 'text', required: true, placeholder: 'checkout-web' },
      { name: 'owner', label: 'Owner', type: 'text' },
      { name: 'repository', label: 'Repository', type: 'text' },
      { name: 'docs', label: 'Internal documentation', type: 'text' },
      { name: 'environment', label: 'Environment', type: 'select', options: ['Development', 'Staging', 'Production', 'All'] },
      { name: 'deploy', label: 'Deployment status', type: 'select', options: ['Healthy', 'Deploying', 'Degraded', 'Down', 'Unknown'] },
      { name: 'setup', label: 'Setup guide', type: 'textarea', placeholder: 'Local setup, required secrets and useful commands' }
    ],
    card(item) {
      return { eyebrow: `${item.environment || 'All'} · ${item.deploy || 'Healthy'}`, title: item.service || 'Untitled service', body: item.repository || 'No repository', meta: item.owner || 'No owner' };
    }
  },
  'cc:oncall': {
    app: 'cc:oncall',
    collection: 'handoffs',
    title: 'On-call handoff',
    subtitle: 'Current incidents, known risks and open follow-ups between shifts.',
    icon: 'fa-solid fa-phone-volume',
    noun: 'handoff',
    accent: 'projects',
    fields: [
      { name: 'shift', label: 'Shift', type: 'text', required: true, placeholder: 'Weekend on-call' },
      { name: 'person', label: 'Outgoing engineer', type: 'text' },
      { name: 'incidents', label: 'Current incidents', type: 'textarea' },
      { name: 'risks', label: 'Known risks', type: 'textarea' },
      { name: 'followUps', label: 'Open follow-ups', type: 'textarea' },
      { name: 'date', label: 'Handoff date', type: 'date' },
      { name: 'status', label: 'Status', type: 'select', options: ['Open', 'Acknowledged', 'Closed'] }
    ],
    card(item) {
      return { eyebrow: `${item.shift || 'On-call'} · ${item.status || 'Open'}`, title: item.shift || 'Untitled handoff', body: item.incidents || 'No active incidents', meta: [item.person, item.date].filter(Boolean).join(' · ') || 'Unassigned' };
    }
  },
  'cc:feature-flags': {
    app: 'cc:feature-flags',
    collection: 'flags',
    title: 'Feature flags & rollouts',
    subtitle: 'Owners, rollout stages, approvals and cleanup reminders.',
    icon: 'fa-solid fa-toggle-on',
    noun: 'flag',
    accent: 'projects',
    fields: [
      { name: 'flag', label: 'Flag', type: 'text', required: true, placeholder: 'new-checkout' },
      { name: 'owner', label: 'Owner', type: 'text' },
      { name: 'stage', label: 'Rollout stage', type: 'select', options: ['Internal', '5%', '25%', '50%', '100%', 'Paused'] },
      { name: 'approval', label: 'Approval', type: 'text', placeholder: 'Who signed off?' },
      { name: 'cleanup', label: 'Cleanup date', type: 'date' },
      { name: 'systems', label: 'Affected systems', type: 'text' },
      { name: 'status', label: 'Status', type: 'select', options: ['Active', 'Complete', 'Needs cleanup', 'Disabled'] }
    ],
    card(item) {
      return { eyebrow: `${item.stage || 'Internal'} · ${item.status || 'Active'}`, title: item.flag || 'Untitled flag', body: item.systems || 'No systems recorded', meta: [item.owner, item.cleanup && `Cleanup ${item.cleanup}`].filter(Boolean).join(' · ') || 'No owner' };
    }
  },
  'cc:tech-debt': {
    app: 'cc:tech-debt',
    collection: 'debt',
    title: 'Technical debt register',
    subtitle: 'Debt, impact, affected systems and planned remediation.',
    icon: 'fa-solid fa-screwdriver-wrench',
    noun: 'debt item',
    accent: 'projects',
    fields: [
      { name: 'debt', label: 'Debt', type: 'text', required: true, placeholder: 'Replace legacy session store' },
      { name: 'impact', label: 'Impact', type: 'select', options: ['Low', 'Medium', 'High', 'Critical'] },
      { name: 'systems', label: 'Affected systems', type: 'text' },
      { name: 'owner', label: 'Owner', type: 'text' },
      { name: 'remediation', label: 'Planned remediation', type: 'textarea' },
      { name: 'due', label: 'Target date', type: 'date' },
      { name: 'status', label: 'Status', type: 'select', options: ['Identified', 'Planned', 'In progress', 'Resolved', 'Accepted'] }
    ],
    card(item) {
      return { eyebrow: `${item.impact || 'Medium'} impact · ${item.status || 'Identified'}`, title: item.debt || 'Untitled debt', body: item.remediation || 'No remediation plan', meta: [item.systems, item.owner].filter(Boolean).join(' · ') || 'No owner' };
    }
  },
  'cc:eng-capacity': {
    app: 'cc:eng-capacity',
    collection: 'capacity',
    title: 'Engineering capacity',
    subtitle: 'Planned work, support load, on-call commitments and project capacity.',
    icon: 'fa-solid fa-gauge-high',
    noun: 'capacity plan',
    accent: 'projects',
    fields: [
      { name: 'team', label: 'Team or person', type: 'text', required: true, placeholder: 'Platform team' },
      { name: 'project', label: 'Project', type: 'text' },
      { name: 'planned', label: 'Planned work %', type: 'number', value: 60 },
      { name: 'support', label: 'Support load %', type: 'number', value: 15 },
      { name: 'oncall', label: 'On-call %', type: 'number', value: 10 },
      { name: 'capacity', label: 'Total capacity %', type: 'number', value: 100 },
      { name: 'status', label: 'Status', type: 'select', options: ['Healthy', 'At capacity', 'Overcommitted', 'Underused'] }
    ],
    card(item) {
      const used = Number(item.planned || 0) + Number(item.support || 0) + Number(item.oncall || 0);
      return { eyebrow: item.status || 'Healthy', title: item.team || 'Untitled team', body: `${used}% committed of ${Number(item.capacity || 100)}%`, meta: item.project || 'No project', percent: Math.min(100, used) };
    }
  }
};

/** Phase 1 catalogue apps share the same collection surface and playbooks. */
Object.assign(CONFIGS, PHASE1_CONFIGS);

const DONE_STATUSES = new Set([
  'done',
  'closed',
  'complete',
  'completed',
  'resolved',
  'archived',
  'published',
  'approved',
  'shipped',
  'passed',
  'corrected',
  'protected',
  'verified',
  'returned',
  'retired',
  'cancelled',
  'left',
  'sold'
]);
const ATTENTION = /blocked|at risk|overdue|critical|urgent|high risk|sev-1|sev-2|failed|failure|down|unreachable|changes requested|needs cleanup|needs update|needs vet|needs repair|stale|untested|expired|auth expired|no show|missed|declined|partial outage|major outage/i;

function today() {
  return new Date().toISOString().slice(0, 10);
}

function emptyValues(config) {
  return Object.fromEntries((config.fields || []).map((field) => [field.name, field.value ?? '']));
}

function formMarkup(config, values = {}) {
  return `<form id="suite-form" class="stack-3">${(config.fields || [])
    .map((field) => {
      const value = values[field.name] ?? field.value ?? '';
      if (field.type === 'textarea') {
        return `<div class="field"><label class="label">${esc(field.label)}</label><textarea class="textarea" name="${field.name}" ${field.required ? 'required' : ''} placeholder="${esc(field.placeholder || '')}">${esc(value)}</textarea></div>`;
      }
      if (field.type === 'select') {
        return `<div class="field"><label class="label">${esc(field.label)}</label><select class="select" name="${field.name}">${(field.options || [])
          .map((option) => `<option ${String(value) === option ? 'selected' : ''}>${esc(option)}</option>`)
          .join('')}</select></div>`;
      }
      if (field.type === 'contact') {
        return `<div class="field"><label class="label">${esc(field.label)}</label>
          <input class="input" name="${field.name}" list="suite-contact-list" value="${esc(value)}" placeholder="${esc(field.placeholder || '')}" autocomplete="off" />
          <datalist id="suite-contact-list"></datalist>
          <span class="hint">Names come from Contacts; pick one or type a new name.</span></div>`;
      }
      return `<div class="field"><label class="label">${esc(field.label)}</label><input class="input" name="${field.name}" type="${field.type || 'text'}" value="${esc(value)}" ${
        field.required ? 'required' : ''
      } placeholder="${esc(field.placeholder || '')}" /></div>`;
    })
    .join('')}</form>`;
}

function collect(dialog) {
  const form = dialog.querySelector('#suite-form');
  const data = {};
  for (const element of form.querySelectorAll('[name]')) {
    data[element.name] = element.type === 'number' ? Number(element.value) : element.value;
  }
  return data;
}

function statusField(config) {
  return (config.fields || []).find((field) => ['status', 'state', 'health'].includes(field.name));
}

/** "activity entries", not "activity entrys" — nouns like this come from the configs. */
function plural(noun, count = 2) {
  if (count === 1) return noun;
  if (/[^aeiou]y$/.test(noun)) return `${noun.slice(0, -1)}ies`;
  if (/s$/.test(noun)) return noun;
  return `${noun}s`;
}

function statusOf(item) {
  return String(item?.status || item?.state || item?.health || '').trim();
}

function isDone(item) {
  return DONE_STATUSES.has(statusOf(item).toLowerCase());
}

function needsAttention(item) {
  const values = [item.status, item.state, item.health, item.priority, item.severity, item.risk, item.impact]
    .filter(Boolean)
    .join(' ');
  return ATTENTION.test(values);
}

function dueWithinMonth(item) {
  const todayMs = Date.parse(`${today()}T00:00:00`);
  const limit = todayMs + 30 * 86400000;
  return ['due', 'nextDue', 'renewal', 'deadline', 'appointment', 'review', 'expires', 'warranty', 'service', 'inspection', 'insurance', 'report']
    .map((name) => item[name])
    .filter(Boolean)
    .some((value) => {
      const time = Date.parse(`${value}T00:00:00`);
      return Number.isFinite(time) && time >= todayMs && time <= limit;
    });
}

function starterValues(config) {
  const values = emptyValues(config);
  Object.assign(values, config.starter || {});
  const first = (config.fields || []).find((field) => field.required) || (config.fields || [])[0];
  if (first && !values[first.name]) values[first.name] = `My first ${config.noun}`;
  return values;
}

function guideMarkup(config) {
  const guide = config.guide || {};
  const fieldGuide = (guide.fieldHelp || [])
    .map(([label, text]) => `<div class="suite-playbook-field"><dt>${esc(label)}</dt><dd>${esc(text)}</dd></div>`)
    .join('');
  return `<article class="suite-playbook">
    <header class="suite-playbook-hero">
      <span class="suite-playbook-icon">${icon(config.icon)}</span>
      <div>
        <span class="suite-playbook-kicker">${esc(config.category || 'Catalogue')} · Phase 1 playbook</span>
        <h2>${esc(config.title)}</h2>
        <p>${esc(guide.purpose || config.subtitle)}</p>
      </div>
    </header>
    ${guide.before?.length ? `<section class="suite-playbook-section"><h3>${icon('fa-solid fa-list-check')} Before you start</h3><ul>${guide.before.map((item) => `<li>${esc(item)}</li>`).join('')}</ul></section>` : ''}
    ${guide.steps?.length ? `<section class="suite-playbook-section"><h3>${icon('fa-solid fa-route')} Step by step</h3><ol class="suite-playbook-steps">${guide.steps.map(([title, text], index) => `<li><b>${index + 1}. ${esc(title)}</b><span>${esc(text)}</span></li>`).join('')}</ol></section>` : ''}
    <div class="suite-playbook-columns">
      ${fieldGuide ? `<section class="suite-playbook-section"><h3>${icon('fa-solid fa-circle-info')} Field guide</h3><dl class="suite-playbook-fields">${fieldGuide}</dl></section>` : ''}
      <section class="suite-playbook-section">
        ${guide.cadence ? `<h3>${icon('fa-regular fa-calendar-check')} Working rhythm</h3><p>${esc(guide.cadence)}</p>` : ''}
        ${guide.tips?.length ? `<h3>${icon('fa-solid fa-star')} Quality checks</h3><ul>${guide.tips.map((item) => `<li>${esc(item)}</li>`).join('')}</ul>` : ''}
      </section>
    </div>
    <footer class="suite-playbook-foot">${icon('fa-solid fa-seedling')} Start with a pre-filled record, then replace the example details with your own.</footer>
  </article>`;
}

export default function mount(root, ctx) {
  const config = CONFIGS[ctx.route] || CONFIGS['cc:goals'];
  let items = [];
  let query = '';
  let statusFilter = sessionStorage.getItem(`cc:${config.app}:status`) || 'all';
  let sortMode = sessionStorage.getItem(`cc:${config.app}:sort`) || 'recent';
  let lastVisible = [];
  let timer = null;
  let elapsed = Number(sessionStorage.getItem(`cc:${config.app}:timer`) || 0);
  let timerStarted = Number(sessionStorage.getItem(`cc:${config.app}:started`) || 0);

  root.innerHTML = `<div class="page suite-page ${config.accent}">
    <header class="page-head">
      <div>
        <h1 class="page-title">${esc(config.title)}</h1>
        <p class="page-sub">${esc(config.subtitle)}</p>
      </div>
      <div class="page-actions">
        ${(config.related || []).map((item) => `<button class="btn quiet sm" data-suite-go="${esc(item.route)}">${icon('fa-solid fa-arrow-up-right-from-square')} ${esc(item.label)}</button>`).join('')}
        ${config.guide ? `<button class="btn quiet sm" id="suite-playbook">${icon('fa-solid fa-book-open')} Playbook</button>` : ''}
        ${config.timer ? `<button class="btn quiet sm" id="suite-timer">${icon('fa-regular fa-clock')} <span id="suite-timer-label">Start timer</span></button>` : ''}
        <button class="btn primary sm" id="suite-new">${icon('fa-solid fa-plus')} New ${esc(config.noun)}</button>
      </div>
    </header>

    ${config.guide ? `<section class="suite-overview"><div class="suite-kpis" id="suite-kpis"></div><div class="suite-filters" id="suite-filters"></div></section>` : ''}

    <div class="suite-toolbar">
      <div class="suite-search">${icon('fa-solid fa-magnifying-glass')}<input class="input" id="suite-query" placeholder="Filter ${esc(plural(config.noun))}…" value="${esc(query)}" /></div>
      <span class="grow"></span>
      <select class="select" id="suite-sort" aria-label="Sort ${esc(plural(config.noun))}">
        <option value="recent">Newest first</option>
        <option value="attention">Needs attention first</option>
        <option value="name">A–Z</option>
      </select>
      <button class="btn quiet sm" id="suite-export" title="Export the filtered list as CSV">${icon('fa-solid fa-file-csv')} CSV</button>
      <span class="badge" id="suite-count">—</span>
    </div>

    ${config.timer ? `<section class="suite-timer-card"><div><span class="suite-timer-kicker">${icon('fa-solid fa-stopwatch')} Focus timer</span><b id="suite-clock">00:00</b><small>Time is saved to your entries when you stop.</small></div><button class="btn quiet sm" id="suite-timer-2">Start</button></section>` : ''}

    <div id="suite-list" class="suite-list"><div class="skeleton" style="height:180px"></div></div>
  </div>`;

  const list = root.querySelector('#suite-list');
  const clock = root.querySelector('#suite-clock');
  const timerLabel = root.querySelector('#suite-timer-label');

  function formatClock(seconds) {
    const minutes = Math.floor(seconds / 60);
    return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
  }

  function paintTimer() {
    if (!config.timer) return;
    if (clock) clock.textContent = formatClock(elapsed);
    if (timerLabel) timerLabel.textContent = timer ? 'Stop timer' : 'Start timer';
  }

  function startTimer() {
    if (timer) {
      clearInterval(timer);
      timer = null;
      const minutes = Math.max(1, Math.round(elapsed / 60));
      const entry = { task: 'Focus session', project: 'CoolCloud', minutes, date: today(), billable: 'Billable', startedAt: new Date(Date.now() - elapsed * 1000).toISOString() };
      elapsed = 0;
      timerStarted = 0;
      sessionStorage.removeItem(`cc:${config.app}:timer`);
      sessionStorage.removeItem(`cc:${config.app}:started`);
      paintTimer();
      api(`/api/suite/${config.app}/${config.collection}`, { method: 'POST', body: { data: entry } })
        .then(() => {
          toast(`Saved ${minutes} minute${minutes === 1 ? '' : 's'}`);
          load();
        })
        .catch((err) => toast(err.message, 'error'));
      return;
    }
    if (!timerStarted) timerStarted = Date.now();
    sessionStorage.setItem(`cc:${config.app}:started`, String(timerStarted));
    timer = setInterval(() => {
      elapsed = Math.floor((Date.now() - timerStarted) / 1000);
      sessionStorage.setItem(`cc:${config.app}:timer`, String(elapsed));
      paintTimer();
    }, 1000);
    paintTimer();
    toast('Timer running');
  }

  function openEditor(item = null) {
    const values = item ? { ...emptyValues(config), ...item } : emptyValues(config);
    openModal({
      title: item ? `Edit ${config.noun}` : `New ${config.noun}`,
      body: formMarkup(config, values),
      wide: config.noun === 'form' || config.noun === 'template',
      onMount: async (dialog) => {
        const options = dialog.querySelector('#suite-contact-list');
        if (!options) return;
        try {
          const result = await api('/api/contacts');
          options.innerHTML = (result.contacts || [])
            .slice(0, 200)
            .map(
              (contact) =>
                `<option value="${esc(contact.name)}${contact.email ? ` <${esc(contact.email)}>` : ''}">${esc(contact.email || contact.organization || 'Contact')}</option>`
            )
            .join('');
        } catch {
          /* the field still accepts a typed name when Contacts is unavailable */
        }
      },
      actions: [
        { label: 'Cancel', kind: 'ghost' },
        {
          label: item ? 'Save changes' : `Create ${config.noun}`,
          kind: 'primary',
          onClick: async ({ dialog }) => {
            const data = { ...(item || {}), ...collect(dialog) };
            try {
              if (item) await api(`/api/suite/${config.app}/${config.collection}/${encodeURIComponent(item.id)}`, { method: 'PUT', body: { data } });
              else await api(`/api/suite/${config.app}/${config.collection}`, { method: 'POST', body: { data } });
              toast(item ? 'Changes saved' : `${config.noun[0].toUpperCase()}${config.noun.slice(1)} created`);
              load();
            } catch (err) {
              toast(err.message, 'error');
              return false;
            }
            return true;
          }
        }
      ]
    });
  }

  async function createRecord(values) {
    await api(`/api/suite/${config.app}/${config.collection}`, { method: 'POST', body: { data: values } });
    toast(`${config.noun[0].toUpperCase()}${config.noun.slice(1)} created`);
    await load();
  }

  function openPlaybook() {
    openModal({
      title: `${config.title} playbook`,
      body: guideMarkup(config),
      wide: true,
      actions: [
        { label: 'Close', kind: 'ghost' },
        {
          label: 'Add starter record',
          kind: 'primary',
          onClick: async () => {
            try {
              await createRecord(starterValues(config));
              return true;
            } catch (err) {
              toast(err.message, 'error');
              return false;
            }
          }
        }
      ]
    });
  }

  function paintOverview() {
    if (!config.guide) return;
    const open = items.filter((entry) => !isDone(entry.data || {})).length;
    const attention = items.filter((entry) => needsAttention(entry.data || {})).length;
    const due = items.filter((entry) => dueWithinMonth(entry.data || {})).length;
    const kpis = root.querySelector('#suite-kpis');
    if (kpis) {
      const rows =
        typeof config.kpis === 'function'
          ? config.kpis(items)
          : [
              ['Records', items.length, config.subtitle.split('.')[0]],
              ['Open', open, 'Not closed or completed'],
              ['Needs attention', attention, 'Risk, failures and blockers'],
              ['Due in 30 days', due, 'Dates that need action']
            ];
      kpis.innerHTML = rows
        .map(([label, value, note]) => `<div class="suite-kpi"><span>${esc(label)}</span><b>${value}</b><small>${esc(note)}</small></div>`)
        .join('');
    }
    const filterBar = root.querySelector('#suite-filters');
    const field = statusField(config);
    if (!filterBar || !field) return;
    const values = [...new Set(items.map((entry) => statusOf(entry.data || {})).filter(Boolean))];
    if (statusFilter !== 'all' && !values.includes(statusFilter)) statusFilter = 'all';
    filterBar.innerHTML = [`All|${items.length}`, ...values.map((value) => `${value}|${items.filter((entry) => statusOf(entry.data || {}) === value).length}`)]
      .map((entry) => {
        const [value, count] = entry.split('|');
        return `<button class="suite-filter ${statusFilter === value ? 'on' : ''}" data-status="${esc(value)}">${esc(value)} <span>${count}</span></button>`;
      })
      .join('');
    filterBar.querySelectorAll('[data-status]').forEach((node) =>
      node.addEventListener('click', () => {
        statusFilter = node.dataset.status;
        sessionStorage.setItem(`cc:${config.app}:status`, statusFilter);
        paintOverview();
        paint();
      })
    );
  }

  function card(item) {
    const view = config.card(item);
    const signal = typeof config.signal === 'function' ? config.signal(item, items) : null;
    return `<article class="suite-card ${config.accent}">
      <div class="suite-card-top"><span class="suite-eyebrow">${esc(view.eyebrow)}</span><span class="suite-menu"><button class="icon-btn sm" data-edit="${esc(
        item.id
      )}" title="Edit">${icon('fa-solid fa-pen')}</button><button class="icon-btn sm" data-delete="${esc(item.id)}" title="Delete">${icon(
        'fa-solid fa-trash-can'
      )}</button></span></div>
      ${signal && signal.label ? `<div class="suite-signal ${signal.tone || 'warn'}">${icon(
        signal.icon || 'fa-solid fa-circle-exclamation'
      )} <span>${esc(signal.label)}</span></div>` : ''}
      <h3>${esc(view.title)}</h3>
      <p>${esc(view.body || '')}</p>
      ${view.percent !== undefined ? `<div class="suite-progress"><span style="width:${view.percent}%"></span></div><div class="suite-progress-label"><span>${view.percent}%</span><span>${esc(view.meta || '')}</span></div>` : `<div class="suite-meta">${esc(view.meta || '')}</div>`}
      ${config.app === 'cc:templates' ? `<button class="btn quiet sm" data-use="${esc(item.id)}">${icon('fa-solid fa-file-circle-plus')} Use template</button>` : ''}
    </article>`;
  }

  function paint() {
    const needle = query.trim().toLowerCase();
    const visible = items.filter((item) => {
      if (statusFilter !== 'all' && statusOf(item.data || {}) !== statusFilter) return false;
      return !needle || JSON.stringify(item.data || {}).toLowerCase().includes(needle);
    });
    lastVisible = visible.slice().sort((left, right) => {
      const a = left.data || {};
      const b = right.data || {};
      if (sortMode === 'attention') {
        const diff = Number(needsAttention(b)) - Number(needsAttention(a));
        if (diff) return diff;
      }
      if (sortMode === 'name') {
        const name = (row) => String(row.title || row.request || row.service || row.check || row.course || row.member || row.asset || '');
        return name(a).localeCompare(name(b));
      }
      return String(b.updated_at || b.created_at || '').localeCompare(String(a.updated_at || a.created_at || ''));
    });
    root.querySelector('#suite-count').textContent = `${visible.length} ${plural(config.noun, visible.length)}`;
    list.innerHTML = lastVisible.length
      ? `<div class="suite-grid">${lastVisible.map((item) => card(item.data ? { ...item.data, id: item.id } : item)).join('')}</div>`
      : `<div class="empty">${icon(config.icon)}<h2>No ${plural(config.noun)} yet</h2><p>${esc(config.subtitle)}</p><div class="row-tight" style="justify-content:center;flex-wrap:wrap"><button class="btn primary sm" id="suite-empty-new">Create ${esc(config.noun)}</button>${config.guide ? '<button class="btn quiet sm" id="suite-empty-guide">Open playbook</button>' : ''}</div></div>`;
    list.querySelector('#suite-empty-new')?.addEventListener('click', () => openEditor());
    list.querySelector('#suite-empty-guide')?.addEventListener('click', openPlaybook);
    list.querySelectorAll('[data-edit]').forEach((node) => {
      node.addEventListener('click', () => {
        const item = items.find((entry) => entry.id === node.dataset.edit);
        openEditor(item?.data ? { ...item.data, id: item.id } : null);
      });
    });
    list.querySelectorAll('[data-delete]').forEach((node) => {
      node.addEventListener('click', async () => {
        if (!confirm(`Delete this ${config.noun}?`)) return;
        try {
          await api(`/api/suite/${config.app}/${config.collection}/${encodeURIComponent(node.dataset.delete)}`, { method: 'DELETE' });
          toast(`${config.noun} deleted`);
          load();
        } catch (err) {
          toast(err.message, 'error');
        }
      });
    });
    list.querySelectorAll('[data-use]').forEach((node) => {
      node.addEventListener('click', () => {
        const item = items.find((entry) => entry.id === node.dataset.use);
        if (!item) return;
        openModal({
          title: 'Create from template',
          body: `<div class="field"><label class="label">File name</label><input class="input" id="template-name" value="${esc(
            (item.data.name || 'Document').replace(/[\\/:*?"<>|]/g, '-')
          )}.md" /></div><p class="hint">Creates a Markdown file in Files → Templates.</p>`,
          actions: [
            { label: 'Cancel', kind: 'ghost' },
            {
              label: 'Create document',
              kind: 'primary',
              onClick: async ({ dialog }) => {
                const name = dialog.querySelector('#template-name').value.trim().replace(/[\\/:*?"<>|]/g, '-');
                if (!name) return false;
                try {
                  await api('/api/files/text', {
                    method: 'PUT',
                    body: { path: `Templates/${name}`, content: item.data.body || `# ${item.data.name || ''}\n\n${item.data.description || ''}`, create: true }
                  });
                  toast('Document created in Files → Templates');
                } catch (err) {
                  toast(err.message, 'error');
                  return false;
                }
                return true;
              }
            }
          ]
        });
      });
    });
  }

  async function load() {
    try {
      const data = await api(`/api/suite/${config.app}/${config.collection}`);
      items = data.items || [];
      paintOverview();
      paint();
    } catch (err) {
      list.innerHTML = `<div class="empty">${icon('fa-solid fa-triangle-exclamation')}<p>${esc(err.message)}</p></div>`;
    }
  }

  /* Power layer shared by every Phase 1 app: sort order, persisted status
     filter, CSV export of what is on screen, and quick keys. */
  function csvCell(value) {
    const text = value == null ? '' : String(value);
    return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  }

  function exportCsv() {
    const fields = (config.fields || []).map((field) => ({ key: field.name, label: field.label || field.name }));
    const head = ['id', ...fields.map((field) => field.label)];
    const lines = [head.map(csvCell).join(',')];
    lastVisible.forEach((entry) => {
      const data = entry.data || {};
      lines.push([entry.id, ...fields.map((field) => csvCell(data[field.key]))].join(','));
    });
    const blob = new Blob(['\ufeff' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${config.app.replace(/^cc:/, '')}-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    toast(`${lastVisible.length} ${plural(config.noun, lastVisible.length)} exported`);
  }

  function onSuiteKey(event) {
    if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return;
    const target = event.target;
    if (target && /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)) return;
    if (document.querySelector('dialog[open]')) return;
    if (event.key === 'n') {
      event.preventDefault();
      openEditor();
    } else if (event.key === '/') {
      event.preventDefault();
      root.querySelector('#suite-query')?.focus();
    } else if (event.key === 'e') {
      event.preventDefault();
      exportCsv();
    } else if (event.key === 'p' && config.guide) {
      event.preventDefault();
      openPlaybook();
    }
  }

  const sortSelect = root.querySelector('#suite-sort');
  if (sortSelect) sortSelect.value = sortMode;
  sortSelect?.addEventListener('change', (event) => {
    sortMode = event.target.value;
    sessionStorage.setItem(`cc:${config.app}:sort`, sortMode);
    paint();
  });
  root.querySelector('#suite-export')?.addEventListener('click', exportCsv);
  document.addEventListener('keydown', onSuiteKey);

  root.querySelector('#suite-new').addEventListener('click', () => openEditor());
  root.querySelector('#suite-playbook')?.addEventListener('click', openPlaybook);
  root.querySelectorAll('[data-suite-go]').forEach((node) =>
    node.addEventListener('click', () => ctx.openTab?.(node.dataset.suiteGo))
  );
  root.querySelector('#suite-query').addEventListener('input', (event) => {
    query = event.target.value;
    paint();
  });
  root.querySelector('#suite-timer')?.addEventListener('click', startTimer);
  root.querySelector('#suite-timer-2')?.addEventListener('click', startTimer);
  if (timerStarted) {
    timer = setInterval(() => {
      elapsed = Math.floor((Date.now() - timerStarted) / 1000);
      sessionStorage.setItem(`cc:${config.app}:timer`, String(elapsed));
      paintTimer();
    }, 1000);
  }
  paintTimer();
  load();
  return () => {
    if (timer) clearInterval(timer);
    document.removeEventListener('keydown', onSuiteKey);
  };
}
