// Same logic as client/src/utils/deadline.js: keep them in step.
// A deadline is a calendar day in India. Applications stay open until the end of
// that day (23:59:59.999 IST), not until midnight UTC (5:30 AM IST).
const IST_OFFSET = '+05:30';

export function deadlineEnd(value) {
  if (!value || typeof value !== 'string') return null;
  const s = value.trim();
  let y, m, d;
  let match = s.match(/^(\d{4})-(\d{2})-(\d{2})$/); // YYYY-MM-DD (form input)
  if (match) [, y, m, d] = match;
  else if ((match = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/))) [, d, m, y] = match; // DD/MM/YYYY (old data)
  else {
    const t = new Date(s); // full timestamps keep their exact time
    return isNaN(t.getTime()) ? null : t;
  }
  const end = new Date(`${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}T23:59:59.999${IST_OFFSET}`);
  return isNaN(end.getTime()) ? null : end;
}

export function isDeadlinePassed(value, now = new Date()) {
  const end = deadlineEnd(value);
  return !!end && end < now;
}
