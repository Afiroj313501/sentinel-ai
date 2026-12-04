import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  ChevronDown,
  Download,
  ExternalLink,
  FileCode2,
  GitBranch,
  Layers,
  Lock,
  LogOut,
  ShieldCheck,
  Terminal,
} from "lucide-react";
import { useAuth } from "../context/useAuth";
import ThemeToggle from "../components/common/ThemeToggle";

interface DemoFinding {
  id: string;
  title: string;
  scanner: string;
  severity: "critical" | "high" | "medium";
  confidence: string;
  cwe: string;
  file: string;
  line: number;
  snippetBefore: { num: number; code: string; flagged?: boolean }[];
  explanation: string;
  diff: { type: "del" | "add" | "context"; num?: number; code: string }[];
}

const DEMO_FINDINGS: DemoFinding[] = [
  {
    id: "sql-injection",
    title: "SQL injection via unsanitized formatted string",
    scanner: "Semgrep & Bandit",
    severity: "critical",
    confidence: "High",
    cwe: "CWE-89",
    file: "backend/app/auth/routes.py",
    line: 42,
    snippetBefore: [
      { num: 40, code: "def authenticate_user(email: str, password_hash: str):" },
      { num: 41, code: "    # Execute raw formatted query" },
      {
        num: 42,
        code: "    query = f\"SELECT * FROM users WHERE email = '{email}' AND password_hash = '{password_hash}'\"",
        flagged: true,
      },
      { num: 43, code: "    return db.session.execute(query).first()" },
    ],
    explanation:
      "Unsanitized user input `email` is interpolated directly into a raw SQL statement. An attacker can supply a payload such as `' OR '1'='1` to bypass authentication and read table rows.",
    diff: [
      {
        type: "del",
        num: 42,
        code: "-    query = f\"SELECT * FROM users WHERE email = '{email}' AND password_hash = '{password_hash}'\"",
      },
      { type: "del", num: 43, code: "-    return db.session.execute(query).first()" },
      {
        type: "add",
        num: 42,
        code: "+    query = select(User).where(User.email == email, User.password_hash == password_hash)",
      },
      { type: "add", num: 43, code: "+    return db.session.scalars(query).first()" },
    ],
  },
  {
    id: "insecure-deserialization",
    title: "Arbitrary code execution via pickle deserialization",
    scanner: "Bandit (B301)",
    severity: "high",
    confidence: "High",
    cwe: "CWE-502",
    file: "backend/app/tasks/worker.py",
    line: 19,
    snippetBefore: [
      { num: 17, code: "def process_incoming_job(raw_payload: bytes):" },
      { num: 18, code: "    # Parse payload from Redis task queue" },
      { num: 19, code: "    task_data = pickle.loads(raw_payload)", flagged: true },
      { num: 20, code: "    execute_task(task_data)" },
    ],
    explanation:
      "Python `pickle` deserialization can execute arbitrary bytecode during object reconstruction. Tampered messages in the task queue lead to remote code execution.",
    diff: [
      { type: "del", num: 19, code: "-    task_data = pickle.loads(raw_payload)" },
      { type: "add", num: 19, code: "+    task_data = json.loads(raw_payload.decode('utf-8'))" },
      { type: "add", num: 20, code: "+    validate_job_schema(task_data)" },
    ],
  },
  {
    id: "dependency-vulnerability",
    title: "Template sandboxing bypass in dependency",
    scanner: "pip-audit & npm audit",
    severity: "high",
    confidence: "Confirmed",
    cwe: "CWE-79",
    file: "requirements.txt",
    line: 8,
    snippetBefore: [
      { num: 6, code: "fastapi==0.115.0" },
      { num: 7, code: "pydantic==2.9.2" },
      { num: 8, code: "jinja2==2.11.2", flagged: true },
      { num: 9, code: "sqlalchemy==2.0.35" },
    ],
    explanation:
      "Jinja2 prior to 2.11.3 contains a sandbox bypass vulnerability that allows crafted templates to trigger cross-site scripting or unauthorized method calls.",
    diff: [
      { type: "del", num: 8, code: "-jinja2==2.11.2" },
      { type: "add", num: 8, code: "+jinja2>=2.11.3, <3.0.0" },
    ],
  },
];

