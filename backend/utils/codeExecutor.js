const vm = require("vm");

const PISTON_URL = process.env.CODE_EXECUTION_URL || "https://emkc.org/api/v2/piston/execute";

async function executePythonIsolated(code, stdin = "") {
  const startedAt = Date.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 9000);

  try {
    const res = await fetch(PISTON_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: controller.signal,
      body: JSON.stringify({
        language: "python",
        version: process.env.PYTHON_SANDBOX_VERSION || "3.10.0",
        files: [{ name: "main.py", content: String(code || "") }],
        stdin: String(stdin || ""),
        run_timeout: 3000,
        compile_timeout: 3000,
        run_memory_limit: 128000000
      })
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return {
        ok: false,
        status: "Runtime Error",
        stdout: "",
        stderr: data?.message || `Isolated Python sandbox returned HTTP ${res.status}`,
        executionTimeMs: Date.now() - startedAt
      };
    }

    const run = data.run || {};
    const compile = data.compile || {};
    const stdout = String(run.stdout || "");
    const stderr = String(run.stderr || compile.stderr || "");
    const signal = run.signal || "";

    let status = "Accepted";
    if (signal === "SIGKILL" || /time limit/i.test(stderr)) {
      status = "Time Limit Exceeded";
    } else if (compile.code && compile.code !== 0) {
      status = "Compilation Error";
    } else if ((run.code && run.code !== 0) || stderr.trim()) {
      status = /SyntaxError|IndentationError/.test(stderr) ? "Compilation Error" : "Runtime Error";
    }

    return {
      ok: status === "Accepted",
      status,
      stdout,
      stderr,
      executionTimeMs: Date.now() - startedAt
    };
  } catch (err) {
    const isTimeout = err?.name === "AbortError";
    return {
      ok: false,
      status: isTimeout ? "Time Limit Exceeded" : "Runtime Error",
      stdout: "",
      stderr: isTimeout ? "Execution timed out (limit exceeded)." : err?.message || "Python sandbox unavailable",
      executionTimeMs: Date.now() - startedAt
    };
  } finally {
    clearTimeout(timer);
  }
}

function executeJavaScriptIsolated(code, stdin = "") {
  const startedAt = Date.now();
  const logs = [];
  const inputLines = String(stdin || "").split(/\r?\n/);
  let lineIdx = 0;

  const sandbox = {
    console: {
      log: (...args) => logs.push(args.map((a) => (typeof a === "object" ? JSON.stringify(a) : String(a))).join(" ")),
      error: (...args) => logs.push(args.map((a) => String(a)).join(" ")),
      warn: (...args) => logs.push(args.map((a) => String(a)).join(" "))
    },
    readline: () => (lineIdx < inputLines.length ? inputLines[lineIdx++] : ""),
    input: () => (lineIdx < inputLines.length ? inputLines[lineIdx++] : ""),
    STDIN: String(stdin || ""),
    Math,
    Number,
    String,
    Boolean,
    Array,
    Object,
    JSON,
    Date,
    RegExp,
    parseInt,
    parseFloat,
    isNaN,
    isFinite
  };

  try {
    const context = vm.createContext(sandbox);
    const script = new vm.Script(String(code || ""), { filename: "playground.js" });
    script.runInContext(context, { timeout: 1500 });
    return {
      ok: true,
      status: "Accepted",
      stdout: logs.join("\n"),
      stderr: "",
      executionTimeMs: Date.now() - startedAt
    };
  } catch (err) {
    const msg = String(err?.message || err);
    const isTimeout = /Script execution timed out/i.test(msg);
    const isSyntax = err instanceof SyntaxError || /SyntaxError/i.test(msg);
    return {
      ok: false,
      status: isTimeout ? "Time Limit Exceeded" : isSyntax ? "Compilation Error" : "Runtime Error",
      stdout: logs.join("\n"),
      stderr: msg,
      executionTimeMs: Date.now() - startedAt
    };
  }
}

async function runCodeIsolated({ language, code, stdin = "" }) {
  if (language === "python") {
    return await executePythonIsolated(code, stdin);
  }
  if (language === "javascript") {
    return executeJavaScriptIsolated(code, stdin);
  }
  return {
    ok: true,
    status: "Accepted",
    stdout: "Web preview runs inside browser sandboxed iframe.",
    stderr: "",
    executionTimeMs: 0
  };
}

async function evaluateAgainstTestCases({ language, code, testCases = [], maxMarks = 20 }) {
  if (!Array.isArray(testCases) || !testCases.length) {
    const single = await runCodeIsolated({ language, code, stdin: "" });
    return {
      resultStatus: single.status,
      passedCount: single.ok ? 1 : 0,
      failedCount: single.ok ? 0 : 1,
      totalCases: 1,
      executionTimeMs: single.executionTimeMs,
      stdout: single.stdout,
      stderr: single.stderr,
      autoMarks: single.ok ? maxMarks : 0,
      caseResults: [{ index: 0, passed: single.ok, isHidden: false, status: single.status }]
    };
  }

  let passedCount = 0;
  let failedCount = 0;
  let totalTimeMs = 0;
  let firstErrorStatus = null;
  let firstStdout = "";
  let firstStderr = "";
  const caseResults = [];

  for (let i = 0; i < testCases.length; i++) {
    const tc = testCases[i];
    const res = await runCodeIsolated({ language, code, stdin: tc.input || "" });
    totalTimeMs += res.executionTimeMs || 0;
    if (i === 0) {
      firstStdout = res.stdout;
      firstStderr = res.stderr;
    }

    const actual = String(res.stdout || "").trim().replace(/\r\n/g, "\n");
    const expected = String(tc.expectedOutput || "").trim().replace(/\r\n/g, "\n");
    const passed = res.ok && actual === expected;

    if (passed) {
      passedCount += 1;
    } else {
      failedCount += 1;
      if (!firstErrorStatus) {
        firstErrorStatus = res.ok ? "Wrong Answer" : res.status;
      }
    }

    caseResults.push({
      index: i + 1,
      passed,
      isHidden: Boolean(tc.isHidden),
      status: passed ? "Accepted" : res.ok ? "Wrong Answer" : res.status,
      ...(tc.isHidden ? {} : { input: tc.input || "", expectedOutput: expected, actualOutput: actual })
    });
  }

  const resultStatus = passedCount === testCases.length ? "Accepted" : firstErrorStatus || "Wrong Answer";
  const autoMarks = Math.round((passedCount / testCases.length) * maxMarks);

  return {
    resultStatus,
    passedCount,
    failedCount,
    totalCases: testCases.length,
    executionTimeMs: totalTimeMs,
    stdout: firstStdout,
    stderr: firstStderr,
    autoMarks,
    caseResults
  };
}

module.exports = {
  runCodeIsolated,
  evaluateAgainstTestCases
};
