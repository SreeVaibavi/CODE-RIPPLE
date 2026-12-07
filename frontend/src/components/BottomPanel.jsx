import React, { useState } from 'react';
import {
  Terminal,
  AlertCircle,
  CheckCircle2,
  XCircle,
  MinusCircle,
  FileOutput,
  Clock,
} from 'lucide-react';

export default function BottomPanel({ testRunResult, problems, terminalLogs }) {
  const [activeTab, setActiveTab] = useState('tests');

  const summary = testRunResult?.summary;
  const results = testRunResult?.results || [];

  return (
    <div className="h-52 bg-[#111318] border-t border-[#232733] flex flex-col shrink-0">
      {/* Tabs */}
      <div className="h-8 bg-[#151820] border-b border-[#232733] flex items-center justify-between px-3 select-none">
        <div className="flex items-center gap-4 text-xs">
          <button
            onClick={() => setActiveTab('tests')}
            className={`h-8 flex items-center gap-1.5 border-b-2 transition cursor-pointer ${
              activeTab === 'tests'
                ? 'border-[#36D6C5] text-white font-medium'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <CheckCircle2 className="w-3.5 h-3.5 text-[#36D6C5]" />
            <span>Test Results</span>
            {summary && (
              <span className="text-[10px] px-1.5 py-0.2 rounded bg-[#1f2430] text-slate-300">
                {summary.passed}/{summary.total}
              </span>
            )}
          </button>

          <button
            onClick={() => setActiveTab('problems')}
            className={`h-8 flex items-center gap-1.5 border-b-2 transition cursor-pointer ${
              activeTab === 'problems'
                ? 'border-[#36D6C5] text-white font-medium'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <AlertCircle className="w-3.5 h-3.5 text-amber-400" />
            <span>Problems</span>
            <span className="text-[10px] px-1.5 rounded bg-[#1f2430] text-slate-300">
              {problems.length}
            </span>
          </button>

          <button
            onClick={() => setActiveTab('output')}
            className={`h-8 flex items-center gap-1.5 border-b-2 transition cursor-pointer ${
              activeTab === 'output'
                ? 'border-[#36D6C5] text-white font-medium'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <FileOutput className="w-3.5 h-3.5 text-[#9275FF]" />
            <span>Output</span>
          </button>

          <button
            onClick={() => setActiveTab('terminal')}
            className={`h-8 flex items-center gap-1.5 border-b-2 transition cursor-pointer ${
              activeTab === 'terminal'
                ? 'border-[#36D6C5] text-white font-medium'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Terminal className="w-3.5 h-3.5 text-slate-400" />
            <span>Terminal</span>
          </button>
        </div>

        {summary && (
          <div className="flex items-center gap-3 text-[11px] text-slate-400">
            <span className="text-emerald-400">{summary.passed} Passed</span>
            <span className="text-red-400">{summary.failed} Failed</span>
            <span className="text-slate-400">{summary.skipped} Skipped</span>
            <span className="flex items-center gap-1 text-slate-300">
              <Clock className="w-3 h-3" />
              {summary.durationMs} ms
            </span>
          </div>
        )}
      </div>

      {/* Panel Body */}
      <div className="flex-1 overflow-y-auto p-2.5 font-mono text-xs">
        {activeTab === 'tests' && (
          results.length === 0 ? (
            <div className="text-slate-500 p-2">
              No tests executed yet. Click &quot;Run Tests&quot; to compile and execute in an isolated sandbox.
            </div>
          ) : (
            <div className="space-y-1">
              {results.map((r, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between px-2.5 py-1.5 rounded bg-[#151820] border border-[#232733]"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    {r.status === 'passed' && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />}
                    {r.status === 'failed' && <XCircle className="w-3.5 h-3.5 text-red-400 shrink-0" />}
                    {r.status === 'skipped' && <MinusCircle className="w-3.5 h-3.5 text-slate-400 shrink-0" />}
                    <span className="text-slate-200 truncate">{r.name}</span>
                    <span className="text-slate-500 text-[11px] truncate">{r.message}</span>
                  </div>
                  <div className="flex items-center gap-3 shrink-0 text-[11px] text-slate-400 ml-2">
                    <span>{r.location}</span>
                    <span>{r.durationMs} ms</span>
                  </div>
                </div>
              ))}
            </div>
          )
        )}

        {activeTab === 'problems' && (
          problems.length === 0 ? (
            <div className="text-slate-500 p-2">No problems detected.</div>
          ) : (
            <div className="space-y-1">
              {problems.map((p, idx) => (
                <div key={idx} className="text-amber-300 bg-[#151820] px-2.5 py-1.5 rounded border border-amber-500/20">
                  {p}
                </div>
              ))}
            </div>
          )
        )}

        {activeTab === 'output' && (
          <pre className="text-slate-300 whitespace-pre-wrap leading-relaxed">
            {testRunResult?.rawOutput || 'No compiler/test output yet.'}
          </pre>
        )}

        {activeTab === 'terminal' && (
          <div className="space-y-1 text-slate-300">
            {terminalLogs.map((log, idx) => (
              <div key={idx}>{log}</div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
