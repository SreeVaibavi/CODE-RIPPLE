import React, { useState } from 'react';
import {
  Bot,
  Sparkles,
  Bug,
  Wrench,
  Send,
  Pin,
  History,
  Plus,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';

export default function RightSidebar({
  activeFile,
  targetFunction,
  selectedCode,
  instruction,
  onChangeInstruction,
  onGenerateChange,
  aiExplanation,
  bugAnalysis,
  onApplySuggestedFix,
  whyNotes = [],
  onAddWhyNote,
  incidents = [],
  incidentBanner = '',
  onAddIncident,
  isLoading,
}) {
  const [noteOpen, setNoteOpen] = useState(false);
  const [noteText, setNoteText] = useState('');
  const [noteAuthor, setNoteAuthor] = useState('Senior Dev');

  const [incOpen, setIncOpen] = useState(false);
  const [incSummary, setIncSummary] = useState('');
  const [incCause, setIncCause] = useState('');

  const handleNoteSubmit = async (e) => {
    e.preventDefault();
    if (!noteText.trim()) return;
    await onAddWhyNote?.({
      filePath: activeFile,
      functionName: targetFunction || '',
      author: noteAuthor || 'Developer',
      note: noteText,
    });
    setNoteText('');
    setNoteOpen(false);
  };

  const handleIncSubmit = async (e) => {
    e.preventDefault();
    if (!incSummary.trim()) return;
    await onAddIncident?.({
      filePath: activeFile,
      functionName: targetFunction || '',
      summary: incSummary,
      rootCause: incCause,
    });
    setIncSummary('');
    setIncCause('');
    setIncOpen(false);
  };

  return (
    <aside className="w-80 bg-[#151820] border-l border-[#232733] flex flex-col h-full shrink-0">
      <div className="px-3 py-2.5 border-b border-[#232733] flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Bot className="w-4 h-4 text-[#9275FF]" />
          <span className="text-xs font-semibold text-white">CodeRipple AI Assistant</span>
        </div>
        <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#36D6C5]/15 text-[#36D6C5] border border-[#36D6C5]/30">
          Ready
        </span>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-4 text-xs">
        {/* Target / Selected Code */}
        <div className="p-2.5 rounded bg-[#111318] border border-[#262b38]">
          <div className="text-[11px] text-slate-400 mb-1">Target Function / Selection</div>
          <div className="font-mono text-[#36D6C5] font-semibold">
            {targetFunction ? `${targetFunction}()` : 'Entire File / Custom Selection'}
          </div>
          {selectedCode && (
            <pre className="mt-2 p-2 rounded bg-[#0c0e12] text-[11px] text-slate-300 overflow-x-auto max-h-28 font-mono border border-[#1f2430]">
              {selectedCode}
            </pre>
          )}
        </div>

        {/* Why-Notes (Knowledge that stays) */}
        <div className="p-2.5 rounded bg-[#111318] border border-[#262b38] space-y-2">
          <div className="flex items-center justify-between">
            <div className="text-[11px] font-semibold text-[#36D6C5] flex items-center gap-1.5">
              <Pin className="w-3.5 h-3.5" />
              <span>Why-Notes ({whyNotes.length})</span>
            </div>
            <button
              onClick={() => setNoteOpen(!noteOpen)}
              className="text-[11px] text-slate-400 hover:text-white flex items-center gap-0.5 cursor-pointer"
              title="Pin a Why-Note to this function"
            >
              <Plus className="w-3 h-3" />
              <span>Pin Note</span>
            </button>
          </div>

          {whyNotes.length === 0 ? (
            <p className="text-[11px] text-slate-500 italic">
              No pinned Why-Notes for {targetFunction ? `${targetFunction}()` : activeFile}.
            </p>
          ) : (
            <div className="space-y-1.5">
              {whyNotes.map((n) => (
                <div key={n.id} className="p-2 rounded bg-[#151820] border border-[#232733] space-y-1">
                  <p className="text-slate-200 leading-relaxed">{n.note}</p>
                  <div className="flex items-center justify-between text-[10px] text-slate-500">
                    <span>{n.author}</span>
                    {n.verifiedByAdmin && (
                      <span className="text-emerald-400 flex items-center gap-0.5">
                        <CheckCircle2 className="w-2.5 h-2.5" /> Verified
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          {noteOpen && (
            <form onSubmit={handleNoteSubmit} className="space-y-1.5 pt-1 border-t border-[#232733]">
              <input
                type="text"
                value={noteAuthor}
                onChange={(e) => setNoteAuthor(e.target.value)}
                placeholder="Your name"
                className="w-full px-2 py-1 rounded bg-[#151820] border border-[#2a3040] text-[11px] text-white"
              />
              <textarea
                rows={2}
                value={noteText}
                onChange={(e) => setNoteText(e.target.value)}
                placeholder="e.g., Don't change this, the bank requires this exact format."
                className="w-full p-2 rounded bg-[#151820] border border-[#2a3040] text-[11px] text-slate-200 resize-none"
                required
              />
              <button
                type="submit"
                className="w-full py-1 rounded text-[11px] font-semibold bg-[#36D6C5] text-[#0d1117] cursor-pointer"
              >
                Save Why-Note
              </button>
            </form>
          )}
        </div>

        {/* Team Incident Memory */}
        <div className="p-2.5 rounded bg-[#111318] border border-[#262b38] space-y-2">
          <div className="flex items-center justify-between">
            <div className="text-[11px] font-semibold text-amber-400 flex items-center gap-1.5">
              <History className="w-3.5 h-3.5" />
              <span>Team Incident Memory ({incidents.length})</span>
            </div>
            <button
              onClick={() => setIncOpen(!incOpen)}
              className="text-[11px] text-slate-400 hover:text-white flex items-center gap-0.5 cursor-pointer"
            >
              <Plus className="w-3 h-3" />
              <span>Log</span>
            </button>
          </div>

          {incidentBanner ? (
            <div className="p-2 rounded bg-amber-500/10 border border-amber-500/30 text-[11px] text-amber-200 flex items-start gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
              <span>{incidentBanner}</span>
            </div>
          ) : (
            <p className="text-[11px] text-slate-500 italic">
              No past revert/fix incidents recorded for this symbol.
            </p>
          )}

          {incidents.slice(0, 3).map((inc) => (
            <div key={inc.id} className="p-2 rounded bg-[#151820] border border-[#232733] space-y-0.5">
              <div className="flex items-center justify-between text-[10px]">
                <span className="font-mono text-amber-300">
                  [{inc.commitHash}] {inc.commitType}
                </span>
                <span className="text-slate-500">
                  {inc.occurredAt ? new Date(inc.occurredAt).toLocaleDateString() : ''}
                </span>
              </div>
              <div className="text-[11px] text-slate-200">{inc.summary}</div>
              {inc.rootCause && <div className="text-[10px] text-slate-400">{inc.rootCause}</div>}
            </div>
          ))}

          {incOpen && (
            <form onSubmit={handleIncSubmit} className="space-y-1.5 pt-1 border-t border-[#232733]">
              <input
                type="text"
                value={incSummary}
                onChange={(e) => setIncSummary(e.target.value)}
                placeholder="fix: summary of past incident"
                className="w-full px-2 py-1 rounded bg-[#151820] border border-[#2a3040] text-[11px] text-white"
                required
              />
              <input
                type="text"
                value={incCause}
                onChange={(e) => setIncCause(e.target.value)}
                placeholder="Root cause / lesson learned"
                className="w-full px-2 py-1 rounded bg-[#151820] border border-[#2a3040] text-[11px] text-white"
              />
              <button
                type="submit"
                className="w-full py-1 rounded text-[11px] font-semibold bg-amber-500 text-[#0d1117] cursor-pointer"
              >
                Record Incident
              </button>
            </form>
          )}
        </div>

        {/* Change Description Input */}
        <div className="space-y-2">
          <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Describe Modification
          </label>
          <textarea
            rows={3}
            value={instruction}
            onChange={(e) => onChangeInstruction(e.target.value)}
            placeholder="e.g., Modify calculateTotal() to apply discountRate using applyDiscount() before adding tax."
            className="w-full p-2.5 rounded bg-[#111318] border border-[#2a3040] text-xs text-slate-200 focus:outline-none focus:border-[#36D6C5] resize-none"
          />
          <button
            onClick={onGenerateChange}
            disabled={isLoading || !instruction.trim()}
            className="w-full flex items-center justify-center gap-1.5 py-2 rounded text-xs font-semibold bg-[#9275FF] hover:bg-[#8161ff] text-white transition cursor-pointer disabled:opacity-50"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>{isLoading ? 'Analyzing...' : 'Generate Proposed Change'}</span>
          </button>
        </div>

        {/* AI Proposal Explanation */}
        {aiExplanation && (
          <div className="p-3 rounded bg-[#111318] border border-[#36D6C5]/30 space-y-1.5">
            <div className="text-[11px] font-semibold text-[#36D6C5] flex items-center gap-1.5">
              <Send className="w-3 h-3" />
              <span>AI Proposal Summary</span>
            </div>
            <p className="text-slate-300 leading-relaxed">{aiExplanation}</p>
          </div>
        )}

        {/* AI Bug Analysis */}
        {bugAnalysis && (
          <div
            className={`p-3 rounded bg-[#111318] border space-y-2 ${
              bugAnalysis.hasFailures ? 'border-red-500/40' : 'border-emerald-500/40'
            }`}
          >
            <div
              className={`text-[11px] font-semibold flex items-center gap-1.5 ${
                bugAnalysis.hasFailures ? 'text-red-400' : 'text-emerald-400'
              }`}
            >
              <Bug className="w-3.5 h-3.5" />
              <span>AI Bug Analysis</span>
            </div>
            <p className="text-slate-300 leading-relaxed">{bugAnalysis.summary}</p>

            {(bugAnalysis.rootCauses || []).map((rc, idx) => (
              <div key={idx} className="p-2 rounded bg-[#151820] border border-[#262b38] space-y-1">
                <div className="font-mono text-[11px] text-red-300">{rc.testName}</div>
                <div className="text-[11px] text-slate-400">{rc.cause}</div>
                <div className="text-[11px] text-[#36D6C5]">Fix: {rc.suggestion}</div>
              </div>
            ))}

            {bugAnalysis.suggestedFix && (
              <button
                onClick={() => onApplySuggestedFix(bugAnalysis.suggestedFix)}
                className="w-full flex items-center justify-center gap-1.5 py-1.5 rounded text-xs font-semibold bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-500/40 transition cursor-pointer"
              >
                <Wrench className="w-3.5 h-3.5" />
                <span>Apply Suggested Fix to Sandbox</span>
              </button>
            )}
          </div>
        )}
      </div>
    </aside>
  );
}
