/**
 * Builds the program sent to the sandbox: the student's code plus a small
 * harness that reads every test case from stdin (JSON), calls the student's
 * function, and prints each result as JSON after a marker line.
 *
 * A problem's `runner` describes the function:
 *   { fn: 'twoSum', params: ['int[]', 'int'], returns: 'int[]', compare: 'unordered' }
 * or a class to drive with a list of operations (LeetCode "design" style):
 *   { design: 'LRUCache', ctor: ['int'], methods: { get: { params: ['int'] }, put: { params: ['int', 'int'], void: true } } }
 *
 * Test case input is a JSON array of arguments, e.g. "[[2,7,11,15], 9]".
 * For design problems it is "[[ops...], [[args]...]]" and the output is the list of
 * return values (null for the constructor and void methods).
 *
 * Supported types: int, bool, string, int[], int[][], string[], char[][], tree, listnode, listnode[]
 */

export const TYPES = ['int', 'bool', 'string', 'int[]', 'int[][]', 'string[]', 'char[][]', 'tree', 'listnode', 'listnode[]'];
export const LANGUAGES = ['javascript', 'python', 'java'];

const IDENT = /^[A-Za-z_][A-Za-z0-9_]*$/;

// Check an admin-entered runner before it is used to build code.
export function runnerProblem(runner) {
  if (!runner || typeof runner !== 'object') return 'Runner settings are missing.';
  const checkTypes = (list, where) => {
    if (!Array.isArray(list)) return `${where}: params must be a list.`;
    const bad = list.find((t) => !TYPES.includes(t));
    return bad ? `${where}: unknown type "${bad}". Use one of: ${TYPES.join(', ')}.` : null;
  };
  if (runner.design) {
    if (!IDENT.test(runner.design)) return 'design must be a class name.';
    const e = checkTypes(runner.ctor || [], 'ctor');
    if (e) return e;
    const methods = Object.entries(runner.methods || {});
    if (!methods.length) return 'design problems need at least one method.';
    for (const [name, m] of methods) {
      if (!IDENT.test(name)) return `Bad method name "${name}".`;
      const me = checkTypes(m?.params || [], name);
      if (me) return me;
      if (m.returns && !TYPES.includes(m.returns)) return `${name}: unknown return type "${m.returns}".`;
    }
    return null;
  }
  if (!IDENT.test(runner.fn || '')) return 'fn must be the function name.';
  const e = checkTypes(runner.params, runner.fn);
  if (e) return e;
  if (!TYPES.includes(runner.returns)) return `Unknown return type "${runner.returns}".`;
  return null;
}

/* ───────────────────────── JavaScript ───────────────────────── */

const JS_CONV = {
  tree: (x) => `__tree(${x})`,
  listnode: (x) => `__list(${x})`,
  'listnode[]': (x) => `(${x}).map(__list)`,
};
const jsArg = (t, x) => (JS_CONV[t] ? JS_CONV[t](x) : x);

