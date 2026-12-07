import React, { useState } from 'react';
import {
  Files,
  GitFork,
  ShieldAlert,
  FlaskConical,
  Search,
  FileCode2,
  ChevronRight,
  ChevronDown,
  Play,
  CheckSquare,
  Square,
  AlertTriangle,
  Bell,
  History,
  Send,
  Check,
  XCircle,
  Lock,
  Download,
  FileCheck2,
  PlugZap,
} from 'lucide-react';

export default function LeftSidebar({
  files,
  graph,
  activeFile,
  onSelectFile,
  activeView,
  onChangeView,
  rippleData,
  impact,
  apiCompat,
  tests,
  onToggleTest,
  onToggleAllTests,
  onRunSelectedTests,
  onSelectFunction,
  targetFunction,
  alerts = [],
  onSendAlerts,
  onRespondAlert,
  auditRecords = [],
  autoChangeNotes = [],
  onOpenAutoChangeNote,
  onGenerateAutoChangeNote,
  isLoading,
}) {
  const [searchQuery, setSearchQuery] = useState('');
  const [symbolsOpen, setSymbolsOpen] = useState(true);
  const [alertChannel, setAlertChannel] = useState('');

  const fileList = Object.keys(files).filter((f) =>
    f.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const pendingAlertsCount = alerts.filter((a) => a.status === 'Pending').length;
  const blockedAlertsCount = alerts.filter((a) => a.status === 'Wait, this breaks us').length;

  const navItems = [
    { id: 'explorer', icon: Files, label: 'Project Explorer' },
    { id: 'dependencies', icon: GitFork, label: 'Dependency Map' },
    { id: 'impact', icon: ShieldAlert, label: 'Impact & API Compatibility' },
    { id: 'tests', icon: FlaskConical, label: 'Test Explorer' },
    {
      id: 'alerts',
      icon: Bell,
      label: 'Heads-Up Owner Alerts',
      badge: blockedAlertsCount || pendingAlertsCount || 0,
      badgeWarn: blockedAlertsCount > 0,
    },
    { id: 'audit', icon: History, label: 'Change Records & Auto Notes' },
  ];

  const allSelected = tests.length > 0 && tests.every((t) => t.selected);

  return (
    <aside className="flex h-full shrink-0 select-none">
      {/* VS Code Activity Bar */}
      <div className="w-12 bg-[#111318] border-r border-[#232733] flex flex-col items-center py-2 gap-2">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activeView === item.id;
          return (
            <button
              key={item.id}
              onClick={() => onChangeView(item.id)}
              title={item.label}
              className={`w-9 h-9 rounded-md flex items-center justify-center transition cursor-pointer relative ${
                active
                  ? 'text-[#36D6C5] bg-[#1b1f2a]'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-[#181c26]'
              }`}
            >
              {active && (
                <span className="absolute left-0 top-1.5 bottom-1.5 w-0.5 bg-[#36D6C5] rounded-r" />
              )}
              <Icon className="w-5 h-5" />
              {item.badge > 0 && (
                <span
                  className={`absolute -top-0.5 -right-0.5 min-w-4 h-4 px-1 rounded-full text-[9px] font-bold flex items-center justify-center ${
                    item.badgeWarn ? 'bg-red-500 text-white' : 'bg-amber-400 text-[#0d1117]'
                  }`}
                >
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Sidebar Content */}
      <div className="w-64 bg-[#151820] border-r border-[#232733] flex flex-col h-full overflow-hidden">
        {activeView === 'explorer' && (
          <>
            <div className="px-3 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400 border-b border-[#232733]">
              Project Explorer
            </div>
            <div className="p-2 border-b border-[#232733]">
              <div className="flex items-center gap-1.5 bg-[#111318] border border-[#262b38] rounded px-2 py-1">
                <Search className="w-3.5 h-3.5 text-slate-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search files..."
                  className="bg-transparent text-xs text-slate-200 focus:outline-none w-full"
                />
              </div>
            </div>
            <div className="flex-1 overflow-y-auto py-1">
              {fileList.map((fname) => {
                const isSelected = fname === activeFile;
                const isTest = fname.startsWith('test_');
                return (
                  <button
                    key={fname}
                    onClick={() => onSelectFile(fname)}
                    className={`w-full flex items-center gap-2 px-3 py-1.5 text-xs text-left transition cursor-pointer ${
                      isSelected
                        ? 'bg-[#36D6C5]/15 text-[#36D6C5] font-medium'
                        : 'text-slate-300 hover:bg-[#1b1f2a]'
                    }`}
                  >
                    <FileCode2
                      className={`w-3.5 h-3.5 shrink-0 ${
                        isTest ? 'text-[#9275FF]' : 'text-slate-400'
                      }`}
                    />
                    <span className="truncate font-mono">{fname}</span>
                  </button>
                );
              })}

              {/* Functions / Symbols in Project */}
              <div className="mt-3 border-t border-[#232733] pt-2">
                <button
                  onClick={() => setSymbolsOpen(!symbolsOpen)}
                  className="w-full flex items-center gap-1 px-2 py-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400 hover:text-slate-200 cursor-pointer"
                >
                  {symbolsOpen ? (
                    <ChevronDown className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronRight className="w-3.5 h-3.5" />
                  )}
                  <span>Functions ({graph?.functions?.length || 0})</span>
                </button>
                {symbolsOpen && (
                  <div className="mt-1 space-y-0.5">
                    {(graph?.functions || []).map((fn) => (
                      <button
                        key={fn.id}
                        onClick={() => onSelectFunction(fn)}
                        className={`w-full flex items-center justify-between px-3 py-1 text-xs text-left transition cursor-pointer ${
                          targetFunction === fn.name
                            ? 'bg-[#9275FF]/20 text-[#c4b5fd]'
                            : 'text-slate-400 hover:bg-[#1b1f2a] hover:text-slate-200'
                        }`}
                      >
                        <span className="font-mono truncate">{fn.name}()</span>
                        <span className="text-[10px] text-slate-500 ml-1 shrink-0">
                          {fn.file}:{fn.startLine}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </>
        )}

        {activeView === 'dependencies' && (
          <div className="flex flex-col h-full">
            <div className="px-3 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400 border-b border-[#232733]">
              Dependency Map
            </div>
            <div className="p-3 space-y-3 overflow-y-auto text-xs">
              <div className="p-2.5 rounded bg-[#111318] border border-[#262b38]">
                <div className="text-slate-400 mb-1">Target Symbol</div>
                <div className="font-mono text-[#36D6C5] font-semibold">
                  {targetFunction ? `${targetFunction}()` : activeFile || 'None'}
                </div>
              </div>

              <div>
                <div className="text-[11px] font-semibold text-amber-400 uppercase mb-1.5">
                  Direct Dependents ({rippleData?.directAffected?.length || 0})
                </div>
                {(rippleData?.directAffected || []).length === 0 ? (
                  <p className="text-slate-500 italic">No direct callers detected.</p>
                ) : (
                  <ul className="space-y-1">
                    {rippleData.directAffected.map((id) => (
                      <li key={id} className="font-mono text-slate-300 bg-[#111318] px-2 py-1 rounded border border-amber-500/20">
                        {id}
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div>
                <div className="text-[11px] font-semibold text-[#9275FF] uppercase mb-1.5">
                  Indirect Dependents ({rippleData?.indirectAffected?.length || 0})
                </div>
                {(rippleData?.indirectAffected || []).length === 0 ? (
                  <p className="text-slate-500 italic">No indirect callers detected.</p>
                ) : (
                  <ul className="space-y-1">
                    {rippleData.indirectAffected.map((id) => (
                      <li key={id} className="font-mono text-slate-300 bg-[#111318] px-2 py-1 rounded border border-[#9275FF]/20">
                        {id}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>
        )}

        {activeView === 'impact' && (
          <div className="flex flex-col h-full">
            <div className="px-3 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400 border-b border-[#232733]">
              Impact & API Compatibility
            </div>
            <div className="p-3 space-y-3 overflow-y-auto text-xs">
              {!impact ? (
                <p className="text-slate-400">
                  Select a function and click <span className="text-[#36D6C5]">Analyze Changes</span> to inspect potential risks.
                </p>
              ) : (
                <>
                  <div className="flex items-center justify-between p-2.5 rounded bg-[#111318] border border-[#262b38]">
                    <span className="text-slate-400">
                      Risk ({impact.riskScore ?? '--'}/100)
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded font-semibold text-[11px] ${
                        impact.riskLevel === 'High'
                          ? 'bg-red-500/20 text-red-400 border border-red-500/40'
                          : impact.riskLevel === 'Medium'
                          ? 'bg-amber-500/20 text-amber-400 border border-amber-500/40'
                          : 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40'
                      }`}
                    >
                      {impact.riskLevel}
                    </span>
                  </div>

                  <p className="text-slate-300 leading-relaxed">{impact.summary}</p>

                  <div>
                    <div className="text-[11px] font-semibold text-slate-400 uppercase mb-1">
                      Affected Files
                    </div>
                    <div className="space-y-1">
                      {(impact.affectedFiles || []).map((f) => (
                        <div key={f} className="font-mono text-slate-300 bg-[#111318] px-2 py-1 rounded">
                          {f}
                        </div>
                      ))}
                    </div>
                  </div>

                  <div>
                    <div className="text-[11px] font-semibold text-amber-400 uppercase mb-1 flex items-center gap-1">
                      <AlertTriangle className="w-3.5 h-3.5" />
                      <span>Potential Breaking Changes</span>
                    </div>
                    <ul className="space-y-1.5 text-slate-300">
                      {(impact.breakingChanges || []).map((bc, idx) => (
                        <li key={idx} className="bg-[#111318] p-2 rounded border border-[#262b38]">
                          {bc}
                        </li>
                      ))}
                    </ul>
                  </div>
                </>
              )}

              {/* API Compatibility Checker */}
              {apiCompat && (
                <div className="pt-2 border-t border-[#232733] space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="text-[11px] font-semibold text-[#36D6C5] uppercase flex items-center gap-1">
                      <PlugZap className="w-3.5 h-3.5" />
                      <span>API Compatibility</span>
                    </div>
                    <span
                      className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                        apiCompat.status === 'Breaking'
                          ? 'bg-red-500/20 text-red-300 border border-red-500/40'
                          : apiCompat.status === 'Warning'
                          ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                          : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                      }`}
                    >
                      {apiCompat.status}
                    </span>
                  </div>

                  {[...(apiCompat.breakingIssues || []), ...(apiCompat.warnings || [])].map((iss, idx) => (
                    <div key={idx} className="p-2 rounded bg-[#111318] border border-[#262b38] space-y-1">
                      <div className="font-mono text-[11px] text-white">{iss.symbol} — {iss.type}</div>
                      <div className="text-[11px] text-slate-400">{iss.detail}</div>
                    </div>
                  ))}

                  {(apiCompat.suggestions || []).length > 0 && (
                    <div className="space-y-1">
                      <div className="text-[10px] font-semibold text-slate-400 uppercase">
                        Compatibility Suggestions
                      </div>
                      {apiCompat.suggestions.map((s, idx) => (
                        <div key={idx} className="p-2 rounded bg-[#111318] border border-[#36D6C5]/20 text-[11px] text-slate-300">
                          {s}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {activeView === 'tests' && (
          <div className="flex flex-col h-full">
            <div className="px-3 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400 border-b border-[#232733] flex items-center justify-between">
              <span>Test Explorer</span>
              <button
                onClick={onToggleAllTests}
                className="text-[11px] text-[#36D6C5] hover:underline cursor-pointer normal-case font-normal"
              >
                {allSelected ? 'Deselect All' : 'Select All'}
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-2 space-y-1.5">
              {tests.map((t) => (
                <div
                  key={t.id}
                  onClick={() => onToggleTest(t.id)}
                  className="p-2 rounded bg-[#111318] border border-[#262b38] hover:border-[#36D6C5]/40 cursor-pointer transition"
                >
                  <div className="flex items-center gap-2">
                    {t.selected ? (
                      <CheckSquare className="w-3.5 h-3.5 text-[#36D6C5] shrink-0" />
                    ) : (
                      <Square className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                    )}
                    <span className="font-mono text-xs text-slate-200 truncate">{t.name}</span>
                  </div>
                  <div className="mt-1 pl-5 text-[11px] text-slate-500 flex justify-between">
                    <span>{t.file}</span>
                    <span className="text-emerald-400/80">{t.expected}</span>
                  </div>
                </div>
              ))}
            </div>
            <div className="p-2.5 border-t border-[#232733]">
              <button
                onClick={onRunSelectedTests}
                disabled={isLoading}
                className="w-full flex items-center justify-center gap-1.5 py-1.5 rounded text-xs font-semibold bg-[#36D6C5] hover:bg-[#2ec2b2] text-[#0d1117] transition cursor-pointer disabled:opacity-50"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>Run Selected Tests</span>
              </button>
            </div>
          </div>
        )}

        {activeView === 'alerts' && (
          <div className="flex flex-col h-full">
            <div className="px-3 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400 border-b border-[#232733]">
              Heads-Up Owner Alerts
            </div>
            <div className="p-2.5 border-b border-[#232733] space-y-2 text-xs">
              <div className="text-[11px] text-slate-400">
                Notify owners of affected files from Git history before merging <span className="font-mono text-[#36D6C5]">{activeFile}</span>.
              </div>
              <div className="flex items-center gap-1.5">
                <select
                  value={alertChannel}
                  onChange={(e) => setAlertChannel(e.target.value)}
                  className="px-2 py-1 rounded bg-[#111318] border border-[#2a3040] text-[11px] text-slate-200"
                >
                  <option value="">Owner Default</option>
                  <option value="Slack">Slack</option>
                  <option value="Teams">Teams</option>
                  <option value="Email">Email</option>
                </select>
                <button
                  onClick={() => onSendAlerts?.(alertChannel || null)}
                  disabled={isLoading || !activeFile}
                  className="flex-1 flex items-center justify-center gap-1 py-1.5 px-2 rounded text-[11px] font-semibold bg-[#36D6C5] hover:bg-[#2ec2b2] text-[#0d1117] cursor-pointer disabled:opacity-50"
                >
                  <Send className="w-3 h-3" />
                  <span>Notify Owners</span>
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-2.5 space-y-2 text-xs">
              {alerts.length === 0 ? (
                <p className="text-slate-500 italic">
                  No alerts dispatched for {activeFile} yet. Click &quot;Notify Owners&quot; to send heads-up alerts.
                </p>
              ) : (
                alerts.map((a) => (
                  <div key={a.id} className="p-2.5 rounded bg-[#111318] border border-[#262b38] space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-white">{a.ownerName}</span>
                      <span
                        className={`text-[10px] px-1.5 py-0.5 rounded font-semibold ${
                          a.status === 'OK'
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : a.status === 'Wait, this breaks us'
                            ? 'bg-red-500/20 text-red-300'
                            : 'bg-amber-500/20 text-amber-300'
                        }`}
                      >
                        {a.status}
                      </span>
                    </div>
                    <div className="text-[11px] font-mono text-[#36D6C5]">
                      {a.affectedFile} · {a.channel}
                    </div>
                    <div className="text-[11px] text-slate-400">{a.teamName} ({a.ownerEmail})</div>
                    <div className="flex items-center gap-1.5 pt-1">
                      <button
                        onClick={() => onRespondAlert?.(a.id, 'OK', 'Looks safe from our team side.')}
                        className="flex-1 flex items-center justify-center gap-1 py-1 rounded text-[10px] font-semibold bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/30 cursor-pointer"
                      >
                        <Check className="w-3 h-3" />
                        <span>OK</span>
                      </button>
                      <button
                        onClick={() => onRespondAlert?.(a.id, 'Wait, this breaks us', 'Breaking downstream contract!')}
                        className="flex-1 flex items-center justify-center gap-1 py-1 rounded text-[10px] font-semibold bg-red-500/15 hover:bg-red-500/25 text-red-300 border border-red-500/30 cursor-pointer"
                      >
                        <XCircle className="w-3 h-3" />
                        <span>Wait, breaks us</span>
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {activeView === 'audit' && (
          <div className="flex flex-col h-full">
            <div className="px-3 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400 border-b border-[#232733] flex items-center justify-between">
              <span>Audit & Notes</span>
              <div className="flex items-center gap-1">
                <a
                  href="/api/audit-records/export?format=csv"
                  className="text-[10px] px-1.5 py-0.5 rounded bg-[#111318] border border-[#2a3040] text-[#36D6C5] hover:border-[#36D6C5]"
                  title="Export Audit Trail CSV"
                >
                  <Download className="w-2.5 h-2.5 inline mr-0.5" />CSV
                </a>
                <a
                  href="/api/audit-records/export?format=json"
                  className="text-[10px] px-1.5 py-0.5 rounded bg-[#111318] border border-[#2a3040] text-[#36D6C5] hover:border-[#36D6C5]"
                  title="Export Audit Trail JSON"
                >
                  JSON
                </a>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-2.5 space-y-3 text-xs">
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-[11px] font-semibold text-[#36D6C5] uppercase flex items-center gap-1">
                    <FileCheck2 className="w-3 h-3" />
                    Auto Change Notes ({autoChangeNotes.length})
                  </span>
                  <button
                    onClick={onGenerateAutoChangeNote}
                    className="text-[10px] text-slate-300 hover:text-white underline cursor-pointer"
                  >
                    + Draft
                  </button>
                </div>
                {autoChangeNotes.length === 0 ? (
                  <p className="text-[11px] text-slate-500 italic">
                    Auto Change Notes are created upon approval (or click + Draft).
                  </p>
                ) : (
                  <div className="space-y-1.5">
                    {autoChangeNotes.map((n) => (
                      <button
                        key={n.id}
                        onClick={() => onOpenAutoChangeNote?.(n)}
                        className="w-full text-left p-2 rounded bg-[#111318] border border-[#262b38] hover:border-[#36D6C5]/40 cursor-pointer space-y-0.5"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-mono text-[11px] text-white truncate">
                            {n.targetFile}::{n.targetFunction || '*'}
                          </span>
                          <span
                            className={`text-[9px] px-1.5 py-0.2 rounded ${
                              n.status === 'Published'
                                ? 'bg-emerald-500/20 text-emerald-300'
                                : 'bg-amber-500/20 text-amber-300'
                            }`}
                          >
                            {n.status}
                          </span>
                        </div>
                        <div className="text-[10px] text-slate-400 truncate">{n.releaseNote}</div>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="pt-2 border-t border-[#232733]">
                <div className="text-[11px] font-semibold text-slate-400 uppercase mb-1.5 flex items-center gap-1">
                  <Lock className="w-3 h-3" />
                  <span>Change Records ({auditRecords.length})</span>
                </div>
                <div className="space-y-1.5">
                  {auditRecords.map((rec) => (
                    <div key={rec.id} className="p-2 rounded bg-[#111318] border border-[#262b38] space-y-0.5">
                      <div className="flex items-center justify-between text-[10px]">
                        <span className="font-mono text-[#36D6C5]">{rec.recordUid}</span>
                        <span className="text-slate-500">{rec.riskLevel} ({rec.riskScore})</span>
                      </div>
                      <div className="font-mono text-[11px] text-white truncate">
                        {rec.targetFile}::{rec.targetFunction || '*'}
                      </div>
                      <div className="text-[10px] text-slate-400 line-clamp-2">{rec.description}</div>
                      <div className="text-[10px] text-slate-500 flex justify-between pt-0.5">
                        <span>{rec.testsPassed}/{rec.testsTotal} passed</span>
                        <span>By {rec.approver}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
