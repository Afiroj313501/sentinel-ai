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
  Sparkles,
  Zap,
} from "lucide-react";
import { useAuth } from "../context/useAuth";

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
    title: "SQL Injection via Unsanitized Formatted String",
    scanner: "Semgrep & Bandit",
    severity: "critical",
    confidence: "HIGH",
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
      "Unsanitized user input `email` is concatenated directly into a raw SQL statement. An attacker can supply a payload like `' OR '1'='1` to bypass authentication and dump table contents.",
    diff: [
      { type: "del", num: 42, code: "-    query = f\"SELECT * FROM users WHERE email = '{email}' AND password_hash = '{password_hash}'\"" },
      { type: "del", num: 43, code: "-    return db.session.execute(query).first()" },
      { type: "add", num: 42, code: "+    query = select(User).where(User.email == email, User.password_hash == password_hash)" },
      { type: "add", num: 43, code: "+    return db.session.scalars(query).first()" },
    ],
  },
  {
    id: "insecure-deserialization",
    title: "Arbitrary Code Execution via Pickle Deserialization",
    scanner: "Bandit (B301)",
    severity: "high",
    confidence: "HIGH",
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
      "Python `pickle` deserialization can execute arbitrary bytecode during object reconstruction. Tampered messages in the message queue will result in full remote code execution (RCE).",
    diff: [
      { type: "del", num: 19, code: "-    task_data = pickle.loads(raw_payload)" },
      { type: "add", num: 19, code: "+    task_data = json.loads(raw_payload.decode('utf-8'))" },
      { type: "add", num: 20, code: "+    validate_job_schema(task_data)" },
    ],
  },
  {
    id: "dependency-vulnerability",
    title: "Template Sandboxing Bypass in Dependency",
    scanner: "pip-audit & npm audit",
    severity: "high",
    confidence: "CONFIRMED",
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
      "Jinja2 prior to version 2.11.3 contains an issue where specially crafted templates bypass the sandbox environment, allowing cross-site scripting or unauthorized method execution.",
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
    badge: "AST Analyzer",
    description:
      "Deep AST-level static security scanner designed specifically to uncover security flaws in Python code, including hardcoded secrets, unsafe crypto, eval injections, and insecure deserialization.",
    tags: ["OWASP Top 10", "CWE Taxonomy", "Confidence Rating"],
  },
  {
    name: "Semgrep",
    category: "Polyglot Rule Engine",
    badge: "Pattern Matching",
    description:
      "Blazing-fast lightweight static analysis engine that searches for complex multi-token patterns and semantic security bugs across Python, JavaScript, and TypeScript codebases.",
    tags: ["Semantic Rules", "Zero False Positives", "Multi-Language"],
  },
  {
    name: "pip-audit",
    category: "Python Dependencies",
    badge: "PyPA Advisory DB",
    description:
      "Scans Python package dependencies and lockfiles against the official Python Packaging Advisory Database to prevent known CVEs and vulnerable supply-chain dependencies.",
    tags: ["Known CVEs", "Lockfile Auditing", "Advisory Sync"],
  },
  {
    name: "npm audit",
    category: "Node.js Ecosystem",
    badge: "NPM Advisory API",
    description:
      "Audits package.json and package-lock.json dependencies to flag security vulnerabilities and vulnerable transitives before deployment into production environments.",
    tags: ["Transitive Deps", "Advisory Lookup", "Ecosystem Security"],
  },
];

const WORKFLOW_STEPS = [
  {
    step: "01",
    title: "Ingest Repository",
    description:
      "Upload a codebase ZIP archive or submit any public GitHub repository or branch URL. The backend validates and unpacks files safely without executing untrusted code.",
    icon: FolderArchive,
  },
  {
    step: "02",
    title: "Multi-Engine Analysis",
    description:
      "Bandit, Semgrep, pip-audit, and npm audit run concurrently with subprocess timeouts, resource caps, and file count limits. Findings are unified and deduplicated.",
    icon: Cpu,
  },
  {
    step: "03",
    title: "AI Explanations & Patches",
    description:
      "Inspect highlighted source snippets with normalized severity ratings. Generate validated AI explanations and git-ready diffs under human-in-the-loop oversight.",
    icon: Sparkles,
  },
  {
    step: "04",
    title: "Audit-Ready Export",
    description:
      "Export standardized JSON reports for CI/CD pipelines or clean Markdown summaries for team audits, client deliveries, and compliance reviews.",
    icon: Download,
  },
];

