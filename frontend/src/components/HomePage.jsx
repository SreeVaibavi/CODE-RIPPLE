import React, { useState } from 'react';
import {
  Activity,
  GitFork,
  GitCompare,
  FlaskConical,
  Bell,
  Pin,
  History,
  Lock,
  PlugZap,
  FileCheck2,
  ShieldCheck,
  ArrowRight,
  X,
  UserPlus,
  LogIn,
  CheckCircle2,
  Sparkles,
} from 'lucide-react';

const MARQUEE_ITEMS = [
  { icon: GitFork, label: 'Interactive Dependency Map', accent: 'text-[#36D6C5]' },
  { icon: GitCompare, label: 'What-If Change Simulator', accent: 'text-[#9275FF]' },
  { icon: FlaskConical, label: 'Isolated Sandbox Test Runner', accent: 'text-[#36D6C5]' },
  { icon: PlugZap, label: 'API Compatibility Checker', accent: 'text-[#9275FF]' },
  { icon: Bell, label: 'Heads-Up Alerts to Owners', accent: 'text-[#36D6C5]' },
  { icon: Pin, label: 'Why-Notes (Knowledge That Stays)', accent: 'text-[#9275FF]' },
  { icon: History, label: 'Team Incident Memory', accent: 'text-[#36D6C5]' },
  { icon: Lock, label: 'Immutable Change Audit Trail', accent: 'text-[#9275FF]' },
  { icon: ShieldCheck, label: 'GitHub Merge Rules Gate', accent: 'text-[#36D6C5]' },
  { icon: FileCheck2, label: 'Auto Change Notes & QA Checklist', accent: 'text-[#9275FF]' },
];

const FEATURE_CARDS = [
  {
    icon: GitFork,
    title: 'Interactive Dependency Map',
    desc: 'Select any function or line and visually trace direct and indirect ripple effects across your entire codebase before touching production.',
  },
  {
    icon: GitCompare,
    title: 'What-If Change Simulator & AI Fix',
    desc: 'Compare original vs proposed code side-by-side, run individual tests in an isolated sandbox, and get AI root-cause fixes when assertions fail.',
  },
  {
    icon: PlugZap,
    title: 'API Compatibility Checker',
    desc: 'Catch broken signatures, altered endpoints, or new exception contracts early with targeted backwards-compatibility suggestions.',
  },
  {
    icon: Pin,
    title: 'Why-Notes & Team Incident Memory',
    desc: 'Surface pinned architectural notes and past Git revert/fix incidents right where you edit—so hard-won team lessons never disappear.',
  },
  {
    icon: Bell,
    title: 'Heads-Up Owner Alerts & Merge Rules',
    desc: 'Automatically notify affected file owners over Slack, Teams, or Email. Block merges until tests pass, owners reply OK, and rules clear.',
  },
  {
    icon: Lock,
    title: 'Immutable Change Records & Auto Notes',
    desc: 'Save tamper-evident audit trails with risk scores and SHA-256 hashes, then generate editable PR descriptions, release notes, and QA checklists.',
  },
];

