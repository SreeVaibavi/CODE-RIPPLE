import React, { useEffect, useState } from 'react';
import {
  ShieldCheck,
  X,
  Lock,
  Plus,
  Trash2,
  Download,
  CheckCircle2,
  Users,
  Scale,
  FileWarning,
  BookOpen,
} from 'lucide-react';

export default function AdminPanel({
  isOpen,
  onClose,
  isAdmin,
  onAdminLogin,
  onAdminLogout,
  projectName,
  onRefreshAppState,
}) {
  const [tab, setTab] = useState('rules');
  const [passcode, setPasscode] = useState('admin123');
  const [loginError, setLoginError] = useState('');

  const [rules, setRules] = useState([]);
  const [patterns, setPatterns] = useState([]);
  const [owners, setOwners] = useState([]);
  const [auditRecords, setAuditRecords] = useState([]);
  const [whyNotes, setWhyNotes] = useState([]);
  const [incidents, setIncidents] = useState([]);

  // Forms
  const [newRuleName, setNewRuleName] = useState('');
  const [newRuleType, setNewRuleType] = useState('max_risk_score');
  const [newRuleThreshold, setNewRuleThreshold] = useState(75);
  const [newPattern, setNewPattern] = useState('');
  const [newPatternCat, setNewPatternCat] = useState('security');
  const [newPatternReason, setNewPatternReason] = useState('');

  const [ownerFile, setOwnerFile] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [ownerEmail, setOwnerEmail] = useState('');
  const [ownerTeam, setOwnerTeam] = useState('Platform Eng');
  const [ownerChannel, setOwnerChannel] = useState('Slack');
  const [ownerHandle, setOwnerHandle] = useState('#platform-alerts');

  const adminHeaders = {
    'Content-Type': 'application/json',
    'X-CodeRipple-Role': isAdmin ? 'admin' : 'developer',
  };

  const loadAdminData = async () => {
    try {
      const [rRes, pRes, oRes, aRes, wRes, iRes] = await Promise.all([
        fetch('/api/admin/merge-rules'),
        fetch('/api/admin/critical-patterns'),
        fetch('/api/admin/owners'),
        fetch('/api/audit-records?allProjects=true'),
        fetch('/api/why-notes'),
        fetch('/api/incidents'),
      ]);
      const [rData, pData, oData, aData, wData, iData] = await Promise.all([
        rRes.json(),
        pRes.json(),
        oRes.json(),
        aRes.json(),
        wRes.json(),
        iRes.json(),
      ]);
      setRules(rData.rules || []);
      setPatterns(pData.patterns || []);
      setOwners(oData.owners || []);
      setAuditRecords(aData.records || []);
      setWhyNotes(wData.notes || []);
      setIncidents(iData.incidents || []);
    } catch (e) {
      console.error('Admin load failed', e);
    }
  };

  useEffect(() => {
    if (isOpen && isAdmin) {
      loadAdminData();
    }
  }, [isOpen, isAdmin, projectName]);

  if (!isOpen) return null;

  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    setLoginError('');
    const ok = await onAdminLogin(passcode);
    if (!ok) {
      setLoginError('Invalid admin passcode (demo default: admin123).');
    }
  };

  const handleToggleRule = async (rule) => {
    await fetch(`/api/admin/merge-rules/${rule.id}`, {
      method: 'PUT',
      headers: adminHeaders,
      body: JSON.stringify({ enabled: !rule.enabled }),
    });
    await loadAdminData();
    onRefreshAppState?.();
  };

  const handleAddRule = async (e) => {
    e.preventDefault();
    if (!newRuleName.trim()) return;
    await fetch('/api/admin/merge-rules', {
      method: 'POST',
      headers: adminHeaders,
      body: JSON.stringify({
        name: newRuleName,
        description: `Admin policy (${newRuleType})`,
        ruleType: newRuleType,
        thresholdValue: Number(newRuleThreshold) || 1,
        enabled: true,
      }),
    });
    setNewRuleName('');
    await loadAdminData();
    onRefreshAppState?.();
  };

  const handleDeleteRule = async (id) => {
    await fetch(`/api/admin/merge-rules/${id}`, { method: 'DELETE', headers: adminHeaders });
    await loadAdminData();
    onRefreshAppState?.();
  };

  const handleAddPattern = async (e) => {
    e.preventDefault();
    if (!newPattern.trim()) return;
    await fetch('/api/admin/critical-patterns', {
      method: 'POST',
      headers: adminHeaders,
      body: JSON.stringify({
        pattern: newPattern,
        category: newPatternCat,
        reason: newPatternReason || 'Admin-flagged critical module',
        enabled: true,
      }),
    });
    setNewPattern('');
    setNewPatternReason('');
    await loadAdminData();
    onRefreshAppState?.();
  };

  const handleDeletePattern = async (id) => {
    await fetch(`/api/admin/critical-patterns/${id}`, { method: 'DELETE', headers: adminHeaders });
    await loadAdminData();
    onRefreshAppState?.();
  };

  const handleAddOwner = async (e) => {
    e.preventDefault();
    if (!ownerFile.trim() || !ownerName.trim() || !ownerEmail.trim()) return;
    await fetch('/api/admin/owners', {
      method: 'POST',
      headers: adminHeaders,
      body: JSON.stringify({
        filePattern: ownerFile,
        ownerName,
        ownerEmail,
        teamName: ownerTeam,
        preferredChannel: ownerChannel,
        slackHandle: ownerChannel === 'Slack' ? ownerHandle : '#eng-alerts',
        teamsHandle: ownerChannel === 'Teams' ? ownerHandle : '@eng-oncall',
      }),
    });
    setOwnerFile('');
    setOwnerName('');
    setOwnerEmail('');
    await loadAdminData();
    onRefreshAppState?.();
  };

  const handleDeleteOwner = async (id) => {
    await fetch(`/api/admin/owners/${id}`, { method: 'DELETE', headers: adminHeaders });
    await loadAdminData();
  };

  const handleVerifyNote = async (id) => {
    await fetch(`/api/why-notes/${id}/verify`, { method: 'PATCH', headers: adminHeaders });
    await loadAdminData();
    onRefreshAppState?.();
  };

  const handleDeleteNote = async (id) => {
    await fetch(`/api/why-notes/${id}`, { method: 'DELETE', headers: adminHeaders });
    await loadAdminData();
    onRefreshAppState?.();
  };

  const handleDeleteIncident = async (id) => {
    await fetch(`/api/incidents/${id}`, { method: 'DELETE', headers: adminHeaders });
    await loadAdminData();
    onRefreshAppState?.();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
      <div className="bg-[#151820] border border-[#2a3040] rounded-lg w-full max-w-4xl max-h-[86vh] flex flex-col shadow-2xl">
        {/* Header */}
        <div className="px-4 py-3 border-b border-[#232733] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#9275FF]" />
            <h3 className="text-sm font-semibold text-white">
              CodeRipple Admin Governance Console
            </h3>
            <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-[#111318] border border-[#262b38] text-slate-400">
              {projectName}
            </span>
          </div>
          <div className="flex items-center gap-2">
            {isAdmin && (
              <button
                onClick={onAdminLogout}
                className="text-[11px] px-2.5 py-1 rounded bg-[#1b1f2a] text-slate-300 hover:text-white border border-[#2a3040] cursor-pointer"
              >
                Switch to Developer
              </button>
            )}
            <button onClick={onClose} className="text-slate-400 hover:text-white cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Auth Gate if not Admin */}
        {!isAdmin ? (
          <div className="p-8 flex flex-col items-center justify-center">
            <div className="w-full max-w-sm bg-[#111318] border border-[#262b38] rounded-lg p-5 space-y-4">
              <div className="flex items-center gap-2 text-white font-semibold text-sm">
                <Lock className="w-4 h-4 text-[#9275FF]" />
                <span>Admin Authentication Required</span>
              </div>
              <p className="text-xs text-slate-400 leading-relaxed">
                Admin access governs Merge Rules, Critical File patterns, Owner notification channels,
                Compliance Audit exports, and pinned Why-Notes.
              </p>
              <form onSubmit={handleLoginSubmit} className="space-y-3">
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">
                    Admin Passcode (default: <span className="font-mono text-[#36D6C5]">admin123</span>)
                  </label>
                  <input
                    type="password"
                    value={passcode}
                    onChange={(e) => setPasscode(e.target.value)}
                    className="w-full px-3 py-2 rounded bg-[#151820] border border-[#2a3040] text-xs text-white focus:outline-none focus:border-[#9275FF]"
                  />
                </div>
                {loginError && <p className="text-xs text-red-400">{loginError}</p>}
                <button
                  type="submit"
                  className="w-full py-2 rounded text-xs font-semibold bg-[#9275FF] hover:bg-[#8161ff] text-white cursor-pointer"
                >
                  Unlock Admin Governance
                </button>
              </form>
            </div>
          </div>
        ) : (
          <>
            {/* Admin Tabs */}
            <div className="px-4 bg-[#111318] border-b border-[#232733] flex items-center gap-4 text-xs shrink-0">
              {[
                { id: 'rules', label: 'Merge Rules & Critical Files', icon: Scale },
                { id: 'owners', label: 'Team Owners & Channels', icon: Users },
                { id: 'audit', label: 'Audit Trail (Immutable)', icon: Lock },
                { id: 'knowledge', label: 'Why-Notes & Incidents', icon: BookOpen },
              ].map((t) => {
                const Icon = t.icon;
                return (
                  <button
                    key={t.id}
                    onClick={() => setTab(t.id)}
                    className={`py-2.5 flex items-center gap-1.5 border-b-2 transition cursor-pointer ${
                      tab === t.id
                        ? 'border-[#9275FF] text-white font-medium'
                        : 'border-transparent text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{t.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto p-4 text-xs space-y-5">
              {tab === 'rules' && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* Merge Rules */}
                  <div className="space-y-3">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      GitHub Check Merge Rules
                    </div>
                    <div className="space-y-2">
                      {rules.map((r) => (
                        <div
                          key={r.id}
                          className="p-2.5 rounded bg-[#111318] border border-[#262b38] flex items-start justify-between gap-2"
                        >
                          <div>
                            <div className="font-medium text-white">{r.name}</div>
                            <div className="text-[11px] text-slate-400 mt-0.5">{r.description}</div>
                            <div className="text-[10px] font-mono text-[#9275FF] mt-1">
                              type: {r.ruleType} (threshold: {r.thresholdValue})
                            </div>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              onClick={() => handleToggleRule(r)}
                              className={`px-2 py-0.5 rounded text-[10px] font-semibold cursor-pointer ${
                                r.enabled
                                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                                  : 'bg-slate-700/40 text-slate-400 border border-slate-600'
                              }`}
                            >
                              {r.enabled ? 'Enabled' : 'Disabled'}
                            </button>
                            <button
                              onClick={() => handleDeleteRule(r.id)}
                              className="text-slate-500 hover:text-red-400 cursor-pointer"
                              title="Delete Rule"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>

                    <form onSubmit={handleAddRule} className="p-3 rounded bg-[#111318] border border-[#262b38] space-y-2">
                      <div className="text-[11px] font-semibold text-slate-300">Add Merge Rule</div>
                      <input
                        type="text"
                        value={newRuleName}
                        onChange={(e) => setNewRuleName(e.target.value)}
                        placeholder="e.g., Block high risk score above 75"
                        className="w-full px-2.5 py-1.5 rounded bg-[#151820] border border-[#2a3040] text-xs text-white"
                        required
                      />
                      <div className="grid grid-cols-2 gap-2">
                        <select
                          value={newRuleType}
                          onChange={(e) => setNewRuleType(e.target.value)}
                          className="px-2 py-1.5 rounded bg-[#151820] border border-[#2a3040] text-xs text-white"
                        >
                          <option value="max_risk_score">Max Risk Score</option>
                          <option value="critical_tests_and_approval">Critical Files Gate</option>
                          <option value="owners_must_ok">Owners Must Reply OK</option>
                          <option value="no_failing_tests">Zero Failing Tests</option>
                          <option value="api_compatibility">API Compatibility</option>
                        </select>
                        <input
                          type="number"
                          value={newRuleThreshold}
                          onChange={(e) => setNewRuleThreshold(e.target.value)}
                          className="px-2 py-1.5 rounded bg-[#151820] border border-[#2a3040] text-xs text-white"
                          placeholder="Threshold"
                        />
                      </div>
                      <button
                        type="submit"
                        className="flex items-center gap-1 px-3 py-1.5 rounded bg-[#9275FF] text-white font-semibold cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add Rule</span>
                      </button>
                    </form>
                  </div>

                  {/* Critical File Patterns */}
                  <div className="space-y-3">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      Critical File Patterns (Editor Live Flag)
                    </div>
                    <div className="space-y-1.5">
                      {patterns.map((p) => (
                        <div
                          key={p.id}
                          className="p-2 rounded bg-[#111318] border border-[#262b38] flex items-center justify-between"
                        >
                          <div>
                            <div className="flex items-center gap-2">
                              <FileWarning className="w-3.5 h-3.5 text-amber-400" />
                              <span className="font-mono text-white font-semibold">{p.pattern}</span>
                              <span className="text-[10px] px-1.5 py-0.2 rounded bg-[#1f2430] text-slate-300">
                                {p.category}
                              </span>
                            </div>
                            <div className="text-[11px] text-slate-400 mt-0.5">{p.reason}</div>
                          </div>
                          <button
                            onClick={() => handleDeletePattern(p.id)}
                            className="text-slate-500 hover:text-red-400 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>

                    <form onSubmit={handleAddPattern} className="p-3 rounded bg-[#111318] border border-[#262b38] space-y-2">
                      <div className="text-[11px] font-semibold text-slate-300">Flag New Critical Pattern</div>
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="text"
                          value={newPattern}
                          onChange={(e) => setNewPattern(e.target.value)}
                          placeholder="keyword (e.g. billing)"
                          className="px-2.5 py-1.5 rounded bg-[#151820] border border-[#2a3040] text-xs text-white"
                          required
                        />
                        <input
                          type="text"
                          value={newPatternCat}
                          onChange={(e) => setNewPatternCat(e.target.value)}
                          placeholder="category (payment/auth)"
                          className="px-2.5 py-1.5 rounded bg-[#151820] border border-[#2a3040] text-xs text-white"
                        />
                      </div>
                      <input
                        type="text"
                        value={newPatternReason}
                        onChange={(e) => setNewPatternReason(e.target.value)}
                        placeholder="Why is this critical?"
                        className="w-full px-2.5 py-1.5 rounded bg-[#151820] border border-[#2a3040] text-xs text-white"
                      />
                      <button
                        type="submit"
                        className="flex items-center gap-1 px-3 py-1.5 rounded bg-[#36D6C5] text-[#0d1117] font-semibold cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add Critical Pattern</span>
                      </button>
                    </form>
                  </div>
                </div>
              )}

              {tab === 'owners' && (
                <div className="space-y-4">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    File Owners & Heads-Up Notification Channels
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                    {owners.map((o) => (
                      <div
                        key={o.id}
                        className="p-2.5 rounded bg-[#111318] border border-[#262b38] flex items-start justify-between"
                      >
                        <div>
                          <div className="font-mono text-[#36D6C5] font-semibold">{o.filePattern}</div>
                          <div className="text-white mt-0.5">
                            {o.ownerName} <span className="text-slate-400">({o.teamName})</span>
                          </div>
                          <div className="text-[11px] text-slate-400">
                            {o.preferredChannel}:{' '}
                            {o.preferredChannel === 'Slack'
                              ? o.slackHandle
                              : o.preferredChannel === 'Teams'
                              ? o.teamsHandle
                              : o.ownerEmail}
                            {' · '}
                            <span className="text-slate-500">source: {o.source}</span>
                          </div>
                        </div>
                        <button
                          onClick={() => handleDeleteOwner(o.id)}
                          className="text-slate-500 hover:text-red-400 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>

                  <form onSubmit={handleAddOwner} className="p-3 rounded bg-[#111318] border border-[#262b38] space-y-2">
                    <div className="text-[11px] font-semibold text-slate-300">Assign File / Module Owner</div>
                    <div className="grid grid-cols-3 gap-2">
                      <input
                        type="text"
                        value={ownerFile}
                        onChange={(e) => setOwnerFile(e.target.value)}
                        placeholder="File or pattern (e.g. pricing.cpp)"
                        className="px-2.5 py-1.5 rounded bg-[#151820] border border-[#2a3040] text-xs text-white"
                        required
                      />
                      <input
                        type="text"
                        value={ownerName}
                        onChange={(e) => setOwnerName(e.target.value)}
                        placeholder="Owner Name"
                        className="px-2.5 py-1.5 rounded bg-[#151820] border border-[#2a3040] text-xs text-white"
                        required
                      />
                      <input
                        type="email"
                        value={ownerEmail}
                        onChange={(e) => setOwnerEmail(e.target.value)}
                        placeholder="Owner Email"
                        className="px-2.5 py-1.5 rounded bg-[#151820] border border-[#2a3040] text-xs text-white"
                        required
                      />
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      <input
                        type="text"
                        value={ownerTeam}
                        onChange={(e) => setOwnerTeam(e.target.value)}
                        placeholder="Team Name"
                        className="px-2.5 py-1.5 rounded bg-[#151820] border border-[#2a3040] text-xs text-white"
                      />
                      <select
                        value={ownerChannel}
                        onChange={(e) => setOwnerChannel(e.target.value)}
                        className="px-2 py-1.5 rounded bg-[#151820] border border-[#2a3040] text-xs text-white"
                      >
                        <option value="Slack">Slack</option>
                        <option value="Teams">Teams</option>
                        <option value="Email">Email</option>
                      </select>
                      <input
                        type="text"
                        value={ownerHandle}
                        onChange={(e) => setOwnerHandle(e.target.value)}
                        placeholder="Channel handle (#alerts / @team)"
                        className="px-2.5 py-1.5 rounded bg-[#151820] border border-[#2a3040] text-xs text-white"
                      />
                    </div>
                    <button
                      type="submit"
                      className="flex items-center gap-1 px-3 py-1.5 rounded bg-[#36D6C5] text-[#0d1117] font-semibold cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Save Owner Mapping</span>
                    </button>
                  </form>
                </div>
              )}

              {tab === 'audit' && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-slate-300">
                      <Lock className="w-3.5 h-3.5 text-[#36D6C5]" />
                      <span>
                        Immutable Change Records ({auditRecords.length}) — Append-only, cannot be edited afterwards.
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      {['json', 'csv', 'md'].map((fmt) => (
                        <a
                          key={fmt}
                          href={`/api/audit-records/export?format=${fmt}&allProjects=true`}
                          className="flex items-center gap-1 px-2.5 py-1 rounded bg-[#1b1f2a] border border-[#2a3040] text-slate-200 hover:border-[#36D6C5]"
                        >
                          <Download className="w-3 h-3 text-[#36D6C5]" />
                          <span className="uppercase">{fmt}</span>
                        </a>
                      ))}
                    </div>
                  </div>
                  <div className="space-y-2">
                    {auditRecords.map((rec) => (
                      <div key={rec.id} className="p-3 rounded bg-[#111318] border border-[#262b38] space-y-1">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-[#36D6C5] font-semibold">{rec.recordUid}</span>
                            <span className="font-mono text-white">
                              {rec.targetFile}::{rec.targetFunction || '*'}
                            </span>
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#1f2430] text-slate-300">
                              {rec.projectName}
                            </span>
                          </div>
                          <span className="text-[11px] text-slate-400">
                            {new Date(rec.createdAt).toLocaleString()}
                          </span>
                        </div>
                        <div className="text-slate-300">{rec.description}</div>
                        <div className="flex flex-wrap items-center gap-4 text-[11px] text-slate-400 pt-1">
                          <span>
                            Risk: <strong className="text-white">{rec.riskLevel} ({rec.riskScore}/100)</strong>
                          </span>
                          <span>
                            Tests: <strong className="text-emerald-400">{rec.testsPassed}/{rec.testsTotal} passed</strong>
                          </span>
                          <span>
                            Approver: <strong className="text-white">{rec.approver}</strong>
                          </span>
                          <span className="font-mono text-[10px] text-slate-500">
                            SHA-256: {rec.integrityHash.slice(0, 18)}...
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {tab === 'knowledge' && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      Why-Notes Moderation ({whyNotes.length})
                    </div>
                    {whyNotes.map((n) => (
                      <div key={n.id} className="p-2.5 rounded bg-[#111318] border border-[#262b38] space-y-1">
                        <div className="flex items-center justify-between">
                          <span className="font-mono text-[#36D6C5]">
                            {n.filePath}::{n.functionName || '*'}
                          </span>
                          <div className="flex items-center gap-2">
                            <button
                              onClick={() => handleVerifyNote(n.id)}
                              className={`px-2 py-0.5 rounded text-[10px] cursor-pointer ${
                                n.verifiedByAdmin
                                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                                  : 'bg-[#1b1f2a] text-slate-300 border border-[#2a3040]'
                              }`}
                            >
                              <CheckCircle2 className="w-3 h-3 inline mr-1" />
                              {n.verifiedByAdmin ? 'Verified' : 'Verify'}
                            </button>
                            <button
                              onClick={() => handleDeleteNote(n.id)}
                              className="text-slate-500 hover:text-red-400 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                        <p className="text-slate-300">{n.note}</p>
                        <div className="text-[10px] text-slate-500">Pinned by {n.author}</div>
                      </div>
                    ))}
                  </div>

                  <div className="space-y-2">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      Team Incident Memory ({incidents.length})
                    </div>
                    {incidents.map((inc) => (
                      <div key={inc.id} className="p-2.5 rounded bg-[#111318] border border-[#262b38] space-y-1">
                        <div className="flex items-center justify-between">
                          <span className="font-mono text-amber-300">
                            [{inc.commitHash}] {inc.filePath}::{inc.functionName || '*'}
                          </span>
                          <button
                            onClick={() => handleDeleteIncident(inc.id)}
                            className="text-slate-500 hover:text-red-400 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <div className="text-slate-200">{inc.summary}</div>
                        {inc.rootCause && <div className="text-[11px] text-slate-400">{inc.rootCause}</div>}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
