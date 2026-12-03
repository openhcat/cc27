import { area, card, contact, date, daysSince, guide, number, select, text } from './kit.js';

/** Community groups and the one Phase 1 business-quality app. */
export const COMMUNITY_APPS = {
  'cc:volunteer-coordinator': {
    app: 'cc:volunteer-coordinator',
    collection: 'volunteers',
    title: 'Volunteer coordinator',
    subtitle: 'Shifts, availability, roles and the checklist that gets everyone through the day.',
    icon: 'fa-solid fa-people-carry-box',
    noun: 'volunteer',
    accent: 'community',
    category: 'Community & groups',
    description: 'Manage shifts, availability, roles and event checklists.',
    fields: [
      text('volunteer', 'Volunteer', 'Sam Rivera', true),
      contact('contact', 'Contact'),
      text('role', 'Role', 'Welcome desk / setup / driver'),
      text('availability', 'Availability', 'Saturday mornings'),
      text('shift', 'Shift', 'Event day 08:00–12:00'),
      text('event', 'Event'),
      contact('lead', 'Shift lead'),
      select('status', 'Status', ['Available', 'Scheduled', 'Checked in', 'No show', 'Released']),
      date('date', 'Shift date'),
      number('hours', 'Hours committed', 0),
      select('checks', 'Safeguarding checks', ['Not required', 'Pending', 'Cleared', 'Expired']),
      date('trained', 'Induction / training'),
      number('worked', 'Shifts worked', 0),
      date('lastShift', 'Last shift'),
      area('notes', 'Notes', 'Skills, accessibility, safeguarding checks and follow-up')
    ],
    starter: { volunteer: 'Sam Rivera', role: 'Welcome desk', availability: 'Saturday mornings', status: 'Available' },
    related: [{ label: 'Open Contacts', route: 'cc:contacts' }],
    card: (item) => card(`${item.role || 'Volunteer'} · ${item.status || 'Available'}`, item.volunteer || 'Unnamed volunteer', item.shift || item.availability || 'No shift recorded', [item.date && `Shift ${item.date}`, item.event, item.lead].filter(Boolean).join(' · ') || 'No event'),
    signal: (item) => {
      const status = item.status || 'Available';
      if (status === 'Released') return null;
      if (status === 'No show') return { tone: 'bad', icon: 'fa-solid fa-user-xmark', label: 'No show, coverage was lost' };
      const shiftDay = daysSince(item.date);
      if (status === 'Scheduled' && shiftDay !== null && shiftDay > 0)
        return { tone: 'warn', icon: 'fa-regular fa-calendar-xmark', label: `Shift date passed ${shiftDay} day${shiftDay === 1 ? '' : 's'} ago, still Scheduled` };
      if (status === 'Scheduled' && !item.lead) return { tone: 'warn', icon: 'fa-solid fa-user-shield', label: 'Scheduled without a shift lead' };
      if (['Pending', 'Expired'].includes(item.checks) && ['Scheduled', 'Checked in'].includes(status))
        return { tone: 'bad', icon: 'fa-solid fa-id-card', label: `Scheduled with checks ${item.checks.toLowerCase()}` };
      if (status === 'Checked in') return { tone: 'good', icon: 'fa-solid fa-user-check', label: 'Checked in on the day' };
      if (status === 'Scheduled') return { tone: 'good', icon: 'fa-regular fa-clock', label: 'Scheduled and confirmed' };
      return null;
    },
    kpis: (rows) => {
      const people = rows.map((row) => row.data || {});
      return [
        ['Volunteers', rows.length, 'People on the roster'],
        ['Scheduled', people.filter((person) => (person.status || 'Available') === 'Scheduled').length, 'Committed to a shift'],
        ['Cleared', people.filter((person) => !['Pending', 'Expired'].includes(person.checks)).length, 'Checks not outstanding'],
        ['No shows', people.filter((person) => person.status === 'No show').length, 'Coverage lost']
      ];
    },
    guide: guide(
      'Coordinate people, not just slots. A volunteer record should make it easy to match skills and availability to a role, and to know who is responsible on the day.',
      ['Confirm safeguarding and induction requirements for the role.', 'Agree the minimum information you need from volunteers and keep it minimal.'],
      [
        ['Match role to availability', 'Put the practical constraint in Availability and the job in Role. Do not schedule someone before checking both.'],
        ['Name a shift lead', 'Every shift needs someone who can answer questions and make the call when plans change.'],
        ['Check in visibly', 'Checked in and No show should reflect the day itself, so the lead knows coverage in real time.'],
        ['Follow up after the event', 'Record thanks, training needs or a next shift. Release volunteers deliberately rather than leaving stale schedules.']
      ],
      [['Status', 'Available means willing and cleared; Scheduled means committed to a shift.'], ['Role', 'One primary role per card; add secondary skills in Notes.'], ['Lead', 'The accountable person on the day, not the coordinator in the office.'], ['Shift date', 'The day this person is expected, so a roster can be checked without reading free text.'], ['Hours committed', 'The rostered time, used to total cover rather than to monitor individuals.'], ['Safeguarding checks', 'Pending or Expired must never sit on a Scheduled or Checked-in record.'], ['Induction / training', 'The date the required induction was completed; blank means it has not happened.'], ['Shifts worked', 'A count for the coordinator, kept separate from any personal record.'], ['Last shift', 'Used to spot volunteers who have quietly dropped off the roster.']],
      'Plan shifts two weeks ahead, confirm 48 hours before, and review the roster after every event.',
      ['Do not store sensitive safeguarding records in this register.', 'Collect only the contact details you need.', 'Respect a volunteer’s availability and accessibility needs.']
    )
  },

  'cc:club-hub': {
    app: 'cc:club-hub',
    collection: 'members',
    title: 'Club or association hub',
    subtitle: 'Membership, events, announcements, dues and shared resources.',
    icon: 'fa-solid fa-people-group',
    noun: 'member',
    accent: 'community',
    category: 'Community & groups',
    description: 'Handle membership, events, announcements, dues and shared resources.',
    fields: [
      text('member', 'Member or household', 'The Patel family', true),
      select('type', 'Type', ['Member', 'Family', 'Guest', 'Volunteer', 'Officer']),
      date('joined', 'Joined'),
      date('dues', 'Dues paid until'),
      text('roles', 'Roles', 'Committee / coach / helper'),
      contact('contact', 'Contact'),
      select('status', 'Status', ['Active', 'Lapsed', 'Paused', 'Left']),
      number('people', 'People', 1),
      select('duesState', 'Dues state', ['Paid', 'Due', 'Grace', 'Waived']),
      number('duesAmount', 'Dues amount', 0),
      select('consent', 'Communication consent', ['Email', 'Post', 'None', 'Unknown']),
      date('lastContact', 'Last contact'),
      area('notes', 'Notes', 'Preferences, accessibility and communication consent')
    ],
    starter: { member: 'The Patel family', type: 'Family', status: 'Active' },
    related: [{ label: 'Open Contacts', route: 'cc:contacts' }],
    card: (item) => card(`${item.type || 'Member'} · ${item.status || 'Active'}`, item.member || 'Unnamed member', item.roles || 'No roles recorded', [item.dues && `Dues to ${item.dues}`, item.duesState && item.duesState !== 'Paid' && item.duesState, item.contact].filter(Boolean).join(' · ') || 'No dues date'),
    signal: (item) => {
      const status = item.status || 'Active';
      if (status === 'Left') return null;
      if (status === 'Lapsed') return { tone: 'bad', icon: 'fa-solid fa-user-minus', label: 'Lapsed, renewal conversation needed' };
      const sinceDues = daysSince(item.dues);
      if (sinceDues !== null && sinceDues > 0)
        return { tone: 'warn', icon: 'fa-regular fa-calendar-xmark', label: `Dues expired ${sinceDues} day${sinceDues === 1 ? '' : 's'} ago` };
      if (['None', 'Unknown'].includes(item.consent)) return { tone: 'warn', icon: 'fa-solid fa-envelope-circle-check', label: 'No communication consent recorded' };
      if (sinceDues === null) return { tone: 'info', icon: 'fa-solid fa-circle-info', label: 'No dues date recorded' };
      if (-sinceDues <= 30) return { tone: 'info', icon: 'fa-regular fa-clock', label: `Renewal due in ${Math.max(0, -sinceDues)} day${-sinceDues === 1 ? '' : 's'}` };
      if (status === 'Paused') return { tone: 'info', icon: 'fa-solid fa-pause', label: 'Membership paused' };
      return { tone: 'good', icon: 'fa-solid fa-people-group', label: `Active, dues paid to ${item.dues}` };
    },
    kpis: (rows) => {
      const members = rows.map((row) => row.data || {});
      return [
        ['Members', rows.length, 'Members or households'],
        ['Active', members.filter((member) => (member.status || 'Active') === 'Active').length, 'In good standing'],
        ['Dues overdue', members.filter((member) => (daysSince(member.dues) ?? 0) > 0).length, 'Past the paid-until date'],
        ['No consent', members.filter((member) => ['None', 'Unknown', undefined].includes(member.consent)).length, 'Do not contact until recorded']
      ];
    },
    guide: guide(
      'A club hub is a membership memory, not a CRM. Keep the minimum personal data needed to run the club, respect consent, and make renewal and roles visible.',
      ['Agree what membership data the club actually needs and who may see it.', 'Confirm the dues year and renewal rules.'],
      [
        ['Record membership plainly', 'Use a household or member label, the join date and the paid-until date. Avoid unnecessary personal detail.'],
        ['Track roles, not titles', 'Committee, coach and helper are actionable. Put term dates in Notes.'],
        ['Watch lapsed members', 'Lapsed is a prompt for a renewal conversation, not an automatic removal. Paused respects a temporary absence.'],
        ['Respect communication consent', 'Record what a member agreed to receive. Never add someone to a public list because they attended once.']
      ],
      [['Dues paid until', 'The end of the covered period, not the date of the last payment.'], ['Dues state', 'Paid, Due, Grace or Waived. It explains an exception the date alone cannot show.'], ['Dues amount', 'The agreed amount for this membership type, not a payment ledger.'], ['People', 'How many people the membership covers, so a household is not counted four times.'], ['Communication consent', 'What the member agreed to receive. None or Unknown means do not contact until it is recorded.'], ['Last contact', 'The last personal touch, used to find members nobody has spoken to in a year.'], ['Status', 'Left retains history; do not silently delete a former member.'], ['Contact', 'Use Contacts so the club has one canonical person record.']],
      'Review renewals monthly and roles at the start of each season. Audit the member list annually and remove data you no longer need.',
      ['Do not store payment card or bank details here.', 'Limit access to the member list.', 'Honour deletion and communication preferences promptly.']
    )
  },

  'cc:event-operations': {
    app: 'cc:event-operations',
    collection: 'events',
    title: 'Event operations',
    subtitle: 'Schedule, equipment, vendors, volunteers and the day-of runbook.',
    icon: 'fa-regular fa-calendar-check',
    noun: 'event operation',
    accent: 'community',
    category: 'Community & groups',
    description: 'Plan schedules, equipment, vendors, volunteers and day-of tasks.',
    fields: [
      text('event', 'Event', 'Summer community fair', true),
      date('date', 'Event date'),
      text('venue', 'Venue'),
      contact('lead', 'Event lead'),
      text('equipment', 'Equipment', 'Tables, PA, gazebos, power'),
      text('vendors', 'Vendors', 'Caterer, sound, waste'),
      number('volunteers', 'Volunteers needed', 0),
      number('attendees', 'Expected attendees', 0),
      number('capacity', 'Venue capacity', 0),
      number('budget', 'Budget', 0),
      number('spent', 'Spent so far', 0),
      text('permit', 'Permit or licence', 'Insurance / road closure / music licence'),
      date('review', 'Plan review'),
      select('status', 'Status', ['Planning', 'Ready', 'Live', 'Closed', 'Cancelled']),
      area('runbook', 'Runbook and risks', 'Schedule, setup, contacts, weather plan and pack-down')
    ],
    starter: { event: 'Summer community fair', status: 'Planning' },
    related: [{ label: 'Open Calendar', route: 'cc:calendar' }],
    card: (item) => card(`${item.status || 'Planning'} · ${item.date || 'No date'}`, item.event || 'Untitled event', item.venue || 'No venue recorded', [item.lead && `Lead: ${item.lead}`, item.attendees && `${item.attendees} expected`, item.volunteers && `${item.volunteers} volunteers`].filter(Boolean).join(' · ') || 'No lead'),
    signal: (item) => {
      const status = item.status || 'Planning';
      if (['Closed', 'Cancelled'].includes(status)) return null;
      const budget = Number(item.budget || 0);
      const spent = Number(item.spent || 0);
      if (budget > 0 && spent > budget) return { tone: 'bad', icon: 'fa-solid fa-coins', label: `Over budget by ${spent - budget}` };
      const since = daysSince(item.date);
      if (since !== null && since > 0 && ['Planning', 'Ready'].includes(status))
        return { tone: 'bad', icon: 'fa-regular fa-calendar-xmark', label: `Event date passed ${since} day${since === 1 ? '' : 's'} ago, still ${status}` };
      if (status === 'Ready' && !item.lead) return { tone: 'bad', icon: 'fa-solid fa-user-shield', label: 'Ready with no event lead' };
      const until = since === null ? null : -since;
      if (until !== null && until >= 0 && until <= 14 && status === 'Planning')
        return { tone: 'warn', icon: 'fa-solid fa-hourglass-half', label: `${until} day${until === 1 ? '' : 's'} out and still Planning` };
      if (item.permit && !item.review) return { tone: 'warn', icon: 'fa-solid fa-file-shield', label: 'Permit recorded with no review date' };
      if (status === 'Live') return { tone: 'good', icon: 'fa-solid fa-bullhorn', label: 'Live now' };
      if (status === 'Ready') return { tone: 'good', icon: 'fa-solid fa-clipboard-check', label: 'Runbook and dependencies confirmed' };
      return null;
    },
    kpis: (rows) => {
      const events = rows.map((row) => row.data || {});
      const open = events.filter((event) => !['Closed', 'Cancelled'].includes(event.status || 'Planning'));
      return [
        ['Events', rows.length, 'On the operations board'],
        ['Upcoming', open.filter((event) => (daysSince(event.date) ?? 0) < 0).length, 'Not yet happened'],
        ['Over budget', open.filter((event) => Number(event.budget || 0) > 0 && Number(event.spent || 0) > Number(event.budget)).length, 'Spent above plan'],
        ['Volunteers needed', open.reduce((sum, event) => sum + Number(event.volunteers || 0), 0), 'Still to roster']
      ];
    },
    guide: guide(
      'An event record is a single source of truth for the day. If the lead is unavailable, the runbook should still tell someone what happens, who is responsible and what to do when it rains.',
      ['Confirm venue access, insurance and any permits before committing to the date.', 'Name one event lead and a backup.'],
      [
        ['Build the runbook', 'List setup, opening, key moments, pack-down and who owns each. Keep it in the record, not across five chats.'],
        ['Track dependencies', 'Equipment, vendors, power and volunteers are dependencies. Ready means all critical ones are confirmed.'],
        ['Write the failure plan', 'Weather, late vendors, lost power and first aid. A short risk note is better than optimism.'],
        ['Close with the numbers', 'After the event, record attendance, incidents and what to change next time.']
      ],
      [['Status', 'Ready means the runbook and critical dependencies are confirmed; Live is the event itself.'], ['Volunteers needed', 'A planning number, not the actual roster.'], ['Expected attendees', 'The number the venue, catering and first-aid plan are sized for.'], ['Budget and spent', 'Budget is the approved plan; spent is committed money. Over budget is a warning on the card.'], ['Permit or licence', 'Insurance, road closure or music licence. A permit with no review date is a gap.'], ['Plan review', 'The next date someone rechecks the runbook and dependencies.'], ['Runbook', 'The document someone can run the day from.']],
      'Review the plan weekly until Ready, then run a day-before check and a post-event debrief within a week.',
      ['Do not store attendee medical or payment data in this record.', 'Check accessibility, first aid and safeguarding arrangements.', 'Have a named person empowered to cancel for safety.']
    )
  },

  'cc:resource-booking': {
    app: 'cc:resource-booking',
    collection: 'bookings',
    title: 'Shared resource booking',
    subtitle: 'Rooms, tools, vehicles and community spaces with a clear handover.',
    icon: 'fa-regular fa-clock',
    noun: 'booking',
    accent: 'community',
    category: 'Community & groups',
    description: 'Reserve rooms, tools, equipment, vehicles or community spaces.',
    fields: [
      text('resource', 'Resource', 'Community hall', true),
      select('type', 'Type', ['Room', 'Tool', 'Equipment', 'Vehicle', 'Space']),
      contact('requestedBy', 'Requested by'),
      date('date', 'Date'),
      text('start', 'Start time'),
      text('end', 'End time'),
      text('approval', 'Approved by'),
      select('status', 'Status', ['Requested', 'Approved', 'In use', 'Returned', 'Declined']),
      area('notes', 'Handover notes', 'Access, condition, keys, cleaning and return instructions')
    ],
    starter: { resource: 'Community hall', type: 'Room', status: 'Requested' },
    related: [{ label: 'Open Calendar', route: 'cc:calendar' }],
    card: (item) => card(`${item.type || 'Room'} · ${item.status || 'Requested'}`, item.resource || 'Untitled booking', `${item.start || '—'}–${item.end || '—'}`, [item.date, item.requestedBy].filter(Boolean).join(' · ') || 'No date'),
    signal: (item, rows) => {
      if (['Declined', 'Returned'].includes(item.status)) return null;
      const clash = rows.find((other) => {
        const otherData = other.data || {};
        if (other.id === item.id) return false;
        if (otherData.resource !== item.resource || otherData.date !== item.date) return false;
        if (['Declined', 'Returned'].includes(otherData.status)) return false;
        return String(otherData.start || '') < String(item.end || 'zzzz') && String(item.start || '') < String(otherData.end || 'zzzz');
      });
      if (clash) return { tone: 'bad', icon: 'fa-solid fa-triangle-exclamation', label: `Double booked with ${(clash.data || {}).requestedBy || 'another booking'}` };
      if ((item.status || 'Requested') === 'Requested') return { tone: 'info', icon: 'fa-regular fa-clock', label: 'Waiting for approval' };
      if (item.date && (daysSince(item.date) ?? 1) < 0 && (item.status || 'Requested') === 'Approved')
        return { tone: 'good', icon: 'fa-solid fa-calendar-check', label: 'Approved and upcoming' };
      return null;
    },
    kpis: (rows) => {
      const bookings = rows.map((row) => row.data || {});
      const conflicts = bookings.filter((booking, index) =>
        bookings.some((other, otherIndex) => {
          if (index === otherIndex) return false;
          if (other.resource !== booking.resource || other.date !== booking.date) return false;
          if (['Declined', 'Returned'].includes(other.status)) return false;
          return String(other.start || '') < String(booking.end || 'zzzz') && String(booking.start || '') < String(other.end || 'zzzz');
        })
      ).length;
      return [
        ['Bookings', rows.length, 'Rooms, tools and vehicles'],
        ['Approved', bookings.filter((booking) => booking.status === 'Approved').length, 'Ready to use'],
        ['Conflicts', conflicts, 'Overlapping on the same resource'],
        ['Awaiting approval', bookings.filter((booking) => (booking.status || 'Requested') === 'Requested').length, 'Waiting on a person']
      ];
    },
    guide: guide(
      'A booking is a promise about a shared resource. Record who approved it, what condition it is in and how it gets returned, so the next person is not left fixing someone else’s mess.',
      ['Check the resource calendar and any access or insurance requirements.', 'Agree who is responsible for keys, cleaning and damage.'],
      [
        ['Request before promising', 'Requested is not confirmed. Only Approved bookings should be shared as a commitment.'],
        ['Record the full window', 'Include setup and pack-down, not only the public start and end.'],
        ['Capture condition at handover', 'Note existing damage or missing parts before use. This protects everyone.'],
        ['Return deliberately', 'Returned means the resource is back, clean and usable. Add any issue to the next booking note.']
      ],
      [['Approved by', 'The person with authority to release the resource.'], ['Status', 'In use means the resource is currently out; Returned closes the loop.'], ['Handover notes', 'Access codes belong in a vault, not in this open field.']],
      'Review requests weekly and upcoming bookings daily. Check condition at every handover.',
      ['Never share door codes or alarm PINs in the booking note.', 'Confirm insurance for vehicles and power tools.', 'Report damage before the next booking starts.']
    )
  },

  'cc:neighborhood-requests': {
    app: 'cc:neighborhood-requests',
    collection: 'requests',
    title: 'Neighborhood requests',
    subtitle: 'Maintenance reports, local ideas and visible follow-up status.',
    icon: 'fa-solid fa-house-flag',
    noun: 'neighborhood request',
    accent: 'community',
    category: 'Community & groups',
    description: 'Collect maintenance reports, local ideas and follow-up status.',
    fields: [
      text('request', 'Request', 'Streetlight out on Elm Road', true),
      select('type', 'Type', ['Maintenance', 'Idea', 'Safety', 'Event', 'Complaint']),
      text('location', 'Location', 'Elm Road / near the park'),
      contact('reporter', 'Reported by'),
      contact('owner', 'Owner'),
      select('priority', 'Priority', ['Low', 'Normal', 'High', 'Urgent']),
      date('reported', 'Reported'),
      date('resolved', 'Resolved'),
      text('authority', 'Authority or department', 'Council highways / landlord / parks team'),
      number('slaDays', 'Response target (days)', 0),
      number('updates', 'Reporter updates sent', 0),
      select('status', 'Status', ['New', 'In review', 'Scheduled', 'Resolved', 'Closed']),
      area('detail', 'Detail and follow-up', 'What was reported, who was contacted and what happens next')
    ],
    starter: { request: 'Streetlight out on Elm Road', type: 'Maintenance', priority: 'Normal', status: 'New' },
    card: (item) => card(`${item.type || 'Idea'} · ${item.status || 'New'}`, item.request || 'Untitled request', item.detail || 'No detail recorded', [item.location, item.reported && `Reported ${item.reported}`, item.owner && `Owner: ${item.owner}`].filter(Boolean).join(' · ') || 'No location'),
    signal: (item) => {
      const status = item.status || 'New';
      if (status === 'Closed') return null;
      const open = daysSince(item.reported);
      if (item.priority === 'Urgent' && ['New', 'In review'].includes(status))
        return { tone: 'bad', icon: 'fa-solid fa-triangle-exclamation', label: 'Urgent safety report not routed' };
      if (status === 'Resolved' && !item.resolved) return { tone: 'warn', icon: 'fa-solid fa-circle-check', label: 'Resolved without a confirmed date' };
      const target = Number(item.slaDays || 0);
      if (open !== null && target > 0 && open > target && status !== 'Resolved')
        return { tone: 'warn', icon: 'fa-regular fa-clock', label: `${open - target} day${open - target === 1 ? '' : 's'} past the response target` };
      if (status === 'New') return open !== null && open > 7
        ? { tone: 'warn', icon: 'fa-solid fa-inbox', label: `Unrouted for ${open} days` }
        : { tone: 'info', icon: 'fa-solid fa-inbox', label: 'Waiting for triage' };
      if (status === 'Scheduled') return { tone: 'info', icon: 'fa-regular fa-calendar-check', label: item.authority ? `Scheduled with ${item.authority}` : 'Scheduled, no authority named' };
      if (status === 'Resolved') return { tone: 'good', icon: 'fa-solid fa-circle-check', label: 'Resolved with the reporter informed' };
      return null;
    },
    kpis: (rows) => {
      const requests = rows.map((row) => row.data || {});
      const open = requests.filter((request) => !['Resolved', 'Closed'].includes(request.status || 'New'));
      return [
        ['Requests', rows.length, 'Reports on the tracker'],
        ['Open', open.length, 'Still need action'],
        ['Urgent open', open.filter((request) => request.priority === 'Urgent').length, 'Safety first'],
        ['Resolved', requests.filter((request) => request.status === 'Resolved').length, 'Fix confirmed']
      ];
    },
    guide: guide(
      'Neighborhood requests need a visible owner and a realistic next step. The tracker is not a complaint box; it is a way to show that a report was received, routed and followed up.',
      ['Decide who can route requests to the responsible council, landlord or volunteer.', 'Set expectations for response times.'],
      [
        ['Record the specific location', 'A street name and landmark are more actionable than “near the park.” Add a photo reference in Files if useful.'],
        ['Route to an owner', 'New without an owner is unresolved. In review means someone is checking jurisdiction or responsibility.'],
        ['Say what happens next', 'Scheduled needs a date or a named authority. Resolved means the fix is confirmed, not merely reported.'],
        ['Close with a reason', 'Closed can mean duplicate, out of scope or no action. Record why so the same request is not reopened blindly.']
      ],
      [['Priority', 'Urgent is for immediate safety risk; contact emergency services directly for danger.'], ['Owner', 'The person responsible for the next action, not necessarily the person who fixes it.'], ['Reported', 'The date the report arrived, used to measure the response target.'], ['Resolved', 'The date the fix was confirmed, not the date it was scheduled.'], ['Authority or department', 'Who owns the fix: council, landlord, parks team or a named volunteer.'], ['Response target', 'Days the group promises to acknowledge or route a request. Zero means no promise.'], ['Reporter updates sent', 'A count, so a silent tracker is visible.'], ['Status', 'Resolved is confirmed fixed; Closed is no further action for this tracker.']],
      'Triage new reports weekly and review open safety items daily. Close the loop with the reporter when resolved.',
      ['Do not publish a reporter’s personal details.', 'Never use the tracker as an emergency channel.', 'Record only the location detail needed to fix the issue.']
    )
  },

  'cc:nonprofit-ops': {
    app: 'cc:nonprofit-ops',
    collection: 'programs',
    title: 'Nonprofit operations',
    subtitle: 'Donors, grants, programs, volunteers and reporting deadlines.',
    icon: 'fa-solid fa-hand-holding-heart',
    noun: 'program or grant',
    accent: 'community',
    category: 'Community & groups',
    description: 'Track donors, grants, programs, volunteers and reporting deadlines.',
    fields: [
      text('program', 'Program or grant', 'Youth literacy program', true),
      text('funder', 'Funder or donor'),
      text('grant', 'Grant reference'),
      number('amount', 'Amount awarded', 0),
      date('deadline', 'Report deadline'),
      contact('owner', 'Program owner'),
      number('volunteers', 'Volunteers', 0),
      date('start', 'Starts'),
      date('end', 'Ends'),
      number('spent', 'Spent to date', 0),
      date('lastReport', 'Last report sent'),
      text('evidence', 'Evidence location', 'Protected folder for outcomes and receipts'),
      select('status', 'Status', ['Active', 'Reporting', 'Closed', 'At risk']),
      area('notes', 'Outcomes and obligations', 'Deliverables, reporting requirements and evidence location')
    ],
    starter: { program: 'Youth literacy program', status: 'Active' },
    related: [{ label: 'Open Files', route: 'cc:files' }],
    card: (item) => card(`${item.status || 'Active'} · ${item.funder || 'No funder'}`, item.program || 'Untitled program', item.notes || 'No obligations recorded', [item.amount && `Award ${item.amount}`, item.deadline && `Report ${item.deadline}`].filter(Boolean).join(' · ') || 'No deadline'),
    signal: (item) => {
      const status = item.status || 'Active';
      if (status === 'Closed') return null;
      if (status === 'At risk') return { tone: 'bad', icon: 'fa-solid fa-triangle-exclamation', label: 'Program at risk, mitigation needs an owner' };
      const late = daysSince(item.deadline);
      if (late !== null && late > 0) return { tone: 'bad', icon: 'fa-solid fa-file-circle-exclamation', label: `Report ${late} day${late === 1 ? '' : 's'} overdue` };
      const amount = Number(item.amount || 0);
      const spent = Number(item.spent || 0);
      if (amount > 0 && spent > amount) return { tone: 'warn', icon: 'fa-solid fa-coins', label: `Spent ${spent - amount} over the award` };
      const due = late === null ? null : -late;
      if (due !== null && due <= 14) return { tone: 'warn', icon: 'fa-regular fa-clock', label: `Report due in ${due} day${due === 1 ? '' : 's'}` };
      if (!item.evidence) return { tone: 'warn', icon: 'fa-solid fa-folder-open', label: 'No evidence location recorded' };
      if (status === 'Reporting') return { tone: 'info', icon: 'fa-solid fa-file-lines', label: 'In the reporting window' };
      return { tone: 'good', icon: 'fa-solid fa-hand-holding-heart', label: 'Active and reporting on time' };
    },
    kpis: (rows) => {
      const programs = rows.map((row) => row.data || {});
      const open = programs.filter((program) => (program.status || 'Active') !== 'Closed');
      return [
        ['Programs', rows.length, 'Awards and funded work'],
        ['Active', programs.filter((program) => (program.status || 'Active') === 'Active').length, 'Delivering now'],
        ['Reports due 30d', open.filter((program) => {
          const due = daysSince(program.deadline);
          return due !== null && due >= -30 && due <= 0;
        }).length, 'In the next month'],
        ['Awarded', programs.reduce((sum, program) => sum + Number(program.amount || 0), 0), 'Committed funding']
      ];
    },
    guide: guide(
      'A grant is a set of promises with a deadline. Track the outcomes, the evidence and the reporting obligation together so the program does not discover a missing document the week before a report is due.',
      ['Read the grant agreement and list every reporting and acknowledgement requirement.', 'Agree who owns the program outcomes and who owns the report.'],
      [
        ['Separate money from impact', 'Amount awarded is not the outcome. Record deliverables and evidence in Notes.'],
        ['Work backwards from the deadline', 'Set the report deadline and review evidence quarterly, not only at the end.'],
        ['Assign one program owner', 'Shared ownership becomes no ownership. The owner is accountable for delivery and reporting.'],
        ['Flag risk early', 'At risk means the program may miss an outcome or compliance requirement. Record the mitigation, not just the concern.']
      ],
      [['Amount awarded', 'The committed grant or donation, not the amount spent.'], ['Spent to date', 'Money committed against the award, so an overspend is visible before the report.'], ['Starts and ends', 'The funded period, which is what the report usually covers.'], ['Last report sent', 'The last accepted submission, not the last draft.'], ['Evidence location', 'Where the outcomes and receipts live. A protected folder, not this free-text field.'], ['Status', 'Reporting means the program is in its reporting window; Closed means obligations are complete.'], ['Notes', 'Deliverables and reporting requirements.']],
      'Review active programs monthly and reporting deadlines quarterly. Start each report at least four weeks before it is due.',
      ['Do not store donor payment details or sensitive beneficiary records here.', 'Keep evidence in a protected folder with access controls.', 'Acknowledge funders exactly as the agreement requires.']
    )
  },

  'cc:quality-checks': {
    app: 'cc:quality-checks',
    collection: 'checks',
    title: 'Quality checks',
    subtitle: 'Inspection lists, recorded results and corrective actions that close.',
    icon: 'fa-solid fa-clipboard-check',
    noun: 'quality check',
    accent: 'ops',
    category: 'Business operations',
    description: 'Create inspection lists, record results and track corrective actions.',
    fields: [
      text('check', 'Check', 'Monthly kitchen safety inspection', true),
      text('area', 'Area or process', 'Kitchen / warehouse / customer handover'),
      text('standard', 'Standard or checklist', 'Link to the approved checklist'),
      contact('inspector', 'Inspector'),
      date('date', 'Inspection date'),
      number('score', 'Score %', 0),
      area('findings', 'Findings', 'What passed, what failed and the evidence'),
      text('action', 'Corrective action', 'What must change'),
      contact('owner', 'Action owner'),
      date('due', 'Action due'),
      select('status', 'Status', ['Scheduled', 'Passed', 'Failed', 'Corrected'])
    ],
    starter: { check: 'Monthly kitchen safety inspection', area: 'Kitchen', inspector: 'Operations', status: 'Scheduled' },
    related: [{ label: 'Open Files', route: 'cc:files' }],
    card: (item) => card(`${item.area || 'Operations'} · ${item.status || 'Scheduled'}`, item.check || 'Untitled check', item.findings || item.standard || 'No findings recorded', [item.inspector, item.due && `Action due ${item.due}`].filter(Boolean).join(' · ') || 'No inspector'),
    guide: guide(
      'A quality check is only complete when a failed finding has an owner and a verified correction. The record should make that loop visible, not just store a score.',
      ['Use an approved checklist and confirm the inspector is competent to assess it.', 'Agree what a passing score means and which findings are stop-work issues.'],
      [
        ['Record evidence, not adjectives', '“Fridge at 9°C” is a finding; “poor” is not. Link photos or documents where the check requires them.'],
        ['Separate the check from the correction', 'A failed inspection is not fixed by changing the status. Record the corrective action, owner and due date.'],
        ['Verify the correction', 'Corrected means someone rechecked the finding and confirmed it is resolved. Do not accept “done” without evidence.'],
        ['Review patterns', 'Repeated failures in the same area suggest a process problem, not a careless inspector.']
      ],
      [['Score', 'A summary of the checklist, not a substitute for findings.'], ['Status', 'Failed means a finding needs correction; Corrected means it has been verified.'], ['Standard', 'Link to the controlled checklist so the check is repeatable.']],
      'Run scheduled checks on time, review open corrective actions weekly and analyse repeat findings monthly.',
      ['Do not store personal health or customer data in a findings field.', 'Stop work immediately for safety-critical failures.', 'Keep inspector training records separately and access-controlled.']
    )
  }
};
