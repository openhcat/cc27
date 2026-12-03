import { api, esc, icon, openModal, toast } from '../core.js';

export default function mount(root, ctx) {
  let config = null;
  let messages = [];
  let streaming = false;
  let useContext = localStorage.getItem('cc:assistantContext') !== 'off';
  let contextText = '';

  const defaultPrompts = [
    { name: 'Plan my week', text: 'Look at my calendar and open tasks, then propose a realistic plan for this week with time blocks.' },
    { name: 'Summarise files', text: 'Summarise the most recently changed files in my workspace and call out anything that looks unfinished.' },
    { name: 'Project brief', text: 'Write a one-page project brief with goals, audience, milestones and open questions.' },
    { name: 'Explain code', text: 'Explain what this code does, then list concrete risks and a simpler alternative.\n\n```\n\n```' }
  ];
  const readPrompts = () => {
    try {
      const saved = JSON.parse(localStorage.getItem('cc:assistantPrompts') || '[]');
      return [...defaultPrompts, ...(Array.isArray(saved) ? saved : [])];
    } catch {
      return defaultPrompts;
    }
  };

  root.innerHTML = `<div class="page">
    <header class="page-head">
      <div>
        <h1 class="page-title">Assistant <span class="badge warn">BETA</span> <span class="badge ai-glow" id="ai-state">Checking…</span></h1>
        <p class="page-sub">An assistant that lives inside your cloud. Bring your own key.</p>
      </div>
      <div class="page-actions">
        <button class="btn quiet sm" id="ai-capabilities">${icon('fa-solid fa-wand-magic-sparkles')} Capabilities</button>
        <button class="btn quiet sm" id="ai-context">${icon('fa-solid fa-layer-group')} Context</button>
        <button class="btn quiet sm" id="ai-prompts">${icon('fa-regular fa-bookmark')} Prompts</button>
        <button class="btn quiet sm" id="ai-settings">${icon('fa-solid fa-sliders')} Settings</button>
        <button class="btn ghost sm" id="ai-clear">${icon('fa-solid fa-broom')} Clear</button>
      </div>
    </header>

    <div class="assistant-shell">
      <div class="assistant-log" id="ai-log"></div>
      <form class="ai-compose" id="ai-form">
        <textarea id="ai-input" rows="1" placeholder="Ask anything. Shift+Enter for a new line." aria-label="Message the assistant"></textarea>
        <button class="btn primary" type="submit" id="ai-send">${icon('fa-solid fa-arrow-up')} Send</button>
      </form>
      <p class="hint" style="text-align:center">Requests go from this server directly to the provider you configure. CoolCloud stores no transcripts.</p>
    </div>
  </div>`;

  const log = root.querySelector('#ai-log');
  const input = root.querySelector('#ai-input');
  const form = root.querySelector('#ai-form');
  const sendBtn = root.querySelector('#ai-send');
  const contextBtn = root.querySelector('#ai-context');
  const stateBadge = root.querySelector('#ai-state');

  function paintStatus() {
    if (!stateBadge) return;
    const ready = Boolean(config?.configured);
    stateBadge.textContent = ready ? 'AI enabled' : 'Provider needed';
    stateBadge.className = `badge ${ready ? 'ok' : ''}`;
    stateBadge.title = ready
      ? `Connected to ${config?.model || 'your provider'}`
      : 'Add an OpenAI-compatible provider in Settings';
  }

  function paintContext() {
    contextBtn.classList.toggle('active', useContext);
    contextBtn.setAttribute('aria-pressed', String(useContext));
    contextBtn.title = useContext ? 'Workspace context is included' : 'Workspace context is off';
  }
  paintContext();

  async function loadContext() {
    if (!useContext) return '';
    try {
      const data = await api('/api/assistant/context');
      const lines = ['Recent files:'];
      lines.push(...(data.recentFiles || []).slice(0, 20).map((file) => `- ${file.path} (${Math.max(1, Math.round(file.size / 1024))} KB)`));
      lines.push('', 'Open tasks:');
      lines.push(...(data.tasks || []).slice(0, 15).map((task) => `- ${task.title}${task.due ? ` (due ${task.due})` : ''}${task.list ? ` [${task.list}]` : ''}`));
      lines.push('', 'Upcoming events:');
      lines.push(...(data.events || []).slice(0, 15).map((event) => `- ${event.title} at ${event.start_at}`));
      contextText = lines.join('\n');
      return contextText;
    } catch {
      return '';
    }
  }

  function renderLog() {
    if (!messages.length) {
      const suggestions = [
        ...readPrompts().slice(0, 4).map((prompt) => prompt.text)
      ];
      log.innerHTML = `<div class="empty" style="padding:40px 12px">
        ${icon('fa-solid fa-wand-magic-sparkles', 'font-size:22px')}
        <p>Bring your own provider key, then ask away.</p>
        <div class="row wrap" style="justify-content:center;gap:6px;margin-top:8px">
          ${suggestions.map((text) => `<button class="btn quiet sm" data-suggest="${esc(text)}">${esc(text)}</button>`).join('')}
        </div>
      </div>`;
      log.querySelectorAll('[data-suggest]').forEach((node) => {
        node.addEventListener('click', () => {
          input.value = node.dataset.suggest;
          form.requestSubmit();
        });
      });
      return;
    }
    log.innerHTML = messages
      .map(
        (message) => `<div class="ai-msg ${message.role === 'user' ? 'me' : ''}">
          <span class="ai-role">${message.role === 'user' ? 'You' : 'Assistant'}</span>
          <div class="ai-text">${esc(message.content) || '<span class="dim">…</span>'}</div>
        </div>`
      )
      .join('');
    log.scrollTop = log.scrollHeight;
  }

  async function loadConfig() {
    try {
      config = await api('/api/assistant');
    } catch {
      config = { configured: false };
    }
    paintStatus();
    if (!config.configured) showSetup();
  }

  const CAPABILITIES = [
    {
      group: 'Find and understand',
      items: [
        ['Ask this workspace', 'Answer this question using only workspace material I am allowed to see, and cite the document, task or message for each claim: '],
        ['Thread catch-up', 'Summarise the last 24 hours of project discussion into decisions, open questions and next steps, with links to the source items.'],
        ['Change summaries', 'Explain what changed in this project since last Monday: completed work, moved dates, new blockers and edited documents.'],
        ['Cross-project search', 'Find related work, prior decisions and reusable templates across teams for: '],
        ['Knowledge freshness', 'List documents whose review date has passed or that look older than newer related work, and say what needs re-checking.'],
        ['Terminology helper', 'Explain the internal acronyms and product terms in this message, and point to the glossary entries that define them: '],
        ['Document Q&A', 'Answer questions about the document I name, quote the relevant passages, and say when the document does not contain the answer.']
      ]
    },
    {
      group: 'Plan and analyse',
      items: [
        ['Project health brief', 'Write a health brief from current project data: progress, overdue work, blockers, upcoming milestones and the three decisions that need attention.'],
        ['Capacity insights', 'Highlight likely overallocation from open tasks and assignments. Suggest reviews rather than moving anyone’s work.'],
        ['Scenario planner', 'Compare these two draft timelines or staffing assumptions, then show which milestones move and by how much: '],
        ['Goal alignment', 'Suggest which goals this task or project supports, with a one-line reason for each. I will choose; do not change anything.'],
        ['Dashboard builder', 'Turn this question into a draft dashboard definition, listing the filters, groupings and chart types it would use: '],
        ['Retrospective assistant', 'Organise this team feedback into themes, tension points and proposed discussion questions: '],
        ['Project-risk assistant', 'Flag overdue work, blockers and capacity conflicts for this project, and explain the evidence behind every flag.']
      ]
    },
    {
      group: 'Create and communicate',
      items: [
        ['Brief-to-assets', 'Turn this brief into drafts for a kickoff agenda, a task checklist, an announcement and a status update: '],
        ['Audience-aware rewrite', 'Rewrite this for the audience I name (executive update, customer summary or internal handoff), keeping the facts unchanged: '],
        ['Template generator', 'Create a reusable project, meeting, onboarding or campaign template from this example: '],
        ['Writing assistant', 'Draft or tighten a brief, announcement, proposal or documentation page for this: '],
        ['Multilingual summaries', 'Summarise this in the language I name and keep the original text alongside it: '],
        ['Visual outline', 'Turn this workspace content into a simple diagram, flowchart or presentation outline, described step by step: '],
        ['Status-report generator', 'Draft a status update from recent task activity, blockers and milestones. Mark anything you inferred instead of found.']
      ]
    },
    {
      group: 'Take action',
      items: [
        ['Task capture', 'Find a possible task in this message, then propose the title, owner and due date for my review before creating it: '],
        ['Follow-up tracker', 'Surface unanswered questions, promised follow-ups and action items from this discussion, with an owner and a suggested nudge date: '],
        ['Natural-language commands', 'Find, filter or summarise workspace items as I asked, show exactly what will change, and wait for my confirmation before updating anything: '],
        ['Project setup', 'Create a draft project structure from this brief or previous project, including milestones, owners, risks and a task list: '],
        ['Workflow builder', 'Describe this repetitive process as an editable automation with a trigger, conditions and actions: '],
        ['Form-to-workflow', 'Turn this plain-language process into a draft intake form plus the automation it should trigger: '],
        ['Smart routing', 'Recommend the right team or queue for this request and show the reason in one line: '],
        ['AI app builder', 'Draft a simple internal tool or form from this description, with fields, views and a review step before publishing: ']
      ]
    },
    {
      group: 'Reliability and admin',
      items: [
        ['Duplicate detection', 'Check whether this new request may already exist, show the closest matches and explain the overlap: '],
        ['Missing information', 'List the fields this request needs before it can be assigned, and phrase each as a question to the requester: '],
        ['Data cleanup', 'Suggest duplicate labels to merge and incomplete records to fill, without changing anything yet.'],
        ['Permission-aware answers', 'Answer using only records this user may access. If access is unclear, say so instead of guessing.'],
        ['Sources and confidence', 'For the last answer, list the sources, mark weak support, and say clearly where the evidence is not firm.'],
        ['Admin controls', 'Explain which AI capabilities use which workspace data, and propose a safe default enablement policy for review.']
      ]
    },
    {
      group: 'Everyday work',
      items: [
        ['My Day', 'Build a realistic My Day plan from my tasks, meetings, reminders and priorities, with a short reason for the order.'],
        ['Inbox triage', 'Group my mentions, approvals and assigned items by urgency, and draft the two replies I should send first.'],
        ['Notes to tasks', 'Turn these notes into proposed tasks with owners, due dates and links back to the note: '],
        ['Meeting agenda', 'Build an agenda from open tasks and these topics, allocating time and naming the decision each item needs: '],
        ['Decision log', 'Extract decisions, owners and rationale from these meeting notes, then propose which projects to link them to: '],
        ['Focus plan', 'Block time for this task, suggest notifications to quiet, and name the next priority when the block ends: ']
      ]
    },
    {
      group: 'Developer delivery',
      items: [
        ['Issue-to-plan', 'Turn this bug report or feature request into a draft task breakdown with acceptance criteria. Link every proposed task to the source issue and wait for approval before creating anything: '],
        ['Pull request summary', 'Write a concise description of this code change, list the risk areas, and suggest related tickets or documentation. Cite the files you used: '],
        ['Review companion', 'Summarise this review feedback, separate resolved comments from open threads, and list the questions that still need an answer. Do not post anything: '],
        ['Test-plan generator', 'Suggest test scenarios from these requirements or changed behaviour, grouped by risk. Mark assumptions and leave the plan for a developer to approve: '],
        ['Release-note drafts', 'Group these completed changes into an internal and a customer-friendly release note. Quote the source tickets and wait for review before publishing: '],
        ['Incident timeline', 'Organise these incident updates into a timeline, impact summary, current status and follow-up actions. Link each update to its source: ']
      ]
    },
    {
      group: 'Developer knowledge',
      items: [
        ['Codebase Q&A', 'Answer this question using connected repositories and internal docs. Link the source files or pages for every claim, and say when the code does not settle it: '],
        ['Documentation assistant', 'Draft a setup guide, API explanation or changelog entry from the context I provide. Mark gaps that need an engineer to confirm: '],
        ['Dependency update explainer', 'Summarise what this dependency update changes, identify affected code, and suggest review and testing steps with links to the release notes: '],
        ['Log explainer', 'Translate this error report into a plain-language summary, propose likely causes, and point to relevant runbooks or owners. Do not change any service: ']
      ]
    },
    {
      group: 'Files and documents',
      items: [
        ['Semantic file search', 'Find the file that best matches this description, not just its name, and link the best candidates with the evidence: '],
        ['Document answer', 'Summarise this document or answer questions about it, linking the relevant sections and marking anything outside the document: '],
        ['File suggestions', 'Suggest tags, a folder location and related projects for this file. Show the reasons and wait for confirmation before moving or tagging it: '],
        ['Contract comparison', 'Compare these two contracts or policy versions and summarise substantive changes for human review. Link each change to its clause: '],
        ['Field extraction', 'Extract dates, totals and named fields from this invoice or form. Show each value with its source location and leave it for the user to confirm: '],
        ['Duplicate finder', 'Find likely duplicate files, explain why they match and show which version appears newest. Do not delete anything: '],
        ['Document to checklist', 'Turn this document into a draft checklist, task list or project brief, linking each item back to the section it came from: ']
      ]
    },
    {
      group: 'Customer care',
      items: [
        ['Help-center answer', 'Answer this customer question only from approved help-center content, link the source article, and hand off when the answer is not covered: '],
        ['Request organizer', 'Help the customer describe this issue clearly, ask for the missing information, and draft the request for staff review before submitting: '],
        ['Conversation summary', 'Summarise this support thread, show the current status and next steps, and keep internal notes separate from anything customer-visible: '],
        ['Meeting follow-ups', 'Turn these shared meeting notes into proposed decisions and action items for staff review. Do not send them to the customer yet: '],
        ['Feedback themes', 'Group this customer feedback into recurring themes, show supporting quotes with links, and suggest which internal plans they may affect: '],
        ['Personalized help', 'Recommend relevant guides based on the page or workflow this customer is using, with a one-line reason and a link to each article: ']
      ]
    }
  ];

  function showCapabilities() {
    openModal({
      title: 'AI capabilities',
      sub: 'Describe the outcome; the assistant drafts a proposal, links its sources and asks before anything changes.',
      wide: true,
      body: `<div class="ai-cap-grid">${CAPABILITIES.map(
        (section) => `<section class="ai-cap-group"><h3>${esc(section.group)}</h3><div class="ai-cap-list">${section.items
          .map(
            ([name, prompt], index) =>
              `<button class="ai-cap" data-cap="${esc(prompt)}"><b>${esc(name)}</b><span>${esc(prompt.length > 96 ? `${prompt.slice(0, 93)}…` : prompt)}</span></button>`
          )
          .join('')}</div></section>`
      ).join('')}</div>`,
      actions: [{ label: 'Close', kind: 'ghost' }],
      onMount: (dialog) => {
        dialog.querySelectorAll('[data-cap]').forEach((button) => {
          button.addEventListener('click', () => {
            dialog.closest('.modal-backdrop')?.remove();
            input.value = button.dataset.cap;
            input.focus();
            input.setSelectionRange(input.value.length, input.value.length);
            input.style.height = 'auto';
            input.style.height = `${Math.min(180, input.scrollHeight)}px`;
            if (!config?.configured) toast('Add a provider in Settings to run this', 'info');
          });
        });
      }
    });
  }

  root.querySelector('#ai-capabilities').addEventListener('click', showCapabilities);

  function showSetup() {
    log.innerHTML = `<div class="widget" style="margin:auto;max-width:520px">
      <h2 style="font-size:17px">Connect a provider</h2>
      <p class="small muted">The Assistant uses an OpenAI-compatible chat endpoint with your own key. Keys are stored server-side and never sent to the browser.</p>
      <form id="ai-setup" class="stack-3">
        <div class="field"><label class="label">Base URL</label><input class="input" name="baseUrl" placeholder="https://api.openai.com/v1" value="${esc(
          config?.baseUrl || ''
        )}" /></div>
        <div class="field"><label class="label">Model</label><input class="input" name="model" placeholder="gpt-4o-mini" value="${esc(
          config?.model || ''
        )}" /></div>
        <div class="field"><label class="label">API key</label><input class="input" type="password" name="apiKey" placeholder="${config?.hasKey ? 'Saved — leave blank to keep' : 'sk-…'}" autocomplete="off" /></div>
        <button class="btn primary" type="submit">Save provider</button>
      </form>
      <p class="hint">Also works with local gateways: Ollama, LM Studio, vLLM and anything else that speaks the same API.</p>
    </div>`;
    log.querySelector('#ai-setup').addEventListener('submit', async (event) => {
      event.preventDefault();
      const data = new FormData(event.target);
      try {
        await api('/api/assistant', {
          method: 'PUT',
          body: { baseUrl: data.get('baseUrl'), model: data.get('model'), apiKey: data.get('apiKey') }
        });
        toast('Assistant connected');
        config = await api('/api/assistant');
        paintStatus();
        renderLog();
      } catch (err) {
        toast(err.message, 'error');
      }
    });
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (streaming) return;
    const text = input.value.trim();
    if (!text) return;
    if (!config?.configured) {
      showSetup();
      return;
    }
    input.value = '';
    input.style.height = 'auto';
    messages.push({ role: 'user', content: text });
    messages.push({ role: 'assistant', content: '' });
    renderLog();
    streaming = true;
    sendBtn.disabled = true;

    try {
      const response = await fetch('/api/assistant/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: messages.filter((message) => message.content).slice(0, -1),
          model: config.model,
          context: useContext ? await loadContext() : ''
        })
      });
      if (!response.ok) {
        const payload = await response.json().catch(() => ({}));
        throw new Error(payload.error || `Provider error (${response.status})`);
      }
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';
        for (const line of lines) {
          if (!line.startsWith('data:')) continue;
          const payload = line.slice(5).trim();
          if (!payload || payload === '[DONE]') continue;
          try {
            const json = JSON.parse(payload);
            if (json.error) throw new Error(json.error);
            const delta = json.choices?.[0]?.delta?.content || '';
            if (delta) {
              messages[messages.length - 1].content += delta;
              const bubbles = log.querySelectorAll('.ai-text');
              const bubble = bubbles[bubbles.length - 1];
              if (bubble) {
                bubble.textContent = messages[messages.length - 1].content;
                log.scrollTop = log.scrollHeight;
              }
            }
          } catch (err) {
            if (err.message && !err.message.includes('JSON')) throw err;
          }
        }
      }
      if (!messages[messages.length - 1].content) messages[messages.length - 1].content = '(no response)';
    } catch (err) {
      messages[messages.length - 1].content = `Error: ${err.message}`;
      toast(err.message, 'error');
    } finally {
      streaming = false;
      sendBtn.disabled = false;
      renderLog();
    }
  });

  input.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      form.requestSubmit();
    }
  });
  input.addEventListener('input', () => {
    input.style.height = 'auto';
    input.style.height = `${Math.min(160, input.scrollHeight)}px`;
  });

  root.querySelector('#ai-settings').addEventListener('click', () => {
    openModal({
      title: 'Assistant provider',
      body: `<form id="ai-config" class="stack-3">
        <div class="field"><label class="label">Base URL</label><input class="input" name="baseUrl" value="${esc(config?.baseUrl || '')}" /></div>
        <div class="field"><label class="label">Model</label><input class="input" name="model" value="${esc(config?.model || '')}" /></div>
        <div class="field"><label class="label">API key</label><input class="input" type="password" name="apiKey" placeholder="${
          config?.hasKey ? 'Saved — leave blank to keep' : ''
        }" autocomplete="off" /></div>
      </form>`,
      actions: [
        { label: 'Cancel', kind: 'ghost' },
        {
          label: 'Save',
          kind: 'primary',
          onClick: async ({ dialog }) => {
            const data = new FormData(dialog.querySelector('#ai-config'));
            await api('/api/assistant', { method: 'PUT', body: Object.fromEntries(data.entries()) });
            config = await api('/api/assistant');
            paintStatus();
            toast('Assistant settings saved');
            renderLog();
          }
        }
      ]
    });
  });

  root.querySelector('#ai-clear').addEventListener('click', () => {
    messages = [];
    renderLog();
  });

  contextBtn.addEventListener('click', async () => {
    useContext = !useContext;
    localStorage.setItem('cc:assistantContext', useContext ? 'on' : 'off');
    paintContext();
    if (useContext) {
      const text = await loadContext();
      toast(text ? 'Workspace context will be shared with this chat' : 'Context is on, but nothing could be loaded');
    } else {
      contextText = '';
      toast('Workspace context is off');
    }
  });

  root.querySelector('#ai-prompts').addEventListener('click', () => {
    const prompts = readPrompts();
    openModal({
      title: 'Prompt library',
      sub: 'Reusable prompts stay in this browser.',
      body: `<div class="stack-2">${prompts
        .map(
          (prompt, index) => `<div class="version-row"><span class="file-ico">${icon('fa-regular fa-bookmark')}</span>
            <span class="grow" style="min-width:0"><span class="strong small">${esc(prompt.name)}</span>
            <span class="tiny dim" style="display:block">${esc(prompt.text.slice(0, 100))}</span></span>
            <button class="btn quiet sm" data-run-prompt="${index}">Use</button>
            ${index >= defaultPrompts.length ? `<button class="btn ghost icon sm" data-delete-prompt="${index - defaultPrompts.length}" aria-label="Delete">${icon('fa-solid fa-xmark')}</button>` : ''}</div>`
        )
        .join('')}</div>
        <div class="row" style="margin-top:12px;gap:8px"><input class="input grow" id="prompt-name" placeholder="Name" /><button class="btn sm" id="save-prompt">Save current message</button></div>`,
      actions: [{ label: 'Close', kind: 'ghost' }],
      onMount: (dialog) => {
        dialog.querySelectorAll('[data-run-prompt]').forEach((node) => {
          node.addEventListener('click', () => {
            input.value = prompts[Number(node.dataset.runPrompt)].text;
            dialog.closest('.modal-backdrop')?.remove();
            input.focus();
          });
        });
        dialog.querySelectorAll('[data-delete-prompt]').forEach((node) => {
          node.addEventListener('click', () => {
            const saved = JSON.parse(localStorage.getItem('cc:assistantPrompts') || '[]');
            saved.splice(Number(node.dataset.deletePrompt), 1);
            localStorage.setItem('cc:assistantPrompts', JSON.stringify(saved));
            dialog.closest('.modal-backdrop')?.remove();
          });
        });
        dialog.querySelector('#save-prompt').addEventListener('click', () => {
          const text = input.value.trim();
          const name = dialog.querySelector('#prompt-name').value.trim() || text.slice(0, 30);
          if (!text) return toast('Write a message first', 'error');
          const saved = JSON.parse(localStorage.getItem('cc:assistantPrompts') || '[]');
          saved.push({ name, text });
          localStorage.setItem('cc:assistantPrompts', JSON.stringify(saved.slice(-30)));
          toast('Prompt saved');
          dialog.closest('.modal-backdrop')?.remove();
        });
      }
    });
  });

  const prompt = sessionStorage.getItem('cc:assistantPrompt');
  if (prompt) {
    sessionStorage.removeItem('cc:assistantPrompt');
    input.value = prompt;
  }

  loadConfig().then(() => {
    renderLog();
    if (prompt && config?.configured) form.requestSubmit();
    else input.focus();
  });
}
