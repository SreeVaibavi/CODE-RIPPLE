import React, { useEffect, useState } from 'react';
import { FileCheck2, Send, X, Plus, Trash2, CheckCircle2 } from 'lucide-react';

export default function AutoChangeNotesModal({
  note,
  onClose,
  onPublish,
  isLoading,
}) {
  const [prDescription, setPrDescription] = useState('');
  const [releaseNote, setReleaseNote] = useState('');
  const [qaChecklist, setQaChecklist] = useState([]);
  const [newQaItem, setNewQaItem] = useState('');
  const [publishedBy, setPublishedBy] = useState('Developer');

  useEffect(() => {
    if (note) {
      setPrDescription(note.prDescription || '');
      setReleaseNote(note.releaseNote || '');
      setQaChecklist(note.qaChecklist || []);
      setPublishedBy(note.publishedBy || 'Developer');
    }
  }, [note]);

  if (!note) return null;

  const handleAddQa = () => {
    if (!newQaItem.trim()) return;
    setQaChecklist((prev) => [...prev, newQaItem.trim()]);
    setNewQaItem('');
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
      <div className="bg-[#151820] border border-[#2a3040] rounded-lg w-full max-w-2xl max-h-[85vh] flex flex-col shadow-2xl">
        <div className="px-4 py-3 border-b border-[#232733] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2">
            <FileCheck2 className="w-4 h-4 text-[#36D6C5]" />
            <h3 className="text-sm font-semibold text-white">Auto Change Notes</h3>
            <span
              className={`text-[10px] px-2 py-0.5 rounded font-semibold ${
                note.status === 'Published'
                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                  : 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
              }`}
            >
              {note.status}
            </span>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-white cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 overflow-y-auto space-y-4 text-xs">
          <div className="space-y-1.5">
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Pull Request Description
            </label>
            <textarea
              rows={7}
              value={prDescription}
              onChange={(e) => setPrDescription(e.target.value)}
              className="w-full p-2.5 rounded bg-[#111318] border border-[#2a3040] font-mono text-xs text-slate-200 focus:outline-none focus:border-[#36D6C5]"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Release Note
            </label>
            <textarea
              rows={3}
              value={releaseNote}
              onChange={(e) => setReleaseNote(e.target.value)}
              className="w-full p-2.5 rounded bg-[#111318] border border-[#2a3040] text-xs text-slate-200 focus:outline-none focus:border-[#36D6C5]"
            />
          </div>

          <div className="space-y-2">
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Manual QA Checklist
            </label>
            <div className="space-y-1.5">
              {qaChecklist.map((item, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <input
                    type="text"
                    value={item}
                    onChange={(e) => {
                      const next = [...qaChecklist];
                      next[idx] = e.target.value;
                      setQaChecklist(next);
                    }}
                    className="flex-1 px-2.5 py-1.5 rounded bg-[#111318] border border-[#262b38] text-xs text-slate-200"
                  />
                  <button
                    onClick={() => setQaChecklist((prev) => prev.filter((_, i) => i !== idx))}
                    className="text-slate-500 hover:text-red-400 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={newQaItem}
                onChange={(e) => setNewQaItem(e.target.value)}
                placeholder="Add manual QA check item..."
                className="flex-1 px-2.5 py-1.5 rounded bg-[#111318] border border-[#2a3040] text-xs text-slate-200"
              />
              <button
                onClick={handleAddQa}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded bg-[#1b1f2a] border border-[#2a3040] text-slate-200 hover:border-[#36D6C5] cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add</span>
              </button>
            </div>
          </div>
        </div>

        <div className="px-4 py-3 border-t border-[#232733] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2 text-xs">
            <span className="text-slate-400">Author:</span>
            <input
              type="text"
              value={publishedBy}
              onChange={(e) => setPublishedBy(e.target.value)}
              className="px-2 py-1 rounded bg-[#111318] border border-[#2a3040] text-xs text-white w-36"
            />
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={onClose}
              className="px-3 py-1.5 rounded text-xs text-slate-300 hover:bg-[#1f2430] cursor-pointer"
            >
              Close
            </button>
            <button
              onClick={() =>
                onPublish(note.id, {
                  prDescription,
                  releaseNote,
                  qaChecklist,
                  publishedBy,
                })
              }
              disabled={isLoading}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-semibold bg-[#36D6C5] hover:bg-[#2ec2b2] text-[#0d1117] cursor-pointer disabled:opacity-50"
            >
              {note.status === 'Published' ? (
                <CheckCircle2 className="w-3.5 h-3.5" />
              ) : (
                <Send className="w-3.5 h-3.5" />
              )}
              <span>{note.status === 'Published' ? 'Update & Publish' : 'Publish Change Notes'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