function buildJavaScript(code, runner, CASE_MARK, ERR_MARK) {
  let call;
  if (runner.design) {
    const branches = Object.entries(runner.methods).map(([name, m]) => {
      const args = (m.params || []).map((t, k) => jsArg(t, `__p[${k}]`)).join(', ');
      return `else if (__op === ${JSON.stringify(name)}) { const __v = __obj.${name}(${args}); __out.push(${m.void ? 'null' : '__v'}); }`;
    });
    const ctorArgs = (runner.ctor || []).map((t, k) => jsArg(t, `__params[0][${k}]`)).join(', ');
    call = `const [__ops, __params] = __args; const __out = []; let __obj = null;
      for (let __j = 0; __j < __ops.length; __j++) {
        const __op = __ops[__j]; const __p = __params[__j] || [];
        if (__j === 0) { __obj = new ${runner.design}(${ctorArgs}); __out.push(null); }
        ${branches.join('\n        ')}
        else { throw new Error('Unknown operation ' + __op); }
      }
      return __out;`;
  } else {
    const args = runner.params.map((t, k) => jsArg(t, `__args[${k}]`)).join(', ');
    call = `return ${runner.fn}(${args});`;
  }
  return `function ListNode(val, next) { this.val = (val === undefined ? 0 : val); this.next = (next === undefined ? null : next); }
function TreeNode(val, left, right) { this.val = (val === undefined ? 0 : val); this.left = (left === undefined ? null : left); this.right = (right === undefined ? null : right); }

${code}

;(function () {
  function __list(a) { let h = null; for (let i = (a || []).length - 1; i >= 0; i--) h = new ListNode(a[i], h); return h; }
  function __tree(a) {
    if (!a || !a.length || a[0] === null) return null;
    const root = new TreeNode(a[0]); const q = [root]; let i = 1;
    while (q.length && i < a.length) {
      const n = q.shift();
      if (i < a.length && a[i] !== null) { n.left = new TreeNode(a[i]); q.push(n.left); } i++;
      if (i < a.length && a[i] !== null) { n.right = new TreeNode(a[i]); q.push(n.right); } i++;
    }
    return root;
  }
  function __ser(v) {
    if (v === undefined) return null;
    if (v instanceof ListNode) { const out = []; let n = v, guard = 0; while (n && guard++ < 100000) { out.push(n.val); n = n.next; } return out; }
    if (v instanceof TreeNode) { const out = []; const q = [v]; while (q.length) { const n = q.shift(); if (n) { out.push(n.val); q.push(n.left, n.right); } else out.push(null); } while (out.length && out[out.length - 1] === null) out.pop(); return out; }
    if (Array.isArray(v)) return v.map(__ser);
    return v;
  }
  const __cases = JSON.parse(require('fs').readFileSync(0, 'utf8'));
  for (let __i = 0; __i < __cases.length; __i++) {
    const __args = __cases[__i];
    try {
      const __r = (function () { ${call} })();
      process.stdout.write('\\n${CASE_MARK}' + __i + '>>>' + JSON.stringify(__ser(__r)) + '\\n');
    } catch (e) {
      process.stdout.write('\\n${ERR_MARK}' + __i + '>>>' + String(e && e.message || e).replace(/\\n/g, ' ') + '\\n');
    }
  }
})();
`;
}

/* ───────────────────────── Python ───────────────────────── */

const PY_CONV = {
  tree: (x) => `__tree(${x})`,
  listnode: (x) => `__list(${x})`,
  'listnode[]': (x) => `[__list(__v) for __v in ${x}]`,
};
const pyArg = (t, x) => (PY_CONV[t] ? PY_CONV[t](x) : x);

function buildPython(code, runner, CASE_MARK, ERR_MARK) {
  let call;
  if (runner.design) {
    const ctorArgs = (runner.ctor || []).map((t, k) => pyArg(t, `__params[0][${k}]`)).join(', ');
    const branches = Object.entries(runner.methods).map(([name, m], idx) => {
      const args = (m.params || []).map((t, k) => pyArg(t, `__p[${k}]`)).join(', ');
      return `        ${idx === 0 ? 'if' : 'elif'} __op == ${JSON.stringify(name)}:\n            __v = __obj.${name}(${args})\n            __out.append(${m.void ? 'None' : '__v'})`;
    });
    call = `    __ops, __params = __args
    __out = [None]
    __obj = ${runner.design}(${ctorArgs})
    for __j in range(1, len(__ops)):
        __op = __ops[__j]
        __p = __params[__j] if __j < len(__params) else []
${branches.join('\n')}
        else:
            raise Exception('Unknown operation ' + str(__op))
    return __out`;
  } else {
    const args = runner.params.map((t, k) => pyArg(t, `__args[${k}]`)).join(', ');
    call = `    return Solution().${runner.fn}(${args})`;
  }
  return `from typing import *
import json as __json, sys as __sys
from collections import *
import heapq, math, bisect, itertools, functools

class ListNode:
    def __init__(self, val=0, next=None):
        self.val = val
        self.next = next

class TreeNode:
    def __init__(self, val=0, left=None, right=None):
        self.val = val
        self.left = left
        self.right = right

${code}

def __list(a):
    h = None
    for v in reversed(a or []):
        h = ListNode(v, h)
    return h

def __tree(a):
    if not a or a[0] is None:
        return None
    root = TreeNode(a[0]); q = deque([root]); i = 1
    while q and i < len(a):
        n = q.popleft()
        if i < len(a) and a[i] is not None:
            n.left = TreeNode(a[i]); q.append(n.left)
        i += 1
        if i < len(a) and a[i] is not None:
            n.right = TreeNode(a[i]); q.append(n.right)
        i += 1
    return root

def __ser(v):
    if isinstance(v, ListNode):
        out = []; guard = 0
        while v is not None and guard < 100000:
            out.append(v.val); v = v.next; guard += 1
        return out
    if isinstance(v, TreeNode):
        out = []; q = deque([v])
        while q:
            n = q.popleft()
            if n is None:
                out.append(None)
            else:
                out.append(n.val); q.append(n.left); q.append(n.right)
        while out and out[-1] is None:
            out.pop()
        return out
    if isinstance(v, (list, tuple)):
        return [__ser(x) for x in v]
    return v

def __run(__args):
${call}

__cases = __json.loads(__sys.stdin.read())
for __i, __args in enumerate(__cases):
    try:
        __r = __run(__args)
        print("\\n${CASE_MARK}" + str(__i) + ">>>" + __json.dumps(__ser(__r), separators=(",", ":")), flush=True)
    except Exception as __e:
        print("\\n${ERR_MARK}" + str(__i) + ">>>" + (type(__e).__name__ + ": " + str(__e)).replace("\\n", " "), flush=True)
`;
}

