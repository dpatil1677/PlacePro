/**
 * Runs a program in Judge0 (https://judge0.com), a separate sandbox service.
 * Student code never runs on this server.
 *
 * Settings (server/.env):
 *   JUDGE0_URL      e.g. https://judge0-ce.p.rapidapi.com or http://<your-vm>:2358
 *   JUDGE0_KEY      API key (RapidAPI key, or the AUTHN token of a self-hosted Judge0)
 *   JUDGE0_LANG_JAVASCRIPT / _PYTHON / _JAVA   language ids (defaults: 63 Node.js, 71 Python 3, 62 Java)
 * Code execution stays off while JUDGE0_URL is empty.
 */

const DEFAULT_LANG_IDS = { javascript: 63, python: 71, java: 62 };

export const LIMITS = {
  cpuSeconds: 5, // whole program: all test cases run in one go
  wallSeconds: 10,
  memoryKb: 256000,
  outputBytes: 1024 * 1024,
};

export function judgeConfigured() {
  return Boolean(process.env.JUDGE0_URL);
}

function languageId(language) {
  const fromEnv = Number(process.env[`JUDGE0_LANG_${language.toUpperCase()}`]);
  return Number.isInteger(fromEnv) && fromEnv > 0 ? fromEnv : DEFAULT_LANG_IDS[language];
}

function headers() {
  const h = { 'Content-Type': 'application/json' };
  const key = process.env.JUDGE0_KEY;
  if (!key) return h;
  const url = new URL(process.env.JUDGE0_URL);
  if (url.hostname.endsWith('rapidapi.com')) {
    h['X-RapidAPI-Key'] = key;
    h['X-RapidAPI-Host'] = url.hostname;
  } else {
    h['X-Auth-Token'] = key;
  }
  return h;
}

const b64 = (s) => Buffer.from(s ?? '', 'utf8').toString('base64');
const unb64 = (s) => (s ? Buffer.from(s, 'base64').toString('utf8') : '');

/**
 * Returns { statusId, status, stdout, stderr, compileOutput, timeMs, memoryKb }.
 * Throws if the sandbox can't be reached.
 */
export async function runInSandbox(language, source, stdin) {
  const base = process.env.JUDGE0_URL.replace(/\/+$/, '');
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 30000);
  let res;
  try {
    res = await fetch(`${base}/submissions?base64_encoded=true&wait=true`, {
      method: 'POST',
      headers: headers(),
      signal: controller.signal,
      body: JSON.stringify({
        language_id: languageId(language),
        source_code: b64(source),
        stdin: b64(stdin),
        cpu_time_limit: LIMITS.cpuSeconds,
        wall_time_limit: LIMITS.wallSeconds,
        memory_limit: LIMITS.memoryKb,
        enable_network: false,
        redirect_stderr_to_stdout: false,
      }),
    });
  } finally {
    clearTimeout(timer);
  }
  if (!res.ok) throw new Error(`Judge0 responded ${res.status}`);
  const d = await res.json();
  return {
    statusId: d.status?.id,
    status: d.status?.description || 'Unknown',
    stdout: unb64(d.stdout).slice(0, LIMITS.outputBytes),
    stderr: unb64(d.stderr).slice(0, 4000),
    compileOutput: unb64(d.compile_output).slice(0, 4000),
    timeMs: d.time != null ? Math.round(Number(d.time) * 1000) : null,
    memoryKb: d.memory ?? null,
  };
}
