import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ChevronLeft, Play, Upload, CheckCircle, XCircle } from 'lucide-react';
import StudentLayout from '../components/StudentLayout';
import { codingApi } from '../services/studentService';
import Editor from '@monaco-editor/react';
import '../utils/monacoSetup';
import '../styles/student.css';

const LANGUAGES = ['javascript', 'python', 'java'];

const mono = { fontFamily: 'monospace', whiteSpace: 'pre-wrap', wordBreak: 'break-word' };

// Shows a Run or Submit result: verdict, compiler/runtime errors, and each test case.
function ResultPanel({ result, kind }) {
  if (result.requestError) {
    return (
      <div style={{ borderTop: '1px solid #e5e7eb', background: '#1e1e1e', padding: '12px 16px', fontSize: 13, color: '#fbbf24' }}>
        {result.requestError}
      </div>
    );
  }
  const ok = result.status === 'Accepted';
  const color = ok ? '#4ade80' : '#f87171';
  const label = kind === 'run' && ok ? 'Sample tests passed' : result.status;
  return (
    <div style={{ borderTop: '1px solid #e5e7eb' }}>
      <div style={{ padding: '12px 16px', background: '#1e1e1e', borderLeft: `4px solid ${color}`, display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
        {ok ? <CheckCircle size={16} color={color} /> : <XCircle size={16} color={color} />}
        <span style={{ fontSize: 14, fontWeight: 700, color }}>{label}</span>
        {result.total > 0 && (
          <span style={{ fontSize: 12, color: '#9ca3af' }}>
            · {result.passed}/{result.total} {kind === 'run' ? 'sample tests' : 'tests'}
          </span>
        )}
        {result.runtime && <span style={{ fontSize: 12, color: '#9ca3af' }}>· {result.runtime}</span>}
        {result.memory && <span style={{ fontSize: 12, color: '#9ca3af' }}>· {result.memory}</span>}
      </div>
      {(result.compileOutput || result.errorText) && (
        <div style={{ background: '#1e1e1e', padding: '8px 16px', fontSize: 12, color: '#f87171', ...mono }}>
          {result.compileOutput || result.errorText}
        </div>
      )}
      {result.testResults?.length > 0 && (
        <div style={{ background: '#1e1e1e', padding: '8px 16px' }}>
          {result.testResults.map((r, i) => (
            <div key={i} style={{ marginBottom: 6, padding: '6px 10px', background: r.passed ? 'rgba(74,222,128,0.05)' : 'rgba(248,113,113,0.05)', borderRadius: 6, border: `1px solid ${r.passed ? 'rgba(74,222,128,0.2)' : 'rgba(248,113,113,0.2)'}` }}>
              <div style={{ fontSize: 12, fontWeight: 700, color: r.passed ? '#4ade80' : '#f87171' }}>
                Test {i + 1}{r.hidden ? ' (hidden)' : ''}: {r.passed ? 'Passed ✓' : 'Failed ✗'}
              </div>
              {!r.hidden && (
                <div style={{ fontSize: 11, color: '#9ca3af', ...mono }}>
                  <div>Input: {r.input}</div>
                  <div>Expected: <span style={{ color: '#4ade80' }}>{r.expected}</span></div>
                  {!r.passed && <div>Got: <span style={{ color: '#f87171' }}>{r.error || r.actual}</span></div>}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
      {result.stdout && (
        <div style={{ background: '#1e1e1e', padding: '8px 16px', fontSize: 11, color: '#d1d5db', ...mono }}>
          <div style={{ color: '#9ca3af', marginBottom: 2 }}>Your printed output:</div>
          {result.stdout}
        </div>
      )}
    </div>
  );
}

function diffClass(d) {
  return d === 'Easy' ? 'easy' : d === 'Medium' ? 'medium' : 'hard';
}

export default function CodingProblemPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [problem, setProblem] = useState(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState('description');
  const [lang, setLang] = useState('javascript');
  const [code, setCode] = useState('');
  const [result, setResult] = useState(null); // { kind: 'run' | 'submit', ...response }
  const [running, setRunning] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    codingApi.getProblem(id)
      .then((p) => {
        setProblem(p);
        setCode(p.starterCode?.[lang] || '');
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [id]);

  useEffect(() => {
    if (problem) setCode(problem.starterCode?.[lang] || '');
  }, [lang, problem]);

  const canRun = !!problem?.canRun;

  const execute = async (kind) => {
    const setBusy = kind === 'run' ? setRunning : setSubmitting;
    setBusy(true);
    setResult(null);
    try {
      const r = kind === 'run'
        ? await codingApi.runCode(id, code, lang)
        : await codingApi.submitCode(id, code, lang);
      setResult({ kind, ...r });
      if (kind === 'submit' && r.status === 'Accepted') setProblem((p) => ({ ...p, solved: true }));
    } catch (e) {
      setResult({ kind, requestError: e.message || 'Could not run your code. Please try again.' });
    } finally {
      setBusy(false);
    }
  };
  const handleRun = () => execute('run');
  const handleSubmit = () => execute('submit');

  if (loading) return <StudentLayout><div className="sp-loading">Loading problem...</div></StudentLayout>;
  if (!problem) return <StudentLayout><div className="sp-empty"><div className="sp-empty-title">Problem not found.</div></div></StudentLayout>;

  return (
    <StudentLayout>
      {/* Back nav */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '16px' }}>
        <button
          className="btn-outline"
          style={{ padding: '6px 12px', fontSize: '12px' }}
          onClick={() => navigate('/student/coding')}
        >
          <ChevronLeft size={14} /> Back to Problems
        </button>
        <span className={`diff-badge ${diffClass(problem.difficulty)}`}>{problem.difficulty}</span>
        {problem.companies?.map((c) => (
          <span key={c} className="coding-prob-tag company">{c}</span>
        ))}
      </div>

      <div className="problem-page-layout">
        {/* Left: problem statement */}
        <div className="problem-panel">
          <div className="problem-panel-header">
            <div className="problem-panel-tabs">
              {['description', 'examples', 'constraints'].map((t) => (
                <button
                  key={t}
                  className={`problem-panel-tab ${tab === t ? 'active' : ''}`}
                  onClick={() => setTab(t)}
                >
                  {t.charAt(0).toUpperCase() + t.slice(1)}
                </button>
              ))}
            </div>
          </div>
          <div className="problem-panel-body">
            <h2 style={{ fontSize: '18px', fontWeight: 800, color: '#0B1224', marginBottom: '16px' }}>
              {problem.title}
            </h2>

            {tab === 'description' && (
              <div className="problem-description">
                {problem.description?.split('\n').map((line, i) => (
                  // Rendered as text: `backticks` become <code>, nothing else is treated as HTML.
                  <p key={i}>
                    {line.split(/(`[^`]+`)/g).map((part, j) =>
                      /^`[^`]+`$/.test(part) ? <code key={j}>{part.slice(1, -1)}</code> : part
                    )}
                  </p>
                ))}
              </div>
            )}

            {tab === 'examples' && (
              <div>
                {problem.examples?.map((ex, i) => (
                  <div key={i} className="problem-example">
                    <div className="problem-example-label">Example {i + 1}</div>
                    <pre><strong>Input:</strong> {ex.input}</pre>
                    <pre><strong>Output:</strong> {ex.output}</pre>
                    {ex.explanation && (
                      <pre><strong>Explanation:</strong> {ex.explanation}</pre>
                    )}
                  </div>
                ))}
              </div>
            )}

            {tab === 'constraints' && (
              <div className="problem-constraints">
                <div className="problem-constraints-title">Constraints</div>
                <ul>
                  {problem.constraints?.map((c, i) => <li key={i}>{c}</li>)}
                </ul>
              </div>
            )}
          </div>
        </div>

        {/* Right: code editor */}
        <div className="problem-panel" style={{ display: 'flex', flexDirection: 'column' }}>
          <div className="problem-panel-header">
            <div className="code-editor-top" style={{ width: '100%' }}>
              <div style={{ fontSize: '13.5px', fontWeight: 700, color: '#0B1224' }}>Code Editor</div>
              <select
                className="lang-select"
                value={lang}
                onChange={(e) => setLang(e.target.value)}
              >
                {LANGUAGES.map((l) => (
                  <option key={l} value={l}>{l.charAt(0).toUpperCase() + l.slice(1)}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="problem-panel-body" style={{ display: 'flex', flexDirection: 'column', gap: 0 }}>
            <div style={{ flex: 1, minHeight: '400px', width: '100%', borderTop: '1px solid #e5e7eb', borderBottom: '1px solid #e5e7eb' }}>
              <Editor
                height="100%"
                language={lang === 'c++' ? 'cpp' : lang}
                theme="vs-dark"
                value={code}
                onChange={(value) => setCode(value || '')}
                options={{
                  minimap: { enabled: false },
                  automaticLayout: true,
                  fontSize: 14,
                  wordWrap: 'on',
                  smoothScrolling: true,
                  padding: { top: 16, bottom: 16 },
                  tabSize: lang === 'python' ? 4 : 2,
                  scrollBeyondLastLine: false,
                }}
              />
            </div>

            {result && <ResultPanel result={result} kind={result.kind} />}

            {!canRun && (
              <div role="status" style={{ padding: '10px 16px', fontSize: 13, color: '#92400e', background: '#fffbeb', borderTop: '1px solid #fde68a' }}>
                Running and submitting code is not available for this problem right now. You can still read it.
              </div>
            )}

            {/* Actions */}
            <div className="code-action-row">
              <button
                className="btn-outline"
                style={{ flex: 1 }}
                onClick={handleRun}
                disabled={!canRun || running || submitting}
              >
                <Play size={14} /> {running ? 'Running...' : 'Run Code'}
              </button>
              <button
                className="btn-primary"
                style={{ flex: 1 }}
                onClick={handleSubmit}
                disabled={!canRun || running || submitting}
              >
                <Upload size={14} /> {submitting ? 'Submitting...' : 'Submit'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </StudentLayout>
  );
}