/* ───────────────────────── Java ───────────────────────── */

const JAVA_CONV = {
  int: (x) => `toInt(${x})`,
  bool: (x) => `(Boolean) (${x})`,
  string: (x) => `(String) (${x})`,
  'int[]': (x) => `intArr(${x})`,
  'int[][]': (x) => `intArr2(${x})`,
  'string[]': (x) => `strList(${x})`,
  'char[][]': (x) => `charGrid(${x})`,
  tree: (x) => `tree(${x})`,
  listnode: (x) => `list(${x})`,
  'listnode[]': (x) => `lists(${x})`,
};
const javaArg = (t, x) => JAVA_CONV[t](x);

const JAVA_LIB = `
  // ── minimal JSON reader / writer (no libraries in the sandbox) ──
  static final class P {
    final String s; int i = 0;
    P(String s) { this.s = s; }
    void ws() { while (i < s.length() && Character.isWhitespace(s.charAt(i))) i++; }
    Object val() {
      ws(); char c = s.charAt(i);
      if (c == '[') { i++; List<Object> l = new ArrayList<>(); ws(); if (s.charAt(i) == ']') { i++; return l; }
        while (true) { l.add(val()); ws(); char d = s.charAt(i++); if (d == ']') return l; } }
      if (c == '"') { i++; StringBuilder b = new StringBuilder();
        while (true) { char d = s.charAt(i++); if (d == '"') return b.toString();
          if (d == '\\\\') { char e = s.charAt(i++);
            if (e == 'n') b.append('\\n'); else if (e == 't') b.append('\\t'); else if (e == 'r') b.append('\\r');
            else if (e == 'u') { b.append((char) Integer.parseInt(s.substring(i, i + 4), 16)); i += 4; }
            else b.append(e); }
          else b.append(d); } }
      if (s.startsWith("true", i)) { i += 4; return Boolean.TRUE; }
      if (s.startsWith("false", i)) { i += 5; return Boolean.FALSE; }
      if (s.startsWith("null", i)) { i += 4; return null; }
      int st = i; while (i < s.length() && "+-0123456789.eE".indexOf(s.charAt(i)) >= 0) i++;
      String n = s.substring(st, i);
      if (n.contains(".") || n.contains("e") || n.contains("E")) return Double.parseDouble(n);
      return Long.parseLong(n);
    }
  }
  static String js(Object o) {
    if (o == null) return "null";
    if (o instanceof String) { StringBuilder b = new StringBuilder("\\"");
      for (char c : ((String) o).toCharArray()) { if (c == '"' || c == '\\\\') b.append('\\\\').append(c); else if (c == '\\n') b.append("\\\\n"); else if (c < 32) b.append(String.format("\\\\u%04x", (int) c)); else b.append(c); }
      return b.append('"').toString(); }
    if (o instanceof Character) return js(String.valueOf(o));
    if (o instanceof Double || o instanceof Float) { double d = ((Number) o).doubleValue(); return d == Math.rint(d) && !Double.isInfinite(d) ? String.valueOf((long) d) : String.valueOf(d); }
    if (o instanceof Number || o instanceof Boolean) return o.toString();
    if (o instanceof ListNode) { List<Object> l = new ArrayList<>(); ListNode n = (ListNode) o; int g = 0; while (n != null && g++ < 100000) { l.add(n.val); n = n.next; } return js(l); }
    if (o instanceof TreeNode) { List<Object> l = new ArrayList<>(); Deque<TreeNode> q = new ArrayDeque<>(); List<TreeNode> lvl = new ArrayList<>(); lvl.add((TreeNode) o);
      while (!lvl.isEmpty()) { List<TreeNode> nx = new ArrayList<>(); for (TreeNode t : lvl) { if (t == null) l.add(null); else { l.add(t.val); nx.add(t.left); nx.add(t.right); } } lvl = nx; boolean any = false; for (TreeNode t : lvl) if (t != null) any = true; if (!any) break; }
      while (!l.isEmpty() && l.get(l.size() - 1) == null) l.remove(l.size() - 1); return js(l); }
    if (o instanceof int[]) { int[] a = (int[]) o; List<Object> l = new ArrayList<>(); for (int v : a) l.add(v); return js(l); }
    if (o instanceof long[]) { long[] a = (long[]) o; List<Object> l = new ArrayList<>(); for (long v : a) l.add(v); return js(l); }
    if (o instanceof boolean[]) { boolean[] a = (boolean[]) o; List<Object> l = new ArrayList<>(); for (boolean v : a) l.add(v); return js(l); }
    if (o instanceof char[]) { char[] a = (char[]) o; List<Object> l = new ArrayList<>(); for (char v : a) l.add(String.valueOf(v)); return js(l); }
    if (o instanceof Object[]) return js(Arrays.asList((Object[]) o));
    if (o instanceof Iterable) { StringBuilder b = new StringBuilder("["); boolean f = true; for (Object x : (Iterable<?>) o) { if (!f) b.append(','); b.append(js(x)); f = false; } return b.append(']').toString(); }
    return js(o.toString());
  }
  @SuppressWarnings("unchecked") static List<Object> L(Object o) { return (List<Object>) o; }
  static int toInt(Object o) { return ((Number) o).intValue(); }
  static int[] intArr(Object o) { List<Object> l = L(o); int[] a = new int[l.size()]; for (int k = 0; k < a.length; k++) a[k] = toInt(l.get(k)); return a; }
  static int[][] intArr2(Object o) { List<Object> l = L(o); int[][] a = new int[l.size()][]; for (int k = 0; k < a.length; k++) a[k] = intArr(l.get(k)); return a; }
  static List<String> strList(Object o) { List<String> r = new ArrayList<>(); for (Object x : L(o)) r.add((String) x); return r; }
  static char[][] charGrid(Object o) { List<Object> l = L(o); char[][] g = new char[l.size()][]; for (int k = 0; k < g.length; k++) { List<Object> row = L(l.get(k)); g[k] = new char[row.size()]; for (int j = 0; j < row.size(); j++) g[k][j] = ((String) row.get(j)).charAt(0); } return g; }
  static ListNode list(Object o) { List<Object> l = L(o); ListNode h = null; for (int k = l.size() - 1; k >= 0; k--) h = new ListNode(toInt(l.get(k)), h); return h; }
  static ListNode[] lists(Object o) { List<Object> l = L(o); ListNode[] a = new ListNode[l.size()]; for (int k = 0; k < a.length; k++) a[k] = list(l.get(k)); return a; }
  static TreeNode tree(Object o) { List<Object> a = L(o); if (a.isEmpty() || a.get(0) == null) return null;
    TreeNode root = new TreeNode(toInt(a.get(0))); Deque<TreeNode> q = new ArrayDeque<>(); q.add(root); int k = 1;
    while (!q.isEmpty() && k < a.size()) { TreeNode n = q.poll();
      if (k < a.size() && a.get(k) != null) { n.left = new TreeNode(toInt(a.get(k))); q.add(n.left); } k++;
      if (k < a.size() && a.get(k) != null) { n.right = new TreeNode(toInt(a.get(k))); q.add(n.right); } k++; }
    return root; }
`;

