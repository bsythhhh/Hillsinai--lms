import { useEffect, useMemo, useState } from "react";
import CodeMirror from "@uiw/react-codemirror";
import { javascript } from "@codemirror/lang-javascript";
import { python } from "@codemirror/lang-python";
import { html } from "@codemirror/lang-html";
import { css } from "@codemirror/lang-css";
import { Code2, FolderOpen, Maximize2, Minimize2, Play, RotateCcw, Save, Send, Sparkles, Terminal, Trash2 } from "lucide-react";
import { api } from "../../services/api";
import { useAuth } from "../../context/AuthContext";
import EmptyState from "../../components/EmptyState";

const DEFAULT_SNIPPETS = {
  python: '# Hillsinai Python Playground\nprint("Hello, Hillsinai!")\n',
  javascript: '// Hillsinai JavaScript Playground\nconsole.log("Hello, Hillsinai!");\n',
  web: {
    html: '<div class="card">\n  <h2>Hello Hillsinai!</h2>\n  <p>Edit HTML, CSS, and JS and click Run Code.</p>\n  <button id="btn">Click Me</button>\n</div>',
    css: 'body { font-family: sans-serif; padding: 20px; background: #f6f8f4; }\n.card { background: #fff; padding: 18px; border-radius: 12px; border: 1px solid #dfe9db; }\nbutton { background: #344535; color: #fff; border: none; padding: 8px 14px; border-radius: 8px; cursor: pointer; }',
    js: 'document.getElementById("btn")?.addEventListener("click", () => {\n  alert("Hillsinai Web Sandbox works!");\n});'
  }
};

