import { area, card, contact, date, daysSince, guide, number, select, text } from './kit.js';

/** Customers: help, support, feedback, learning, community and service trust. */
export const CUSTOMER_APPS = {
  'cc:help-center': {
    app: 'cc:help-center',
    collection: 'articles',
    title: 'Customer help center',
    subtitle: 'Approved answers, FAQs, release notes and tutorials that customers can trust.',
    icon: 'fa-regular fa-circle-question',
    noun: 'help article',
    accent: 'customers',
    category: 'Customers',
    description: 'Searchable guides, FAQs, release notes and tutorials.',
    fields: [
      text('title', 'Article', 'How to invite a teammate', true),
      select('type', 'Type', ['How-to', 'FAQ', 'Release note', 'Tutorial', 'Troubleshooting', 'Policy']),
      text('area', 'Product area', 'Workspace / members'),
      contact('owner', 'Owner'),
      text('source', 'Source of truth', 'Link to docs or internal runbook'),
      date('reviewed', 'Last reviewed'),
      select('status', 'Status', ['Draft', 'In review', 'Published', 'Needs update', 'Archived']),
      area('summary', 'What the customer needs to know', 'Short answer, prerequisites and next step')
    ],
    starter: { title: 'How to invite a teammate', type: 'How-to', area: 'Workspace / members', status: 'Draft' },
    card: (item) => card(`${item.type || 'How-to'} · ${item.status || 'Draft'}`, item.title || 'Untitled article', item.summary || 'No answer drafted', [item.area, item.reviewed && `Reviewed ${item.reviewed}`].filter(Boolean).join(' · ') || 'No product area'),
    signal: (item) => {
      if (item.status === 'Needs update') return { tone: 'warn', icon: 'fa-solid fa-rotate', label: 'Marked for update' };
      const days = daysSince(item.reviewed);
      if (days !== null && days > 365) return { tone: 'warn', icon: 'fa-solid fa-clock-rotate-left', label: `Review overdue by ${Math.floor(days / 30)} months` };
      if ((item.status || 'Draft') === 'Draft') return { tone: 'info', icon: 'fa-regular fa-file-lines', label: 'Draft, not published' };
      return null;
    },
    kpis: (rows) => [
      ['Articles', rows.length, 'Answers in the help center'],
      ['Published', rows.filter((row) => (row.data || {}).status === 'Published').length, 'Customers can read these'],
      [
        'Need review',
        rows.filter((row) => {
          const data = row.data || {};
          return data.status === 'Needs update' || (daysSince(data.reviewed) ?? 0) > 365;
        }).length,
        'Older than 12 months or flagged'
      ],
      ['Drafts', rows.filter((row) => (row.data || {}).status === 'Draft').length, 'Not released yet']
    ],
    guide: guide(
      'Write for a customer who is already stuck. One article should answer one question, link to the authoritative source, and be safe for support to quote without reinterpretation.',
      ['Find the existing article or runbook before writing a new one.', 'Identify the customer segment and the moment they need this answer.'],
      [
        ['Name the job, not the feature', '“Invite a teammate” beats “Member management overview.” Put the exact search phrase a customer would use in the title.'],
        ['Answer in the first paragraph', 'State the outcome, prerequisites and the single next step. Save detail for later sections.'],
        ['Link to the source', 'Point to the product screen, release note or internal runbook that proves the answer. If the source changes, the article owner must know.'],
        ['Review before publishing', 'Check screenshots, permissions and plan limits. Mark Needs update rather than quietly leaving stale instructions live.']
      ],
      [['Status', 'Published means support and customers may rely on it; Needs update means it is live but known to be stale.'], ['Source of truth', 'A stable link, not a screenshot alone.'], ['Last reviewed', 'The date someone verified the answer against the current product.']],
      'Review the most-visited articles monthly. Update any article touched by a release within one working day; archive duplicates.',
      ['Never promise a roadmap date in a help article.', 'Use the customer’s words for error messages and symptoms.', 'Keep internal escalation steps out of customer-visible articles.']
    )
  },

  'cc:support-portal': {
    app: 'cc:support-portal',
    collection: 'requests',
    title: 'Support portal',
    subtitle: 'Customer requests with ownership, attachments, status and visible replies.',
    icon: 'fa-solid fa-headset',
    noun: 'support request',
    accent: 'customers',
    category: 'Customers',
    description: 'Customers submit requests, attach files, track status and see replies.',
    fields: [
      text('request', 'Request', 'Cannot export the May report', true),
      text('account', 'Account or workspace'),
      contact('contact', 'Customer contact'),
      select('priority', 'Priority', ['Low', 'Normal', 'High', 'Urgent']),
      select('channel', 'Channel', ['Portal', 'Email', 'Chat', 'Phone', 'Community']),
      contact('assignee', 'Assignee'),
      date('due', 'Response due'),
      select('status', 'Status', ['New', 'Triaged', 'Waiting on customer', 'In progress', 'Resolved', 'Closed']),
      area('issue', 'What the customer sees', 'Symptoms, impact, steps tried and attachments')
    ],
    starter: { request: 'Cannot export the May report', priority: 'Normal', channel: 'Portal', status: 'New' },
    related: [{ label: 'Open Mail', route: 'cc:mail' }, { label: 'Open Files', route: 'cc:files' }],
    card: (item) => card(`${item.priority || 'Normal'} · ${item.status || 'New'}`, item.request || 'Untitled request', item.issue || 'No detail recorded', [item.account, item.assignee && `Owner: ${item.assignee}`].filter(Boolean).join(' · ') || 'No account'),
    guide: guide(
      'The portal is the customer-visible record of a request. Keep internal notes and customer replies mentally separate: every status should describe what the customer can expect next.',
      ['Confirm the customer, account and whether the request is support, success or a bug.', 'Check for an existing open request before creating a duplicate.'],
      [
        ['Capture the customer’s words', 'Put symptoms and impact in What the customer sees. Do not replace their description with your diagnosis.'],
        ['Triage into an owner and priority', 'New without an assignee is a queue, not a plan. Set a response due and use Waiting on customer when the ball is with them.'],
        ['Resolve with the fix, not just the action', 'State what changed, what the customer should try and what to do if it recurs. Link the file or article they need.'],
        ['Close deliberately', 'Closed means no further work is expected. If follow-up is likely, keep Resolved with a named owner.']
      ],
      [['Status', 'Waiting on customer pauses the support clock; In progress means we owe the next update.'], ['Priority', 'Urgent is for business-stopping impact, not an impatient sender.'], ['Account', 'Use the canonical account name so reporting and renewals line up.']],
      'Triage new requests at least twice a day. Review aging High and Urgent requests every morning and send an update before the response due date.',
      ['Never put internal troubleshooting or commercial notes in a customer-visible reply.', 'Attach only the files the customer needs; remove unrelated documents.', 'If a request becomes a bug or feature, link the internal ticket before closing the loop.']
    )
  },

  'cc:feedback-board': {
    app: 'cc:feedback-board',
    collection: 'feedback',
    title: 'Feedback board',
    subtitle: 'Requests, votes and themes connected to the internal plan.',
    icon: 'fa-regular fa-thumbs-up',
    noun: 'feedback item',
    accent: 'customers',
    category: 'Customers',
    description: 'Feature requests, votes and customer comments connected to internal plans.',
    fields: [
      text('idea', 'Feedback', 'Bulk-edit task assignees', true),
      text('account', 'Account or segment'),
      number('votes', 'Votes', 1),
      text('theme', 'Theme', 'Work management / bulk actions'),
      select('impact', 'Impact', ['Low', 'Medium', 'High', 'Critical']),
      contact('owner', 'Internal owner'),
      text('plan', 'Linked plan or ticket', 'Projects / WS-142'),
      select('status', 'Status', ['New', 'Under review', 'Planned', 'In progress', 'Shipped', 'Declined']),
      area('detail', 'Customer context', 'What they are trying to do, workaround and quoted request')
    ],
    starter: { idea: 'Bulk-edit task assignees', votes: 4, theme: 'Work management / bulk actions', impact: 'High', status: 'New' },
    card: (item) => card(`${item.votes || 0} votes · ${item.status || 'New'}`, item.idea || 'Untitled feedback', item.detail || 'No customer context', [item.theme, item.owner].filter(Boolean).join(' · ') || 'No owner'),
    signal: (item) => {
      const status = item.status || 'New';
      if (item.impact === 'Critical' && ['New', 'Under review'].includes(status))
        return { tone: 'warn', icon: 'fa-solid fa-arrow-trend-up', label: 'High impact and not planned yet' };
      if (Number(item.votes || 0) >= 10) return { tone: 'info', icon: 'fa-regular fa-thumbs-up', label: `${item.votes} votes asking for this` };
      if (status === 'Shipped') return { tone: 'good', icon: 'fa-solid fa-check', label: 'Shipped and closed' };
      return null;
    },
    kpis: (rows) => [
      ['Votes', rows.reduce((sum, row) => sum + Number((row.data || {}).votes || 0), 0), 'Across every request'],
      ['New', rows.filter((row) => ((row.data || {}).status || 'New') === 'New').length, 'Not triaged yet'],
      ['Planned', rows.filter((row) => ['Planned', 'In progress'].includes((row.data || {}).status)).length, 'Committed work'],
      ['Shipped', rows.filter((row) => (row.data || {}).status === 'Shipped').length, 'Closed the loop']
    ],
    guide: guide(
      'Collect feedback without turning the board into a popularity contest. Votes show demand; impact and account context explain why a request matters and whether it is safe to decline.',
      ['Define what counts as a vote and whether one account can vote more than once.', 'Agree who reviews themes and how customer-visible status changes are communicated.'],
      [
        ['Capture the underlying job', 'Record what the customer is trying to accomplish, not only the feature they proposed. The workaround is often the most useful detail.'],
        ['Cluster before prioritising', 'Use a small set of themes. Merge duplicates but preserve the strongest customer quotes and account context.'],
        ['Connect to a real plan', 'Planned and In progress must link to an internal ticket or project. Shipped should link to the release note.'],
        ['Communicate the decision', 'Declined is a valid outcome when the reason is clear. Keep internal notes separate from customer-visible explanations.']
      ],
      [['Votes', 'A signal, not an automatic priority. Weight by impact and account context.'], ['Plan', 'A stable internal reference so customers are not promised a date the team has not committed to.'], ['Status', 'Under review means someone is actively evaluating it, not that it is parked.']],
      'Triage new feedback weekly, review themes monthly with product, and update shipped items within a day of release.',
      ['Never publish a roadmap date from the board without product approval.', 'Do not merge two requests if the customer jobs are genuinely different.', 'When declining, explain the trade-off without disclosing confidential roadmap details.']
    )
  },

  'cc:customer-training': {
    app: 'cc:customer-training',
    collection: 'courses',
    title: 'Training & certification',
    subtitle: 'Courses, walkthroughs, quizzes and completion tracking for customers.',
    icon: 'fa-solid fa-graduation-cap',
    noun: 'course',
    accent: 'customers',
    category: 'Customers',
    description: 'Courses, walkthroughs, quizzes and completion tracking for customers.',
    fields: [
      text('course', 'Course', 'Workspace administrator essentials', true),
      text('audience', 'Audience', 'New admins / enterprise customers'),
      select('level', 'Level', ['Foundation', 'Intermediate', 'Advanced', 'Certification']),
      number('modules', 'Modules', 1),
      contact('owner', 'Owner'),
      select('certification', 'Certification', ['None', 'Knowledge check', 'Certificate', 'Renewal required']),
      number('completions', 'Completions', 0),
      text('path', 'Learning path', 'Admin onboarding / certification track'),
      number('duration', 'Minutes', 0),
      number('passMark', 'Pass mark (%)', 0),
      number('validMonths', 'Certificate valid (months)', 0),
      date('lastPass', 'Last pass received'),
      date('review', 'Content review'),
      select('status', 'Status', ['Draft', 'Live', 'Needs update', 'Retired']),
      text('link', 'Course link')
    ],
    starter: { course: 'Workspace administrator essentials', audience: 'New admins', level: 'Foundation', modules: 5, certification: 'Knowledge check', status: 'Draft' },
    card: (item) => card(`${item.level || 'Foundation'} · ${item.status || 'Draft'}`, item.course || 'Untitled course', `${item.modules || 1} modules · ${item.certification || 'No certification'}${item.duration ? ` · ${item.duration} min` : ''}`, [item.path || item.audience, item.completions && `${item.completions} completions`].filter(Boolean).join(' · ') || 'No audience'),
    signal: (item) => {
      const status = item.status || 'Draft';
      if (status === 'Retired') return null;
      if (status === 'Needs update') return { tone: 'bad', icon: 'fa-solid fa-rotate', label: 'Live course teaches an outdated flow' };
      const overdue = daysSince(item.review);
      if (overdue !== null && overdue > 0) return { tone: 'warn', icon: 'fa-regular fa-calendar-xmark', label: `Content review ${overdue} day${overdue === 1 ? '' : 's'} overdue` };
      if (item.certification && item.certification !== 'None' && Number(item.passMark || 0) <= 0)
        return { tone: 'warn', icon: 'fa-solid fa-circle-question', label: 'Certification with no pass mark' };
      const valid = Number(item.validMonths || 0);
      const sincePass = daysSince(item.lastPass);
      if (item.certification === 'Renewal required' && valid > 0 && sincePass !== null && sincePass > valid * 30)
        return { tone: 'bad', icon: 'fa-solid fa-certificate', label: `Certificate lapsed ${sincePass - valid * 30} days ago` };
      if (status === 'Live') return { tone: 'good', icon: 'fa-solid fa-graduation-cap', label: 'Live and reviewed' };
      if (status === 'Draft') return { tone: 'info', icon: 'fa-regular fa-file-lines', label: 'Draft, not published to customers' };
      return null;
    },
    kpis: (rows) => {
      const courses = rows.map((row) => row.data || {});
      return [
        ['Courses', rows.length, 'Training on record'],
        ['Live', courses.filter((course) => (course.status || 'Draft') === 'Live').length, 'Published to customers'],
        ['Need update', courses.filter((course) => course.status === 'Needs update' || (daysSince(course.review) ?? 0) > 0).length, 'Past the review date'],
        ['Completions', courses.reduce((sum, course) => sum + Number(course.completions || 0), 0), 'Learners who finished']
      ];
    },
    guide: guide(
      'A course is a path to a confident customer, not a video library. Define the outcome, the check that proves it and the owner who keeps the content aligned with the product.',
      ['Name the role and the outcome: what should the learner be able to do afterwards?', 'Decide whether completion needs a knowledge check or a certificate.'],
      [
        ['Design backwards from the outcome', 'Write the final exercise first, then the modules that prepare someone for it. Keep each module to one job.'],
        ['Publish the prerequisites', 'State plan, role and setup needed. A learner who cannot access the feature will blame the course, not the permissions.'],
        ['Track completion meaningfully', 'Completions is a health signal, not a trophy. Pair it with support volume or onboarding time to see whether the course works.'],
        ['Review after every major release', 'Mark Needs update when screenshots or flows change. Retire courses that teach a removed workflow.']
      ],
      [['Certification', 'Renewal required means the customer must re-certify on a schedule; set the valid window and record when the last pass came in.'], ['Completions', 'A simple count is enough for Phase 1; do not store personal learner records here.'], ['Learning path', 'The series this course belongs to, so a new admin can see the order rather than a flat catalogue.'], ['Pass mark', 'The score that proves competence. A certification without one is an attendance record.'], ['Certificate valid', 'Months a pass stays valid. Leave 0 when the course never expires.'], ['Last pass received', 'The most recent pass date, used to work out whether a renewal certificate has lapsed.'], ['Content review', 'The next date someone must verify the course against the live product.']],
      'Review live courses quarterly and after every major release. Check completion and support trends monthly.',
      ['Do not mix internal onboarding and customer training in one course.', 'Keep quiz answers out of customer-visible material.', 'Caption every video and provide a text alternative.']
    )
  },

  'cc:customer-community': {
    app: 'cc:customer-community',
    collection: 'spaces',
    title: 'Customer community',
    subtitle: 'Discussions, peer groups, events and announcements with a named host.',
    icon: 'fa-solid fa-users',
    noun: 'community space',
    accent: 'customers',
    category: 'Customers',
    description: 'Discussions, peer groups, events and product announcements.',
    fields: [
      text('space', 'Space', 'Workspace admins peer group', true),
      select('type', 'Type', ['Discussion', 'Peer group', 'Event', 'Announcement', 'Resource']),
      contact('host', 'Host'),
      number('members', 'Members', 0),
      text('cadence', 'Cadence', 'Monthly / always open'),
      date('nextEvent', 'Next event'),
      select('status', 'Status', ['Active', 'Quiet', 'Needs host', 'Archived']),
      date('lastActivity', 'Last activity'),
      number('posts30', 'Posts in 30 days', 0),
      select('moderation', 'Moderation', ['None', 'Reactive', 'Pre-moderated', 'Escalation only']),
      contact('backup', 'Moderation backup'),
      select('visibility', 'Visibility', ['Customers', 'Invite only', 'Public']),
      area('description', 'Purpose and rules', 'Who belongs, what is discussed and moderation expectations')
    ],
    starter: { space: 'Workspace admins peer group', type: 'Peer group', cadence: 'Monthly', status: 'Active' },
    card: (item) => card(`${item.type || 'Discussion'} · ${item.status || 'Active'}`, item.space || 'Untitled space', item.description || 'No purpose recorded', [item.host && `Host: ${item.host}`, item.members && `${item.members} members`, item.posts30 && `${item.posts30} posts / 30d`].filter(Boolean).join(' · ') || 'No host'),
    signal: (item) => {
      const status = item.status || 'Active';
      if (status === 'Archived') return null;
      if (status === 'Needs host') return { tone: 'bad', icon: 'fa-solid fa-user-slash', label: 'No host accountable for this space' };
      if (!item.host) return { tone: 'warn', icon: 'fa-solid fa-user-check', label: 'Space has no named host' };
      const quiet = daysSince(item.lastActivity);
      if (status === 'Active' && quiet !== null && quiet > 30) return { tone: 'warn', icon: 'fa-regular fa-comment-dots', label: `Quiet for ${quiet} days` };
      if (item.moderation && item.moderation !== 'None' && !item.backup) return { tone: 'warn', icon: 'fa-solid fa-shield-halved', label: 'Moderated space with no backup host' };
      if (status === 'Quiet') return { tone: 'info', icon: 'fa-solid fa-volume-low', label: 'Marked quiet, keep or archive it' };
      return { tone: 'good', icon: 'fa-solid fa-users', label: `Hosted and active${item.posts30 ? `, ${item.posts30} posts in 30 days` : ''}` };
    },
    kpis: (rows) => {
      const spaces = rows.map((row) => row.data || {});
      return [
        ['Spaces', rows.length, 'Community spaces on record'],
        ['Active', spaces.filter((space) => (space.status || 'Active') === 'Active').length, 'Open to customers'],
        ['Need host', spaces.filter((space) => space.status === 'Needs host' || !space.host).length, 'Nobody accountable'],
        ['Silent 30d', spaces.filter((space) => {
          const quiet = daysSince(space.lastActivity);
          return quiet !== null && quiet > 30;
        }).length, 'No recorded activity']
      ];
    },
    guide: guide(
      'Communities need a reason to return. Each space should have a host, a rhythm and a clear boundary between peer conversation and official support.',
      ['Decide whether the space is peer-led, customer-success-led or announcement-only.', 'Name a host and a moderation backup before inviting customers.'],
      [
        ['Write the purpose and rules', 'State who the space is for, what belongs there and where to get formal support. Ambiguity creates both silence and conflict.'],
        ['Give it a rhythm', 'A monthly peer call or a weekly prompt is more effective than an empty channel with a welcome post. Put the next event on the card.'],
        ['Keep official answers separate', 'Hosts can summarise a thread, but product promises and support commitments should link to approved help-center content.'],
        ['Watch for quiet spaces', 'Quiet is not failure, but Needs host means no one is tending it. Archive or merge rather than leaving a ghost town.']
      ],
      [['Host', 'A named person accountable for prompt, tone and escalation.'], ['Members', 'A directional count, not a customer list; avoid personal data in this register.'], ['Cadence', 'The expected rhythm, such as monthly or always open.'], ['Last activity', 'The last date something happened in the space. Silence is the health signal that matters most.'], ['Posts in 30 days', 'A directional count of conversation, not a vanity metric.'], ['Moderation', 'Reactive means the team steps in when needed; Pre-moderated means posts wait for approval.'], ['Moderation backup', 'The second person who can act when the host is away.'], ['Visibility', 'Public spaces can be read by anyone with the link; Invite only keeps the customer list private.']],
      'Check host coverage weekly and review space health monthly. After each event, capture the follow-up and next date.',
      ['Never publish a customer’s private support thread into a community space.', 'Moderate harassment quickly and consistently.', 'Do not use the community as the only channel for a critical service notice.']
    )
  },

  'cc:status-page': {
    app: 'cc:status-page',
    collection: 'components',
    title: 'Service status page',
    subtitle: 'Availability, maintenance and incident updates written for customers.',
    icon: 'fa-solid fa-signal',
    noun: 'status component',
    accent: 'customers',
    category: 'Customers',
    description: 'Publish system availability, planned maintenance and incident updates.',
    fields: [
      text('component', 'Component', 'Sign-in and workspace', true),
      select('state', 'State', ['Operational', 'Degraded', 'Partial outage', 'Major outage', 'Maintenance']),
      select('audience', 'Audience', ['All customers', 'Enterprise', 'Region', 'Internal first']),
      text('incident', 'Incident or maintenance', 'INC-204 / planned database upgrade'),
      contact('owner', 'Owner'),
      date('started', 'Started'),
      date('nextUpdate', 'Next update due'),
      area('message', 'Customer-facing update', 'What is affected, what we are doing and when the next update will be')
    ],
    starter: { component: 'Sign-in and workspace', state: 'Operational', audience: 'All customers', message: 'All systems operating normally.' },
    card: (item) => card(`${item.state || 'Operational'} · ${item.audience || 'All customers'}`, item.component || 'Untitled component', item.message || 'No customer update', [item.incident, item.nextUpdate && `Next update ${item.nextUpdate}`].filter(Boolean).join(' · ') || 'No incident linked'),
    signal: (item) => {
      const state = item.state || 'Operational';
      if (state === 'Major outage') return { tone: 'bad', icon: 'fa-solid fa-circle-exclamation', label: 'Major outage published' };
      if (state === 'Partial outage' || state === 'Degraded') return { tone: 'warn', icon: 'fa-solid fa-triangle-exclamation', label: `${state} in effect` };
      if (state === 'Maintenance') return { tone: 'info', icon: 'fa-solid fa-screwdriver-wrench', label: 'Planned maintenance' };
      if (item.nextUpdate && (daysSince(item.nextUpdate) ?? -1) > 0) return { tone: 'warn', icon: 'fa-regular fa-clock', label: 'Next customer update is overdue' };
      return null;
    },
    kpis: (rows) => [
      ['Components', rows.length, 'Tracked on the page'],
      ['Not operational', rows.filter((row) => ['Degraded', 'Partial outage', 'Major outage'].includes((row.data || {}).state)).length, 'Customers can see this'],
      ['Incidents', rows.filter((row) => (row.data || {}).incident).length, 'Linked to an incident'],
      ['Maintenance', rows.filter((row) => (row.data || {}).state === 'Maintenance').length, 'Planned windows']
    ],
    guide: guide(
      'The status page is a trust surface. Write short, factual updates on a predictable cadence; never speculate about cause or recovery time you cannot defend.',
      ['Confirm the affected component and customer impact before publishing.', 'Agree who can update the page and who approves a major incident statement.'],
      [
        ['Name the customer impact', '“Sign-in is slow for some EU customers” is useful; “investigating” alone is not. State what works and what does not.'],
        ['Set the next update time', 'Every non-operational state needs a next update due. Missing it erodes trust faster than the original incident.'],
        ['Separate cause from mitigation', 'Publish what customers need to do now. Share cause only when confirmed and reviewed.'],
        ['Close with a clear recovery statement', 'Return to Operational only after monitoring confirms stability. For major incidents, add a follow-up or post-incident note.']
      ],
      [['State', 'Degraded is partial performance; Partial outage means some customers cannot use a component; Major outage is broad loss.'], ['Audience', 'Internal first means draft the update privately before customer publication.'], ['Next update due', 'The commitment that keeps the page honest during a long incident.']],
      'Update during incidents at the committed cadence. Review planned maintenance weekly and audit stale incident states daily.',
      ['Never publish customer names or internal hostnames.', 'Do not promise a fix time without engineering confirmation.', 'Keep maintenance messages distinct from unplanned incidents.']
    )
  },

  'cc:surveys': {
    app: 'cc:surveys',
    collection: 'surveys',
    title: 'Customer surveys',
    subtitle: 'Onboarding, satisfaction and post-support surveys tied back to accounts.',
    icon: 'fa-regular fa-rectangle-list',
    noun: 'survey',
    accent: 'customers',
    category: 'Customers',
    description: 'Onboarding, satisfaction and post-support surveys connected to accounts.',
    fields: [
      text('survey', 'Survey', 'Post-support satisfaction', true),
      text('audience', 'Audience', 'Customers who closed a ticket this month'),
      select('trigger', 'Trigger', ['After onboarding', 'After support', 'Quarterly', 'After training', 'Manual']),
      number('questions', 'Questions', 3),
      contact('owner', 'Owner'),
      date('due', 'Close date'),
      number('responses', 'Responses', 0),
      select('metric', 'Metric', ['CSAT', 'NPS', 'Effort', 'Open feedback', 'None']),
      number('score', 'Latest score', 0),
      number('sent', 'Invitations sent', 0),
      date('lastResponse', 'Last response'),
      select('privacy', 'Response handling', ['Anonymous', 'Account-level', 'Named with consent']),
      select('status', 'Status', ['Draft', 'Live', 'Closed', 'Needs review']),
      area('insight', 'What we are trying to learn', 'Decision this survey should inform and how results will be shared')
    ],
    starter: { survey: 'Post-support satisfaction', audience: 'Customers who closed a ticket', trigger: 'After support', questions: 3, status: 'Draft' },
    card: (item) => card(`${item.trigger || 'Manual'} · ${item.status || 'Draft'}`, item.survey || 'Untitled survey', item.insight || 'No learning goal recorded', [item.metric && item.metric !== 'None' && `${item.metric}${item.score ? ` ${item.score}` : ''}`, item.responses && `${item.responses} responses`, item.owner].filter(Boolean).join(' · ') || 'No owner'),
    signal: (item) => {
      const status = item.status || 'Draft';
      if (status === 'Closed') {
        return Number(item.responses || 0) > 0
          ? { tone: 'info', icon: 'fa-solid fa-chart-simple', label: `Closed with ${item.responses} responses, share the finding` }
          : { tone: 'warn', icon: 'fa-solid fa-inbox', label: 'Closed with no responses' };
      }
      if (status === 'Needs review') return { tone: 'warn', icon: 'fa-solid fa-magnifying-glass-chart', label: 'Sample or wording needs a review' };
      const late = daysSince(item.due);
      if (status === 'Live' && late !== null && late > 0)
        return { tone: 'bad', icon: 'fa-solid fa-hourglass-end', label: `Close date passed ${late} day${late === 1 ? '' : 's'} ago` };
      const sent = Number(item.sent || 0);
      const rate = sent > 0 ? Math.round((Number(item.responses || 0) / sent) * 100) : null;
      if (status === 'Live' && rate !== null && rate < 10)
        return { tone: 'warn', icon: 'fa-solid fa-envelope-open-text', label: `Response rate ${rate}%, rethink the ask` };
      if (status === 'Live') return { tone: 'good', icon: 'fa-solid fa-square-poll-vertical', label: rate !== null ? `Live, ${rate}% response rate` : 'Live and collecting' };
      return null;
    },
    kpis: (rows) => {
      const surveys = rows.map((row) => row.data || {});
      const sent = surveys.reduce((sum, survey) => sum + Number(survey.sent || 0), 0);
      const responses = surveys.reduce((sum, survey) => sum + Number(survey.responses || 0), 0);
      return [
        ['Surveys', rows.length, 'Research on record'],
        ['Live', surveys.filter((survey) => (survey.status || 'Draft') === 'Live').length, 'Collecting now'],
        ['Responses', responses, 'Across every survey'],
        ['Response rate', sent > 0 ? `${Math.round((responses / sent) * 100)}%` : '—', sent > 0 ? `${sent} invitations sent` : 'No invitations recorded']
      ];
    },
    guide: guide(
      'Ask only what you will act on. A short survey with a named owner and a decision it informs is more valuable than a long form that disappears into a dashboard.',
      ['Write the decision the survey should inform before drafting questions.', 'Check whether existing support or success data already answers it.'],
      [
        ['Keep it short', 'Three to five questions is usually enough. Separate satisfaction from effort and from the open comment.'],
        ['Target the right moment', 'Post-support surveys belong immediately after resolution; onboarding surveys belong after the first meaningful outcome, not after sign-up.'],
        ['Review responses with context', 'Segment by account or journey, not only by average score. Read comments before drawing conclusions.'],
        ['Close and share', 'Close on the due date, summarise the finding and name the action. Needs review means the sample or wording is not trustworthy.']
      ],
      [['Trigger', 'The event that sends the survey. Manual surveys need an explicit audience and reason.'], ['Metric', 'CSAT, NPS and Effort are scored differently; name the one this survey reports.'], ['Latest score', 'The current score in the metric\u2019s own scale, never an average across metrics.'], ['Invitations sent', 'How many people were asked, so the response rate can be worked out.'], ['Response handling', 'Anonymous protects the respondent; Account-level links answers to an account; Named requires explicit consent.'], ['Responses', 'A count only; do not store respondent identities in this register.'], ['Insight', 'The decision this survey exists to improve.']],
      'Review live surveys weekly for response quality and close them on schedule. Share a one-page finding with the owning team.',
      ['Do not survey the same customer after every ticket.', 'Avoid leading questions and internal jargon.', 'Never publish verbatim comments without permission when they could identify a customer.']
    )
  }
};