const SCANNER_ENGINES = [
  {
    name: "Bandit",
    category: "Python SAST",
    badge: "AST analyzer",
    description:
      "AST-level static security scanner for Python code, detecting hardcoded secrets, unsafe cryptography, eval calls, and insecure deserialization.",
    tags: ["OWASP Top 10", "CWE taxonomy"],
  },
  {
    name: "Semgrep",
    category: "Polyglot rules",
    badge: "Pattern engine",
    description:
      "Static analysis engine that matches multi-token semantic patterns across Python, JavaScript, and TypeScript codebases.",
    tags: ["Semantic rules", "Multi-language"],
  },
  {
    name: "pip-audit",
    category: "Python packages",
    badge: "PyPA advisory",
    description:
      "Audits Python dependencies and lockfiles against the Python Packaging Advisory Database to surface known CVEs.",
    tags: ["Known CVEs", "Lockfile audit"],
  },
  {
    name: "npm audit",
    category: "Node.js ecosystem",
    badge: "NPM advisory",
    description:
      "Inspects package.json and lockfiles to identify vulnerable direct and transitive dependencies before deployment.",
    tags: ["Transitive deps", "Manifest scan"],
  },
];

const WORKFLOW_STEPS = [
  {
    step: "01",
    title: "Ingest repository",
    description:
      "Upload a codebase ZIP archive or submit a public GitHub URL. Files are unpacked in an isolated scratch directory without executing untrusted code.",
  },
  {
    step: "02",
    title: "Multi-engine analysis",
    description:
      "Bandit, Semgrep, pip-audit, and npm audit run concurrently with subprocess timeouts, resource caps, and file count limits.",
  },
  {
    step: "03",
    title: "Explanations and patches",
    description:
      "Inspect flagged source snippets with normalized severity ratings. Generate root-cause explanations and git-ready diffs for human review.",
  },
  {
    step: "04",
    title: "Audit-ready export",
    description:
      "Export standardized JSON reports for CI pipelines or Markdown summaries for security audits and team reviews.",
  },
];

const CAPABILITIES = [
  {
    icon: Lock,
    title: "Zero-execution sandbox",
    description:
      "Uploaded archives and cloned repositories are parsed through static AST and manifest readers. No foreign binaries or build scripts are executed.",
  },
  {
    icon: FileCode2,
    title: "Explanations and patch diffs",
    description:
      "Inspect concise root-cause explanations alongside git-ready unified diffs. AI outputs are stored separately, labeled, and left for human review.",
  },
  {
    icon: GitBranch,
    title: "GitHub and ZIP ingestion",
    description:
      "Scan public GitHub repositories by URL, target specific branches or subpaths, or upload compressed repository archives directly.",
  },
  {
    icon: Download,
    title: "Audit-ready reports",
    description:
      "Download structured JSON outputs for CI/CD pipelines or generate clean Markdown summaries for security reviews and compliance deliverables.",
  },
  {
    icon: Layers,
    title: "Normalized severity scoring",
    description:
      "Unified severity and confidence indicators bring disparate scanner outputs into one workspace with CWE and file-path filtering.",
  },
  {
    icon: Terminal,
    title: "Subprocess and concurrency caps",
    description:
      "Protected against resource exhaustion through strict file count limits, extraction timeouts, and bounded concurrent scanner execution.",
  },
];

