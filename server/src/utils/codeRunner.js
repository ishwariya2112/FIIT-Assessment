import fs from 'fs/promises';
import os from 'os';
import path from 'path';
import { spawn } from 'child_process';

const EXEC_TIMEOUT_MS = 3500;
const MAX_OUTPUT_BYTES = 128 * 1024;

function runProcess(cmd, args, { cwd, stdin = '' }) {
  return new Promise((resolve) => {
    const child = spawn(cmd, args, { cwd, windowsHide: true });
    let stdout = '';
    let stderr = '';
    let finished = false;

    const timer = setTimeout(() => {
      if (!finished) {
        finished = true;
        child.kill('SIGKILL');
        resolve({ code: -1, stdout, stderr: `${stderr}\nExecution timed out (${EXEC_TIMEOUT_MS}ms)`.trim() });
      }
    }, EXEC_TIMEOUT_MS);

    child.stdout.on('data', (chunk) => {
      if (stdout.length < MAX_OUTPUT_BYTES) stdout += chunk.toString();
    });
    child.stderr.on('data', (chunk) => {
      if (stderr.length < MAX_OUTPUT_BYTES) stderr += chunk.toString();
    });

    child.on('error', (err) => {
      if (!finished) {
        finished = true;
        clearTimeout(timer);
        resolve({ code: -1, stdout, stderr: err.message });
      }
    });

    child.on('close', (code) => {
      if (!finished) {
        finished = true;
        clearTimeout(timer);
        resolve({ code: code ?? 0, stdout, stderr });
      }
    });

    if (stdin !== undefined && stdin !== null) {
      child.stdin.write(String(stdin));
    }
    child.stdin.end();
  });
}

function normalizeOut(s) {
  return String(s ?? '')
    .replace(/\r\n/g, '\n')
    .trim();
}

function perturbInput(input) {
  const s = String(input ?? '').trim();
  if (!s) return '';
  // Replace numbers with different numbers so hardcoded outputs are caught
  const perturbed = s.replace(/\d+/g, (m) => {
    const n = Number(m);
    if (!Number.isFinite(n)) return m;
    return String(n + 7);
  });
  if (perturbed !== s) return perturbed;
  return `${s}_alt`;
}

