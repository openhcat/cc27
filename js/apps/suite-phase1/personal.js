import { area, card, contact, date, daysSince, guide, number, select, text } from './kit.js';

/** Personal and household operations: the unglamorous work that keeps home running. */
export const PERSONAL_APPS = {
  'cc:home-inventory': {
    app: 'cc:home-inventory',
    collection: 'items',
    title: 'Home inventory',
    subtitle: 'Appliances, warranties, manuals and the receipts you need at the worst moment.',
    icon: 'fa-solid fa-couch',
    noun: 'home item',
    accent: 'home',
    category: 'Personal & home',
    description: 'Track appliances, warranties, manuals, receipts and maintenance history.',
    fields: [
      text('item', 'Item', 'Washing machine', true),
      text('room', 'Room or location', 'Utility room'),
      text('brand', 'Brand and model'),
      date('purchased', 'Purchased'),
      date('warranty', 'Warranty until'),
      date('installed', 'Installed'),
      number('serviceEvery', 'Service every (months)', 0),
      date('lastService', 'Last serviced'),
      text('receipt', 'Receipt or invoice link'),
      text('serial', 'Serial number'),
      text('manual', 'Manual or receipt link'),
      number('value', 'Replacement value', 0),
      select('status', 'Status', ['Active', 'Needs service', 'Replaced', 'Removed']),
      area('note', 'Service history', 'Repairs, filters, parts and who to call')
    ],
    starter: { item: 'Washing machine', room: 'Utility room', brand: 'Bosch Series 6', status: 'Active' },
    related: [{ label: 'Open Files', route: 'cc:files' }],
    card: (item) => card(`${item.room || 'Home'} · ${item.status || 'Active'}`, item.item || 'Untitled item', item.brand || 'No brand recorded', [item.warranty && `Warranty ${item.warranty}`, item.value && `Value ${item.value}`, item.lastService && `Serviced ${item.lastService}`].filter(Boolean).join(' · ') || 'No warranty recorded'),
    signal: (item) => {
      const status = item.status || 'Active';
      if (['Replaced', 'Removed'].includes(status)) return null;
      if (status === 'Needs service') return { tone: 'warn', icon: 'fa-solid fa-screwdriver-wrench', label: 'Open service issue on a working item' };
      const every = Number(item.serviceEvery || 0);
      const sinceService = daysSince(item.lastService);
      if (every > 0 && sinceService === null) return { tone: 'info', icon: 'fa-solid fa-circle-info', label: 'Service interval set, never logged' };
      if (every > 0 && sinceService !== null && sinceService > every * 30)
        return { tone: 'warn', icon: 'fa-regular fa-clock', label: `Service ${sinceService - every * 30} day${sinceService - every * 30 === 1 ? '' : 's'} overdue` };
      const warranty = daysSince(item.warranty);
      if (warranty !== null && warranty <= 0 && warranty > -30)
        return { tone: 'info', icon: 'fa-solid fa-shield-halved', label: `Warranty ends in ${-warranty} day${-warranty === 1 ? '' : 's'}` };
      if (!item.serial) return { tone: 'info', icon: 'fa-solid fa-barcode', label: 'No serial number recorded' };
      if (warranty !== null && warranty > 0) return { tone: 'info', icon: 'fa-solid fa-shield-halved', label: 'Warranty expired, keep the receipt' };
      return { tone: 'good', icon: 'fa-solid fa-couch', label: 'In service with warranty on file' };
    },
    kpis: (rows) => {
      const items = rows.map((row) => row.data || {});
      const live = items.filter((item) => !['Replaced', 'Removed'].includes(item.status || 'Active'));
      return [
        ['Items', rows.length, 'Things worth insuring'],
        ['Active', live.length, 'Still in the home'],
        ['Warranty <30d', live.filter((item) => {
          const warranty = daysSince(item.warranty);
          return warranty !== null && warranty <= 0 && warranty > -30;
        }).length, 'Claim window closing'],
        ['Service due', live.filter((item) => {
          const every = Number(item.serviceEvery || 0);
          const since = daysSince(item.lastService);
          return item.status === 'Needs service' || (every > 0 && since !== null && since > every * 30);
        }).length, 'Open or overdue']
      ];
    },
    guide: guide(
      'A home inventory is insurance evidence and a maintenance memory. Record the things that are expensive, hard to replace or need specialist service — not every mug.',
      ['Photograph the serial plate and keep the receipt with the record.', 'Decide where manuals and receipts live in Files.'],
      [
        ['Capture the identity', 'Brand, model and serial are what a repairer or insurer asks for. Record the room so you can find it quickly.'],
        ['Track the warranty', 'A warranty date is only useful if it surfaces before it expires. Review upcoming dates monthly.'],
        ['Write the service history', 'Record repairs, filter sizes and the tradesperson who did the work. This prevents repeat diagnosis.'],
        ['Retire with evidence', 'When an item is replaced, mark it Replaced and keep the record for warranty or insurance claims.']
      ],
      [['Serial number', 'Store it here, but keep the purchase receipt in Files rather than pasting sensitive documents into the note.'], ['Replacement value', 'An estimate for insurance, not a resale price.'], ['Installed', 'When the item entered service, which starts the warranty and service clock.'], ['Service every', 'Months between services. Zero means no schedule; the card stays quiet.'], ['Last serviced', 'The last completed service, used to work out whether the interval has passed.'], ['Receipt or invoice link', 'A link to the protected file, never the card number or full receipt image.'], ['Status', 'Needs service means the item is still in use but has an open issue.']],
      'Review warranty expiries monthly and service history when planning seasonal maintenance. Audit the inventory yearly.',
      ['Do not store card numbers or full receipts in this register.', 'Keep serial numbers out of publicly shared exports.', 'Record the exact model before ordering parts.']
    )
  },

  'cc:home-maintenance': {
    app: 'cc:home-maintenance',
    collection: 'tasks',
    title: 'Home maintenance planner',
    subtitle: 'Filters, inspections and seasonal chores with a real next date.',
    icon: 'fa-solid fa-house-chimney-crack',
    noun: 'maintenance task',
    accent: 'home',
    category: 'Personal & home',
    description: 'Recurring reminders for filters, inspections and seasonal chores.',
    fields: [
      text('task', 'Task', 'Replace HVAC filter', true),
      text('area', 'Area', 'Heating / kitchen / exterior'),
      select('frequency', 'Frequency', ['Monthly', 'Quarterly', 'Seasonal', 'Yearly', 'One-off']),
      date('lastDone', 'Last done'),
      date('nextDue', 'Next due'),
      contact('owner', 'Owner'),
      text('vendor', 'Vendor or tradesperson'),
      number('cost', 'Typical cost', 0),
      select('priority', 'Priority', ['Safety', 'Routine', 'Cosmetic']),
      number('lastCost', 'Last cost', 0),
      select('status', 'Status', ['Scheduled', 'Due', 'Overdue', 'Done', 'Skipped']),
      area('instructions', 'Instructions', 'Steps, part numbers and safety notes')
    ],
    starter: { task: 'Replace HVAC filter', area: 'Heating', frequency: 'Quarterly', status: 'Scheduled' },
    related: [{ label: 'Open Calendar', route: 'cc:calendar' }],
    card: (item) => card(`${item.frequency || 'Seasonal'} · ${item.status || 'Scheduled'}`, item.task || 'Untitled task', item.area || 'No area', [item.nextDue && `Next ${item.nextDue}`, item.priority && item.priority !== 'Routine' && item.priority, item.owner].filter(Boolean).join(' · ') || 'No next date'),
    signal: (item) => {
      const status = item.status || 'Scheduled';
      if (status === 'Done') return null;
      if (status === 'Skipped') return { tone: 'info', icon: 'fa-solid fa-forward', label: 'Skipped, change the cadence if it repeats' };
      const due = daysSince(item.nextDue);
      if (!item.owner && item.priority === 'Safety') return { tone: 'bad', icon: 'fa-solid fa-user-shield', label: 'Safety task with no owner' };
      if (due !== null && due > 0)
        return { tone: item.priority === 'Safety' ? 'bad' : 'warn', icon: 'fa-solid fa-triangle-exclamation', label: `Overdue ${due} day${due === 1 ? '' : 's'}` };
      if (due !== null && due >= -7) return { tone: 'warn', icon: 'fa-regular fa-clock', label: `Due in ${-due} day${-due === 1 ? '' : 's'}` };
      if (!item.nextDue) return { tone: 'info', icon: 'fa-regular fa-calendar', label: 'No next date, this task will disappear' };
      return null;
    },
    kpis: (rows) => {
      const tasks = rows.map((row) => row.data || {});
      const open = tasks.filter((task) => !['Done', 'Skipped'].includes(task.status || 'Scheduled'));
      return [
        ['Tasks', rows.length, 'Recurring maintenance'],
        ['Due 30d', open.filter((task) => {
          const due = daysSince(task.nextDue);
          return due !== null && due >= -30;
        }).length, 'In the next month'],
        ['Overdue', open.filter((task) => (daysSince(task.nextDue) ?? 0) > 0).length, 'Window has passed'],
        ['Planned cost', tasks.reduce((sum, task) => sum + Number(task.cost || 0), 0), 'Typical cost, not spend']
      ];
    },
    guide: guide(
      'Recurring maintenance fails when the next date lives in someone’s head. Put the interval, the last completion and the next due date in one record, with instructions someone else can follow.',
      ['List the tasks that protect safety, warranty or a costly system first.', 'Decide who is responsible when the task is due and you are away.'],
      [
        ['Set a real cadence', 'Quarterly means four times a year, not “when it looks dirty.” Use the frequency and next due fields together.'],
        ['Write executable instructions', 'Include part numbers, shut-off steps and who to call. Someone unfamiliar with the house should be able to act.'],
        ['Log completion immediately', 'Move the last done date and calculate the next due. A task marked done without a next date disappears.'],
        ['Escalate overdue safety work', 'Smoke alarms, gas checks and leaks should never sit in Overdue without an owner.']
      ],
      [['Frequency', 'One-off tasks belong here too, but do not receive a next due date.'], ['Priority', 'Safety covers smoke alarms, gas, leaks and anything that can injure; it escalates an overdue task to a blocking warning.'], ['Last cost', 'What the last visit actually cost, so the typical cost can be corrected.'], ['Status', 'Due means it is in the current window; Overdue means the window has passed.'], ['Vendor', 'The person or company to call, not a phone number stored in a note.']],
      'Review the next 30 days weekly and the full seasonal plan at the start of each season. Recheck safety tasks monthly.',
      ['Never attempt gas, electrical or structural work outside your competence.', 'Keep children and pets away from active maintenance areas.', 'Record the exact filter or part size before shopping.']
    )
  },

  'cc:household-chores': {
    app: 'cc:household-chores',
    collection: 'chores',
    title: 'Household chores',
    subtitle: 'A fair, visible routine with rotation and no invisible labour.',
    icon: 'fa-solid fa-broom',
    noun: 'chore',
    accent: 'home',
    category: 'Personal & home',
    description: 'Assign routines, rotate responsibilities and keep a shared checklist.',
    fields: [
      text('chore', 'Chore', 'Clean kitchen surfaces', true),
      text('room', 'Room', 'Kitchen'),
      contact('assignee', 'Assigned to'),
      select('frequency', 'Frequency', ['Daily', 'Weekly', 'Fortnightly', 'Monthly', 'As needed']),
      number('points', 'Effort points', 1),
      select('rotation', 'Rotation', ['Fixed', 'Weekly rotate', 'Monthly rotate', 'Ask first']),
      date('nextDue', 'Next due'),
      select('status', 'Status', ['To do', 'In progress', 'Done', 'Skipped']),
      area('note', 'Standard', 'What “done” looks like and any supplies needed')
    ],
    starter: { chore: 'Clean kitchen surfaces', room: 'Kitchen', frequency: 'Weekly', points: 1, rotation: 'Weekly rotate', status: 'To do' },
    card: (item) => card(`${item.room || 'Home'} · ${item.status || 'To do'}`, item.chore || 'Untitled chore', item.note || 'No standard recorded', [item.assignee, item.nextDue && `Next ${item.nextDue}`].filter(Boolean).join(' · ') || 'Unassigned'),
    guide: guide(
      'The goal is a household that can see the work and share it fairly, not a scoreboard that creates resentment. Use effort points to rebalance, not to win.',
      ['Agree the standard for each chore before assigning it.', 'Include the planning and restocking work, not only the visible task.'],
      [
        ['Make the standard explicit', '“Kitchen reset” should say what done means: surfaces, sink, bins, floor. Ambiguity creates conflict.'],
        ['Rotate the unpopular work', 'Rotation prevents one person owning every unpleasant task. Fixed is fine when someone genuinely prefers it.'],
        ['Use effort, not minutes', 'Points are a rough fairness signal. A ten-minute daily task can be more draining than a monthly deep clean.'],
        ['Review monthly', 'Look at skipped and overdue chores together. Change the cadence or the owner rather than blaming the person.']
      ],
      [['Assigned to', 'One accountable person per occurrence, even if the task is shared.'], ['Effort points', 'A relative weight, not a reward currency unless the household agrees otherwise.'], ['Status', 'Skipped is information; repeated skips usually mean the chore or cadence is wrong.']],
      'Check daily chores each day and weekly chores at the weekend. Review fairness and skipped work monthly.',
      ['Do not use points to shame anyone.', 'Respect accessibility and health limits.', 'Keep private household disagreements out of shared notes.']
    )
  },

  'cc:meal-planner': {
    app: 'cc:meal-planner',
    collection: 'meals',
    title: 'Meal planner & pantry',
    subtitle: 'Plan the week, use what is on hand and build the shopping list once.',
    icon: 'fa-solid fa-utensils',
    noun: 'meal',
    accent: 'home',
    category: 'Personal & home',
    description: 'Plan meals, track what is on hand and build a shopping list.',
    fields: [
      text('meal', 'Meal', 'Monday pasta bake', true),
      text('day', 'Day or date'),
      number('servings', 'Servings', 2),
      area('ingredients', 'Ingredients', 'One per line, with amounts'),
      text('pantry', 'Pantry check', 'Have pasta, tomatoes; need cheese'),
      area('shopping', 'Shopping list', 'Items to buy'),
      contact('cook', 'Cook'),
      select('status', 'Status', ['Planned', 'Cooked', 'Skipped', 'Leftovers']),
      area('note', 'Notes', 'Substitutions, allergies and prep ahead')
    ],
    starter: { meal: 'Monday pasta bake', day: 'Monday', servings: 2, ingredients: 'Pasta\nTomatoes\nCheese', status: 'Planned' },
    card: (item) => card(`${item.day || 'Unscheduled'} · ${item.status || 'Planned'}`, item.meal || 'Untitled meal', item.ingredients || 'No ingredients listed', [item.servings && `${item.servings} servings`, item.cook].filter(Boolean).join(' · ') || 'No cook assigned'),
    guide: guide(
      'Plan around what you already have and the time you actually have. The planner should reduce trips and waste, not become a second job.',
      ['Check the pantry and fridge before planning the week.', 'Note allergies and household preferences once, then keep them visible.'],
      [
        ['Plan a realistic week', 'Three reliable meals and a leftovers night beat seven aspirational recipes. Leave room for takeaway.'],
        ['Use the pantry check', 'Mark what is already on hand so the shopping list only contains gaps.'],
        ['Consolidate the shopping list', 'Move missing items into one list. Duplicate ingredients across meals should be bought once.'],
        ['Log leftovers', 'Leftovers is a real status. It prevents cooking twice and reduces waste.']
      ],
      [['Servings', 'The number you are actually cooking, not the recipe default.'], ['Status', 'Cooked means the meal happened; Skipped means the plan changed.'], ['Pantry check', 'A quick note, not a full inventory system.']],
      'Plan weekly, shop once, and review what was skipped at the end of the week. Update staples when the pantry runs low.',
      ['Keep allergens explicit and never assume a shared dish is safe.', 'Respect food safety and reheating guidance.', 'Do not store payment details in the shopping list.']
    )
  },

  'cc:personal-admin': {
    app: 'cc:personal-admin',
    collection: 'admin',
    title: 'Personal admin tracker',
    subtitle: 'Renewals, appointments and paperwork that must not quietly expire.',
    icon: 'fa-regular fa-id-card',
    noun: 'admin item',
    accent: 'home',
    category: 'Personal & home',
    description: 'Keep renewal dates, appointments and important paperwork in one place.',
    fields: [
      text('item', 'Item', 'Passport renewal', true),
      select('category', 'Category', ['Identity', 'Insurance', 'Subscription', 'Appointment', 'Tax', 'Health', 'Other']),
      date('due', 'Action due'),
      date('renewal', 'Renewal or expiry'),
      text('provider', 'Provider or office'),
      text('reference', 'Reference number'),
      contact('owner', 'Owner'),
      select('status', 'Status', ['Upcoming', 'Due', 'Done', 'Overdue']),
      area('documents', 'Paperwork notes', 'Where the documents live and what is still missing')
    ],
    starter: { item: 'Passport renewal', category: 'Identity', status: 'Upcoming' },
    related: [{ label: 'Open Files', route: 'cc:files' }],
    card: (item) => card(`${item.category || 'Admin'} · ${item.status || 'Upcoming'}`, item.item || 'Untitled item', item.provider || 'No provider', [item.due && `Due ${item.due}`, item.renewal && `Expires ${item.renewal}`].filter(Boolean).join(' · ') || 'No dates recorded'),
    guide: guide(
      'The admin tracker exists to surface deadlines before they become emergencies. Keep only items with a date or a document dependency; everything else is noise.',
      ['Gather the reference numbers and document locations before adding the item.', 'Decide how far ahead you need the reminder.'],
      [
        ['Record both action and expiry dates', 'A passport may expire in June but the renewal action is due in February. Track the action that prevents the emergency.'],
        ['Point to the paperwork', 'Use Documents notes to say where the file lives, not to paste sensitive numbers into an open field.'],
        ['Work the upcoming list', 'Upcoming becomes Due when the action window opens. Overdue needs an owner and a same-week plan.'],
        ['Close with evidence', 'Done means the renewal or appointment is complete and the new document is filed.']
      ],
      [['Reference number', 'Store only what you need to find the case; keep full document images in a protected folder.'], ['Renewal or expiry', 'The hard deadline, not the date you plan to start.'], ['Owner', 'The person who must act, not the person who added the record.']],
      'Review the next 90 days monthly and the next 14 days weekly. Check identity and insurance documents annually.',
      ['Do not store passwords, full card numbers or government ID images here.', 'Use a password manager or vault for credentials.', 'Shred or securely delete old paperwork after verification.']
    )
  },

  'cc:trip-organizer': {
    app: 'cc:trip-organizer',
    collection: 'trips',
    title: 'Trip organizer',
    subtitle: 'Itinerary, reservations, packing and shared costs in one place.',
    icon: 'fa-solid fa-plane',
    noun: 'trip',
    accent: 'home',
    category: 'Personal & home',
    description: 'Coordinate itineraries, reservations, packing lists and shared expenses.',
    fields: [
      text('trip', 'Trip', 'Lisbon long weekend', true),
      text('destination', 'Destination', 'Lisbon, Portugal'),
      date('start', 'Start date'),
      date('end', 'End date'),
      text('travellers', 'Travellers'),
      text('transport', 'Transport', 'Flights / train / car'),
      text('lodging', 'Lodging', 'Hotel or address'),
      number('budget', 'Budget', 0),
      select('status', 'Status', ['Planning', 'Booked', 'Travelling', 'Complete']),
      area('notes', 'Itinerary and notes', 'Reservations, packing, accessibility and shared costs')
    ],
    starter: { trip: 'Lisbon long weekend', destination: 'Lisbon, Portugal', status: 'Planning' },
    related: [{ label: 'Open Calendar', route: 'cc:calendar' }, { label: 'Open Files', route: 'cc:files' }],
    card: (item) => card(`${item.status || 'Planning'} · ${item.start || 'No dates'}`, item.trip || 'Untitled trip', item.destination || 'No destination', [item.travellers, item.budget && `Budget ${item.budget}`].filter(Boolean).join(' · ') || 'No travellers'),
    guide: guide(
      'A trip record should answer “what is booked, what is still missing and who owes what?” Keep the itinerary light and the decisions findable.',
      ['Confirm dates, travellers and the non-negotiable bookings first.', 'Agree how shared costs will be tracked.'],
      [
        ['Separate booked from planned', 'Use status to show how firm the trip is. Put reservation references in Notes, not in the title.'],
        ['Keep one itinerary', 'List day-by-day plans and links in Notes. Avoid parallel chat threads becoming the real itinerary.'],
        ['Track the missing pieces', 'Passport validity, visas, transfers, insurance and pet care are easy to forget. Add them as notes with an owner.'],
        ['Close the trip', 'Complete means you are home and costs are settled. Archive the record rather than deleting the history.']
      ],
      [['Budget', 'A planning ceiling, not a live expense ledger.'], ['Travellers', 'Names or group label; keep passport numbers out of this field.'], ['Status', 'Booked means the critical reservations are confirmed.']],
      'Review the packing and booking list two weeks before departure and the budget after return.',
      ['Do not store passport, visa or payment details in the trip record.', 'Check entry requirements and insurance before booking.', 'Share the itinerary only with people who need it.']
    )
  },

  'cc:pet-care': {
    app: 'cc:pet-care',
    collection: 'pets',
    title: 'Pet care planner',
    subtitle: 'Feeding, medication, appointments and the sitter’s instructions.',
    icon: 'fa-solid fa-paw',
    noun: 'pet',
    accent: 'home',
    category: 'Personal & home',
    description: 'Manage feeding routines, supplies, appointments and care notes.',
    fields: [
      text('pet', 'Pet', 'Milo', true),
      text('type', 'Type and breed', 'Dog / border collie'),
      text('feeding', 'Feeding routine', 'Twice daily, 80g each'),
      text('medication', 'Medication', 'Name, dose and schedule'),
      text('vet', 'Vet', 'Practice and contact'),
      date('appointment', 'Next appointment'),
      text('sitter', 'Sitter or emergency contact'),
      select('status', 'Status', ['Healthy', 'Needs vet', 'Medication due', 'Boarding']),
      area('notes', 'Care notes', 'Allergies, behaviour, microchip and insurance details')
    ],
    starter: { pet: 'Milo', type: 'Dog / border collie', feeding: 'Twice daily', status: 'Healthy' },
    related: [{ label: 'Open Calendar', route: 'cc:calendar' }],
    card: (item) => card(`${item.type || 'Pet'} · ${item.status || 'Healthy'}`, item.pet || 'Unnamed pet', item.feeding || 'No feeding routine', [item.appointment && `Appointment ${item.appointment}`, item.vet].filter(Boolean).join(' · ') || 'No vet recorded'),
    guide: guide(
      'The pet planner is a handover document for anyone who might care for the animal. It should be complete enough for a sitter and calm enough to use in an emergency.',
      ['Record the vet, microchip and insurance details where a sitter can find them.', 'Confirm medication doses with the vet, not from memory.'],
      [
        ['Write the daily routine', 'Feeding amounts, walk times, crate or litter habits and anything that frightens the pet.'],
        ['Track medication precisely', 'Name, dose and schedule. Medication due is a prompt to act, not a diagnosis.'],
        ['Set the next appointment', 'A date is more useful than “annual check.” Add the practice in the vet field.'],
        ['Prepare for handover', 'Keep sitter instructions current and note where food, carriers and documents live.']
      ],
      [['Feeding routine', 'Amounts and timing, including treats and restrictions.'], ['Status', 'Needs vet means a non-emergency concern; call the vet directly for urgent symptoms.'], ['Sitter', 'A person who can act, with their contact details stored safely.']],
      'Review medication and appointments weekly and the sitter pack before any trip. Update weight and food changes as they happen.',
      ['Never change medication without veterinary advice.', 'Do not store payment card details here.', 'Keep a paper copy of emergency contacts if power or network fails.']
    )
  },

  'cc:vehicle-manager': {
    app: 'cc:vehicle-manager',
    collection: 'vehicles',
    title: 'Vehicle manager',
    subtitle: 'Service, inspections, insurance and the records that protect resale value.',
    icon: 'fa-solid fa-car',
    noun: 'vehicle',
    accent: 'home',
    category: 'Personal & home',
    description: 'Track maintenance, documents, reminders and service records.',
    fields: [
      text('vehicle', 'Vehicle', 'Family estate', true),
      text('plate', 'Registration'),
      date('service', 'Next service'),
      date('inspection', 'Next inspection'),
      date('insurance', 'Insurance renewal'),
      number('mileage', 'Mileage', 0),
      text('garage', 'Garage or mechanic'),
      select('status', 'Status', ['Road ready', 'Service due', 'In repair', 'Sold']),
      area('records', 'Service and document notes', 'Work done, parts, warranty and where documents live')
    ],
    starter: { vehicle: 'Family estate', status: 'Road ready' },
    related: [{ label: 'Open Calendar', route: 'cc:calendar' }, { label: 'Open Files', route: 'cc:files' }],
    card: (item) => card(`${item.status || 'Road ready'} · ${item.plate || 'No plate'}`, item.vehicle || 'Untitled vehicle', item.records || 'No records yet', [item.service && `Service ${item.service}`, item.mileage && `${item.mileage} km`].filter(Boolean).join(' · ') || 'No service date'),
    guide: guide(
      'Keep the dates that make a vehicle legal and safe, plus enough service history to prove care. Do not turn this into a repair manual.',
      ['Gather the registration, insurance and latest service invoice.', 'Decide the mileage interval your manufacturer requires.'],
      [
        ['Track legal dates', 'Inspection and insurance are hard deadlines. Put them on the record and review the next 60 days monthly.'],
        ['Record service, not every fill-up', 'Note work done, parts and mileage. This protects warranty and resale value.'],
        ['Use status to act', 'Service due means book it; In repair means the vehicle is off the road. Road ready means no open safety issue.'],
        ['Store documents safely', 'Keep scans in a protected Files folder and note their location. Do not paste full policy numbers into shared fields.']
      ],
      [['Mileage', 'The reading at the last service or update, not a live odometer.'], ['Insurance renewal', 'The date cover ends, not the date the renewal notice arrives.'], ['Status', 'Sold retires the vehicle but keeps its history.']],
      'Check legal dates monthly and service intervals against mileage. Archive the record after sale.',
      ['Do not store payment details or full insurance policy numbers here.', 'Use manufacturer-approved parts and fluids.', 'Fix safety warnings before driving.']
    )
  },

  'cc:family-calendar': {
    app: 'cc:family-calendar',
    collection: 'events',
    title: 'Family calendar',
    subtitle: 'School dates, appointments and shared logistics without the mental load.',
    icon: 'fa-regular fa-calendar',
    noun: 'family event',
    accent: 'home',
    category: 'Personal & home',
    description: 'Coordinate events, school dates, appointments and shared tasks.',
    fields: [
      text('event', 'Event', 'School sports day', true),
      date('date', 'Date'),
      text('time', 'Time', '09:30–12:00'),
      text('people', 'Who is involved'),
      text('place', 'Place'),
      select('category', 'Category', ['School', 'Health', 'Family', 'Work', 'Social', 'Travel']),
      contact('owner', 'Lead'),
      text('reminders', 'Reminders', 'Day before / week before'),
      select('status', 'Status', ['Confirmed', 'Tentative', 'Cancelled']),
      area('notes', 'Logistics', 'What to bring, transport, costs and who is collecting whom')
    ],
    starter: { event: 'School sports day', category: 'School', status: 'Tentative' },
    related: [{ label: 'Open Calendar', route: 'cc:calendar' }],
    card: (item) => card(`${item.category || 'Family'} · ${item.status || 'Confirmed'}`, item.event || 'Untitled event', item.notes || 'No logistics recorded', [item.date, item.place].filter(Boolean).join(' · ') || 'No date'),
    guide: guide(
      'A family calendar entry is a logistics contract. Record who is responsible for what, not just the time and place, so the same person is not tracking everything in their head.',
      ['Check the shared calendar before adding a duplicate event.', 'Agree who is collecting, paying or bringing supplies.'],
      [
        ['Name the lead', 'Every event that needs preparation has one accountable adult. This is the anti-mental-load field.'],
        ['Record the logistics', 'Transport, kit, money, food and collection details belong in Notes. Keep them short and specific.'],
        ['Use tentative honestly', 'Tentative means not yet confirmed. Do not let a tentative event become an assumed commitment.'],
        ['Cancel visibly', 'Cancelled events stay on the record so people know the plan changed, rather than silently disappearing.']
      ],
      [['Lead', 'The person responsible for the event happening smoothly.'], ['Reminders', 'When the household should be nudged, not a notification configuration.'], ['Status', 'Confirmed means the time and logistics are agreed.']],
      'Review the next two weeks every Sunday and the next day each evening. Cancel or confirm tentative events promptly.',
      ['Avoid storing school or medical details in a shared note.', 'Respect each family member’s privacy.', 'Do not make one person the permanent default lead for everything.']
    )
  },

  'cc:emergency-info': {
    app: 'cc:emergency-info',
    collection: 'contacts',
    title: 'Emergency information',
    subtitle: 'Who to call, what to do and where the essential records live.',
    icon: 'fa-solid fa-kit-medical',
    noun: 'emergency contact',
    accent: 'home',
    category: 'Personal & home',
    description: 'Securely organize household contacts, instructions and essential records.',
    fields: [
      text('contact', 'Contact or instruction', 'Out-of-area emergency contact', true),
      text('role', 'Role', 'Family / neighbour / doctor / utility'),
      text('phone', 'Phone or contact route'),
      text('address', 'Address'),
      area('instructions', 'What to do', 'Access, medication, utilities shut-off and who to call first'),
      text('documents', 'Where records live', 'Protected Files folder / physical safe'),
      date('verified', 'Last verified'),
      select('status', 'Status', ['Verified', 'Needs update', 'Private']),
      area('notes', 'Notes', 'Anything a trusted person would need in an emergency')
    ],
    starter: { contact: 'Out-of-area emergency contact', role: 'Family', verified: '2026-12-02', status: 'Verified' },
    related: [{ label: 'Open Files', route: 'cc:files' }],
    card: (item) => card(`${item.role || 'Contact'} · ${item.status || 'Verified'}`, item.contact || 'Untitled contact', item.instructions || item.phone || 'No instructions recorded', [item.verified && `Verified ${item.verified}`, item.documents].filter(Boolean).join(' · ') || 'Not verified'),
    guide: guide(
      'This is a pointer to critical information, not a vault. Keep enough for a trusted person to act, and keep passwords, full medical records and financial numbers in a proper protected store.',
      ['Decide who may access the emergency pack and how they get it during a power or network outage.', 'Verify phone numbers and access instructions with the people involved.'],
      [
        ['Record the call order', 'Who to call first, second and third, with roles. A list of names without order is not an emergency plan.'],
        ['Describe access and shut-offs', 'Where is the spare key, water valve, fuse box and medication? Keep instructions concrete.'],
        ['Point to documents', 'State where passports, insurance and medical records live. Do not paste the documents themselves here.'],
        ['Verify on a schedule', 'Phone numbers and contacts change. Needs update means the plan is known to be stale.']
      ],
      [['Status', 'Private means the record is intentionally limited; Verified means someone confirmed it recently.'], ['Documents', 'A location, never a password or full document number.'], ['Instructions', 'Short, imperative steps a stressed person can follow.']],
      'Verify every six months and after any household move, birth, death or medical change. Keep a paper copy in a sealed envelope.',
      ['Never store passwords, PINs or full financial details here.', 'Limit access to trusted adults.', 'Review the plan with everyone it affects, not just the person who wrote it.']
    )
  }
};