function buildJava(code, runner, CASE_MARK, ERR_MARK) {
  let call;
  if (runner.design) {
    const ctorArgs = (runner.ctor || []).map((t, k) => javaArg(t, `L(params.get(0)).get(${k})`)).join(', ');
    const branches = Object.entries(runner.methods).map(([name, m]) => {
      const args = (m.params || []).map((t, k) => javaArg(t, `p.get(${k})`)).join(', ');
      return m.void
        ? `else if (op.equals(${JSON.stringify(name)})) { obj.${name}(${args}); out.add(null); }`
        : `else if (op.equals(${JSON.stringify(name)})) { out.add(obj.${name}(${args})); }`;
    });
    call = `List<Object> ops = L(args.get(0)); List<Object> params = L(args.get(1)); List<Object> out = new ArrayList<>();
        ${runner.design} obj = null;
        for (int j = 0; j < ops.size(); j++) {
          String op = (String) ops.get(j); List<Object> p = j < params.size() ? L(params.get(j)) : new ArrayList<>();
          if (j == 0) { obj = new ${runner.design}(${ctorArgs}); out.add(null); }
          ${branches.join('\n          ')}
          else throw new RuntimeException("Unknown operation " + op);
        }
        Object r = out;`;
  } else {
    const args = runner.params.map((t, k) => javaArg(t, `args.get(${k})`)).join(', ');
    call = `Object r = new Solution().${runner.fn}(${args});`;
  }
  // The file must be Main.java, so the student's classes cannot be public.
  const studentCode = code.replace(/(^|\n)(\s*)public\s+(final\s+)?class\s+/g, '$1$2$3class ');
  return `import java.util.*;
import java.util.function.*;
import java.util.stream.*;

${studentCode}

class ListNode { int val; ListNode next; ListNode() {} ListNode(int val) { this.val = val; } ListNode(int val, ListNode next) { this.val = val; this.next = next; } }
class TreeNode { int val; TreeNode left; TreeNode right; TreeNode() {} TreeNode(int val) { this.val = val; } TreeNode(int val, TreeNode left, TreeNode right) { this.val = val; this.left = left; this.right = right; } }

public class Main {
${JAVA_LIB}
  public static void main(String[] argv) throws Exception {
    List<Object> cases = L(new P(new String(System.in.readAllBytes(), "UTF-8")).val());
    for (int i = 0; i < cases.size(); i++) {
      List<Object> args = L(cases.get(i));
      try {
        ${call}
        System.out.println("\\n${CASE_MARK}" + i + ">>>" + js(r));
      } catch (Throwable t) {
        System.out.println("\\n${ERR_MARK}" + i + ">>>" + String.valueOf(t).replace('\\n', ' '));
      }
      System.out.flush();
    }
  }
}
`;
}