const FAQ_ITEMS = [
  {
    q: "Does Sentinel AI execute untrusted code from uploaded repositories?",
    a: "No. Sentinel AI never executes untrusted code. Repositories are extracted into an isolated scratch directory and analyzed via static AST parsers and dependency manifest readers with strict file size, file count, and subprocess timeout limits.",
  },
  {
    q: "How are AI fix suggestions generated and validated?",
    a: "Explanations and patch suggestions are generated separately from scanner evidence using structured prompts scoped to the finding and surrounding snippet. Suggestions are labeled as AI-generated and are never applied automatically.",
  },
  {
    q: "Can I scan both ZIP archives and public GitHub repositories?",
    a: "Yes. You can upload a .zip repository archive or submit a public GitHub repository URL, including specific branches and subpaths.",
  },
  {
    q: "What vulnerability classification standards are supported?",
    a: "Findings are normalized with severity levels (Critical, High, Medium, Low), confidence ratings, scanner rule IDs, and Common Weakness Enumeration (CWE) identifiers such as CWE-89 and CWE-79.",
  },
  {
    q: "Can I export scan findings for compliance or CI pipelines?",
    a: "Yes. Completed scans can be exported as machine-readable JSON or Markdown reports, with an option to include or exclude AI-generated remediation notes.",
  },
];

function BrandLogoMark() {
  return (
    <div className="brand-mark">
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M12 2.8 20 6v5.8c0 4.7-3.4 7.7-8 9.5-4.6-1.8-8-4.8-8-9.5V6l8-3.2Z" />
        <path d="m8.3 12 2.4 2.4 5-5.2" />
      </svg>
    </div>
  );
}

