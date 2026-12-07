import React, { useState } from 'react';
import Editor from '@monaco-editor/react';
import {
  Sparkles,
  ShieldAlert,
  Play,
  Check,
  X,
  GitCompare,
  CheckCircle2,
  XCircle,
  PlugZap,
  Bell,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';

export default function WhatIfSimulator({
  activeFile,
  originalCode,
  proposedCode,
  onChangeProposedCode,
  alternatives,
  onSelectAlternative,
  onGenerateChange,
  onAnalyzeImpact,
  onRunTests,
  onAcceptChange,
  onRejectChange,
  mergeGate,
  apiCompat,
  reviewerApproved,
  onToggleReviewerApproval,
  onGoToAlerts,
  rippleData,
  isLoading,
}) {
  const [gateExpanded, setGateExpanded] = useState(false);

  const getLang = (fname) => {
    if (!fname) return 'cpp';
    if (fname.endsWith('.py')) return 'python';
    if (fname.endsWith('.js') || fname.endsWith('.jsx')) return 'javascript';
    if (fname.endsWith('.ts') || fname.endsWith('.tsx')) return 'typescript';
    if (fname.endsWith('.json')) return 'json';
    return 'cpp';
  };

  const directCount = rippleData?.directAffected?.length || 0;
  const indirectCount = rippleData?.indirectAffected?.length || 0;
  const gatePassing = mergeGate?.canMerge;

  return (
    <div className="flex flex-col h-full bg-[#101319]">
      {/* Simulator Action Toolbar */}
      <div className="px-3 py-2 bg-[#151820] border-b border-[#232733] flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <GitCompare className="w-4 h-4 text-[#36D6C5]" />
          <span className="text-xs font-semibold text-white">What-If Code Simulator</span>
          <span className="text-[11px] font-mono text-slate-400 bg-[#111318] px-2 py-0.5 rounded border border-[#232733]">
            {activeFile}
          </span>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          <button
            onClick={onGenerateChange}
            disabled={isLoading}
            className="flex items-center gap-1 px-2.5 py-1 rounded text-xs font-medium bg-[#9275FF]/20 hover:bg-[#9275FF]/30 text-[#c4b5fd] border border-[#9275FF]/40 transition cursor-pointer disabled:opacity-50"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Generate Change</span>
          </button>

          <button
            onClick={onAnalyzeImpact}
            disabled={isLoading}
            className="flex items-center gap-1 px-2.5 py-1 rounded text-xs font-medium bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/30 transition cursor-pointer disabled:opacity-50"
          >
            <ShieldAlert className="w-3.5 h-3.5" />
            <span>Analyze Impact</span>
          </button>

          <button
            onClick={onRunTests}
            disabled={isLoading}
            className="flex items-center gap-1 px-2.5 py-1 rounded text-xs font-medium bg-[#36D6C5]/15 hover:bg-[#36D6C5]/25 text-[#36D6C5] border border-[#36D6C5]/30 transition cursor-pointer disabled:opacity-50"
          >
            <Play className="w-3.5 h-3.5" />
            <span>Run Tests</span>
          </button>

          <div className="h-4 w-px bg-[#262b38] mx-1" />

          <button
            onClick={onAcceptChange}
            disabled={isLoading || !proposedCode}
            className="flex items-center gap-1 px-2.5 py-1 rounded text-xs font-semibold bg-emerald-500 hover:bg-emerald-600 text-[#0d1117] transition cursor-pointer disabled:opacity-40"
          >
            <Check className="w-3.5 h-3.5" />
            <span>Accept Change</span>
          </button>

          <button
            onClick={onRejectChange}
            disabled={isLoading || !proposedCode}
            className="flex items-center gap-1 px-2.5 py-1 rounded text-xs font-medium bg-red-500/15 hover:bg-red-500/25 text-red-400 border border-red-500/30 transition cursor-pointer disabled:opacity-40"
          >
            <X className="w-3.5 h-3.5" />
            <span>Reject Change</span>
          </button>
        </div>
      </div>

      {/* Alternative Implementations Bar */}
      {alternatives && alternatives.length > 1 && (
        <div className="px-3 py-1.5 bg-[#111318] border-b border-[#232733] flex items-center gap-2 overflow-x-auto">
          <span className="text-[11px] text-slate-400 shrink-0">Alternatives:</span>
          {alternatives.map((alt, idx) => (
            <button
              key={idx}
              onClick={() => onSelectAlternative(alt.code)}
              className={`px-2 py-0.5 rounded text-[11px] border transition shrink-0 cursor-pointer ${
                proposedCode === alt.code
                  ? 'bg-[#36D6C5]/15 border-[#36D6C5]/50 text-[#36D6C5]'
                  : 'bg-[#151820] border-[#262b38] text-slate-300 hover:border-slate-500'
              }`}
              title={alt.description}
            >
              {alt.title}
            </button>
          ))}
        </div>
      )}

      {/* What-If Preview + API Compatibility + GitHub Merge Check Strip */}
      <div className="px-3 py-1.5 bg-[#111318] border-b border-[#232733] text-[11px]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-3 flex-wrap">
            <span className="text-slate-400">
              What-If Preview: <strong className="text-slate-200">{directCount}</strong> direct,{' '}
              <strong className="text-slate-200">{indirectCount}</strong> indirect callers
            </span>

            {apiCompat && (
              <span
                className={`flex items-center gap-1 px-2 py-0.5 rounded border ${
                  apiCompat.status === 'Breaking'
                    ? 'bg-red-500/15 border-red-500/40 text-red-300'
                    : apiCompat.status === 'Warning'
                    ? 'bg-amber-500/15 border-amber-500/40 text-amber-300'
                    : 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
                }`}
              >
                <PlugZap className="w-3 h-3" />
                <span>API Compat: {apiCompat.status}</span>
              </span>
            )}

            <label className="flex items-center gap-1.5 text-slate-300 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={reviewerApproved}
                onChange={(e) => onToggleReviewerApproval?.(e.target.checked)}
                className="accent-[#36D6C5]"
              />
              <span>1 Reviewer Approval</span>
            </label>
          </div>

          <div className="flex items-center gap-2">
            {mergeGate && (
              <button
                onClick={() => setGateExpanded(!gateExpanded)}
                className={`flex items-center gap-1.5 px-2 py-0.5 rounded border cursor-pointer ${
                  gatePassing
                    ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                    : 'bg-red-500/15 border-red-500/40 text-red-300'
                }`}
              >
                {gatePassing ? (
                  <CheckCircle2 className="w-3 h-3" />
                ) : (
                  <XCircle className="w-3 h-3" />
                )}
                <span>{mergeGate.githubCheckLabel}</span>
                {gateExpanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
              </button>
            )}

            {!gatePassing && (
              <button
                onClick={onGoToAlerts}
                className="flex items-center gap-1 px-2 py-0.5 rounded bg-[#1b1f2a] border border-[#2a3040] text-slate-300 hover:text-white cursor-pointer"
                title="Open Heads-Up Owner Alerts"
              >
                <Bell className="w-3 h-3 text-amber-400" />
                <span>Owner Alerts</span>
              </button>
            )}
          </div>
        </div>

        {gateExpanded && mergeGate && (
          <div className="mt-2 pt-2 border-t border-[#232733] grid grid-cols-1 md:grid-cols-2 gap-1.5">
            {(mergeGate.rules || []).map((r) => (
              <div
                key={r.ruleId}
                className="flex items-start gap-1.5 px-2 py-1 rounded bg-[#151820] border border-[#232733]"
              >
                {r.passed ? (
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                ) : (
                  <XCircle className="w-3.5 h-3.5 text-red-400 shrink-0 mt-0.5" />
                )}
                <div>
                  <div className="text-slate-200 font-medium">{r.name}</div>
                  <div className="text-[10px] text-slate-400">{r.reason}</div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Side-by-Side Original vs Proposed Editors */}
      <div className="flex-1 grid grid-cols-2 divide-x divide-[#232733] min-h-0">
        <div className="flex flex-col min-h-0">
          <div className="px-3 py-1 bg-[#151820] border-b border-[#232733] text-[11px] font-medium text-slate-400 flex items-center justify-between">
            <span>ORIGINAL (Read-Only)</span>
            <span className="text-[10px] text-slate-500">Untouched</span>
          </div>
          <div className="flex-1 min-h-0">
            <Editor
              height="100%"
              language={getLang(activeFile)}
              value={originalCode}
              theme="vs-dark"
              options={{
                readOnly: true,
                minimap: { enabled: false },
                fontSize: 13,
                scrollBeyondLastLine: false,
                automaticLayout: true,
              }}
            />
          </div>
        </div>

        <div className="flex flex-col min-h-0">
          <div className="px-3 py-1 bg-[#151820] border-b border-[#232733] text-[11px] font-medium text-[#36D6C5] flex items-center justify-between">
            <span>PROPOSED (Editable Sandbox)</span>
            <span className="text-[10px] text-slate-400">Edit directly or via AI</span>
          </div>
          <div className="flex-1 min-h-0">
            <Editor
              height="100%"
              language={getLang(activeFile)}
              value={proposedCode ?? originalCode}
              onChange={(val) => onChangeProposedCode(val ?? '')}
              theme="vs-dark"
              options={{
                minimap: { enabled: false },
                fontSize: 13,
                scrollBeyondLastLine: false,
                automaticLayout: true,
              }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
