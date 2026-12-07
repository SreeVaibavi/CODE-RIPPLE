import React, { useRef, useState } from 'react';
import {
  Activity,
  Upload,
  GitBranch,
  Bot,
  FolderGit2,
  Play,
  FileText,
  X,
  ShieldCheck,
  LogOut,
  KeyRound,
} from 'lucide-react';

export default function TopNav({
  projectName,
  onUploadZip,
  onImportGithub,
  onLoadSample,
  onAnalyzeChanges,
  onToggleAssistant,
  assistantOpen,
  onOpenReport,
  onOpenAdmin,
  isAdmin,
  currentUser,
  onLogout,
  isLoading,
}) {
  const fileInputRef = useRef(null);
  const [ghOpen, setGhOpen] = useState(false);
  const [ghUrl, setGhUrl] = useState('https://github.com/octocat/Hello-World');
  const [apiOpen, setApiOpen] = useState(false);
  const [apiUrl, setApiUrl] = useState(() => localStorage.getItem('coderipple_api_url') || '');
  const [geminiKey, setGeminiKey] = useState(() => localStorage.getItem('coderipple_gemini_key') || '');

  const handleSaveApiConfig = (e) => {
    e.preventDefault();
    localStorage.setItem('coderipple_api_url', apiUrl.trim());
    localStorage.setItem('coderipple_gemini_key', geminiKey.trim());
    setApiOpen(false);
    window.location.reload();
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      onUploadZip(file);
      e.target.value = '';
    }
  };

  const handleGhSubmit = (e) => {
    e.preventDefault();
    if (ghUrl.trim()) {
      onImportGithub(ghUrl.trim());
      setGhOpen(false);
    }
  };

  return (
    <header className="h-12 bg-[#151820] border-b border-[#232733] flex items-center justify-between px-3 select-none shrink-0">
      <div className="flex items-center gap-3">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-md bg-[#36D6C5]/15 border border-[#36D6C5]/40 flex items-center justify-center">
            <Activity className="w-4 h-4 text-[#36D6C5]" />
          </div>
          <div>
            <span className="font-semibold text-sm tracking-tight text-white">CodeRipple</span>
            <span className="hidden md:inline-block ml-2 text-[11px] text-slate-400">
              Understand the ripple effect before your code breaks.
            </span>
          </div>
        </div>

        <div className="h-4 w-px bg-[#262b38] mx-1" />

        <div className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#111318] border border-[#232733] text-xs text-slate-300">
          <FolderGit2 className="w-3.5 h-3.5 text-[#9275FF]" />
          <span className="font-mono">{projectName}</span>
        </div>

        <button
          onClick={onLoadSample}
          className="text-xs px-2 py-1 rounded text-slate-300 hover:text-white hover:bg-[#1f2430] transition cursor-pointer"
          title="Reset / Load E-Commerce C++ Demo Project"
        >
          Demo Project
        </button>
      </div>

      <div className="flex items-center gap-2">
        <input
          ref={fileInputRef}
          type="file"
          accept=".zip"
          className="hidden"
          onChange={handleFileChange}
        />
        <button
          onClick={() => fileInputRef.current?.click()}
          disabled={isLoading}
          className="flex items-center gap-1.5 px-2.5 py-1.5 rounded text-xs font-medium bg-[#1b1f2a] hover:bg-[#242938] text-slate-200 border border-[#2a3040] transition cursor-pointer disabled:opacity-50"
        >
          <Upload className="w-3.5 h-3.5 text-[#36D6C5]" />
          <span>Upload Project</span>
        </button>

        <button
          onClick={() => setGhOpen(true)}
          disabled={isLoading}
          className="flex items-center gap-1.5 px-2.5 py-1.5 rounded text-xs font-medium bg-[#1b1f2a] hover:bg-[#242938] text-slate-200 border border-[#2a3040] transition cursor-pointer disabled:opacity-50"
        >
          <GitBranch className="w-3.5 h-3.5 text-slate-300" />
          <span>GitHub Import</span>
        </button>

        <button
          onClick={onAnalyzeChanges}
          disabled={isLoading}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-semibold bg-[#36D6C5] hover:bg-[#2ec2b2] text-[#0d1117] transition cursor-pointer disabled:opacity-50"
        >
          <Play className="w-3.5 h-3.5 fill-current" />
          <span>Analyze Changes</span>
        </button>

        <button
          onClick={onOpenReport}
          className="flex items-center gap-1.5 px-2.5 py-1.5 rounded text-xs font-medium bg-[#1b1f2a] hover:bg-[#242938] text-slate-200 border border-[#2a3040] transition cursor-pointer"
        >
          <FileText className="w-3.5 h-3.5 text-[#9275FF]" />
          <span>Report</span>
        </button>

        <button
          onClick={onToggleAssistant}
          className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded text-xs font-medium border transition cursor-pointer ${
            assistantOpen
              ? 'bg-[#9275FF]/20 border-[#9275FF]/50 text-[#c4b5fd]'
              : 'bg-[#1b1f2a] border-[#2a3040] text-slate-300 hover:bg-[#242938]'
          }`}
        >
          <Bot className="w-3.5 h-3.5" />
          <span>AI Assistant</span>
        </button>

        <button
          onClick={onOpenAdmin}
          className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded text-xs font-medium border transition cursor-pointer ${
            isAdmin
              ? 'bg-[#36D6C5]/15 border-[#36D6C5]/50 text-[#36D6C5]'
              : 'bg-[#1b1f2a] border-[#2a3040] text-slate-300 hover:bg-[#242938]'
          }`}
          title="Admin Governance Console (Merge Rules, Critical Files, Owners, Audit Trail)"
        >
          <ShieldCheck className="w-3.5 h-3.5" />
          <span>Admin</span>
        </button>

        <button
          onClick={() => setApiOpen(true)}
          className="flex items-center gap-1 px-2 py-1.5 rounded text-xs font-medium bg-[#1b1f2a] hover:bg-[#242938] text-slate-300 border border-[#2a3040] transition cursor-pointer"
          title="Configure Backend API URL & Gemini API Key"
        >
          <KeyRound className="w-3.5 h-3.5 text-[#36D6C5]" />
          <span className="hidden xl:inline">API</span>
        </button>

        {currentUser && (
          <button
            onClick={onLogout}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded text-xs font-medium bg-[#1b1f2a] hover:bg-[#242938] text-slate-300 border border-[#2a3040] transition cursor-pointer"
            title={`Signed in as ${currentUser.fullName} (${currentUser.email}) — Click to Sign Out`}
          >
            <span className="hidden lg:inline max-w-24 truncate">{currentUser.fullName}</span>
            <LogOut className="w-3.5 h-3.5 text-slate-400" />
          </button>
        )}
      </div>

      {ghOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-[#151820] border border-[#2a3040] rounded-lg w-full max-w-md p-4 shadow-2xl">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                <GitBranch className="w-4 h-4 text-[#36D6C5]" />
                Import Public GitHub Repository
              </h3>
              <button onClick={() => setGhOpen(false)} className="text-slate-400 hover:text-white cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleGhSubmit} className="space-y-3">
              <input
                type="url"
                value={ghUrl}
                onChange={(e) => setGhUrl(e.target.value)}
                placeholder="https://github.com/owner/repo"
                className="w-full px-3 py-2 rounded bg-[#111318] border border-[#2a3040] text-xs text-white focus:outline-none focus:border-[#36D6C5]"
                required
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setGhOpen(false)}
                  className="px-3 py-1.5 rounded text-xs text-slate-300 hover:bg-[#1f2430] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-3 py-1.5 rounded text-xs font-semibold bg-[#36D6C5] text-[#0d1117] hover:bg-[#2ec2b2] cursor-pointer"
                >
                  Import Repository
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {apiOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-[#151820] border border-[#2a3040] rounded-lg w-full max-w-md p-4 shadow-2xl">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-[#36D6C5]" />
                API &amp; Backend Connection
              </h3>
              <button onClick={() => setApiOpen(false)} className="text-slate-400 hover:text-white cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveApiConfig} className="space-y-3 text-xs">
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">
                  Backend API URL (optional — e.g. Render URL; blank uses local/built-in engine)
                </label>
                <input
                  type="url"
                  value={apiUrl}
                  onChange={(e) => setApiUrl(e.target.value)}
                  placeholder="https://coderipple-api.onrender.com"
                  className="w-full px-3 py-2 rounded bg-[#111318] border border-[#2a3040] text-xs text-white focus:outline-none focus:border-[#36D6C5]"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">
                  Gemini API Key (optional — enables live Gemini AI proposals in browser mode)
                </label>
                <input
                  type="password"
                  value={geminiKey}
                  onChange={(e) => setGeminiKey(e.target.value)}
                  placeholder="AIza..."
                  className="w-full px-3 py-2 rounded bg-[#111318] border border-[#2a3040] text-xs text-white focus:outline-none focus:border-[#36D6C5]"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setApiOpen(false)}
                  className="px-3 py-1.5 rounded text-xs text-slate-300 hover:bg-[#1f2430] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-3 py-1.5 rounded text-xs font-semibold bg-[#36D6C5] text-[#0d1117] hover:bg-[#2ec2b2] cursor-pointer"
                >
                  Save &amp; Reload
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </header>
  );
}