export default function Landing() {
  const { user, logout } = useAuth();
  const [selectedDemo, setSelectedDemo] = useState<DemoFinding>(DEMO_FINDINGS[0]);
  const [activeFaq, setActiveFaq] = useState<number | null>(null);

  useEffect(() => {
    document.title = "Sentinel AI — Code security platform";
  }, []);

  const toggleFaq = (index: number) => {
    setActiveFaq(activeFaq === index ? null : index);
  };

  return (
    <div className="landing-root">
      {/* Top Navigation */}
      <header className="landing-nav-bar">
        <div className="landing-container landing-nav-content">
          <Link to="/" className="brand" style={{ padding: 0 }}>
            <BrandLogoMark />
            <div>
              <div className="brand-name">
                sentinel<span style={{ color: "var(--muted)" }}>.ai</span>
              </div>
            </div>
          </Link>

          <nav className="landing-nav-links" aria-label="Landing Navigation">
            <a href="#preview">Inspector</a>
            <a href="#engines">Engines</a>
            <a href="#workflow">How it works</a>
            <a href="#security">Security</a>
            <a href="#faq">FAQ</a>
          </nav>

          <div className="landing-nav-actions">
            <ThemeToggle />
            {user ? (
              <>
                <Link to="/overview" className="btn btn-primary btn-sm">
                  <span>Open workspace</span>
                  <ArrowRight size={16} strokeWidth={1.5} />
                </Link>
                <button
                  type="button"
                  onClick={logout}
                  className="btn btn-ghost btn-sm"
                  title="Sign out"
                >
                  <LogOut size={16} strokeWidth={1.5} />
                </button>
              </>
            ) : (
              <>
                <Link
                  to="/login"
                  className="text-btn"
                  style={{ color: "var(--text-secondary)", padding: "0 8px" }}
                >
                  Sign in
                </Link>
                <Link to="/register" className="btn btn-primary btn-sm">
                  <span>Get started</span>
                  <ArrowRight size={16} strokeWidth={1.5} />
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="hero-editorial">
        <div className="landing-container">
          <div className="hero-copy">
            <h1 className="hero-headline">
              Static code security with reviewable patch diffs
            </h1>
            <p className="hero-subhead">
              Scan repository ZIPs or public GitHub branches without executing untrusted code.
              Sentinel AI unifies Bandit, Semgrep, pip-audit, and npm audit to surface findings,
              explain root causes, and draft git patches for human review.
            </p>
            <div className="hero-actions">
              {user ? (
                <Link to="/overview" className="btn btn-primary btn-lg">
                  <span>Open workspace</span>
                  <ArrowRight size={16} strokeWidth={1.5} />
                </Link>
              ) : (
                <Link to="/register" className="btn btn-primary btn-lg">
                  <span>Start a security scan</span>
                  <ArrowRight size={16} strokeWidth={1.5} />
                </Link>
              )}
              <a
                href="https://github.com/Afiroj313501/sentinel-ai"
                target="_blank"
                rel="noreferrer"
                className="btn btn-ghost btn-lg"
              >
                <span>View on GitHub</span>
                <ExternalLink size={16} strokeWidth={1.5} />
              </a>
            </div>
            <div className="hero-meta mono">
              <span>Zero untrusted execution</span>
              <span aria-hidden="true">·</span>
              <span>4 static engines</span>
              <span aria-hidden="true">·</span>
              <span>Human-reviewed patches</span>
            </div>
          </div>

          {/* Centerpiece Product Inspector */}
          <div className="inspector-frame" id="preview">
            <div className="inspector-topbar">
              <div className="inspector-title">
                <Terminal size={16} strokeWidth={1.5} style={{ color: "var(--accent)" }} />
                <span>Finding inspector</span>
              </div>
              <div className="inspector-status mono">
                <span className="status-dot dot-ok" aria-hidden="true" />
                <span>4 engines ready</span>
              </div>
            </div>

            <div className="inspector-split">
              {/* Left Rail: Finding List */}
              <div className="inspector-rail" role="tablist" aria-label="Sample findings">
                <div className="inspector-rail-label">Sample findings</div>
                {DEMO_FINDINGS.map((demo) => {
                  const active = selectedDemo.id === demo.id;
                  return (
                    <button
                      key={demo.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      className={`inspector-item sev-rule-${demo.severity}${active ? " active" : ""}`}
                      onClick={() => setSelectedDemo(demo)}
                    >
                      <div className="inspector-item-top">
                        <span className="mono">{demo.cwe}</span>
                        <span className={`severity-chip sev-${demo.severity}`}>
                          {demo.severity}
                        </span>
                      </div>
                      <div className="inspector-item-title">{demo.title}</div>
                      <div className="inspector-item-file mono">
                        {demo.file}:{demo.line}
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Right Pane: Code, Analysis & Diff */}
              <div className="inspector-detail" role="tabpanel">
                <div className="inspector-detail-head">
                  <div>
                    <div className="inspector-detail-title">{selectedDemo.title}</div>
                    <div className="inspector-detail-meta mono">
                      <span>{selectedDemo.file}:{selectedDemo.line}</span>
                      <span>·</span>
                      <span>{selectedDemo.scanner}</span>
                      <span>·</span>
                      <span>{selectedDemo.confidence} confidence</span>
                    </div>
                  </div>
                  <span className={`severity-chip sev-${selectedDemo.severity}`}>
                    {selectedDemo.severity}
                  </span>
                </div>

                <div className="inspector-block">
                  <div className="inspector-block-label">Source context</div>
                  <div className="snippet">
                    {selectedDemo.snippetBefore.map((row) => (
                      <div
                        key={row.num}
                        className={`snippet-row ${row.flagged ? "flagged" : ""}`}
                      >
                        <span className="snippet-num">{row.num}</span>
                        <span className="snippet-code">{row.code}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="inspector-block">
                  <div className="inspector-block-head">
                    <span className="inspector-block-label">Root cause analysis</span>
                    <span className="ai-tag">AI note</span>
                  </div>
                  <p className="inspector-explanation">{selectedDemo.explanation}</p>
                </div>

                <div className="inspector-block">
                  <div className="inspector-block-head">
                    <span className="inspector-block-label">Suggested patch</span>
                    <span className="ai-tag">Human review required</span>
                  </div>
                  <div className="diff">
                    <div className="diff-file">--- a/{selectedDemo.file}</div>
                    <div className="diff-file">+++ b/{selectedDemo.file}</div>
                    {selectedDemo.diff.map((row, idx) => (
                      <div
                        key={idx}
                        className={`diff-row ${
                          row.type === "add" ? "diff-add" : row.type === "del" ? "diff-del" : ""
                        }`}
                      >
                        <span className="diff-num">{row.num ?? " "}</span>
                        <span className="diff-sign">
                          {row.type === "add" ? "+" : row.type === "del" ? "-" : " "}
                        </span>
                        <span className="diff-code">{row.code.replace(/^[+-]\s*/, "")}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Engines: Asymmetric Split + Hairline Spec List */}
      <section className="landing-section border-top-line" id="engines">
        <div className="landing-container editorial-split">
          <div className="editorial-aside">
            <div className="eyebrow">Multi-engine architecture</div>
            <h2 className="section-title">Four deterministic engines</h2>
            <p className="editorial-lead">
              Sentinel AI orchestrates static analysis tools and dependency audit feeds into one
              deduplicated finding stream, normalized with CWE identifiers and confidence ratings.
            </p>
          </div>

          <div className="spec-list">
            {SCANNER_ENGINES.map((engine) => (
              <div key={engine.name} className="spec-row">
                <div className="spec-row-head">
                  <div className="spec-name-group">
                    <h3 className="spec-name">{engine.name}</h3>
                    <span className="spec-cat mono">{engine.category}</span>
                  </div>
                  <span className="pill pill-idle">{engine.badge}</span>
                </div>
                <p className="spec-desc">{engine.description}</p>
                <div className="spec-tags">
                  {engine.tags.map((tag) => (
                    <span key={tag} className="tag-chip mono">
                      {tag}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How It Works: 4-Column Top-Ruled Rail */}
      <section className="landing-section bg-contrast" id="workflow">
        <div className="landing-container">
          <div className="section-head-left">
            <div className="eyebrow">Deterministic pipeline</div>
            <h2 className="section-title">How Sentinel AI scans repositories</h2>
          </div>

          <div className="pipeline-rail">
            {WORKFLOW_STEPS.map((step) => (
              <div key={step.step} className="pipeline-step">
                <div className="pipeline-step-num mono">{step.step}</div>
                <h3 className="pipeline-step-title">{step.title}</h3>
                <p className="pipeline-step-desc">{step.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Isolation & Capabilities */}
      <section className="landing-section" id="security">
        <div className="landing-container">
          <div className="isolation-band">
            <div className="isolation-copy">
              <div className="isolation-badge">
                <ShieldCheck size={16} strokeWidth={1.5} style={{ color: "var(--green)" }} />
                <span>Isolation enforced at every layer</span>
              </div>
              <h2 className="section-title">Built for untrusted codebases</h2>
              <p className="editorial-lead">
                Every repository is treated as untrusted. Archives are extracted with path-traversal
                guards, scanners run in bounded subprocesses with timeouts, and AI prompts receive
                only the localized vulnerability snippet.
              </p>
            </div>

            <div className="isolation-metrics">
              <div className="metric-cell">
                <strong>0%</strong>
                <span>Untrusted code executed</span>
              </div>
              <div className="metric-cell">
                <strong>4</strong>
                <span>Concurrent static engines</span>
              </div>
              <div className="metric-cell">
                <strong>100%</strong>
                <span>Human review preserved</span>
              </div>
            </div>
          </div>

          <div className="cap-grid" id="features">
            {CAPABILITIES.map((cap) => {
              const Icon = cap.icon;
              return (
                <div key={cap.title} className="cap-cell">
                  <div className="cap-head">
                    <Icon size={16} strokeWidth={1.5} style={{ color: "var(--accent)" }} />
                    <h3>{cap.title}</h3>
                  </div>
                  <p>{cap.description}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* FAQ: Hairline Accordion */}
      <section className="landing-section bg-contrast" id="faq">
        <div className="landing-container editorial-split">
          <div className="editorial-aside">
            <div className="eyebrow">Questions</div>
            <h2 className="section-title">Architecture and security</h2>
            <p className="editorial-lead">
              How scans, subprocess isolation, and patch suggestions work under the hood.
            </p>
          </div>

          <div className="faq-list">
            {FAQ_ITEMS.map((item, index) => {
              const isOpen = activeFaq === index;
              return (
                <div key={index} className="faq-row">
                  <button
                    type="button"
                    className="faq-question-btn"
                    onClick={() => toggleFaq(index)}
                    aria-expanded={isOpen}
                  >
                    <span>{item.q}</span>
                    <ChevronDown
                      size={16}
                      strokeWidth={1.5}
                      className="faq-chevron"
                      style={{ transform: isOpen ? "rotate(180deg)" : "none" }}
                    />
                  </button>
                  {isOpen && (
                    <div className="faq-answer-plain">
                      <p>{item.a}</p>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Final Call to Action */}
      <section className="landing-cta-band">
        <div className="landing-container cta-band-inner">
          <div>
            <h2 className="section-title" style={{ marginTop: 0 }}>
              Scan your repository
            </h2>
            <p className="editorial-lead" style={{ margin: 0 }}>
              Uncover vulnerabilities across Python and JavaScript codebases and review git-ready
              patches in minutes.
            </p>
          </div>
          <div className="cta-band-actions">
            {user ? (
              <Link to="/overview" className="btn btn-primary btn-lg">
                <span>Open workspace</span>
                <ArrowRight size={16} strokeWidth={1.5} />
              </Link>
            ) : (
              <>
                <Link to="/register" className="btn btn-primary btn-lg">
                  <span>Create account</span>
                  <ArrowRight size={16} strokeWidth={1.5} />
                </Link>
                <Link to="/login" className="btn btn-ghost btn-lg">
                  <span>Sign in</span>
                </Link>
              </>
            )}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="landing-footer">
        <div className="landing-container landing-footer-content">
          <div className="landing-footer-brand">
            <div className="brand" style={{ padding: 0 }}>
              <BrandLogoMark />
              <div className="brand-name">
                sentinel<span style={{ color: "var(--muted)" }}>.ai</span>
              </div>
            </div>
            <p className="footer-desc">
              Multi-engine static analysis and reviewable vulnerability remediation
            </p>
          </div>

          <div className="landing-footer-links">
            <div>
              <div className="footer-col-title">Product</div>
              <ul>
                <li><a href="#preview">Inspector</a></li>
                <li><a href="#engines">Engines</a></li>
                <li><a href="#workflow">How it works</a></li>
                <li><a href="#features">Capabilities</a></li>
              </ul>
            </div>
            <div>
              <div className="footer-col-title">Workspace</div>
              <ul>
                <li><Link to="/login">Sign in</Link></li>
                <li><Link to="/register">Create account</Link></li>
                <li><Link to="/overview">Overview</Link></li>
                <li><Link to="/new">New scan</Link></li>
              </ul>
            </div>
            <div>
              <div className="footer-col-title">Developers</div>
              <ul>
                <li>
                  <a href="https://github.com/Afiroj313501/sentinel-ai" target="_blank" rel="noreferrer">
                    GitHub repo
                  </a>
                </li>
                <li>
                  <a href="https://github.com/Afiroj313501/sentinel-ai#readme" target="_blank" rel="noreferrer">
                    Documentation
                  </a>
                </li>
                <li><a href="#security">Security specs</a></li>
              </ul>
            </div>
          </div>
        </div>

        <div className="landing-container landing-footer-bottom">
          <p className="muted small" style={{ margin: 0 }}>
            © 2026 Sentinel AI · MIT License
          </p>
          <div style={{ display: "flex", gap: 16 }}>
            <a
              href="https://github.com/Afiroj313501/sentinel-ai"
              target="_blank"
              rel="noreferrer"
              className="muted small"
              style={{ textDecoration: "none" }}
            >
              GitHub
            </a>
            <a href="#security" className="muted small" style={{ textDecoration: "none" }}>
              Security
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