export default function StudentCodingPlaygroundPanel({ showToast }) {
  const { user } = useAuth();
  const [section, setSection] = useState("editor"); // editor | projects | challenges | assignments
  const [language, setLanguage] = useState("python");
  const [webTab, setWebTab] = useState("html"); // html | css | js
  const [mobilePane, setMobilePane] = useState("code"); // code | output
  const [fullscreen, setFullscreen] = useState(false);

  const [pythonCode, setPythonCode] = useState(DEFAULT_SNIPPETS.python);
  const [jsCode, setJsCode] = useState(DEFAULT_SNIPPETS.javascript);
  const [webHtml, setWebHtml] = useState(DEFAULT_SNIPPETS.web.html);
  const [webCss, setWebCss] = useState(DEFAULT_SNIPPETS.web.css);
  const [webJs, setWebJs] = useState(DEFAULT_SNIPPETS.web.js);
  const [stdin, setStdin] = useState("");
  const [webSrcDoc, setWebSrcDoc] = useState("");

  const [running, setRunning] = useState(false);
  const [output, setOutput] = useState("");
  const [errorOut, setErrorOut] = useState("");
  const [execMeta, setExecMeta] = useState("");

  // Projects
  const [projects, setProjects] = useState([]);
  const [activeProjectId, setActiveProjectId] = useState(null);
  const [projectTitle, setProjectTitle] = useState("My Practice Project");
  const [savingProject, setSavingProject] = useState(false);

  // Challenges & Assignments
  const [challenges, setChallenges] = useState([]);
  const [assignments, setAssignments] = useState([]);
  const [activeChallenge, setActiveChallenge] = useState(null);
  const [activeAssignment, setActiveAssignment] = useState(null);
  const [caseResults, setCaseResults] = useState([]);
  const [submittingAssignment, setSubmittingAssignment] = useState(false);

  const loadAll = async () => {
    try {
      const [pRes, cRes, aRes] = await Promise.all([
        api.getCodingProjects(),
        api.getCodingChallenges(),
        api.getStudentCodingAssignments()
      ]);
      setProjects(pRes.data || []);
      setChallenges(cRes.data || []);
      setAssignments(aRes.data || []);
    } catch (err) {
      showToast(err.message || "Failed to load coding workspace", "error");
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const extensions = useMemo(() => {
    if (language === "python") return [python()];
    if (language === "javascript") return [javascript()];
    if (webTab === "html") return [html()];
    if (webTab === "css") return [css()];
    return [javascript()];
  }, [language, webTab]);

  const currentEditorValue =
    language === "python"
      ? pythonCode
      : language === "javascript"
      ? jsCode
      : webTab === "html"
      ? webHtml
      : webTab === "css"
      ? webCss
      : webJs;

  const setCurrentEditorValue = (val) => {
    if (language === "python") setPythonCode(val);
    else if (language === "javascript") setJsCode(val);
    else if (webTab === "html") setWebHtml(val);
    else if (webTab === "css") setWebCss(val);
    else setWebJs(val);
  };

  const buildSandboxedHtml = () => {
    return `<!doctype html><html><head><style>${webCss}</style></head><body>${webHtml}<script>try{${webJs}}catch(e){document.body.insertAdjacentHTML('beforeend','<pre style="color:red">'+e.message+'</pre>')}<\/script></body></html>`;
  };

  const handleRunCode = async () => {
    setOutput("");
    setErrorOut("");
    setExecMeta("");
    setCaseResults([]);
    setMobilePane("output");

    if (language === "web") {
      setWebSrcDoc(buildSandboxedHtml());
      setExecMeta("Live HTML/CSS/JS Preview updated");
      return;
    }

    setRunning(true);
    try {
      const code = language === "python" ? pythonCode : jsCode;
      if (activeChallenge && activeChallenge.language === language) {
        const res = await api.runCodingChallenge(activeChallenge.id, { code });
        const d = res.data;
        setOutput(d.stdout || "");
        setErrorOut(d.stderr || "");
        setCaseResults(d.caseResults || []);
        setExecMeta(`${d.resultStatus} · ${d.passedCount}/${d.totalCases} test cases passed · ${d.executionTimeMs}ms`);
      } else {
        const res = await api.runCodingPlayground({ language, code, stdin });
        const d = res.data;
        setOutput(d.stdout || "");
        setErrorOut(d.stderr || "");
        setExecMeta(`${d.status} · ${d.executionTimeMs}ms`);
      }
    } catch (err) {
      setErrorOut(err.message || "Execution failed");
    } finally {
      setRunning(false);
    }
  };

  const handleFormatCode = () => {
    const formatted = currentEditorValue
      .split("\n")
      .map((line) => line.replace(/\s+$/, ""))
      .join("\n")
      .trimEnd() + "\n";
    setCurrentEditorValue(formatted);
    showToast("Code formatted");
  };

  const handleResetCode = () => {
    if (activeAssignment) {
      if (language === "web") {
        setWebHtml(activeAssignment.starterHtml || "");
        setWebCss(activeAssignment.starterCss || "");
        setWebJs(activeAssignment.starterJs || "");
      } else if (language === "python") {
        setPythonCode(activeAssignment.starterCode || "");
      } else {
        setJsCode(activeAssignment.starterCode || "");
      }
    } else if (activeChallenge) {
      if (language === "web") {
        setWebHtml(activeChallenge.starterHtml || "");
        setWebCss(activeChallenge.starterCss || "");
        setWebJs(activeChallenge.starterJs || "");
      } else if (language === "python") {
        setPythonCode(activeChallenge.starterCode || "");
      } else {
        setJsCode(activeChallenge.starterCode || "");
      }
    } else {
      if (language === "python") setPythonCode(DEFAULT_SNIPPETS.python);
      else if (language === "javascript") setJsCode(DEFAULT_SNIPPETS.javascript);
      else {
        setWebHtml(DEFAULT_SNIPPETS.web.html);
        setWebCss(DEFAULT_SNIPPETS.web.css);
        setWebJs(DEFAULT_SNIPPETS.web.js);
      }
    }
    setOutput("");
    setErrorOut("");
  };

  const handleSaveProject = async () => {
    if (savingProject) return;
    if (!projectTitle.trim()) return showToast("Enter a project name", "error");
    setSavingProject(true);
    try {
      const payload = {
        title: projectTitle.trim(),
        language,
        htmlCode: webHtml,
        cssCode: webCss,
        jsCode: language === "web" ? webJs : jsCode,
        pythonCode,
        lastOutput: output,
        lastError: errorOut
      };
      if (activeProjectId) {
        const res = await api.updateCodingProject(activeProjectId, payload);
        showToast("Project saved!");
        setActiveProjectId(res.data._id);
      } else {
        const res = await api.createCodingProject(payload);
        showToast("New project created & saved!");
        setActiveProjectId(res.data._id);
      }
      loadAll();
    } catch (err) {
      showToast(err.message || "Could not save project", "error");
    } finally {
      setSavingProject(false);
    }
  };

  const handleOpenProject = (proj) => {
    setActiveChallenge(null);
    setActiveAssignment(null);
    setActiveProjectId(proj._id);
    setProjectTitle(proj.title);
    setLanguage(proj.language || "python");
    setWebHtml(proj.htmlCode || DEFAULT_SNIPPETS.web.html);
    setWebCss(proj.cssCode || DEFAULT_SNIPPETS.web.css);
    if (proj.language === "web") setWebJs(proj.jsCode || "");
    else setJsCode(proj.jsCode || DEFAULT_SNIPPETS.javascript);
    setPythonCode(proj.pythonCode || DEFAULT_SNIPPETS.python);
    setOutput(proj.lastOutput || "");
    setErrorOut(proj.lastError || "");
    setSection("editor");
  };

  const handleDeleteProject = async (id) => {
    try {
      await api.deleteCodingProject(id);
      if (activeProjectId === id) setActiveProjectId(null);
      showToast("Project deleted");
      loadAll();
    } catch (err) {
      showToast(err.message || "Failed to delete project", "error");
    }
  };

  const handleOpenChallenge = (ch) => {
    setActiveAssignment(null);
    setActiveProjectId(null);
    setActiveChallenge(ch);
    setLanguage(ch.language);
    setStdin(ch.sampleInput || "");
    setCaseResults([]);
    setOutput("");
    setErrorOut("");
    if (ch.language === "web") {
      setWebHtml(ch.starterHtml || "");
      setWebCss(ch.starterCss || "");
      setWebJs(ch.starterJs || "");
    } else if (ch.language === "python") {
      setPythonCode(ch.starterCode || "");
    } else {
      setJsCode(ch.starterCode || "");
    }
    setSection("editor");
  };

  const handleOpenAssignment = (asg) => {
    setActiveChallenge(null);
    setActiveProjectId(null);
    setActiveAssignment(asg);
    setLanguage(asg.language);
    setStdin(asg.sampleInput || "");
    setCaseResults([]);
    setOutput("");
    setErrorOut("");
    const prev = asg.mySubmission;
    if (asg.language === "web") {
      setWebHtml(prev?.htmlCode ?? asg.starterHtml ?? "");
      setWebCss(prev?.cssCode ?? asg.starterCss ?? "");
      setWebJs(prev?.jsCode ?? asg.starterJs ?? "");
    } else if (asg.language === "python") {
      setPythonCode(prev?.code ?? asg.starterCode ?? "");
    } else {
      setJsCode(prev?.code ?? asg.starterCode ?? "");
    }
    setSection("editor");
  };

  const handleSubmitAssignment = async () => {
    if (!activeAssignment || submittingAssignment) return;
    setSubmittingAssignment(true);
    setMobilePane("output");
    try {
      const res = await api.submitStudentCodingAssignment(activeAssignment._id, {
        code: language === "python" ? pythonCode : jsCode,
        htmlCode: webHtml,
        cssCode: webCss,
        jsCode: webJs
      });
      const sub = res.data;
      setOutput(sub.stdout || "");
      setErrorOut(sub.stderr || "");
      setCaseResults(res.caseResults || []);
      setExecMeta(`Submitted: ${sub.resultStatus} · ${sub.passedCount}/${sub.totalCases} passed · Auto Score: ${sub.autoMarks}/${activeAssignment.maxMarks}`);
      showToast(`Code submitted: ${sub.resultStatus}`);
      loadAll();
    } catch (err) {
      showToast(err.message || "Submission failed", "error");
    } finally {
      setSubmittingAssignment(false);
    }
  };

  return (
    <div className={`coding-shell ${fullscreen ? "is-fullscreen" : ""}`}>
      <div className="card-box-head" style={{ marginBottom: 0 }}>
        <div>
          <h2 style={{ fontSize: 20, color: "#1b261d" }}>Coding Playground</h2>
          <p style={{ fontSize: 13, color: "#5b705d" }}>
            {user?.name} · Practice HTML, CSS, JavaScript &amp; Python in an isolated sandbox
          </p>
        </div>
        <div className="btn-group">
          <button type="button" className={section === "editor" ? "btn-primary" : "btn-soft"} onClick={() => setSection("editor")}>
            <Code2 size={14} /> Editor
          </button>
          <button type="button" className={section === "projects" ? "btn-primary" : "btn-soft"} onClick={() => setSection("projects")}>
            <FolderOpen size={14} /> My Projects ({projects.length})
          </button>
          <button type="button" className={section === "challenges" ? "btn-primary" : "btn-soft"} onClick={() => setSection("challenges")}>
            <Sparkles size={14} /> Challenges ({challenges.length})
          </button>
          <button type="button" className={section === "assignments" ? "btn-primary" : "btn-soft"} onClick={() => setSection("assignments")}>
            Lab Assignments ({assignments.length})
          </button>
        </div>
      </div>

      {section === "projects" && (
        <div className="cards-grid">
          {projects.length ? projects.map((p) => (
            <article key={p._id} className="item-card">
              <div className="item-card-top">
                <span className="badge badge-sage">{p.language.toUpperCase()}</span>
                <span className="badge badge-info">{(p.updatedAt || "").slice(0, 10)}</span>
              </div>
              <h3>{p.title}</h3>
              <p>{p.lastOutput ? `Last output: ${p.lastOutput.slice(0, 80)}` : "Saved coding project"}</p>
              <div className="event-actions">
                <button type="button" className="btn-primary" onClick={() => handleOpenProject(p)}>Reopen</button>
                <button type="button" className="icon-btn del" onClick={() => handleDeleteProject(p._id)} aria-label="Delete project">
                  <Trash2 size={14} />
                </button>
              </div>
            </article>
          )) : (
            <div className="card-box" style={{ gridColumn: "1 / -1" }}>
              <EmptyState icon={FolderOpen} title="No saved projects yet" description="Write code in the Editor and click Save Project to build your portfolio." />
            </div>
          )}
        </div>
      )}

      {section === "challenges" && (
        <div className="cards-grid">
          {challenges.map((ch) => (
            <article key={ch.id} className="item-card">
              <div className="item-card-top">
                <span className="badge badge-sage">{ch.language.toUpperCase()}</span>
                <span className="badge badge-info">{ch.difficulty}</span>
              </div>
              <h3>{ch.title}</h3>
              <p>{ch.description}</p>
              <div className="event-actions">
                <button type="button" className="btn-primary" onClick={() => handleOpenChallenge(ch)}>Solve Challenge</button>
              </div>
            </article>
          ))}
        </div>
      )}

      {section === "assignments" && (
        <div className="cards-grid">
          {assignments.length ? assignments.map((a) => (
            <article key={a._id} className="item-card">
              <div className="item-card-top">
                <span className="badge badge-sage">{a.subject}</span>
                <span className={`badge ${["Accepted", "Correct Code"].includes(a.mySubmission?.resultStatus) ? "badge-success" : ["Wrong Code", "Wrong Answer"].includes(a.mySubmission?.resultStatus) ? "badge-danger" : "badge-warn"}`}>
                  {a.mySubmission ? a.mySubmission.resultStatus : "Not Submitted"}
                </span>
              </div>
              <h3>{a.title}</h3>
              <p>{a.instructions}</p>
              <div className="att-mini-stats" style={{ margin: "6px 0" }}>
                <span className="att-mini-pill">{a.language.toUpperCase()}</span>
                <span className="att-mini-pill">Marks: {a.mySubmission?.marks ?? a.mySubmission?.autoMarks ?? "—"}/{a.maxMarks}</span>
                <span className="att-mini-pill">Due: {a.deadline}</span>
              </div>
              {a.mySubmission?.feedback && (
                <p style={{ fontSize: 12.5, color: "#344535", background: "#f6f8f4", padding: 8, borderRadius: 8 }}>
                  <strong>Teacher Feedback:</strong> {a.mySubmission.feedback}
                </p>
              )}
              <div className="event-actions">
                <button type="button" className="btn-primary" onClick={() => handleOpenAssignment(a)}>
                  {a.mySubmission ? "Open / Resubmit" : "Solve & Submit"}
                </button>
              </div>
            </article>
          )) : (
            <div className="card-box" style={{ gridColumn: "1 / -1" }}>
              <EmptyState icon={Code2} title="No coding lab assignments yet" description="Published programming assignments from your faculty will appear here." />
            </div>
          )}
        </div>
      )}

      {section === "editor" && (
        <div className="card-box coding-workspace">
          {(activeChallenge || activeAssignment) && (
            <div className="coding-task-banner">
              <div>
                <strong>{activeAssignment ? `Lab Assignment: ${activeAssignment.title}` : `Challenge: ${activeChallenge.title}`}</strong>
                <p>{activeAssignment ? activeAssignment.instructions : activeChallenge.description}</p>
              </div>
              <button
                type="button"
                className="btn-soft"
                onClick={() => {
                  setActiveChallenge(null);
                  setActiveAssignment(null);
                  setCaseResults([]);
                }}
              >
                Free Mode
              </button>
            </div>
          )}

          <div className="coding-toolbar">
            <div className="coding-toolbar-group">
              <select
                value={language}
                disabled={Boolean(activeAssignment)}
                onChange={(e) => {
                  setLanguage(e.target.value);
                  setOutput("");
                  setErrorOut("");
                }}
                aria-label="Programming language"
              >
                <option value="python">Python 3</option>
                <option value="javascript">JavaScript</option>
                <option value="web">HTML / CSS / JS</option>
              </select>

              {language === "web" && (
                <div className="btn-group">
                  {["html", "css", "js"].map((t) => (
                    <button key={t} type="button" className={webTab === t ? "btn-primary" : "btn-soft"} onClick={() => setWebTab(t)}>
                      {t.toUpperCase()}
                    </button>
                  ))}
                </div>
              )}

              {!activeChallenge && !activeAssignment && (
                <input
                  value={projectTitle}
                  onChange={(e) => setProjectTitle(e.target.value)}
                  placeholder="Project Name"
                  style={{ maxWidth: 180, padding: "6px 10px" }}
                />
              )}
            </div>

            <div className="coding-toolbar-group">
              <button type="button" className="btn-soft" onClick={handleFormatCode}>Format</button>
              <button type="button" className="btn-soft" onClick={() => setCurrentEditorValue("")}>Clear</button>
              <button type="button" className="btn-soft" onClick={handleResetCode}><RotateCcw size={14} /> Reset</button>
              {!activeChallenge && !activeAssignment && (
                <button type="button" className="btn-soft" onClick={handleSaveProject} disabled={savingProject}>
                  <Save size={14} /> {savingProject ? "Saving..." : "Save Project"}
                </button>
              )}
              <button type="button" className="btn-soft" onClick={() => setFullscreen((f) => !f)} aria-label="Toggle fullscreen">
                {fullscreen ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
              </button>
              <button type="button" className="btn-primary" onClick={handleRunCode} disabled={running}>
                <Play size={14} /> {running ? "Running..." : "Run Code"}
              </button>
              {activeAssignment && (
                <button type="button" className="btn-primary" style={{ background: "#1b261d" }} onClick={handleSubmitAssignment} disabled={submittingAssignment}>
                  <Send size={14} /> {submittingAssignment ? "Evaluating..." : "Submit Final Code"}
                </button>
              )}
            </div>
          </div>

          <div className="coding-mobile-tabs">
            <button type="button" className={mobilePane === "code" ? "btn-primary" : "btn-soft"} onClick={() => setMobilePane("code")}>
              Code Editor
            </button>
            <button type="button" className={mobilePane === "output" ? "btn-primary" : "btn-soft"} onClick={() => setMobilePane("output")}>
              Output Console
            </button>
          </div>

          <div className="coding-split">
            <div className={`coding-editor-pane ${mobilePane === "code" ? "is-mobile-active" : ""}`}>
              <CodeMirror
                value={currentEditorValue}
                height={fullscreen ? "66vh" : "380px"}
                extensions={extensions}
                onChange={setCurrentEditorValue}
                basicSetup={{ lineNumbers: true, autocompletion: true, indentOnInput: true }}
              />
              {language !== "web" && (
                <div className="coding-stdin-box">
                  <label>Program Input (stdin, optional)</label>
                  <textarea rows={2} value={stdin} onChange={(e) => setStdin(e.target.value)} placeholder="Enter input lines if your program calls input()..." />
                </div>
              )}
            </div>

            <div className={`coding-output-pane ${mobilePane === "output" ? "is-mobile-active" : ""}`}>
              <div className="coding-output-head">
                <span><Terminal size={14} /> {language === "web" ? "Sandboxed Live Preview" : "Output Console"}</span>
                {execMeta && <span className="badge badge-sage">{execMeta}</span>}
              </div>

              {language === "web" ? (
                <iframe
                  title="Hillsinai Web Sandbox Preview"
                  sandbox="allow-scripts"
                  srcDoc={webSrcDoc || buildSandboxedHtml()}
                  className="coding-web-iframe"
                />
              ) : (
                <div className="coding-console-body">
                  {output && <pre className="coding-stdout">{output}</pre>}
                  {errorOut && <pre className="coding-stderr">{errorOut}</pre>}
                  {!output && !errorOut && <p className="coding-placeholder">Click &ldquo;Run Code&rdquo; to execute in the isolated sandbox.</p>}

                  {caseResults.length > 0 && (
                    <div className="coding-cases-list">
                      {caseResults.map((cr) => (
                        <div key={cr.index} className={`coding-case-pill ${cr.passed ? "is-pass" : "is-fail"}`}>
                          <span>Case #{cr.index}: {cr.status}</span>
                          {!cr.isHidden && !cr.passed && (
                            <small>Expected: {cr.expectedOutput} | Got: {cr.actualOutput || "(empty)"}</small>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