const FAQ_ITEMS = [
  {
    q: "Does Sentinel AI execute untrusted code from uploaded repositories?",
    a: "No. Sentinel AI never executes untrusted code. Repositories are extracted into an isolated scratch directory and analyzed solely via static AST parsers and dependency lockfile inspectors. Strict limits on file sizes, file counts, and subprocess timeouts are enforced.",
  },
  {
    q: "How does Sentinel AI generate and validate AI fix suggestions?",
    a: "AI explanations and patch suggestions are generated separately from scanner evidence using structured prompts that include only the relevant finding and snippet context. Suggestions are clearly labeled as AI-generated and are never applied automatically, leaving developers in full control.",
  },
  {
    q: "Can I scan both ZIP archives and public GitHub repositories?",
    a: "Yes. You can drag and drop any .zip repository archive (up to configured limits) or input any public GitHub repository URL (including custom branches and subpaths). Sentinel AI fetches the archive safely and executes the scan pipeline.",
  },
  {
    q: "What vulnerability classification standards are supported?",
    a: "Findings are normalized with severity levels (Critical, High, Medium, Low), confidence scores, scanner-specific rule IDs, and Common Weakness Enumeration (CWE) classifications such as CWE-89 (SQL Injection) and CWE-79 (XSS).",
  },
  {
    q: "Can I export scan findings for compliance or CI pipelines?",
    a: "Yes. Every completed scan provides one-click export to machine-readable JSON or executive Markdown reports, with an optional toggle to include or exclude AI-generated remediation notes.",
  },
];

