/** Small builders shared by the Phase 1 app playbooks. */

export const text = (name, label, placeholder = '', required = false) => ({
  name,
  label,
  type: 'text',
  placeholder,
  ...(required ? { required: true } : {})
});

export const area = (name, label, placeholder = '') => ({ name, label, type: 'textarea', placeholder });

export const select = (name, label, options, value) => ({
  name,
  label,
  type: 'select',
  options,
  ...(value ? { value } : {})
});

export const date = (name, label) => ({ name, label, type: 'date' });

export const number = (name, label, value = 0) => ({ name, label, type: 'number', value });

export const contact = (name, label, placeholder = 'Pick someone from Contacts') => ({
  name,
  label,
  type: 'contact',
  placeholder
});

export const guide = (purpose, before, steps, fieldHelp, cadence, tips) => ({
  purpose,
  before,
  steps,
  fieldHelp,
  cadence,
  tips
});

/** Whole days since an ISO date, or null when there is no usable date. */
export const daysSince = (value) => {
  if (!value) return null;
  const then = new Date(value);
  if (Number.isNaN(then.getTime())) return null;
  return Math.floor((Date.now() - then.getTime()) / 86400000);
};

export const card = (eyebrow, title, body, meta, extra = {}) => ({
  eyebrow,
  title,
  body,
  meta,
  ...extra
});
