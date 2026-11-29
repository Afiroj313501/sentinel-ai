import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  Cpu,
  Download,
  ExternalLink,
  FileCode2,
  FolderArchive,
  GitBranch,
  Layers,
  Lock,
  LogOut,
  Shield,
  ShieldAlert,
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
    tags: ["OWASP Top 10", "CWE taxonomy", "Confidence rating"],
  },
  {
    name: "Semgrep",
    category: "Polyglot rules",
    badge: "Pattern engine",
    description:
      "Static analysis engine that matches multi-token semantic patterns across Python, JavaScript, and TypeScript codebases.",
    tags: ["Semantic rules", "Multi-language", "Rule IDs"],
  },
  {
    name: "pip-audit",
    category: "Python packages",
    badge: "PyPA advisory",
    description:
      "Audits Python dependencies and lockfiles against the Python Packaging Advisory Database to surface known CVEs.",
    tags: ["Known CVEs", "Lockfile audit", "Advisory sync"],
  },
  {
    name: "npm audit",
    category: "Node.js ecosystem",
    badge: "NPM advisory",
    description:
      "Inspects package.json and lockfiles to identify vulnerable direct and transitive dependencies before deployment.",
    tags: ["Transitive deps", "Advisory lookup", "Manifest scan"],
  },
];