export default function Landing() {
  const { user, logout } = useAuth();
  const [selectedDemo, setSelectedDemo] = useState<DemoFinding>(DEMO_FINDINGS[0]);
  const [activeFaq, setActiveFaq] = useState<number | null>(null);

  useEffect(() => {
    document.title = "Sentinel AI — Code Security Platform";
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
            <div className="brand-mark">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="white"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M12 2.8 20 6v5.8c0 4.7-3.4 7.7-8 9.5-4.6-1.8-8-4.8-8-9.5V6l8-3.2Z" />
                <path d="m8.3 12 2.4 2.4 5-5.2" />
              </svg>
            </div>
            <div>
              <div className="brand-name">
                sentinel<span style={{ color: "var(--blue)" }}>.ai</span>
              </div>
              <div className="brand-sub">Code security platform</div>
            </div>
          </Link>

          <nav className="landing-nav-links" aria-label="Landing Navigation">
            <a href="#features">Features</a>
            <a href="#engines">Engines</a>
            <a href="#workflow">How It Works</a>
            <a href="#preview">Interactive Demo</a>
            <a href="#security">Security</a>
            <a href="#faq">FAQ</a>
          </nav>

          <div className="landing-nav-actions">
            {user ? (
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <Link to="/overview" className="btn btn-primary btn-sm">
                  <span>Open Workspace</span>
                  <ArrowRight size={14} />
                </Link>
                <button
                  type="button"
                  onClick={logout}
                  className="btn btn-ghost btn-sm"
                  title="Sign out"
                >
                  <LogOut size={14} />
                </button>
              </div>
            ) : (
              <>
                <Link to="/login" className="btn btn-ghost btn-sm">
                  Sign In
                </Link>
                <Link to="/register" className="btn btn-primary btn-sm">
                  <span>Get Started</span>
                  <ArrowRight size={14} />
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="landing-hero-section">
        <div className="landing-hero-glow" aria-hidden="true" />
        <div className="landing-container landing-hero-grid">
          <div className="landing-hero-text">
            <div className="landing-pill">
              <Sparkles size={13} style={{ color: "var(--blue)" }} />
              <span>Multi-Engine SAST & AI-Driven Remediation</span>
            </div>

            <h1 className="landing-title">
              Intelligent Code Security Scanner with{" "}
              <span className="landing-gradient-text">AI Patch Remediation</span>
            </h1>

            <p className="landing-lead">
              Scan repository ZIPs or public GitHub branches in seconds. Sentinel AI unifies{" "}
              <strong>Bandit</strong>, <strong>Semgrep</strong>, <strong>pip-audit</strong>, and{" "}
              <strong>npm audit</strong> to detect vulnerabilities, explain root causes, and generate
              review-ready git patches.
            </p>

            <div className="landing-hero-cta">
              {user ? (
                <Link to="/overview" className="btn btn-primary" style={{ padding: "12px 22px", fontSize: 13 }}>
                  <span>Go to Your Workspace</span>
                  <ArrowRight size={16} />
                </Link>
              ) : (
                <>
                  <Link to="/register" className="btn btn-primary" style={{ padding: "12px 22px", fontSize: 13 }}>
                    <span>Start Free Security Scan</span>
                    <ArrowRight size={16} />
                  </Link>
                  <Link to="/login" className="btn btn-ghost" style={{ padding: "12px 20px", fontSize: 13 }}>
                    Sign In
                  </Link>
                </>
              )}
              <a
                href="https://github.com/Afiroj313501/sentinel-ai"
                target="_blank"
                rel="noreferrer"
                className="btn btn-ghost"
                style={{ padding: "12px 18px", fontSize: 13 }}
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <path
                    fillRule="evenodd"
                    clipRule="evenodd"
                    d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z"
                  />
                </svg>
                <span>GitHub</span>
                <ExternalLink size={12} style={{ opacity: 0.6 }} />
              </a>
            </div>

            <div className="landing-trust-row">
              <div className="trust-item">
                <CheckCircle2 size={15} style={{ color: "var(--green)" }} />
                <span>Zero Untrusted Code Execution</span>
              </div>
              <div className="trust-item">
                <CheckCircle2 size={15} style={{ color: "var(--green)" }} />
                <span>4 Analysis Engines</span>
              </div>
              <div className="trust-item">
                <CheckCircle2 size={15} style={{ color: "var(--green)" }} />
                <span>Human-in-the-Loop Review</span>
              </div>
            </div>
          </div>

          {/* Hero Live Mockup Preview */}
          <div className="landing-hero-mockup" id="preview">
            <div className="mockup-window card">
              <div className="mockup-header">
                <div className="mockup-dots">
                  <span className="dot dot-red" />
                  <span className="dot dot-yellow" />
                  <span className="dot dot-green" />
                </div>
                <div className="mockup-title">
                  <Shield size={13} style={{ color: "var(--blue)" }} />
                  <span>Sentinel Security Inspector — Interactive Preview</span>
                </div>
                <span className="pill pill-ok small">Online</span>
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
                    {selectedDemo.severity.toUpperCase()}
                  </span>
                  <strong style={{ fontSize: 13 }}>{selectedDemo.title}</strong>
                </div>
                <div style={{ display: "flex", gap: 6, fontSize: 11, color: "var(--muted)" }}>
                  <span>{selectedDemo.file}:{selectedDemo.line}</span>
                  <span>•</span>
                  <span>Confidence: {selectedDemo.confidence}</span>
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

              {/* AI Remediation Panel */}
              <div className="mockup-ai-box">
                <div className="ai-panel">
                  <div className="ai-head">
                    <div className="ai-title">
                      <Sparkles size={14} />
                      <span>AI Root Cause & Exploit Analysis</span>
                    </div>
                    <span className="ai-tag">Validated Context</span>
                  </div>
                  <p style={{ margin: "8px 0 0", fontSize: 11, color: "var(--text)", lineHeight: 1.55 }}>
                    {selectedDemo.explanation}
                  </p>
                </div>

                <div className="fix-panel" style={{ marginTop: 10 }}>
                  <div className="ai-head" style={{ marginBottom: 8 }}>
                    <div className="ai-title">
                      <FileCode2 size={14} />
                      <span>Suggested Fix Patch</span>
                    </div>
                    <span className="ai-tag">Human Review Required</span>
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
            <div className="eyebrow">Multi-Engine Security Architecture</div>
            <h2 className="section-title">Comprehensive Analysis Across Four Proven Engines</h2>
            <p className="section-lead">
              Sentinel AI orchestrates industry-standard static analysis tools and dependency audit feeds into a
              unified, deduplicated finding stream.
            </p>
          </div>

          <div className="engines-grid">
            {SCANNER_ENGINES.map((engine) => (
              <div key={engine.name} className="engine-card card">
                <div className="engine-top">
                  <div className="engine-icon-wrap">
                    <ShieldAlert size={20} style={{ color: "var(--blue)" }} />
                  </div>
                  <span className="pill pill-idle">{engine.badge}</span>
                </div>
                <div style={{ marginTop: 14 }}>
                  <div className="engine-category">{engine.category}</div>
                  <h3 className="engine-name">{engine.name}</h3>
                  <p className="engine-desc">{engine.description}</p>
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
            <div className="eyebrow">Safe & Deterministic Pipeline</div>
            <h2 className="section-title">How Sentinel AI Scans Your Repositories</h2>
            <p className="section-lead">
              From repository ingestion to AI-powered remediation, security is maintained with strict subprocess limits
              and zero untrusted execution.
            </p>
          </div>

          <div className="workflow-steps-grid">
            {WORKFLOW_STEPS.map((step) => {
              const Icon = step.icon;
              return (
                <div key={step.step} className="workflow-card card">
                  <div className="workflow-num">{step.step}</div>
                  <div className="workflow-icon">
                    <Icon size={22} style={{ color: "var(--blue)" }} />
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
            <div className="eyebrow">Built for Developers & Security Teams</div>
            <h2 className="section-title">Everything You Need for Code Assurance</h2>
            <p className="section-lead">
              Purpose-built capabilities designed to eliminate noise, explain vulnerability exploitability, and accelerate fix velocity.
            </p>
          </div>

          <div className="features-grid">
            <div className="feature-card card">
              <div className="feature-icon i-blue">
                <Lock size={20} />
              </div>
              <h3 className="feature-heading">Zero-Execution Sandbox</h3>
              <p className="feature-body">
                Uploaded archives and cloned repositories are parsed through static AST and manifest readers. No foreign
                binaries or build scripts are ever executed.
              </p>
            </div>

            <div className="feature-card card">
              <div className="feature-icon i-green">
                <Sparkles size={20} />
              </div>
              <h3 className="feature-heading">AI Explanations & Patch Diffs</h3>
              <p className="feature-body">
                Get clear, concise root-cause explanations and git-ready unified diffs. AI outputs are persisted
                separately, labeled, and validated before human review.
              </p>
            </div>

            <div className="feature-card card">
              <div className="feature-icon i-amber">
                <GitBranch size={20} />
              </div>
              <h3 className="feature-heading">GitHub & ZIP Archive Ingestion</h3>
              <p className="feature-body">
                Seamlessly scan public GitHub repositories by URL, target custom branches or subpaths, or upload direct
                compressed repository ZIPs.
              </p>
            </div>

            <div className="feature-card card">
              <div className="feature-icon i-blue">
                <Download size={20} />
              </div>
              <h3 className="feature-heading">Audit-Ready Reports</h3>
              <p className="feature-body">
                Download structured JSON outputs for automation and CI/CD pipelines, or generate clean Markdown
                summaries for security auditors and client deliverables.
              </p>
            </div>

            <div className="feature-card card">
              <div className="feature-icon i-red">
                <Layers size={20} />
              </div>
              <h3 className="feature-heading">Normalized Severity Scoring</h3>
              <p className="feature-body">
                Normalized severity and confidence indicators unify disparate scanner outputs into a coherent risk
                dashboard with interactive CWE filtering.
              </p>
            </div>

            <div className="feature-card card">
              <div className="feature-icon i-green">
                <Zap size={20} />
              </div>
              <h3 className="feature-heading">Subprocess & Concurrency Limits</h3>
              <p className="feature-body">
                Protected against denial-of-service through strict file count limits, extraction timeouts, and concurrent
                scanner execution throttling.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Security & Privacy Commitment */}
      <section className="landing-section bg-contrast" id="security">
        <div className="landing-container">
          <div className="trust-banner card">
            <div className="trust-banner-content">
              <div className="trust-badge">
                <ShieldCheck size={28} style={{ color: "var(--green)" }} />
              </div>
              <div>
                <h3 style={{ fontSize: 20, margin: "0 0 8px", fontWeight: 750 }}>
                  Security & Privacy Engineered at Every Layer
                </h3>
                <p style={{ margin: 0, color: "var(--muted)", fontSize: 13, lineHeight: 1.6, maxWidth: 750 }}>
                  Sentinel AI treats every repository as untrusted. Files are extracted with strict path-traversal safeguards,
                  scanners run in isolated processes with enforced timeouts, and AI requests contain only the localized
                  vulnerability snippet. All findings reside in your private SQLite database.
                </p>
              </div>
            </div>
            <div className="trust-stats">
              <div className="trust-stat-item">
                <strong>0%</strong>
                <span>Untrusted Code Executed</span>
              </div>
              <div className="trust-stat-item">
                <strong>4</strong>
                <span>Concurrent SAST Engines</span>
              </div>
              <div className="trust-stat-item">
                <strong>100%</strong>
                <span>Human Review Preserved</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Frequently Asked Questions */}
      <section className="landing-section" id="faq">
        <div className="landing-container">
          <div className="section-head text-center">
            <div className="eyebrow">Frequently Asked Questions</div>
            <h2 className="section-title">Clear Answers on Architecture & Security</h2>
            <p className="section-lead">
              Have questions about how Sentinel AI works? Here is everything you need to know.
            </p>
          </div>

          <div className="faq-container">
            {FAQ_ITEMS.map((item, index) => {
              const isOpen = activeFaq === index;
              return (
                <div key={index} className="faq-item card">
                  <button
                    type="button"
                    className="faq-question-btn"
                    onClick={() => toggleFaq(index)}
                    aria-expanded={isOpen}
                  >
                    <span>{item.q}</span>
                    <ChevronDown
                      size={18}
                      className={`faq-chevron ${isOpen ? "rotate-180" : ""}`}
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
          <div className="cta-card card">
            <div className="cta-content">
              <div className="brand-mark" style={{ width: 48, height: 48, margin: "0 auto 16px" }}>
                <Shield size={26} color="white" />
              </div>
              <h2 className="cta-title">Ready to Fortify Your Codebase?</h2>
              <p className="cta-subtitle">
                Start scanning Python and JavaScript repositories today. Uncover hidden vulnerabilities, verify exploit
                risks, and review AI-generated patches in minutes.
              </p>
              <div className="cta-buttons">
                {user ? (
                  <Link to="/overview" className="btn btn-primary" style={{ padding: "12px 24px", fontSize: 13 }}>
                    <span>Launch Workspace</span>
                    <ArrowRight size={16} />
                  </Link>
                ) : (
                  <>
                    <Link to="/register" className="btn btn-primary" style={{ padding: "12px 24px", fontSize: 13 }}>
                      <span>Create Free Account</span>
                      <ArrowRight size={16} />
                    </Link>
                    <Link to="/login" className="btn btn-ghost" style={{ padding: "12px 22px", fontSize: 13 }}>
                      <span>Sign In</span>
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
            <div className="brand">
              <div className="brand-mark" style={{ width: 32, height: 32 }}>
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="white"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M12 2.8 20 6v5.8c0 4.7-3.4 7.7-8 9.5-4.6-1.8-8-4.8-8-9.5V6l8-3.2Z" />
                  <path d="m8.3 12 2.4 2.4 5-5.2" />
                </svg>
              </div>
              <div className="brand-name" style={{ fontSize: 15 }}>
                sentinel<span style={{ color: "var(--blue)" }}>.ai</span>
              </div>
            </div>
            <p className="footer-desc">
              Automated multi-engine static analysis and AI-assisted vulnerability remediation platform.
            </p>
          </div>

          <div className="landing-footer-links">
            <div>
              <div className="footer-col-title">PRODUCT</div>
              <ul>
                <li><a href="#features">Features</a></li>
                <li><a href="#engines">Engines</a></li>
                <li><a href="#workflow">Workflow</a></li>
                <li><a href="#preview">Demo</a></li>
              </ul>
            </div>
            <div>
              <div className="footer-col-title">WORKSPACE</div>
              <ul>
                <li><Link to="/login">Sign In</Link></li>
                <li><Link to="/register">Create Account</Link></li>
                <li><Link to="/overview">Overview</Link></li>
                <li><Link to="/new">New Scan</Link></li>
              </ul>
            </div>
            <div>
              <div className="footer-col-title">DEVELOPERS</div>
              <ul>
                <li>
                  <a href="https://github.com/Afiroj313501/sentinel-ai" target="_blank" rel="noreferrer">
                    GitHub Repo
                  </a>
                </li>
                <li>
                  <a href="https://github.com/Afiroj313501/sentinel-ai#readme" target="_blank" rel="noreferrer">
                    Documentation
                  </a>
                </li>
                <li><a href="#security">Security Specs</a></li>
              </ul>
            </div>
          </div>
        </div>

        <div className="landing-container landing-footer-bottom">
          <p className="muted small">
            © 2026 Sentinel AI. Open source under the MIT License.
          </p>
          <div style={{ display: "flex", gap: 16 }}>
            <a href="https://github.com/Afiroj313501/sentinel-ai" target="_blank" rel="noreferrer" className="muted small">
              GitHub
            </a>
            <a href="#security" className="muted small">
              Security
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
