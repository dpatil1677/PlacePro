// Same rule as client/src/utils/passwordPolicy.js: keep them in step.
const COMMON = ['password', 'placepro', 'qwerty', '12345678', 'letmein'];

export function passwordProblem(pw) {
  if (typeof pw !== 'string' || pw.length < 10) return 'Password must be at least 10 characters.';
  if (pw.length > 128) return 'Password must be at most 128 characters.';
  if (!/[a-z]/.test(pw) || !/[A-Z]/.test(pw) || !/\d/.test(pw)) {
    return 'Password must include an uppercase letter, a lowercase letter and a number.';
  }
  const lower = pw.toLowerCase();
  if (COMMON.some((w) => lower.includes(w))) return 'Password is too easy to guess.';
  return null;
}