function hasInputReading(lang, source) {
  if (lang === 'javascript' || lang === 'js') {
    return /readFileSync|process\.stdin|readline/i.test(source);
  }
  if (lang === 'python' || lang === 'py') {
    return /input\s*\(|sys\.stdin/i.test(source);
  }
  if (lang === 'java') {
    return /Scanner|BufferedReader|System\.in|Console/i.test(source);
  }
  if (lang === 'c') {
    return /scanf|getchar|fgets|gets/i.test(source);
  }
  if (lang === 'cpp' || lang === 'c++') {
    return /cin|getline|scanf/i.test(source);
  }
  return true;
}

export async function executeCodeAgainstTests({ language = 'javascript', code = '', testCases = [] }) {
  const lang = String(language || 'javascript').trim().toLowerCase();
  const source = String(code || '');

  if (!source.trim()) {
    return {
      results: testCases.map((tc, i) => ({
        index: i + 1,
        input: tc.input || '',
        expectedOutput: tc.expectedOutput || '',
        actualOutput: '',
        error: 'Code editor is empty',
        passed: false,
      })),
      allPassed: false,
    };
  }

  const cases =
    Array.isArray(testCases) && testCases.length > 0
      ? testCases
      : [{ input: '', expectedOutput: '' }];

  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'fiit-code-'));

  try {
    let runCmd = null;
    let runArgs = [];

    if (lang === 'javascript' || lang === 'js') {
      const filePath = path.join(tmpDir, 'main.js');
      await fs.writeFile(filePath, source, 'utf8');
      runCmd = process.execPath;
      runArgs = [filePath];
    } else if (lang === 'python' || lang === 'py') {
      const filePath = path.join(tmpDir, 'main.py');
      await fs.writeFile(filePath, source, 'utf8');
      runCmd = 'python';
      runArgs = [filePath];
    } else if (lang === 'java') {
      const match = source.match(/public\s+class\s+([A-Za-z_]\w*)/);
      const className = match ? match[1] : 'Main';
      const filePath = path.join(tmpDir, `${className}.java`);
      await fs.writeFile(filePath, source, 'utf8');
      const compileRes = await runProcess('javac', [filePath], { cwd: tmpDir });
      if (compileRes.code !== 0) {
        const compileErr = normalizeOut(compileRes.stderr || compileRes.stdout || 'Compilation failed');
        return {
          results: cases.map((tc, i) => ({
            index: i + 1,
            input: tc.input || '',
            expectedOutput: tc.expectedOutput || '',
            actualOutput: '',
            error: compileErr,
            passed: false,
          })),
          allPassed: false,
        };
      }
      runCmd = 'java';
      runArgs = ['-cp', tmpDir, className];
    } else if (lang === 'c') {
      const srcPath = path.join(tmpDir, 'main.c');
      const exePath = path.join(tmpDir, process.platform === 'win32' ? 'main.exe' : 'main');
      await fs.writeFile(srcPath, source, 'utf8');
      const compileRes = await runProcess('gcc', [srcPath, '-o', exePath], { cwd: tmpDir });
      if (compileRes.code !== 0) {
        const compileErr = normalizeOut(
          compileRes.stderr || compileRes.stdout || 'C compilation failed (ensure gcc is installed)'
        );
        return {
          results: cases.map((tc, i) => ({
            index: i + 1,
            input: tc.input || '',
            expectedOutput: tc.expectedOutput || '',
            actualOutput: '',
            error: compileErr,
            passed: false,
          })),
          allPassed: false,
        };
      }
      runCmd = exePath;
      runArgs = [];
    } else if (lang === 'cpp' || lang === 'c++') {
      const srcPath = path.join(tmpDir, 'main.cpp');
      const exePath = path.join(tmpDir, process.platform === 'win32' ? 'main.exe' : 'main');
      await fs.writeFile(srcPath, source, 'utf8');
      const compileRes = await runProcess('g++', [srcPath, '-o', exePath], { cwd: tmpDir });
      if (compileRes.code !== 0) {
        const compileErr = normalizeOut(
          compileRes.stderr || compileRes.stdout || 'C++ compilation failed (ensure g++ is installed)'
        );
        return {
          results: cases.map((tc, i) => ({
            index: i + 1,
            input: tc.input || '',
            expectedOutput: tc.expectedOutput || '',
            actualOutput: '',
            error: compileErr,
            passed: false,
          })),
          allPassed: false,
        };
      }
      runCmd = exePath;
      runArgs = [];
    } else {
      return {
        results: cases.map((tc, i) => ({
          index: i + 1,
          input: tc.input || '',
          expectedOutput: tc.expectedOutput || '',
          actualOutput: '',
          error: `Runtime for "${lang}" is not installed on this server. Please use JavaScript, Python, Java, C, or C++.`,
          passed: false,
        })),
        allPassed: false,
      };
    }

    const results = [];
    for (let i = 0; i < cases.length; i++) {
      const tc = cases[i];
      const res = await runProcess(runCmd, runArgs, { cwd: tmpDir, stdin: tc.input || '' });
      const actual = normalizeOut(res.stdout);
      const expected = normalizeOut(tc.expectedOutput);
      let errText = normalizeOut(res.stderr);
      let passed =
        res.code === 0 &&
        (expected === '' ? actual.length > 0 && !errText : actual === expected);

      // Anti-hardcoding & logic verification (zero extra DB storage / $0 cost)
      if (passed && String(tc.input || '').trim() && expected !== '') {
        if (!hasInputReading(lang, source)) {
          passed = false;
          errText = 'Logic check failed: Your code must read input from stdin rather than printing a fixed value.';
        } else if (cases.length === 1) {
          const altInput = perturbInput(tc.input);
          if (altInput && altInput !== String(tc.input).trim()) {
            const altRes = await runProcess(runCmd, runArgs, { cwd: tmpDir, stdin: altInput });
            const altActual = normalizeOut(altRes.stdout);
            if (altRes.code === 0 && altActual === expected) {
              passed = false;
              errText =
                'Logic check failed: Hardcoded output detected (same output returned for a different input). Please implement the full logic.';
            }
          }
        }
      }

      results.push({
        index: i + 1,
        input: tc.input || '',
        expectedOutput: tc.expectedOutput || '',
        actualOutput: actual,
        error: res.code !== 0 ? errText || `Exited with code ${res.code}` : errText,
        passed,
      });
    }

    const allPassed = results.length > 0 && results.every((r) => r.passed);
    return { results, allPassed };
  } finally {
    await fs.rm(tmpDir, { recursive: true, force: true }).catch(() => {});
  }
}
