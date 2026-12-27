/**
 * Grades student code: builds the program (codeHarness), runs it once in the
 * sandbox with every test case, and compares each result exactly.
 */
import { randomBytes } from 'crypto';
import { buildProgram, parseProgramOutput } from './codeHarness.js';
import { runInSandbox } from './judge.js';

export const SAMPLE_CASES = 2; // shown to students on Run; the rest are hidden

// Judge0 status ids
const COMPILE_ERROR = 6;
const TIME_LIMIT = 5;
const ACCEPTED_RUN = 3; // program exited normally

function canonical(value, compare, returns) {
  // An empty list or tree may come back as null; it means the same as [].
  if (value === null && (returns === 'listnode' || returns === 'tree')) value = [];
  if (compare === 'unordered' && Array.isArray(value)) {
    return JSON.stringify([...value].map((v) => JSON.stringify(v)).sort());
  }
  return JSON.stringify(value);
}

function parseJson(text) {
  try {
    return { ok: true, value: JSON.parse(text) };
  } catch {
    return { ok: false };
  }
}

/**
 * Returns {
 *   status: 'Accepted' | 'Wrong Answer' | 'Runtime Error' | 'Time Limit Exceeded' | 'Compilation Error',
 *   passed, total, results: [{ passed, input, expected, actual, error }], stdout, compileOutput, runtimeMs, memoryKb
 * }
 */
export async function gradeCode({ language, code, runner, testCases }) {
  const nonce = randomBytes(9).toString('hex');
  const program = buildProgram(language, code, runner, nonce);
  const stdin = `[${testCases.map((tc) => tc.input).join(',')}]`;
  const run = await runInSandbox(language, program, stdin);

  if (run.statusId === COMPILE_ERROR) {
    return {
      status: 'Compilation Error',
      passed: 0,
      total: testCases.length,
      results: [],
      compileOutput: run.compileOutput || run.stderr,
      stdout: '',
      runtimeMs: null,
      memoryKb: null,
    };
  }

  const { results: raw, userOutput } = parseProgramOutput(run.stdout, testCases.length, nonce);
  const compare = runner.compare || 'exact';
  const results = testCases.map((tc, i) => {
    const r = raw[i];
    const expected = parseJson(tc.expectedOutput);
    if (!r) return { passed: false, input: tc.input, expected: tc.expectedOutput, actual: null, error: 'Not run' };
    if (r.error) return { passed: false, input: tc.input, expected: tc.expectedOutput, actual: null, error: r.error };
    const actual = parseJson(r.value);
    const passed = expected.ok && actual.ok && canonical(actual.value, compare, runner.returns) === canonical(expected.value, compare, runner.returns);
    return { passed, input: tc.input, expected: tc.expectedOutput, actual: r.value, error: null };
  });

  const passed = results.filter((r) => r.passed).length;
  let status;
  if (run.statusId === TIME_LIMIT) status = 'Time Limit Exceeded';
  else if (passed === testCases.length && testCases.length > 0 && run.statusId === ACCEPTED_RUN) status = 'Accepted';
  else if (results.some((r) => r.error) || run.statusId !== ACCEPTED_RUN) status = 'Runtime Error';
  else status = 'Wrong Answer';

  // Error text for the student: the first case error, or the program's stderr.
  const firstError = results.find((r) => r.error && r.error !== 'Not run')?.error;
  return {
    status,
    passed,
    total: testCases.length,
    results,
    stdout: userOutput.slice(0, 4000),
    errorText: firstError || (status === 'Runtime Error' || status === 'Time Limit Exceeded' ? run.stderr || run.status : ''),
    runtimeMs: run.timeMs,
    memoryKb: run.memoryKb,
  };
}