export default function HomePage({ onAuthenticated }) {
  const [authModalMode, setAuthModalMode] = useState(null); // null | 'login' | 'register'
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [teamName, setTeamName] = useState('Core Engineering');
  const [role, setRole] = useState('developer');
  const [adminPasscode, setAdminPasscode] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const openAuth = (mode) => {
    setError('');
    setAuthModalMode(mode);
  };

  const fillDemo = (demoRole) => {
    setAuthModalMode('login');
    setError('');
    if (demoRole === 'admin') {
      setEmail('admin@coderipple.dev');
      setPassword('admin123');
    } else {
      setEmail('dev@coderipple.dev');
      setPassword('dev123');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const endpoint = authModalMode === 'register' ? '/api/auth/register' : '/api/auth/login';
      const body =
        authModalMode === 'register'
          ? { fullName, email, password, teamName, role, adminPasscode }
          : { email, password };

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.detail || 'Authentication failed.');
      }
      onAuthenticated(data.token, data.user);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="h-screen w-screen overflow-y-auto bg-[#111318] text-slate-200 selection:bg-[#36D6C5]/30 selection:text-white">
      {/* Subtle Ambient Glows (Teal + Violet only) */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-40 -left-24 w-96 h-96 rounded-full bg-[#36D6C5]/8 blur-3xl" />
        <div className="absolute top-20 -right-24 w-[28rem] h-[28rem] rounded-full bg-[#9275FF]/8 blur-3xl" />
      </div>

      {/* Top Navigation */}
      <header className="sticky top-0 z-30 bg-[#111318]/85 backdrop-blur border-b border-[#232733]">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#36D6C5]/15 border border-[#36D6C5]/40 flex items-center justify-center">
              <Activity className="w-4 h-4 text-[#36D6C5]" />
            </div>
            <span className="font-semibold text-base tracking-tight text-white">CodeRipple</span>
          </div>

          <nav className="hidden md:flex items-center gap-7 text-xs text-slate-400">
            <a href="#workflow" className="hover:text-white transition">How It Works</a>
            <a href="#features" className="hover:text-white transition">Safety Guardrails</a>
            <a href="#governance" className="hover:text-white transition">Governance &amp; Admin</a>
          </nav>

          <div className="flex items-center gap-2.5">
            <button
              onClick={() => openAuth('login')}
              className="px-3.5 py-2 rounded-md text-xs font-medium text-slate-200 bg-[#151820] hover:bg-[#1b1f2a] border border-[#2a3040] transition cursor-pointer"
            >
              Log In
            </button>
            <button
              onClick={() => openAuth('register')}
              className="px-4 py-2 rounded-md text-xs font-semibold bg-[#36D6C5] hover:bg-[#2ec2b2] text-[#0d1117] transition cursor-pointer"
            >
              Create Account
            </button>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative max-w-6xl mx-auto px-6 pt-16 pb-14">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-7 space-y-6">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#151820] border border-[#2a3040] text-[11px] text-[#36D6C5]">
              <Sparkles className="w-3.5 h-3.5 text-[#9275FF]" />
              <span>Pre-Change Impact &amp; Release Safety Workspace</span>
            </div>

            <h1 className="text-4xl sm:text-5xl font-bold tracking-tight text-white leading-[1.12]">
              Understand every{' '}
              <span className="text-[#36D6C5]">code ripple</span>{' '}
              before anything breaks.
            </h1>

            <p className="text-sm sm:text-base text-slate-400 leading-relaxed max-w-2xl">
              Upload your repository, select any function or line, and preview downstream impact on an
              interactive dependency map. Run isolated tests, get AI-assisted fixes, warn affected file owners,
              and enforce team merge rules inside a familiar VS Code-style workspace.
            </p>

            {/* Primary Flows: Create Account or Log In */}
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                onClick={() => openAuth('register')}
                className="flex items-center gap-2 px-5 py-2.5 rounded-md text-xs sm:text-sm font-semibold bg-[#36D6C5] hover:bg-[#2ec2b2] text-[#0d1117] transition cursor-pointer"
              >
                <UserPlus className="w-4 h-4" />
                <span>Create Account</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <button
                onClick={() => openAuth('login')}
                className="flex items-center gap-2 px-5 py-2.5 rounded-md text-xs sm:text-sm font-medium bg-[#151820] hover:bg-[#1c212c] text-white border border-[#2a3040] transition cursor-pointer"
              >
                <LogIn className="w-4 h-4 text-[#9275FF]" />
                <span>Log In to Workspace</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-5 pt-2 text-[11px] text-slate-400">
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-[#36D6C5]" />
                Isolated Test Sandbox
              </span>
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-[#9275FF]" />
                Git History Incident Memory
              </span>
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-[#36D6C5]" />
                Immutable Audit Trail
              </span>
            </div>
          </div>

          {/* Right Preview Card */}
          <div className="lg:col-span-5">
            <div className="rounded-xl bg-[#151820] border border-[#232733] shadow-2xl overflow-hidden">
              <div className="px-4 py-2.5 bg-[#101319] border-b border-[#232733] flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#2a3040]" />
                  <span className="w-2.5 h-2.5 rounded-full bg-[#2a3040]" />
                  <span className="w-2.5 h-2.5 rounded-full bg-[#2a3040]" />
                  <span className="ml-2 text-[11px] font-mono text-slate-400">pricing.cpp — calculateTotal()</span>
                </div>
                <span className="text-[10px] px-2 py-0.5 rounded bg-[#9275FF]/15 text-[#c4b5fd] border border-[#9275FF]/30">
                  Critical File
                </span>
              </div>

              <div className="p-4 space-y-3 text-xs">
                <div className="p-2.5 rounded bg-[#111318] border border-[#232733] font-mono text-[11px] text-slate-300">
                  <div className="text-slate-500">// Live Editor Warning</div>
                  <div className="text-[#36D6C5] mt-0.5">Used in 3 places, 0 without tests · Critical (payment)</div>
                </div>

                <div className="p-2.5 rounded bg-[#111318] border border-[#232733] space-y-1">
                  <div className="text-[11px] font-semibold text-amber-300 flex items-center gap-1.5">
                    <History className="w-3.5 h-3.5" />
                    <span>Team Incident Memory</span>
                  </div>
                  <p className="text-[11px] text-slate-400">
                    This function caused 2 incidents in team history ([a4f92c1] fix: double-counted tax).
                  </p>
                </div>

                <div className="p-2.5 rounded bg-[#111318] border border-[#232733] space-y-1.5">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-slate-300 font-medium">GitHub Merge Gate</span>
                    <span className="text-[#36D6C5] font-mono">6/6 Tests · Owners OK</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-[#1b1f2a] overflow-hidden">
                    <div className="h-full w-full bg-[#36D6C5] rounded-full" />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Marquee Section */}
      <section id="workflow" className="border-y border-[#232733] bg-[#151820]/60 py-4 overflow-hidden">
        <div className="animate-coderipple-marquee">
          {[...MARQUEE_ITEMS, ...MARQUEE_ITEMS].map((item, idx) => {
            const Icon = item.icon;
            return (
              <div
                key={idx}
                className="mx-2.5 flex items-center gap-2 px-4 py-2 rounded-lg bg-[#111318] border border-[#232733] text-xs text-slate-200 shrink-0"
              >
                <Icon className={`w-3.5 h-3.5 ${item.accent}`} />
                <span className="font-medium whitespace-nowrap">{item.label}</span>
              </div>
            );
          })}
        </div>
      </section>

      {/* Feature Grid */}
      <section id="features" className="max-w-6xl mx-auto px-6 py-16 space-y-8">
        <div className="max-w-xl space-y-2">
          <h2 className="text-2xl font-bold text-white tracking-tight">
            Built for fearless refactoring.
          </h2>
          <p className="text-sm text-slate-400">
            Every step from selecting a line to publishing release notes stays connected inside one workspace.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {FEATURE_CARDS.map((card) => {
            const Icon = card.icon;
            return (
              <div
                key={card.title}
                className="p-5 rounded-xl bg-[#151820] border border-[#232733] hover:border-[#36D6C5]/40 transition space-y-2.5"
              >
                <div className="w-8 h-8 rounded-lg bg-[#111318] border border-[#262b38] flex items-center justify-center">
                  <Icon className="w-4 h-4 text-[#36D6C5]" />
                </div>
                <h3 className="text-sm font-semibold text-white">{card.title}</h3>
                <p className="text-xs text-slate-400 leading-relaxed">{card.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Governance & CTA Strip */}
      <section id="governance" className="max-w-6xl mx-auto px-6 pb-16">
        <div className="p-6 sm:p-8 rounded-xl bg-[#151820] border border-[#232733] flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="space-y-2 max-w-xl">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[#9275FF]">
              Developer &amp; Admin Workflows
            </div>
            <h3 className="text-xl font-bold text-white">
              Ready to open your CodeRipple IDE workspace?
            </h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              Create a developer or admin account, or sign in to inspect the sample e-commerce C++ repository
              with live dependency graphs, merge rules, and immutable audit trails.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              onClick={() => openAuth('register')}
              className="px-4 py-2.5 rounded-md text-xs font-semibold bg-[#36D6C5] hover:bg-[#2ec2b2] text-[#0d1117] transition cursor-pointer"
            >
              Create Account
            </button>
            <button
              onClick={() => openAuth('login')}
              className="px-4 py-2.5 rounded-md text-xs font-medium bg-[#111318] hover:bg-[#1b1f2a] text-white border border-[#2a3040] transition cursor-pointer"
            >
              Log In
            </button>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-[#232733] py-6 text-center text-xs text-slate-500">
        CodeRipple · Understand the ripple effect before your code breaks.
      </footer>

      {/* Login / Create Account Modal */}
      {authModalMode && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#151820] border border-[#2a3040] rounded-xl w-full max-w-md shadow-2xl overflow-hidden">
            {/* Modal Header */}
            <div className="px-5 py-3.5 border-b border-[#232733] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Activity className="w-4 h-4 text-[#36D6C5]" />
                <span className="text-sm font-semibold text-white">
                  {authModalMode === 'register' ? 'Create CodeRipple Account' : 'Log In to CodeRipple'}
                </span>
              </div>
              <button
                onClick={() => setAuthModalMode(null)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Flow Switcher */}
            <div className="grid grid-cols-2 bg-[#111318] border-b border-[#232733] text-xs">
              <button
                type="button"
                onClick={() => {
                  setAuthModalMode('login');
                  setError('');
                }}
                className={`py-2.5 font-medium border-b-2 transition cursor-pointer ${
                  authModalMode === 'login'
                    ? 'border-[#36D6C5] text-white bg-[#151820]'
                    : 'border-transparent text-slate-400 hover:text-slate-200'
                }`}
              >
                Log In
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthModalMode('register');
                  setError('');
                }}
                className={`py-2.5 font-medium border-b-2 transition cursor-pointer ${
                  authModalMode === 'register'
                    ? 'border-[#9275FF] text-white bg-[#151820]'
                    : 'border-transparent text-slate-400 hover:text-slate-200'
                }`}
              >
                Create Account
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-5 space-y-3.5 text-xs">
              {authModalMode === 'register' && (
                <>
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Full Name</label>
                    <input
                      type="text"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="e.g., Shivanii Rao"
                      className="w-full px-3 py-2 rounded bg-[#111318] border border-[#2a3040] text-white focus:outline-none focus:border-[#36D6C5]"
                      required
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">Team</label>
                      <input
                        type="text"
                        value={teamName}
                        onChange={(e) => setTeamName(e.target.value)}
                        placeholder="Core Platform"
                        className="w-full px-3 py-2 rounded bg-[#111318] border border-[#2a3040] text-white focus:outline-none focus:border-[#36D6C5]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">Role</label>
                      <select
                        value={role}
                        onChange={(e) => setRole(e.target.value)}
                        className="w-full px-3 py-2 rounded bg-[#111318] border border-[#2a3040] text-white focus:outline-none focus:border-[#36D6C5]"
                      >
                        <option value="developer">Developer</option>
                        <option value="admin">Admin</option>
                      </select>
                    </div>
                  </div>
                  {role === 'admin' && (
                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">
                        Admin Passcode (default: <span className="font-mono text-[#36D6C5]">admin123</span>)
                      </label>
                      <input
                        type="password"
                        value={adminPasscode}
                        onChange={(e) => setAdminPasscode(e.target.value)}
                        placeholder="Enter admin passcode"
                        className="w-full px-3 py-2 rounded bg-[#111318] border border-[#2a3040] text-white focus:outline-none focus:border-[#9275FF]"
                        required
                      />
                    </div>
                  )}
                </>
              )}

              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Email Address</label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@company.dev"
                  className="w-full px-3 py-2 rounded bg-[#111318] border border-[#2a3040] text-white focus:outline-none focus:border-[#36D6C5]"
                  required
                />
              </div>

              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Password</label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full px-3 py-2 rounded bg-[#111318] border border-[#2a3040] text-white focus:outline-none focus:border-[#36D6C5]"
                  required
                />
              </div>

              {error && (
                <div className="p-2.5 rounded bg-red-500/15 border border-red-500/40 text-red-300 text-[11px]">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 rounded-md font-semibold bg-[#36D6C5] hover:bg-[#2ec2b2] text-[#0d1117] transition cursor-pointer disabled:opacity-50"
              >
                {submitting
                  ? 'Please wait...'
                  : authModalMode === 'register'
                  ? 'Create Account & Open Workspace'
                  : 'Log In & Open Workspace'}
              </button>

              {authModalMode === 'login' && (
                <div className="pt-2 border-t border-[#232733] space-y-1.5">
                  <div className="text-[11px] text-slate-400">Quick Demo Accounts:</div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => fillDemo('developer')}
                      className="px-2.5 py-1.5 rounded bg-[#111318] border border-[#262b38] hover:border-[#36D6C5]/50 text-[11px] text-slate-300 cursor-pointer"
                    >
                      Fill Developer Demo
                    </button>
                    <button
                      type="button"
                      onClick={() => fillDemo('admin')}
                      className="px-2.5 py-1.5 rounded bg-[#111318] border border-[#262b38] hover:border-[#9275FF]/50 text-[11px] text-slate-300 cursor-pointer"
                    >
                      Fill Admin Demo
                    </button>
                  </div>
                </div>
              )}
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