const WORKFLOW_STEPS = [
  {
    step: "01",
    title: "Ingest repository",
    description:
      "Upload a codebase ZIP archive or submit a public GitHub URL. Files are unpacked in an isolated scratch directory without executing untrusted code.",
    icon: FolderArchive,
  },
  {
    step: "02",
    title: "Multi-engine analysis",
    description:
      "Bandit, Semgrep, pip-audit, and npm audit run concurrently with subprocess timeouts, resource caps, and file count limits.",
    icon: Cpu,
  },
  {
    step: "03",
    title: "Explanations and patches",
    description:
      "Inspect flagged source snippets with normalized severity ratings. Generate root-cause explanations and git-ready diffs for human review.",
    icon: FileCode2,
  },
  {
    step: "04",
    title: "Audit-ready export",
    description:
      "Export standardized JSON reports for CI pipelines or Markdown summaries for security audits and team reviews.",
    icon: Download,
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
          <Link to="/" className="brand">
            <BrandLogoMark />
            <div>
              <div className="brand-name">
                sentinel<span style={{ color: "var(--muted)" }}>.ai</span>
              </div>
              <div className="brand-sub">Code security</div>
            </div>
          </Link>

          <nav className="landing-nav-links" aria-label="Landing Navigation">
            <a href="#features">Features</a>
            <a href="#engines">Engines</a>
            <a href="#workflow">How it works</a>
            <a href="#preview">Inspector</a>
            <a href="#security">Security</a>
            <a href="#faq">FAQ</a>
          </nav>

          <div className="landing-nav-actions">
            <ThemeToggle />
            {user ? (
              <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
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
              </div>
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
      <section className="landing-hero-section">
        <div className="landing-container landing-hero-grid">
          <div className="landing-hero-text">
            <h1 className="landing-title">
              Static code security with reviewable patch diffs
            </h1>

            <p className="landing-lead">
              Scan repository ZIPs or public GitHub branches without executing untrusted code.
              Sentinel AI unifies Bandit, Semgrep, pip-audit, and npm audit to surface findings,
              explain root causes, and draft git patches for human review.
            </p>

            <div className="landing-hero-cta">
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

            <div className="landing-trust-row">
              <div className="trust-item">
                <CheckCircle2 size={16} strokeWidth={1.5} style={{ color: "var(--green)" }} />
                <span>Zero untrusted execution</span>
              </div>
              <div className="trust-item">
                <CheckCircle2 size={16} strokeWidth={1.5} style={{ color: "var(--green)" }} />
                <span>4 static engines</span>
              </div>
              <div className="trust-item">
                <CheckCircle2 size={16} strokeWidth={1.5} style={{ color: "var(--green)" }} />
                <span>Human-reviewed patches</span>
              </div>
            </div>
          </div>

          {/* Hero Live Inspector */}
          <div className="landing-hero-mockup" id="preview">
            <div className="mockup-window">
              <div className="mockup-header">
                <div className="mockup-dots">
                  <span className="dot dot-red" />
                  <span className="dot dot-yellow" />
                  <span className="dot dot-green" />
                </div>
                <div className="mockup-title">
                  <Shield size={16} strokeWidth={1.5} />
                  <span>Finding inspector</span>
                </div>
                <span className="mono small muted">{selectedDemo.cwe}</span>
              </div>

              {/* Demo Tabs */}
              <div className="mockup-tabs">
                {DEMO_FINDINGS.map((demo) => (
                  <button
                    key={demo.id}
                    type="button"
                    className={`mockup-tab ${selectedDemo.id === demo.id ? "active" : ""}`}
                    onClick={() => setSelectedDemo(demo)}
                  >
                    <span>{demo.cwe}</span>
                    <span className="tab-scanner-badge">{demo.scanner.split(" ")[0]}</span>
                  </button>
                ))}
              </div>

              {/* Finding Summary Bar */}
              <div className="mockup-finding-bar">
                <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                  <span
                    className={`severity-chip ${
                      selectedDemo.severity === "critical"
                        ? "sev-critical"
                        : selectedDemo.severity === "high"
                        ? "sev-high"
                        : "sev-medium"
                    }`}
                  >
                    {selectedDemo.severity}
                  </span>
                  <span style={{ fontSize: 13, fontWeight: 500 }}>{selectedDemo.title}</span>
                </div>
                <div className="mono" style={{ display: "flex", gap: 8, fontSize: 12, color: "var(--muted)" }}>
                  <span>
                    {selectedDemo.file}:{selectedDemo.line}
                  </span>
                  <span>·</span>
                  <span>{selectedDemo.confidence} confidence</span>
                </div>
              </div>

              {/* Code Snippet Box */}
              <div className="mockup-code-wrap">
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

              {/* Remediation Panels */}
              <div className="mockup-ai-box">
                <div className="ai-panel">
                  <div className="ai-head">
                    <div className="ai-title">
                      <Terminal size={16} strokeWidth={1.5} />
                      <span>Root cause analysis</span>
                    </div>
                    <span className="ai-tag">AI note</span>
                  </div>
                  <p style={{ margin: "8px 0 0", fontSize: 12, color: "var(--text-secondary)", lineHeight: 1.55 }}>
                    {selectedDemo.explanation}
                  </p>
                </div>

                <div className="fix-panel" style={{ marginTop: 12 }}>
                  <div className="ai-head" style={{ marginBottom: 8 }}>
                    <div className="ai-title">
                      <FileCode2 size={16} strokeWidth={1.5} />
                      <span>Suggested patch</span>
                    </div>
                    <span className="ai-tag">Review required</span>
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

      {/* Analysis Engines Section */}
      <section className="landing-section" id="engines">
        <div className="landing-container">
          <div className="section-head text-center">
            <div className="eyebrow">Multi-engine architecture</div>
            <h2 className="section-title">Four deterministic analysis engines</h2>
            <p className="section-lead">
              Sentinel AI orchestrates static analysis tools and dependency audit feeds into one
              deduplicated finding stream
            </p>
          </div>

          <div className="engines-grid">
            {SCANNER_ENGINES.map((engine) => (
              <div key={engine.name} className="engine-card">
                <div>
                  <div className="engine-top">
                    <div className="engine-icon-wrap">
                      <ShieldAlert size={16} strokeWidth={1.5} />
                    </div>
                    <span className="pill pill-idle">{engine.badge}</span>
                  </div>
                  <div style={{ marginTop: 16 }}>
                    <div className="engine-category">{engine.category}</div>
                    <h3 className="engine-name">{engine.name}</h3>
                    <p className="engine-desc">{engine.description}</p>
                  </div>
                </div>
                <div className="engine-tags">
                  {engine.tags.map((tag) => (
                    <span key={tag} className="tag-chip">
                      {tag}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How It Works Pipeline */}
      <section className="landing-section bg-contrast" id="workflow">
        <div className="landing-container">
          <div className="section-head text-center">
            <div className="eyebrow">Deterministic pipeline</div>
            <h2 className="section-title">How Sentinel AI scans repositories</h2>
            <p className="section-lead">
              From archive ingestion to patch review, every step enforces subprocess limits with
              zero untrusted code execution
            </p>
          </div>

          <div className="workflow-steps-grid">
            {WORKFLOW_STEPS.map((step) => {
              const Icon = step.icon;
              return (
                <div key={step.step} className="workflow-card">
                  <div className="workflow-num">{step.step}</div>
                  <div className="workflow-icon">
                    <Icon size={16} strokeWidth={1.5} />
                  </div>
                  <h3 className="workflow-title">{step.title}</h3>
                  <p className="workflow-desc">{step.description}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Key Features Matrix */}
      <section className="landing-section" id="features">
        <div className="landing-container">
          <div className="section-head text-center">
            <div className="eyebrow">Built for code review</div>
            <h2 className="section-title">Signal over scanner noise</h2>
            <p className="section-lead">
              Normalize findings across languages, verify exploitability in context, and export
              clean remediation diffs
            </p>
          </div>

          <div className="features-grid">
            <div className="feature-card">
              <div className="feature-icon" style={{ background: "var(--panel2)", color: "var(--text-secondary)" }}>
                <Lock size={16} strokeWidth={1.5} />
              </div>
              <h3 className="feature-heading">Zero-execution sandbox</h3>
              <p className="feature-body">
                Uploaded archives and cloned repositories are parsed through static AST and manifest
                readers. No foreign binaries or build scripts are executed.
              </p>
            </div>

            <div className="feature-card">
              <div className="feature-icon" style={{ background: "var(--panel2)", color: "var(--text-secondary)" }}>
                <FileCode2 size={16} strokeWidth={1.5} />
              </div>
              <h3 className="feature-heading">Explanations and patch diffs</h3>
              <p className="feature-body">
                Inspect concise root-cause explanations alongside git-ready unified diffs. AI outputs
                are stored separately, labeled, and left for human review.
              </p>
            </div>

            <div className="feature-card">
              <div className="feature-icon" style={{ background: "var(--panel2)", color: "var(--text-secondary)" }}>
                <GitBranch size={16} strokeWidth={1.5} />
              </div>
              <h3 className="feature-heading">GitHub and ZIP ingestion</h3>
              <p className="feature-body">
                Scan public GitHub repositories by URL, target specific branches or subpaths, or
                upload compressed repository archives directly.
              </p>
            </div>

            <div className="feature-card">
              <div className="feature-icon" style={{ background: "var(--panel2)", color: "var(--text-secondary)" }}>
                <Download size={16} strokeWidth={1.5} />
              </div>
              <h3 className="feature-heading">Audit-ready reports</h3>
              <p className="feature-body">
                Download structured JSON outputs for CI/CD pipelines or generate clean Markdown
                summaries for security reviews and compliance deliverables.
              </p>
            </div>

            <div className="feature-card">
              <div className="feature-icon" style={{ background: "var(--panel2)", color: "var(--text-secondary)" }}>
                <Layers size={16} strokeWidth={1.5} />
              </div>
              <h3 className="feature-heading">Normalized severity scoring</h3>
              <p className="feature-body">
                Unified severity and confidence indicators bring disparate scanner outputs into one
                workspace with CWE and file-path filtering.
              </p>
            </div>

            <div className="feature-card">
              <div className="feature-icon" style={{ background: "var(--panel2)", color: "var(--text-secondary)" }}>
                <Terminal size={16} strokeWidth={1.5} />
              </div>
              <h3 className="feature-heading">Subprocess and concurrency caps</h3>
              <p className="feature-body">
                Protected against resource exhaustion through strict file count limits, extraction
                timeouts, and bounded concurrent scanner execution.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Security & Privacy Commitment */}
      <section className="landing-section bg-contrast" id="security">
        <div className="landing-container">
          <div className="trust-banner">
            <div className="trust-banner-content">
              <div className="trust-badge">
                <ShieldCheck size={24} strokeWidth={1.5} style={{ color: "var(--green)" }} />
              </div>
              <div>
                <h3 style={{ fontSize: 18, margin: "0 0 8px", fontWeight: 500 }}>
                  Isolation enforced at every layer
                </h3>
                <p style={{ margin: 0, color: "var(--text-secondary)", fontSize: 14, lineHeight: 1.6, maxWidth: 720 }}>
                  Sentinel AI treats every repository as untrusted. Archives are extracted with
                  path-traversal guards, scanners run in bounded subprocesses with timeouts, and AI
                  prompts receive only the localized vulnerability snippet.
                </p>
              </div>
            </div>
            <div className="trust-stats">
              <div className="trust-stat-item">
                <strong>0%</strong>
                <span>Untrusted code executed</span>
              </div>
              <div className="trust-stat-item">
                <strong>4</strong>
                <span>Concurrent SAST engines</span>
              </div>
              <div className="trust-stat-item">
                <strong>100%</strong>
                <span>Human review preserved</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Frequently Asked Questions */}
      <section className="landing-section" id="faq">
        <div className="landing-container">
          <div className="section-head text-center">
            <div className="eyebrow">Questions</div>
            <h2 className="section-title">Architecture and security</h2>
            <p className="section-lead">
              Common questions about how scans, isolation, and patch suggestions work
            </p>
          </div>

          <div className="faq-container">
            {FAQ_ITEMS.map((item, index) => {
              const isOpen = activeFaq === index;
              return (
                <div key={index} className="faq-item">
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
                    <div className="faq-answer">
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
      <section className="landing-cta-section">
        <div className="landing-container">
          <div className="cta-card">
            <div className="cta-content">
              <div style={{ display: "flex", justifyContent: "center", marginBottom: 16 }}>
                <BrandLogoMark />
              </div>
              <h2 className="cta-title">Scan your repository</h2>
              <p className="cta-subtitle">
                Uncover vulnerabilities across Python and JavaScript codebases and review
                git-ready patches in minutes
              </p>
              <div className="cta-buttons">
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
                <li><a href="#features">Features</a></li>
                <li><a href="#engines">Engines</a></li>
                <li><a href="#workflow">How it works</a></li>
                <li><a href="#preview">Inspector</a></li>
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
