export const ALL_CALL_STATUSES = [
  'Not Called',
  'Connected',
  'Call Back',
  'Busy',
  'Switch Off',
  'No Response',
  'Not Interested',
  'Interested',
  'Prospect',
];

export const DEFAULT_CALLING_SETTINGS = {
  // By default, Auto Call SKIPS "Not Interested" and "Prospect" so you call them manually.
  includedStatuses: [
    'Not Called',
    'Connected',
    'Call Back',
    'Busy',
    'Switch Off',
    'No Response',
    'Interested',
  ],
  autoDialOnAdvance: true,
};

const STORAGE_KEY = 'ret_calling_settings_v1';

export function loadCallingSettings() {
  if (typeof window === 'undefined') return { ...DEFAULT_CALLING_SETTINGS };
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_CALLING_SETTINGS };
    const parsed = JSON.parse(raw);
    const included = Array.isArray(parsed?.includedStatuses)
      ? parsed.includedStatuses.filter((s) => ALL_CALL_STATUSES.includes(s))
      : DEFAULT_CALLING_SETTINGS.includedStatuses;
    return {
      includedStatuses: included,
      autoDialOnAdvance: parsed?.autoDialOnAdvance !== false,
    };
  } catch {
    return { ...DEFAULT_CALLING_SETTINGS };
  }
}

export function saveCallingSettings(next) {
  const clean = {
    includedStatuses: Array.isArray(next?.includedStatuses)
      ? next.includedStatuses.filter((s) => ALL_CALL_STATUSES.includes(s))
      : DEFAULT_CALLING_SETTINGS.includedStatuses,
    autoDialOnAdvance: next?.autoDialOnAdvance !== false,
  };
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(clean));
    } catch {}
  }
  return clean;
}