// Result lines carry a random marker that changes every run, so student code
// cannot print fake results.
const marks = (nonce) => [`<<<PP_CASE_${nonce} `, `<<<PP_ERR_${nonce} `];

export function buildProgram(language, code, runner, nonce) {
  const [caseMark, errMark] = marks(nonce);
  if (language === 'javascript') return buildJavaScript(code, runner, caseMark, errMark);
  if (language === 'python') return buildPython(code, runner, caseMark, errMark);
  if (language === 'java') return buildJava(code, runner, caseMark, errMark);
  throw new Error(`Unsupported language: ${language}`);
}

// Split program stdout into per-case results and the student's own prints.
export function parseProgramOutput(stdout, count, nonce) {
  const [caseMark, errMark] = marks(nonce);
  const results = Array.from({ length: count }, () => null);
  const userLines = [];
  for (const line of String(stdout || '').split('\n')) {
    const mark = line.startsWith(caseMark) ? caseMark : line.startsWith(errMark) ? errMark : null;
    const m = mark && line.slice(mark.length).match(/^(\d+)>>>(.*)$/);
    if (m) {
      const idx = Number(m[1]);
      if (idx < count && !results[idx]) results[idx] = mark === caseMark ? { value: m[2] } : { error: m[2] };
    } else {
      userLines.push(line);
    }
  }
  return { results, userOutput: userLines.join('\n').trim() };
}
