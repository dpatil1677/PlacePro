// Same list as client/src/utils/branches.js: keep them in step.
export const BRANCHES = ['CSE', 'IT', 'ECE', 'EEE', 'ME', 'CE', 'Other'];

export const BRANCH_LABELS = {
  CSE: 'CSE (Computer Science)',
  IT: 'IT (Information Technology)',
  ECE: 'ECE (Electronics & Communication)',
  EEE: 'EEE (Electrical)',
  ME: 'ME (Mechanical)',
  CE: 'CE (Civil)',
  Other: 'Other',
};

const ALIASES = [
  ['CSE', /^(cse|cs|comp(uter)?( science| engineering| sci(ence)?)?( ?(&|and) ?eng(ineering)?)?|computer)$/],
  ['IT', /^(it|information technology|info(rmation)? tech)$/],
  ['ECE', /^(ece|ec|e ?& ?c|e ?& ?tc|electronics( (and|&) comm(unication)?( engineering)?)?|electronics engineering)$/],
  ['EEE', /^(eee|ee|electrical( (and|&) electronics)?( engineering)?)$/],
  ['ME', /^(me|mech|mechanical( engineering)?)$/],
  ['CE', /^(ce|civil( engineering)?)$/],
];

// Map any spelling ("Computer Science", "cse", "Information Technology") to a code.
export function normalizeBranch(value) {
  const v = String(value ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
  if (!v) return '';
  const exact = BRANCHES.find((b) => b.toLowerCase() === v);
  if (exact) return exact;
  return ALIASES.find(([, re]) => re.test(v))?.[0] || 'Other';
}
