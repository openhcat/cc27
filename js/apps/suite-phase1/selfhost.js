import { area, card, contact, date, daysSince, guide, number, select, text } from './kit.js';

/** A backup is only protection when a restore was proven recently. */
const restoreUnproven = (item) => {
  const days = daysSince(item.lastRestore);
  return days === null || days > 90 || ['Stale', 'Failed', 'Untested'].includes(item.status || '');
};
const backupState = (item) => (item.status === 'Protected' && restoreUnproven(item) ? 'Unproven' : item.status || 'Protected');

/** Self-hosting and home-lab operations, kept separate from the installers. */
export const SELFHOST_APPS = {
  'cc:service-dashboard': {
    app: 'cc:service-dashboard',
    collection: 'services',
    title: 'Service dashboard',
    subtitle: 'Which services are reachable, who owns them and where to open them.',
    icon: 'fa-solid fa-server',
    noun: 'service',
    accent: 'infra',
    category: 'Self-hosting',
    description: 'Connected services, reachability and links to their interfaces.',
    fields: [
      text('service', 'Service', 'Jellyfin', true),
      text('url', 'URL', 'http://localhost:8096'),
      text('host', 'Host or machine', 'homelab-01'),
      text('version', 'Version'),
      contact('owner', 'Owner'),
      date('checked', 'Last checked'),
      number('uptime', 'Uptime %', 0),
      select('health', 'Health', ['Reachable', 'Slow', 'Unreachable', 'Unknown']),
      select('status', 'Status', ['Online', 'Maintenance', 'Offline', 'Retired']),
      area('note', 'Notes', 'What it serves, dependencies and access route')
    ],
    starter: { service: 'Jellyfin', url: 'http://localhost:8096', host: 'homelab-01', health: 'Unknown', status: 'Online' },
    related: [{ label: 'Open App Store', route: 'store' }],
    card: (item) => card(`${item.health || 'Unknown'} · ${item.status || 'Online'}`, item.service || 'Untitled service', item.url || 'No URL', [item.host, item.checked && `Checked ${item.checked}`].filter(Boolean).join(' · ') || 'No host'),
    guide: guide(
      'The dashboard is a quick health map, not a full monitoring system. Record the service, the URL people actually use, its owner and the last real reachability check.',
      ['Install the service and confirm it responds before adding it here.', 'Decide which services are critical enough to check daily.'],
      [
        ['Record the service people use', 'Put the canonical URL and host. Avoid internal-only addresses that only one person understands.'],
        ['Name an owner', 'Every service needs someone who can restart it, update it and answer access questions.'],
        ['Check reachability honestly', 'Reachable means you loaded it today. Slow and Unreachable are different states with different actions.'],
        ['Retire rather than delete', 'When a service is decommissioned, set Retired and record what replaced it so links stop being shared.']
      ],
      [['Health', 'Reachable, Slow, Unreachable or Unknown. Do not mark Unknown as healthy.'], ['Status', 'Maintenance means planned downtime; Offline is unplanned.'], ['Uptime', 'A rough percentage from your monitoring, not a substitute for checking.' ]],
      'Check critical services daily and the rest weekly. Review ownership monthly and after any host change.',
      ['Never store credentials or API keys here.', 'Do not expose internal URLs in public documents.', 'Check certificate expiry before it becomes an outage.']
    )
  },

  'cc:maintenance-calendar': {
    app: 'cc:maintenance-calendar',
    collection: 'tasks',
    title: 'Maintenance calendar',
    subtitle: 'Updates, backups, certificates and upgrades with a rollback plan.',
    icon: 'fa-regular fa-calendar-days',
    noun: 'maintenance task',
    accent: 'infra',
    category: 'Self-hosting',
    description: 'Plan updates, backups, certificate renewals and other routine checks.',
    fields: [
      text('task', 'Task', 'Upgrade Jellyfin', true),
      text('service', 'Service'),
      select('type', 'Type', ['Update', 'Backup', 'Certificate', 'Disk', 'Security', 'Other']),
      date('due', 'Due'),
      contact('owner', 'Owner'),
      text('window', 'Maintenance window', 'Sunday 02:00–04:00'),
      text('rollback', 'Rollback plan', 'Snapshot / previous image'),
      select('status', 'Status', ['Planned', 'Due', 'Done', 'Missed']),
      area('notes', 'Steps and risks', 'What changes, who is affected and how to verify')
    ],
    starter: { task: 'Upgrade Jellyfin', service: 'Jellyfin', type: 'Update', status: 'Planned' },
    related: [{ label: 'Open Service dashboard', route: 'cc:service-dashboard' }],
    card: (item) => card(`${item.type || 'Update'} · ${item.status || 'Planned'}`, item.task || 'Untitled task', item.service || 'No service', [item.due && `Due ${item.due}`, item.window].filter(Boolean).join(' · ') || 'No window'),
    guide: guide(
      'Plan maintenance before it is urgent. Every change needs a window, an owner, a verification step and a way back.',
      ['Read the release notes and confirm compatibility before scheduling.', 'Take a snapshot or confirm a known-good rollback target.'],
      [
        ['Define the window', 'Include time to verify and roll back. A maintenance window that ends exactly when the upgrade starts is not a plan.'],
        ['State what changes', 'Name the service, version and customer impact. “Update stuff” is not a maintenance record.'],
        ['Verify after the change', 'Check the service, sign-in, data and a representative workflow. Mark Done only after verification.'],
        ['Handle missed work', 'Missed is a signal, not a failure to hide. Reschedule with the owner and assess the risk of waiting.']
      ],
      [['Rollback plan', 'A concrete snapshot, image or config backup. If there is no rollback, say so explicitly.'], ['Status', 'Due means it is in the current window; Done means verified, not merely attempted.'], ['Owner', 'The person who will be available during the window.']],
      'Review the next 30 days weekly. Test certificate and backup jobs before their deadlines, not after.',
      ['Do not upgrade production without a tested backup.', 'Announce customer-visible maintenance in advance.', 'Keep the rollback path accessible if the host is down.']
    )
  },

  'cc:backup-checklist': {
    app: 'cc:backup-checklist',
    collection: 'backups',
    title: 'Backup checklist',
    subtitle: 'Which services are protected, how stale the copy is and when recovery was proven.',
    icon: 'fa-solid fa-database',
    noun: 'backup check',
    accent: 'infra',
    category: 'Self-hosting',
    description: 'Which services have backups and when recovery was last tested.',
    fields: [
      text('service', 'Service', 'Immich', true),
      text('target', 'Backup target', 'NAS / off-site bucket'),
      select('frequency', 'Frequency', ['Hourly', 'Daily', 'Weekly', 'Monthly']),
      date('lastBackup', 'Last backup'),
      date('lastRestore', 'Last restore test'),
      contact('owner', 'Owner'),
      number('size', 'Size (GB)', 0),
      select('encryption', 'Encryption', ['Enabled', 'At rest', 'None', 'Unknown']),
      select('status', 'Status', ['Protected', 'Stale', 'Failed', 'Untested']),
      area('notes', 'Recovery notes', 'Restore steps, retention and verification')
    ],
    starter: { service: 'Immich', target: 'NAS nightly', frequency: 'Daily', status: 'Untested' },
    related: [{ label: 'Open Service dashboard', route: 'cc:service-dashboard' }],
    card: (item) => card(`${backupState(item)} · ${item.frequency || 'Daily'}`, item.service || 'Untitled service', item.target || 'No target', [item.lastBackup && `Backup ${item.lastBackup}`, item.lastRestore && `Restore tested ${item.lastRestore}`].filter(Boolean).join(' · ') || 'No dates'),
    signal: (item) => {
      const restoreDays = daysSince(item.lastRestore);
      if (item.status === 'Failed') return { tone: 'bad', icon: 'fa-solid fa-plug-circle-xmark', label: 'Last backup failed' };
      if (!item.lastRestore) return { tone: 'bad', icon: 'fa-solid fa-rotate-left', label: 'Restore never tested' };
      if (restoreDays !== null && restoreDays > 90)
        return { tone: 'bad', icon: 'fa-solid fa-rotate-left', label: `Restore unproven for ${Math.round(restoreDays / 30)} months` };
      if (['Stale', 'Untested'].includes(item.status || '')) return { tone: 'warn', icon: 'fa-solid fa-triangle-exclamation', label: `Marked ${item.status.toLowerCase()}` };
      if (item.status === 'Protected') return { tone: 'good', icon: 'fa-solid fa-circle-check', label: `Restore proven ${restoreDays} days ago` };
      return null;
    },
    kpis: (rows) => {
      const services = rows.map((row) => row.data || {});
      const unproven = services.filter(restoreUnproven).length;
      return [
        ['Services', rows.length, 'In the backup register'],
        ['Protected', services.filter((service) => service.status === 'Protected' && !restoreUnproven(service)).length, 'Backup and tested'],
        ['Unproven', unproven, 'No recent restore test'],
        ['Size', `${services.reduce((sum, service) => sum + Number(service.size || 0), 0)} GB`, 'Across every target']
      ];
    },
    guide: guide(
      'Backups are infrastructure promises. This checklist should make an untested or stale backup obvious before data is lost.',
      ['List the services whose data cannot be recreated.', 'Confirm where the backup lives and who can restore it.'],
      [
        ['Match frequency to loss tolerance', 'A daily photo backup loses a day at most. A weekly database backup may lose far more than a week of work.'],
        ['Prove recovery', 'Restore a sample to a separate location and record the date. Untested is a warning state.'],
        ['Watch staleness', 'Stale means the last successful backup is outside the expected window. Failed needs an owner and immediate action.'],
        ['Keep one copy separate', 'Prefer an off-site or immutable target so ransomware or a house fire cannot take both copies.']
      ],
      [['Encryption', 'Enabled means the backup is encrypted in transit and at rest; state the caveat in Notes.'], ['Status', 'Protected means recent and tested; Untested means no proven restore.'], ['Size', 'A rough capacity check, not a billing figure.']],
      'Check job status daily, review the register weekly and test one critical restore monthly.',
      ['Never restore over the live production data.', 'Keep encryption keys recoverable separately from the backup.', 'Record recovery time, not only success.']
    )
  },

  'cc:home-lab-changelog': {
    app: 'cc:home-lab-changelog',
    collection: 'changes',
    title: 'Change log',
    subtitle: 'Configuration changes, dates and the rollback note you will need later.',
    icon: 'fa-solid fa-list',
    noun: 'change',
    accent: 'infra',
    category: 'Self-hosting',
    description: 'Record configuration changes, dates and rollback notes.',
    fields: [
      text('change', 'Change', 'Raise Jellyfin transcode limit', true),
      text('service', 'Service'),
      date('when', 'When'),
      contact('owner', 'Owner'),
      area('reason', 'Why', 'Problem being solved and alternatives considered'),
      area('rollback', 'Rollback', 'Exact steps or snapshot to restore'),
      select('risk', 'Risk', ['Low', 'Medium', 'High', 'Critical']),
      select('status', 'Status', ['Planned', 'Applied', 'Verified', 'Rolled back']),
      area('notes', 'Result', 'What happened and what to watch')
    ],
    starter: { change: 'Raise Jellyfin transcode limit', service: 'Jellyfin', risk: 'Low', status: 'Planned' },
    related: [{ label: 'Open Maintenance calendar', route: 'cc:maintenance-calendar' }],
    card: (item) => card(`${item.risk || 'Low'} risk · ${item.status || 'Planned'}`, item.change || 'Untitled change', item.reason || 'No reason recorded', [item.service, item.when].filter(Boolean).join(' · ') || 'No service'),
    guide: guide(
      'A home-lab change log is for your future self at 2 a.m. Record what changed, why, and exactly how to undo it.',
      ['Take a snapshot or copy the current config before changing it.', 'Know how you will verify success before you touch anything.'],
      [
        ['Write the reason first', 'A change without a problem statement is just tinkering. Record the symptom or goal.'],
        ['Record the exact rollback', 'Commands, file paths or snapshot name. “Revert changes” is not a rollback plan.'],
        ['Verify and label', 'Applied means the change was made; Verified means the service works and the intended outcome was checked.'],
        ['Log rollbacks too', 'Rolled back is a successful outcome when a risky change fails. Record what you learned.']
      ],
      [['Risk', 'Critical means a realistic chance of data loss or a long outage. Add a second reviewer in Notes.'], ['Status', 'Verified is the only state that closes the change.'], ['Rollback', 'The exact path back, not a general intention.']],
      'Log every material config change as it happens. Review the last month before a major upgrade or troubleshooting session.',
      ['Do not paste secrets or private keys into the log.', 'Change one thing at a time where possible.', 'Keep the rollback accessible if the network or host is unavailable.']
    )
  },

  'cc:home-lab-inventory': {
    app: 'cc:home-lab-inventory',
    collection: 'assets',
    title: 'Home-lab inventory',
    subtitle: 'Servers, drives, network gear, software and the warranties behind them.',
    icon: 'fa-solid fa-network-wired',
    noun: 'asset',
    accent: 'infra',
    category: 'Self-hosting',
    description: 'Track servers, drives, network gear, software and warranties.',
    fields: [
      text('asset', 'Asset', 'Proxmox node 1', true),
      select('type', 'Type', ['Server', 'Drive', 'Network', 'UPS', 'Software', 'Other']),
      text('model', 'Model'),
      text('serial', 'Serial or licence'),
      text('location', 'Location', 'Rack / shelf / room'),
      date('purchased', 'Purchased'),
      date('warranty', 'Warranty until'),
      select('status', 'Status', ['In service', 'Spare', 'Needs repair', 'Retired']),
      area('notes', 'Role and notes', 'What it runs, dependencies and replacement plan')
    ],
    starter: { asset: 'Proxmox node 1', type: 'Server', status: 'In service' },
    related: [{ label: 'Open Service dashboard', route: 'cc:service-dashboard' }],
    card: (item) => card(`${item.type || 'Server'} · ${item.status || 'In service'}`, item.asset || 'Untitled asset', item.model || 'No model', [item.location, item.warranty && `Warranty ${item.warranty}`].filter(Boolean).join(' · ') || 'No location'),
    guide: guide(
      'Inventory the hardware and software that would be painful to replace or debug blind. The goal is to know what you have, where it is and what depends on it.',
      ['Record serial numbers and warranty dates where they affect repair or replacement.', 'Identify single points of failure such as one NAS or one UPS.'],
      [
        ['Describe the role', '“Proxmox node 1” is an identity; “runs Jellyfin and Immich” is the operational context you need later.'],
        ['Track location and identity', 'Rack, shelf and serial prevent buying the wrong replacement or pulling the wrong drive.'],
        ['Watch warranty and repair states', 'Needs repair means the asset is not dependable. Spare is available capacity, not e-waste.'],
        ['Retire with a plan', 'Record data wipe and replacement before marking Retired.']
      ],
      [['Serial or licence', 'Keep sensitive licence keys in a vault; use a reference here.'], ['Warranty', 'The end date, not the purchase date.'], ['Status', 'In service means actively depended on.']],
      'Review the inventory quarterly and before any hardware purchase. Check warranty expiries monthly.',
      ['Do not store full licence keys or passwords here.', 'Wipe drives securely before disposal.', 'Label physical assets so the record can be matched to the rack.']
    )
  },

  'cc:service-request': {
    app: 'cc:service-request',
    collection: 'requests',
    title: 'Service request board',
    subtitle: 'A broken connection, device or shared service reported by the household.',
    icon: 'fa-solid fa-ticket',
    noun: 'service request',
    accent: 'infra',
    category: 'Self-hosting',
    description: 'Let household members report a broken connection, device or shared service.',
    fields: [
      text('request', 'Request', 'Wi-Fi drops in the back room', true),
      contact('reportedBy', 'Reported by'),
      text('service', 'Service or device', 'Wi-Fi / living room access point'),
      text('impact', 'Impact', 'Video calls fail / cannot stream'),
      select('priority', 'Priority', ['Low', 'Normal', 'High', 'Urgent']),
      contact('owner', 'Owner'),
      select('status', 'Status', ['New', 'Triaged', 'In progress', 'Waiting on parts', 'Resolved', 'Closed']),
      area('detail', 'Detail and follow-up', 'Symptoms, steps tried and what happens next')
    ],
    starter: { request: 'Wi-Fi drops in the back room', service: 'Wi-Fi', priority: 'Normal', status: 'New' },
    related: [{ label: 'Open Service dashboard', route: 'cc:service-dashboard' }],
    card: (item) => card(`${item.priority || 'Normal'} · ${item.status || 'New'}`, item.request || 'Untitled request', item.detail || 'No detail recorded', [item.service, item.reportedBy].filter(Boolean).join(' · ') || 'No service'),
    guide: guide(
      'A household request board should reduce repeated “is the internet broken?” messages by showing one owner and one current status.',
      ['Check whether the service is already reported before creating a duplicate.', 'Agree what counts as urgent, especially for work or safety dependencies.'],
      [
        ['Describe the symptom and impact', '“Wi-Fi drops in the back room during video calls” is actionable; “internet bad” is not.'],
        ['Assign an owner', 'New without an owner is just a complaint. In progress means someone is actively investigating.'],
        ['Say what you need', 'Waiting on parts is a real state. Give an expected next step rather than leaving the household guessing.'],
        ['Resolve with a check', 'Resolved means the reporter confirms the service works. Closed means no further action.']
      ],
      [['Priority', 'Urgent is for safety or work-blocking outages, not buffering during a film.'], ['Status', 'Waiting on parts pauses the work but not the communication.'], ['Owner', 'The person responsible for the next update.']],
      'Triage new reports daily and update high-priority requests before the end of the day. Review recurring issues monthly.',
      ['Do not share Wi-Fi passwords or admin credentials in the request.', 'Escalate safety or electrical issues to a qualified person.', 'Close duplicate reports with a link to the main request.']
    )
  },

  'cc:automation-library': {
    app: 'cc:automation-library',
    collection: 'automations',
    title: 'Automation library',
    subtitle: 'Personal automations with a trigger, an action, an owner and an off switch.',
    icon: 'fa-solid fa-robot',
    noun: 'automation',
    accent: 'infra',
    category: 'Self-hosting',
    description: 'Manage personal automations with descriptions, owners and enable/disable controls.',
    fields: [
      text('automation', 'Automation', 'When a podcast is saved, add it to the queue', true),
      text('trigger', 'When', 'New podcast saved in media inbox'),
      text('action', 'Then', 'Add to listening queue'),
      text('tools', 'Services involved', 'Media inbox / Audiobookshelf'),
      contact('owner', 'Owner'),
      select('status', 'Status', ['Enabled', 'Paused', 'Needs review', 'Retired']),
      date('lastRun', 'Last run'),
      area('notes', 'Notes', 'Limits, failure handling and how to disable')
    ],
    starter: { automation: 'When a podcast is saved, add it to the queue', trigger: 'New podcast saved', action: 'Add to listening queue', status: 'Paused' },
    related: [{ label: 'Open Automations', route: 'cc:automations' }],
    card: (item) => card(`${item.status || 'Enabled'} · ${item.lastRun || 'Never run'}`, item.automation || 'Untitled automation', `${item.trigger || 'When something happens'} → ${item.action || 'Do something'}`, [item.tools, item.owner].filter(Boolean).join(' · ') || 'No owner'),
    guide: guide(
      'An automation is a small program with real consequences. Record the trigger, the action, the services involved and how to turn it off before enabling it.',
      ['Test the trigger with a harmless example first.', 'Confirm the action is reversible or safe to repeat.'],
      [
        ['Write the rule as a sentence', '“When X happens, do Y.” If the sentence is ambiguous, the automation will be too.'],
        ['Name the services', 'Record every system the automation touches so a change or outage has an owner to notify.'],
        ['Plan failure handling', 'What happens if a service is down? Does it retry, duplicate or silently drop the action?'],
        ['Pause before changing', 'Needs review means the automation should not run while its rule or dependency is being changed.']
      ],
      [['Status', 'Enabled means it may run; Paused means intentionally stopped; Needs review blocks operation until checked.'], ['Last run', 'A real execution date, not the last time the record was edited.'], ['Tools', 'The systems whose permissions and availability matter.']],
      'Review enabled automations monthly and after any service upgrade. Test a paused automation before re-enabling.',
      ['Do not put API keys or passwords in the automation note.', 'Avoid automations that can delete or send without review.', 'Keep a manual fallback for anything important.']
    )
  }
};
