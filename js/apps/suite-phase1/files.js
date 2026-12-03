import { area, card, contact, date, daysSince, guide, number, select, text } from './kit.js';

/** Files: eight working registers for a document-heavy workspace. */
export const FILES_APPS = {
  'cc:file-hub': {
    app: 'cc:file-hub',
    collection: 'collections',
    title: 'Central file hub',
    subtitle: 'Every source, one index: Collabora, cloud drives and project spaces.',
    icon: 'fa-solid fa-folder-tree',
    noun: 'file collection',
    accent: 'files',
    category: 'Files',
    description: 'Browse Collabora, cloud drives and project spaces in one place.',
    fields: [
      text('title', 'Collection', 'Board pack, vendor contracts, launch assets', true),
      select('source', 'Source', ['Collabora', 'Google Drive', 'OneDrive', 'Dropbox', 'Project space', 'Local Files']),
      text('location', 'Location or link', 'Folder path or shared URL'),
      contact('owner', 'Owner'),
      number('items', 'Items', 0),
      date('reviewed', 'Last reviewed'),
      select('access', 'Access', ['Workspace', 'Project team', 'Specific people', 'Private']),
      select('status', 'Status', ['Current', 'Needs review', 'Archived']),
      area('note', 'What belongs here', 'Scope, naming rules and who to ask')
    ],
    starter: { title: 'Board and investor documents', source: 'Collabora', location: '/Finance/Board', owner: 'Finance', access: 'Specific people', status: 'Current' },
    related: [{ label: 'Open Files', route: 'cc:files' }],
    card: (item) => card(`${item.source || 'Workspace'} · ${item.status || 'Current'}`, item.title || 'Untitled collection', item.location || 'No location recorded', [item.owner, item.items && `${item.items} items`].filter(Boolean).join(' · ') || 'No owner'),
    guide: guide(
      'Use the hub as the map of where important material lives, not a second copy of it. One card should answer “where is this, who owns it, and is it safe to use?” without opening four drives.',
      ['Agree the collections your team actually asks for: board work, contracts, launches, customer deliverables.', 'Name an owner for each collection and confirm the source still has the canonical files.'],
      [
        ['Create the collection map', 'Add one record per durable collection, not per file. Put the folder path or share link in Location so anyone can jump straight to the source.'],
        ['Set the access model', 'Record who can open the source. When a collection contains customer or financial material, prefer specific people over the whole workspace.'],
        ['Review the index monthly', 'Check the last-reviewed date, remove dead folders and retire collections whose project has closed. A stale hub is worse than no hub.'],
        ['Hand over cleanly', 'When an owner changes, update the owner field before access is removed so the next person knows who to ask.']
      ],
      [['Source', 'The system that owns the files. CoolCloud indexes the collection; it does not silently copy every document.'], ['Location', 'A stable folder path or share link. Avoid personal desktop paths that break for everyone else.'], ['Status', 'Needs review means the index is suspect, not that the files are gone.']],
      'Review weekly during active projects and monthly for standing collections. Recheck access whenever a project closes or a person leaves.',
      ['Never put credentials or share passwords in a collection note.', 'Use one naming convention across sources so search results are predictable.', 'Archive rather than delete a collection while a project is under audit.']
    )
  },

  'cc:pdf-tools': {
    app: 'cc:pdf-tools',
    collection: 'jobs',
    title: 'PDF tools',
    subtitle: 'Queue merges, splits, rotations and reviews without losing the original.',
    icon: 'fa-regular fa-file-pdf',
    noun: 'PDF job',
    accent: 'files',
    category: 'Files',
    description: 'Merge, split, reorder, rotate, compress and comment on PDFs.',
    fields: [
      text('title', 'Job', 'Merge signed contracts into one packet', true),
      select('operation', 'Operation', ['Merge', 'Split', 'Reorder', 'Rotate', 'Compress', 'Comment', 'Extract pages']),
      text('source', 'Source file or folder', 'Path in Files'),
      text('pages', 'Pages or range', '1-4, 7, 12-18'),
      text('output', 'Output name', 'contracts-signed.pdf'),
      contact('requestedBy', 'Requested by'),
      date('due', 'Needed by'),
      number('attempts', 'Attempts', 0),
      number('sizeBefore', 'Size before (MB)', 0),
      number('sizeAfter', 'Size after (MB)', 0),
      select('status', 'Status', ['Queued', 'In progress', 'Ready', 'Needs review', 'Failed', 'Archived']),
      area('notes', 'Instructions', 'Order, orientation, compression target or approval notes')
    ],
    starter: { title: 'Board pack assembly', operation: 'Merge', source: '/Finance/Board', pages: 'All', output: 'board-pack.pdf', status: 'Queued' },
    related: [{ label: 'Open Files', route: 'cc:files' }],
    card: (item) => {
      const before = Number(item.sizeBefore || 0);
      const after = Number(item.sizeAfter || 0);
      const size = item.operation === 'Compress' && before > 0 && after > 0 ? ` · ${before} → ${after} MB` : '';
      return card(
        `${item.operation || 'Merge'} · ${item.status || 'Queued'}`,
        item.title || 'Untitled PDF job',
        `${item.pages || 'All pages'} → ${item.output || 'Output not named'}${size}`,
        [item.requestedBy, item.due && `Due ${item.due}`, item.attempts > 1 && `${item.attempts} attempts`].filter(Boolean).join(' · ') || 'No requester'
      );
    },
    signal: (item) => {
      const status = item.status || 'Queued';
      const attempts = Number(item.attempts || 0);
      if (status === 'Failed') return { tone: 'bad', icon: 'fa-solid fa-triangle-exclamation', label: attempts > 1 ? `Failed ${attempts} times, needs a person` : 'Failed, not yet retried' };
      const late = daysSince(item.due);
      if (['Queued', 'In progress'].includes(status) && late !== null && late > 0)
        return { tone: 'bad', icon: 'fa-solid fa-hourglass-end', label: `Still queued ${late} day${late === 1 ? '' : 's'} past due` };
      if (status === 'Needs review') return { tone: 'warn', icon: 'fa-solid fa-magnifying-glass', label: 'Output needs a human check' };
      const before = Number(item.sizeBefore || 0);
      const after = Number(item.sizeAfter || 0);
      if (item.operation === 'Compress' && before > 0 && after > 0 && after >= before)
        return { tone: 'warn', icon: 'fa-solid fa-file-circle-exclamation', label: `Compression saved nothing (${before} → ${after} MB)` };
      if (status === 'Ready') return { tone: 'good', icon: 'fa-solid fa-file-arrow-down', label: 'Output ready to send' };
      return null;
    },
    kpis: (rows) => {
      const jobs = rows.map((row) => row.data || {});
      const saved = jobs.reduce((sum, job) => {
        const diff = Number(job.sizeBefore || 0) - Number(job.sizeAfter || 0);
        return sum + (job.operation === 'Compress' && diff > 0 ? diff : 0);
      }, 0);
      return [
        ['Jobs', rows.length, 'PDF work on record'],
        ['In queue', jobs.filter((job) => ['Queued', 'In progress'].includes(job.status || 'Queued')).length, 'Not finished yet'],
        ['Failed', jobs.filter((job) => job.status === 'Failed').length, 'Needs a person'],
        ['Saved', `${Math.round(saved * 10) / 10} MB`, 'Reclaimed by compression']
      ];
    },
    guide: guide(
      'Treat every PDF operation as a small production job: capture the source, the exact page instruction and the intended output before anyone touches the file. That makes an urgent re-run possible without guessing.',
      ['Keep an untouched original in Files and work from a copy.', 'Agree which pages or sections are authoritative when several people supply material.'],
      [
        ['Describe the output, not the software', 'Write the job as a result: “merge three signed contracts, order A-B-C, add no cover page.” The operation field is secondary.'],
        ['Pin the page range', 'Use explicit ranges. “All” is fine for a merge but dangerous for a split or extract.'],
        ['Review before publishing', 'Move to Ready only after someone has opened the result, checked page order and confirmed the filename. Use Needs review when the source is ambiguous.'],
        ['Keep the audit trail', 'Record failures and re-runs in Instructions so the next operator knows what was already attempted.']
      ],
      [['Source', 'Use a Files path, not a desktop attachment, so the job remains reproducible.'], ['Output name', 'Use a predictable name with a date or version when the packet will be sent externally.'], ['Status', 'Needs review means the file exists but is not approved for distribution.'], ['Attempts', 'Increment on every retry. A failure after two attempts needs a person, not another run.'], ['Size before / after', 'Megabytes. Compression that makes a file bigger is a warning, not a success.']],
      'Process the queue daily. Clear Failed jobs before the next batch so a compression or page-order problem is not repeated.',
      ['Never overwrite the only signed PDF; write a new output name.', 'Check accessibility and searchability after compression.', 'For external packets, remove comments and hidden metadata before sending.']
    )
  },

  'cc:version-compare': {
    app: 'cc:version-compare',
    collection: 'comparisons',
    title: 'Version comparison',
    subtitle: 'Show what changed between document versions and who accepts the change.',
    icon: 'fa-solid fa-code-compare',
    noun: 'comparison',
    accent: 'files',
    category: 'Files',
    description: 'Compare document versions and show a clear change summary.',
    fields: [
      text('title', 'Document', 'Master services agreement', true),
      text('older', 'Older version', 'v3 / 12 March'),
      text('newer', 'Newer version', 'v4 / 28 March'),
      contact('owner', 'Owner'),
      contact('reviewer', 'Reviewer'),
      area('changes', 'Change summary', 'Clause, page, old wording, new wording and impact'),
      number('additions', 'Lines added', 0),
      number('deletions', 'Lines removed', 0),
      select('risk', 'Risk', ['Low', 'Medium', 'High', 'Critical']),
      select('decision', 'Decision', ['Pending', 'Accept new', 'Keep old', 'Merge changes', 'Escalate']),
      date('due', 'Decision due'),
      select('status', 'Status', ['Draft', 'In review', 'Approved', 'Rejected', 'Superseded'])
    ],
    starter: { title: 'Supplier terms v3 → v4', older: 'v3', newer: 'v4', additions: 14, deletions: 3, risk: 'High', decision: 'Pending', status: 'In review' },
    related: [{ label: 'Open Files', route: 'cc:files' }],
    card: (item) => {
      const net = Number(item.additions || 0) - Number(item.deletions || 0);
      return card(
        `${item.risk || 'Medium'} risk · ${item.status || 'Draft'}`,
        item.title || 'Untitled comparison',
        `${item.older || 'Old version'} → ${item.newer || 'New version'} · ${net >= 0 ? '+' : ''}${net} lines`,
        [item.decision, item.reviewer || item.owner].filter(Boolean).join(' · ') || 'No owner'
      );
    },
    signal: (item) => {
      const status = item.status || 'Draft';
      if (status === 'Approved') return { tone: 'good', icon: 'fa-solid fa-check-double', label: 'Decision recorded and approved' };
      if (['Rejected', 'Superseded'].includes(status)) return null;
      const late = daysSince(item.due);
      if (late !== null && late > 0) return { tone: 'bad', icon: 'fa-solid fa-hourglass-end', label: `Decision ${late} day${late === 1 ? '' : 's'} overdue` };
      if (['High', 'Critical'].includes(item.risk || '')) return { tone: 'warn', icon: 'fa-solid fa-scale-balanced', label: `${item.risk} risk waiting on a decision` };
      if (status === 'In review') return { tone: 'info', icon: 'fa-solid fa-code-compare', label: 'In review, not yet accepted' };
      return null;
    },
    kpis: (rows) => {
      const docs = rows.map((row) => row.data || {});
      return [
        ['Documents', rows.length, 'Comparisons on record'],
        ['Pending', docs.filter((doc) => !['Approved', 'Rejected', 'Superseded'].includes(doc.status || 'Draft')).length, 'No decision recorded'],
        ['High risk', docs.filter((doc) => ['High', 'Critical'].includes(doc.risk)).length, 'Needs an accountable owner'],
        ['Net change', `${docs.reduce((sum, doc) => sum + Number(doc.additions || 0) - Number(doc.deletions || 0), 0)} lines`, 'Added minus removed']
      ];
    },
    guide: guide(
      'A comparison is a decision aid, not a diff dump. Summarise only changes that alter obligations, money, dates or risk, and make the recommended decision explicit for a named approver.',
      ['Identify the authoritative older and newer files before comparing anything.', 'Know who can accept the change and what deadline the decision serves.'],
      [
        ['Anchor both versions', 'Record version labels or dates exactly. If either file is still being edited, stop and get a fixed copy first.'],
        ['Write changes in business language', 'For each material change: what the old version said, what the new version says, and what it means for the team. Skip cosmetic edits.'],
        ['Recommend a decision', 'Choose accept, keep, merge or escalate. High and critical risk should always escalate to a named owner.'],
        ['Close the loop', 'After approval, point to the executed version and mark older comparisons superseded.']
      ],
      [['Risk', 'Critical means legal, financial or safety exposure that cannot be accepted without an accountable owner.'], ['Decision', 'Merge changes is for a negotiated outcome, not “we will decide later.”'], ['Changes', 'Include page or clause references so a reviewer can verify each line.'], ['Reviewer', 'The person who accepts or rejects each change, separate from the document owner.'], ['Lines added / removed', 'Rough counts so the card shows the size of the change without opening the file.']],
      'Run comparisons whenever a counterparty returns a redline. Review pending decisions weekly until signed.',
      ['Never rely on a visual diff alone for contracts or policies.', 'Keep the source files immutable and name the comparison after the decision, not the tool.', 'If a version is unsigned, label it draft everywhere.']
    )
  },

  'cc:media-library': {
    app: 'cc:media-library',
    collection: 'assets',
    title: 'Media library',
    subtitle: 'Approved images, video, brand assets and design files with usage context.',
    icon: 'fa-regular fa-images',
    noun: 'asset',
    accent: 'media',
    category: 'Files',
    description: 'Images, video, brand assets and design files with tags and previews.',
    fields: [
      text('asset', 'Asset', 'Homepage hero — spring campaign', true),
      select('type', 'Type', ['Image', 'Video', 'Brand asset', 'Design file', 'Audio', 'Document']),
      text('campaign', 'Campaign or project'),
      text('tags', 'Tags', 'campaign, hero, product'),
      text('alt', 'Alt text', 'Short description for screen readers'),
      number('renditions', 'Renditions', 0),
      select('rights', 'Rights', ['Owned', 'Licensed', 'Partner supplied', 'Expired', 'Unknown']),
      date('licenceEnds', 'Licence ends'),
      contact('owner', 'Owner'),
      text('link', 'Preview or source link'),
      select('status', 'Status', ['Approved', 'In review', 'Restricted', 'Expired', 'Archived']),
      area('notes', 'Usage notes', 'Where it may appear, credits and restrictions')
    ],
    starter: { asset: 'Homepage hero — spring campaign', type: 'Image', campaign: 'Spring launch', rights: 'Owned', status: 'In review' },
    related: [{ label: 'Open Media', route: 'cc:media' }, { label: 'Open Files', route: 'cc:files' }],
    card: (item) => card(`${item.type || 'Image'} · ${item.status || 'Approved'}`, item.asset || 'Untitled asset', item.campaign || 'No campaign', [item.rights, item.renditions && `${item.renditions} renditions`, item.owner].filter(Boolean).join(' · ') || 'No rights recorded'),
    signal: (item) => {
      const ends = item.licenceEnds ? Date.parse(`${item.licenceEnds}T00:00:00`) : NaN;
      const left = Number.isFinite(ends) ? Math.ceil((ends - Date.now()) / 86400000) : null;
      if (item.rights === 'Expired' || item.status === 'Expired' || (left !== null && left < 0))
        return { tone: 'bad', icon: 'fa-solid fa-ban', label: 'Licence expired, do not publish' };
      if (left !== null && left <= 30) return { tone: 'warn', icon: 'fa-solid fa-hourglass-half', label: `Licence ends in ${left} day${left === 1 ? '' : 's'}` };
      if (item.rights === 'Unknown') return { tone: 'warn', icon: 'fa-solid fa-circle-question', label: 'Rights unknown, treat as unusable' };
      if (item.status === 'Restricted') return { tone: 'warn', icon: 'fa-solid fa-lock', label: 'Restricted until the rights issue is resolved' };
      if (!item.alt) return { tone: 'info', icon: 'fa-solid fa-universal-access', label: 'No alt text yet' };
      return null;
    },
    kpis: (rows) => {
      const assets = rows.map((row) => row.data || {});
      return [
        ['Assets', rows.length, 'Catalogue entries'],
        ['Approved', assets.filter((asset) => (asset.status || 'Approved') === 'Approved').length, 'Cleared for use'],
        ['Rights gaps', assets.filter((asset) => ['Unknown', 'Expired'].includes(asset.rights) || asset.status === 'Expired').length, 'Unknown or expired'],
        ['Renditions', assets.reduce((sum, asset) => sum + Number(asset.renditions || 0), 0), 'Format and size variants']
      ];
    },
    guide: guide(
      'The media library is a rights-aware catalogue. A beautiful asset without a clear owner and usage note is a future takedown, so capture provenance before the campaign starts.',
      ['Confirm the licence or ownership record and where the original file lives.', 'Agree which channel or team may use the asset.'],
      [
        ['Register the source asset', 'Link to the canonical file rather than uploading a compressed copy. The preview can be small; the source must be findable.'],
        ['Record rights and restrictions', 'Never leave Rights as Unknown for public material. Expired assets should be restricted immediately, not deleted while campaigns still reference them.'],
        ['Tag for retrieval', 'Use campaign, product and channel tags a colleague would actually search for. Keep the tag vocabulary short and consistent.'],
        ['Retire with context', 'Archive with a note explaining replacement asset or expiry. Preserve attribution where the licence requires it.']
      ],
      [['Rights', 'Owned means the organisation created it or holds full rights; Licensed needs a licence reference in Usage notes.'], ['Status', 'Restricted means do not publish until the rights or approval issue is resolved.'], ['Tags', 'Free text, but reuse existing terms instead of inventing synonyms.'], ['Alt text', 'A short description for screen readers; required before public use.'], ['Licence ends', 'The date the rights expire, separate from the asset status.'], ['Renditions', 'How many sized or format variants exist for this asset.']],
      'Review in-flight campaign assets weekly and run a rights audit each quarter, especially for partner-supplied imagery.',
      ['Do not store the only copy of a brand asset in this register.', 'Check model and property releases before paid or public use.', 'When an asset expires, replace references before revoking access.']
    )
  },

  'cc:secure-sharing': {
    app: 'cc:secure-sharing',
    collection: 'links',
    title: 'Secure sharing',
    subtitle: 'Share links with a purpose, an audience and an expiry date.',
    icon: 'fa-solid fa-link',
    noun: 'share link',
    accent: 'files',
    category: 'Files',
    description: 'Share links with access controls, expiration and download settings.',
    fields: [
      text('title', 'What is shared', 'Signed MSA for Acme', true),
      text('resource', 'File or folder', '/Legal/Acme/MSA-signed.pdf'),
      contact('audience', 'Audience'),
      select('access', 'Access', ['View only', 'Comment', 'Download', 'Upload', 'Edit']),
      date('expires', 'Expires'),
      select('protected', 'Protection', ['Password protected', 'Workspace sign-in', 'Anyone with link']),
      contact('owner', 'Owner'),
      select('status', 'Status', ['Active', 'Expired', 'Revoked', 'Needs review']),
      area('note', 'Why this access exists', 'Deal stage, legal basis and follow-up')
    ],
    starter: { title: 'Signed MSA for Acme', resource: '/Legal/Acme/MSA-signed.pdf', access: 'View only', protected: 'Workspace sign-in', status: 'Active' },
    related: [{ label: 'Open Files', route: 'cc:files' }],
    card: (item) => card(`${item.access || 'View only'} · ${item.status || 'Active'}`, item.title || 'Untitled share', item.resource || 'No resource recorded', [item.audience, item.expires && `Expires ${item.expires}`].filter(Boolean).join(' · ') || 'No audience'),
    guide: guide(
      'Create a share link only when the audience, permission and lifetime are known. The register makes forgotten external access visible before it becomes a security finding.',
      ['Confirm the recipient is entitled to the material and the file is the approved version.', 'Choose the least permission that still lets them do the job.'],
      [
        ['Write the purpose first', 'A link called “for Acme legal review” is auditable; “share” is not. Put the deal or project context in the title.'],
        ['Set the narrowest access', 'View only by default. Download and Upload are separate risks. Use workspace sign-in for anything internal or sensitive.'],
        ['Put an expiry on external access', 'Every customer or vendor link needs a date. If the work is ongoing, extend deliberately rather than leaving a permanent link.'],
        ['Revoke at the end', 'When the deal closes or the review finishes, revoke the link and record it. Never reuse an old link for a new audience.']
      ],
      [['Protection', 'Anyone with link is only appropriate for public or low-risk material.'], ['Expires', 'A date is required for external sharing. Review links that expire within seven days.'], ['Status', 'Needs review means access and audience no longer obviously match.']],
      'Review active links weekly. Run a monthly external-access review with the owner and revoke anything without a live purpose.',
      ['Never put a password in the link note or send it in the same channel.', 'Prefer workspace sign-in over shared passwords.', 'Revoke first, investigate second, if a link is suspected to be exposed.']
    )
  },

  'cc:templates-library': {
    app: 'cc:templates-library',
    collection: 'templates',
    title: 'Templates library',
    subtitle: 'The approved starting points for proposals, briefs, decks and spreadsheets.',
    icon: 'fa-regular fa-copy',
    noun: 'template',
    accent: 'files',
    category: 'Files',
    description: 'Approved proposals, briefs, spreadsheets, presentations and project documents.',
    fields: [
      text('template', 'Template', 'Enterprise proposal — standard', true),
      select('category', 'Category', ['Proposal', 'Brief', 'Spreadsheet', 'Presentation', 'Project document', 'Policy', 'Report']),
      select('format', 'Format', ['Document', 'Spreadsheet', 'Presentation', 'PDF', 'Form']),
      contact('owner', 'Owner'),
      text('version', 'Version', 'v2.1'),
      contact('approvedBy', 'Approved by'),
      text('link', 'Template file'),
      number('uses', 'Times used', 0),
      date('review', 'Next review'),
      select('status', 'Status', ['Approved', 'Draft', 'Needs update', 'Retired']),
      area('description', 'When to use it', 'Audience, required sections and things to remove before sending')
    ],
    starter: { template: 'Enterprise proposal — standard', category: 'Proposal', format: 'Document', version: 'v1.0', status: 'Draft' },
    related: [{ label: 'Open Files', route: 'cc:files' }, { label: 'Open Templates', route: 'cc:templates' }],
    card: (item) => card(`${item.category || 'Document'} · ${item.status || 'Approved'}`, item.template || 'Untitled template', item.description || 'No usage note', [item.version, item.owner, item.uses && `${item.uses} uses`].filter(Boolean).join(' · ') || 'No owner'),
    signal: (item) => {
      const status = item.status || 'Approved';
      if (status === 'Needs update') return { tone: 'bad', icon: 'fa-solid fa-rotate', label: 'Stale template still in the library' };
      if (status === 'Retired') return null;
      const overdue = daysSince(item.review);
      if (overdue !== null && overdue > 0) return { tone: 'warn', icon: 'fa-regular fa-calendar-xmark', label: `Review ${overdue} day${overdue === 1 ? '' : 's'} overdue` };
      if (status === 'Draft') return { tone: 'info', icon: 'fa-regular fa-file-lines', label: 'Draft, not approved for external use' };
      if (!item.approvedBy) return { tone: 'warn', icon: 'fa-solid fa-user-check', label: 'Approved without a named approver' };
      return { tone: 'good', icon: 'fa-solid fa-certificate', label: `Approved${item.version ? ` at ${item.version}` : ''}` };
    },
    kpis: (rows) => {
      const templates = rows.map((row) => row.data || {});
      return [
        ['Templates', rows.length, 'Controlled starting points'],
        ['Approved', templates.filter((template) => (template.status || 'Approved') === 'Approved').length, 'Safe to use externally'],
        ['Need update', templates.filter((template) => template.status === 'Needs update' || (daysSince(template.review) ?? 0) > 0).length, 'Past the review date'],
        ['Uses', templates.reduce((sum, template) => sum + Number(template.uses || 0), 0), 'Documents created from them']
      ];
    },
    guide: guide(
      'A template library prevents drift: one approved structure, one owner, one review date. It is not a folder of every document anyone ever reused.',
      ['Decide which documents are repeated often enough to deserve a controlled template.', 'Name an owner who can approve changes and retire old versions.'],
      [
        ['Describe the job of the template', 'Write when to use it and when not to. Include sections that must be removed for a specific audience.'],
        ['Version and approve explicitly', 'Only Approved templates should be used externally. A draft can be shared for feedback but must be labelled.'],
        ['Keep one canonical file', 'Link to the source template; do not duplicate it into every project. Projects should copy from it, not edit it in place.'],
        ['Review on a schedule', 'Check pricing language, legal clauses, branding and broken links. Retire rather than overwrite when the structure changes significantly.']
      ],
      [['Status', 'Needs update means the template is known to be stale but still visible so people do not use an older copy elsewhere.'], ['Approved by', 'The accountable person or team, not the last editor.'], ['Review', 'A future date, not the date it was last opened.'], ['Times used', 'A count from generated documents; a template nobody uses can be retired.']],
      'Review customer-facing templates quarterly and after any pricing, legal or brand change. Retire old versions the same day a replacement is approved.',
      ['Never leave placeholders such as [CLIENT] in an external send.', 'Keep legal clauses owned by the legal team, not copied ad hoc.', 'Record the template version in the generated document when traceability matters.']
    )
  },

  'cc:backup-restore': {
    app: 'cc:backup-restore',
    collection: 'backups',
    title: 'Backup and restore',
    subtitle: 'Know what is protected, what is stale and when recovery was last proven.',
    icon: 'fa-solid fa-clock-rotate-left',
    noun: 'backup record',
    accent: 'files',
    category: 'Files',
    description: 'Recover earlier versions or restore accidentally removed files.',
    fields: [
      text('item', 'What is protected', 'Finance shared drive', true),
      text('location', 'Backup location', 'NAS / cloud bucket / snapshot'),
      text('version', 'Latest version', 'Nightly 02:00'),
      number('size', 'Size (GB)', 0),
      date('backedUp', 'Last backup'),
      date('restored', 'Last restore test'),
      contact('owner', 'Owner'),
      select('status', 'Status', ['Protected', 'Stale', 'Failed', 'Untested', 'At risk']),
      area('notes', 'Recovery notes', 'How to restore, retention and verification steps')
    ],
    starter: { item: 'Finance shared drive', location: 'NAS nightly snapshot', version: 'Nightly 02:00', status: 'Untested' },
    related: [{ label: 'Open Files', route: 'cc:files' }],
    card: (item) => card(`${item.status || 'Protected'}`, item.item || 'Untitled backup', item.location || 'No location recorded', [item.backedUp && `Backed up ${item.backedUp}`, item.restored && `Tested ${item.restored}`].filter(Boolean).join(' · ') || 'No dates recorded'),
    guide: guide(
      'A backup is only real when a restore has been tested. This register exists to expose untested, stale and failed protection before an incident, not to celebrate a green backup job.',
      ['List the material that would hurt to lose, not every file share.', 'Know where the backup lives and who can perform a restore.'],
      [
        ['Define the recovery target', 'Record the location and cadence. For important data, state the acceptable loss window in the notes.'],
        ['Test a restore', 'Restore a sample to a separate location and verify it opens. Record the date; Untested is a warning, not a neutral state.'],
        ['Watch for staleness', 'A nightly job that has not completed for three days is At risk. Failed backups need an owner and a follow-up date.'],
        ['Document the recovery path', 'Write the commands or console steps in Recovery notes so someone else can act during an incident.']
      ],
      [['Status', 'Stale means the last successful backup is outside the expected window; Failed means the job errored.'], ['Restored', 'The last proven restore test, not the last time someone looked at the backup console.'], ['Owner', 'The person accountable for fixing failures, not necessarily the person who runs the job.']],
      'Check job status daily, review the register weekly and perform a restore test monthly for critical data.',
      ['Never test a restore over the production copy.', 'Keep at least one backup offline or immutable against ransomware.', 'Record recovery time as well as success; a slow restore can still fail the business.']
    )
  },

  'cc:file-activity': {
    app: 'cc:file-activity',
    collection: 'activity',
    title: 'File activity feed',
    subtitle: 'A human-readable trail of uploads, edits, shares and approvals.',
    icon: 'fa-solid fa-wave-square',
    noun: 'activity entry',
    accent: 'files',
    category: 'Files',
    description: 'See who uploaded, edited, shared or approved a file.',
    fields: [
      text('file', 'File or folder', 'MSA-signed.pdf', true),
      select('event', 'Event', ['Uploaded', 'Edited', 'Shared', 'Approved', 'Downloaded', 'Moved', 'Deleted', 'Restored']),
      contact('actor', 'Who'),
      text('project', 'Project or space'),
      date('when', 'When'),
      area('detail', 'What changed', 'Version, audience, approval or reason'),
      select('severity', 'Severity', ['Routine', 'Notable', 'Suspicious']),
      text('case', 'Case reference', 'SEC-2026-014'),
      select('status', 'Status', ['Logged', 'Needs review', 'Resolved']),
      area('followUp', 'Follow-up', 'Who should act and by when')
    ],
    starter: { file: 'MSA-signed.pdf', event: 'Shared', actor: 'Legal', project: 'Acme renewal', severity: 'Notable', status: 'Logged' },
    related: [{ label: 'Open Files', route: 'cc:files' }],
    card: (item) => card(`${item.event || 'Edited'} · ${item.status || 'Logged'}`, item.file || 'Untitled activity', item.detail || 'No detail recorded', [item.actor, item.severity, item.case].filter(Boolean).join(' · ') || 'No actor'),
    signal: (item) => {
      const status = item.status || 'Logged';
      if (item.severity === 'Suspicious' && status !== 'Resolved') return { tone: 'bad', icon: 'fa-solid fa-user-shield', label: 'Suspicious activity not yet reviewed' };
      if (status === 'Needs review') return { tone: 'warn', icon: 'fa-solid fa-flag', label: `${item.event || 'Activity'} flagged for review` };
      if (['Deleted', 'Shared'].includes(item.event || '') && !item.case)
        return { tone: 'info', icon: 'fa-solid fa-folder-open', label: `${item.event} event without a case reference` };
      if (status === 'Resolved') return { tone: 'good', icon: 'fa-solid fa-circle-check', label: 'Investigation closed' };
      return null;
    },
    kpis: (rows) => {
      const events = rows.map((row) => row.data || {});
      return [
        ['Events', rows.length, 'On the trail'],
        ['Needs review', events.filter((event) => (event.status || 'Logged') === 'Needs review').length, 'Waiting on a person'],
        ['Suspicious', events.filter((event) => event.severity === 'Suspicious').length, 'Flagged as a risk'],
        ['External shares', events.filter((event) => event.event === 'Shared').length, 'Access left the workspace']
      ];
    },
    guide: guide(
      'Use the feed for events that need a human trail: external shares, approvals, deletions and restores. It is not a replacement for the file system audit log.',
      ['Decide which events are material enough to record.', 'Agree who reviews suspicious or unexpected activity.'],
      [
        ['Record the event, not the whole history', 'One card per material event. Put the version or audience change in What changed.'],
        ['Attribute the actor', 'Use the person or service account responsible. “System” is acceptable only when no human owns the action.'],
        ['Flag exceptions', 'Unexpected external shares, deletions or approvals should be Needs review with a follow-up owner.'],
        ['Close the loop', 'Resolve after the file state has been checked. Note the outcome so the next reviewer is not repeating the investigation.']
      ],
      [['Event', 'Choose the closest action. Use What changed to capture nuance.'], ['Status', 'Needs review is for access or integrity questions, not routine edits.'], ['Follow-up', 'A concrete action and owner; “monitor” is not a follow-up.'], ['Severity', 'Routine for normal work, Notable for access changes, Suspicious for anything to investigate.'], ['Case reference', 'The investigation this event belongs to, so the trail can be exported together.']],
      'Review the feed daily for external shares and deletions. Audit the last 30 days before a customer or security review.',
      ['Do not paste sensitive file contents into the detail field.', 'Record who approved, not only that approval happened.', 'If an event is suspicious, revoke access before documenting the full investigation.']
    )
  }
};
