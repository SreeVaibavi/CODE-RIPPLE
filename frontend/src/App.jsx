import React, { useEffect, useState } from 'react';
import Editor from '@monaco-editor/react';
import { Code2, GitFork, GitCompare, X, Download, AlertTriangle, ShieldAlert, Pin } from 'lucide-react';
import TopNav from './components/TopNav';
import LeftSidebar from './components/LeftSidebar';
import DependencyGraph from './components/DependencyGraph';
import WhatIfSimulator from './components/WhatIfSimulator';
import RightSidebar from './components/RightSidebar';
import BottomPanel from './components/BottomPanel';
import AdminPanel from './components/AdminPanel';
import AutoChangeNotesModal from './components/AutoChangeNotesModal';
import HomePage from './components/HomePage';

export default function App() {
  const [currentUser, setCurrentUser] = useState(null);
  const [authReady, setAuthReady] = useState(false);

  const [projectName, setProjectName] = useState('e-commerce-cpp');
  const [files, setFiles] = useState({});
  const [graph, setGraph] = useState({ functions: [], classes: [], endpoints: [], imports: {}, edges: [] });
  const [openTabs, setOpenTabs] = useState([]);
  const [activeFile, setActiveFile] = useState('pricing.cpp');
  const [centerMode, setCenterMode] = useState('editor'); // 'editor' | 'graph' | 'simulator'
  const [sidebarView, setSidebarView] = useState('explorer');
  const [assistantOpen, setAssistantOpen] = useState(true);

  const [targetFunction, setTargetFunction] = useState('calculateTotal');
  const [selectedCode, setSelectedCode] = useState('');
  const [instruction, setInstruction] = useState(
    'Modify calculateTotal() to apply discountRate using applyDiscount() before adding 8% tax.'
  );

  const [rippleData, setRippleData] = useState(null);
  const [proposedCode, setProposedCode] = useState(null);
  const [alternatives, setAlternatives] = useState([]);
  const [aiExplanation, setAiExplanation] = useState('');
  const [impact, setImpact] = useState(null);
  const [apiCompat, setApiCompat] = useState(null);

  const [tests, setTests] = useState([]);
  const [testRunResult, setTestRunResult] = useState(null);
  const [bugAnalysis, setBugAnalysis] = useState(null);
  const [approvalStatus, setApprovalStatus] = useState('Pending');

  // New features state (backed by SQLite DB)
  const [liveWarnings, setLiveWarnings] = useState(null);
  const [whyNotes, setWhyNotes] = useState([]);
  const [incidents, setIncidents] = useState([]);
  const [incidentBanner, setIncidentBanner] = useState('');
  const [alerts, setAlerts] = useState([]);
  const [mergeGate, setMergeGate] = useState(null);
  const [reviewerApproved, setReviewerApproved] = useState(true);
  const [auditRecords, setAuditRecords] = useState([]);
  const [autoChangeNotes, setAutoChangeNotes] = useState([]);
  const [activeChangeNote, setActiveChangeNote] = useState(null);
  const [mergeBlockBanner, setMergeBlockBanner] = useState(null);

  // Admin state
  const [isAdmin, setIsAdmin] = useState(() => localStorage.getItem('coderipple_role') === 'admin');
  const [adminOpen, setAdminOpen] = useState(false);

  const [problems, setProblems] = useState([]);
  const [terminalLogs, setTerminalLogs] = useState([
    '[CodeRipple] Workspace initialized. SQLite governance database connected.',
  ]);
  const [isLoading, setIsLoading] = useState(false);
  const [reportModal, setReportModal] = useState(null);

  const log = (msg) => {
    setTerminalLogs((prev) => [...prev, `[${new Date().toLocaleTimeString()}] ${msg}`]);
  };

  const getEditorLanguage = (fname) => {
    if (!fname) return 'cpp';
    if (fname.endsWith('.py')) return 'python';
    if (fname.endsWith('.js') || fname.endsWith('.jsx')) return 'javascript';
    if (fname.endsWith('.ts') || fname.endsWith('.tsx')) return 'typescript';
    if (fname.endsWith('.json')) return 'json';
    return 'cpp';
  };

  const refreshContextSignals = async (fileName, fnName) => {
    if (!fileName) return;
    try {
      const qsFile = encodeURIComponent(fileName);
      const qsFn = encodeURIComponent(fnName || '');
      const [warnRes, noteRes, incRes, alertRes, auditRes, cnRes] = await Promise.all([
        fetch(`/api/editor/warnings?filePath=${qsFile}&targetFunction=${qsFn}`),
        fetch(`/api/why-notes?filePath=${qsFile}&functionName=${qsFn}`),
        fetch(`/api/incidents?filePath=${qsFile}&functionName=${qsFn}`),
        fetch(`/api/alerts?targetFile=${qsFile}`),
        fetch('/api/audit-records'),
        fetch('/api/change-notes'),
      ]);
      const [warnData, noteData, incData, alertData, auditData, cnData] = await Promise.all([
        warnRes.json(),
        noteRes.json(),
        incRes.json(),
        alertRes.json(),
        auditRes.json(),
        cnRes.json(),
      ]);
      setLiveWarnings(warnData);
      setWhyNotes(noteData.notes || []);
      setIncidents(incData.incidents || []);
      setIncidentBanner(incData.warningBanner || '');
      setAlerts(alertData.alerts || []);
      setAuditRecords(auditData.records || []);
      setAutoChangeNotes(cnData.notes || []);
    } catch (err) {
      log(`Context refresh warning: ${err.message}`);
    }
  };

  const refreshMergeGateAndCompat = async (
    fileName = activeFile,
    fnName = targetFunction,
    propCode = proposedCode,
    tSummary = testRunResult?.summary || null,
    revApproved = reviewerApproved,
    imp = impact
  ) => {
    if (!fileName) return;
    try {
      const [gateRes, compatRes] = await Promise.all([
        fetch('/api/merge-check/evaluate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            targetFile: fileName,
            targetFunction: fnName || '',
            proposedCode: propCode,
            testSummary: tSummary,
            reviewerApproved: revApproved,
            riskScore: imp?.riskScore ?? null,
          }),
        }),
        propCode !== null
          ? fetch('/api/analyze/api-compatibility', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ filePath: fileName, proposedCode: propCode }),
            })
          : Promise.resolve(null),
      ]);
      const gateData = await gateRes.json();
      setMergeGate(gateData);
      if (compatRes) {
        const compatData = await compatRes.json();
        setApiCompat(compatData);
      } else if (gateData.apiCompatibility) {
        setApiCompat(gateData.apiCompatibility);
      }
    } catch (err) {
      log(`Merge gate check error: ${err.message}`);
    }
  };

  const fetchProject = async () => {
    try {
      const res = await fetch('/api/project/files');
      const data = await res.json();
      setProjectName(data.projectName);
      setFiles(data.files || {});
      setGraph(data.graph || { functions: [], classes: [], endpoints: [], imports: {}, edges: [] });
      const fnames = Object.keys(data.files || {});
      const defaultFile = fnames.includes('pricing.cpp') ? 'pricing.cpp' : fnames[0] || '';
      const defaultFn = defaultFile === 'pricing.cpp' ? 'calculateTotal' : '';
      if (defaultFile) {
        setActiveFile(defaultFile);
        setOpenTabs([defaultFile]);
        setTargetFunction(defaultFn);
      }
      await refreshDependencies(defaultFn, defaultFile);
      await refreshTests(defaultFn);
      await refreshContextSignals(defaultFile, defaultFn);
      await refreshMergeGateAndCompat(defaultFile, defaultFn, null, null, reviewerApproved, null);
    } catch (err) {
      log(`Error loading project: ${err.message}`);
    }
  };

  useEffect(() => {
    const token = localStorage.getItem('coderipple_token');
    if (!token) {
      setAuthReady(true);
      return;
    }
    fetch('/api/auth/me', {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((res) => (res.ok ? res.json() : Promise.reject()))
      .then((data) => {
        setCurrentUser(data.user);
        if (data.user?.role === 'admin') {
          setIsAdmin(true);
          localStorage.setItem('coderipple_role', 'admin');
        }
        fetchProject();
      })
      .catch(() => {
        localStorage.removeItem('coderipple_token');
      })
      .finally(() => {
        setAuthReady(true);
      });
  }, []);

  const handleAuthenticated = (token, user) => {
    localStorage.setItem('coderipple_token', token);
    setCurrentUser(user);
    const adminFlag = user?.role === 'admin';
    setIsAdmin(adminFlag);
    localStorage.setItem('coderipple_role', adminFlag ? 'admin' : 'developer');
    fetchProject();
  };

  const handleLogout = () => {
    localStorage.removeItem('coderipple_token');
    localStorage.setItem('coderipple_role', 'developer');
    setCurrentUser(null);
    setIsAdmin(false);
    setAdminOpen(false);
  };

  // Keep live warnings, Why-Notes, incidents, alerts synced when switching files/functions
  useEffect(() => {
    if (activeFile) {
      refreshContextSignals(activeFile, targetFunction);
      refreshMergeGateAndCompat(
        activeFile,
        targetFunction,
        proposedCode,
        testRunResult?.summary || null,
        reviewerApproved,
        impact
      );
    }
  }, [activeFile, targetFunction, reviewerApproved]);

  const refreshDependencies = async (fnName, fileName) => {
    try {
      const res = await fetch('/api/analyze/dependencies', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ targetFunction: fnName || '', targetFile: fileName || '' }),
      });
      const data = await res.json();
      setRippleData(data);
    } catch (err) {
      log(`Dependency analysis error: ${err.message}`);
    }
  };

  const refreshTests = async (fnName) => {
    try {
      const res = await fetch('/api/tests/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ targetFunction: fnName || '' }),
      });
      const data = await res.json();
      setTests(data.tests || []);
    } catch (err) {
      log(`Test checklist error: ${err.message}`);
    }
  };

  const handleSelectFile = (fname) => {
    setActiveFile(fname);
    if (!openTabs.includes(fname)) {
      setOpenTabs((prev) => [...prev, fname]);
    }
    // Auto-select first function in that file if current targetFunction doesn't belong to it
    const fnInFile = (graph?.functions || []).find((f) => f.file === fname);
    if (fnInFile) {
      setTargetFunction(fnInFile.name);
      refreshDependencies(fnInFile.name, fname);
    } else {
      setTargetFunction('');
      refreshDependencies('', fname);
    }
    setCenterMode('editor');
  };

  const handleCloseTab = (e, fname) => {
    e.stopPropagation();
    const next = openTabs.filter((t) => t !== fname);
    setOpenTabs(next);
    if (activeFile === fname && next.length > 0) {
      setActiveFile(next[next.length - 1]);
    }
  };

  const handleSelectFunction = (fn) => {
    setTargetFunction(fn.name);
    setActiveFile(fn.file);
    if (!openTabs.includes(fn.file)) {
      setOpenTabs((prev) => [...prev, fn.file]);
    }
    setCenterMode('editor');
    refreshDependencies(fn.name, fn.file);
    log(`Selected symbol ${fn.name}() in ${fn.file}:${fn.startLine}`);
  };

  const handleUploadZip = async (file) => {
    setIsLoading(true);
    log(`Uploading ${file.name}...`);
    try {
      const form = new FormData();
      form.append('file', file);
      const res = await fetch('/api/project/upload-zip', { method: 'POST', body: form });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || 'Upload failed');
      setProjectName(data.projectName);
      setFiles(data.files);
      setGraph(data.graph);
      const first = Object.keys(data.files)[0] || '';
      setActiveFile(first);
      setOpenTabs(first ? [first] : []);
      setTargetFunction('');
      setProposedCode(null);
      setTestRunResult(null);
      setImpact(null);
      await refreshDependencies('', first);
      await refreshTests('');
      await refreshContextSignals(first, '');
      log(
        `Loaded ZIP project: ${data.projectName}` +
          (data.gitSync ? ` (Git sync: ${data.gitSync.ownersSynced} owners, ${data.gitSync.incidentsSynced} incidents)` : '')
      );
    } catch (err) {
      log(`Upload error: ${err.message}`);
    } finally {
      setIsLoading(false);
    }
  };

  const handleImportGithub = async (repoUrl) => {
    setIsLoading(true);
    log(`Importing GitHub repo ${repoUrl}...`);
    try {
      const res = await fetch('/api/project/import-github', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ repoUrl }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || 'GitHub import failed');
      setProjectName(data.projectName);
      setFiles(data.files);
      setGraph(data.graph);
      const first = Object.keys(data.files)[0] || '';
      setActiveFile(first);
      setOpenTabs(first ? [first] : []);
      setTargetFunction('');
      setProposedCode(null);
      setTestRunResult(null);
      setImpact(null);
      await refreshDependencies('', first);
      await refreshTests('');
      await refreshContextSignals(first, '');
      log(`Imported GitHub repo: ${data.projectName}`);
    } catch (err) {
      log(`GitHub import error: ${err.message}`);
    } finally {
      setIsLoading(false);
    }
  };

  const handleLoadSample = async () => {
    setIsLoading(true);
    try {
      const res = await fetch('/api/project/load-sample', { method: 'POST' });
      const data = await res.json();
      setProjectName(data.projectName);
      setFiles(data.files);
      setGraph(data.graph);
      setActiveFile('pricing.cpp');
      setOpenTabs(['pricing.cpp']);
      setTargetFunction('calculateTotal');
      setProposedCode(null);
      setBugAnalysis(null);
      setTestRunResult(null);
      setImpact(null);
      setApiCompat(null);
      setMergeBlockBanner(null);
      await refreshDependencies('calculateTotal', 'pricing.cpp');
      await refreshTests('calculateTotal');
      await refreshContextSignals('pricing.cpp', 'calculateTotal');
      await refreshMergeGateAndCompat('pricing.cpp', 'calculateTotal', null, null, reviewerApproved, null);
      log('Reset to E-Commerce C++ Demo Project.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleGenerateChange = async () => {
    if (!activeFile) return;
    setIsLoading(true);
    setMergeBlockBanner(null);
    log(`Generating What-If proposal for ${targetFunction || activeFile}...`);
    try {
      const res = await fetch('/api/simulate/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          filePath: activeFile,
          selectedCode,
          targetFunction,
          instruction,
        }),
      });
      const data = await res.json();
      setProposedCode(data.proposedCode);
      setAlternatives(data.alternatives || []);
      setAiExplanation(data.explanation || '');
      setApprovalStatus('Pending Review');
      setCenterMode('simulator');
      await refreshMergeGateAndCompat(
        activeFile,
        targetFunction,
        data.proposedCode,
        testRunResult?.summary || null,
        reviewerApproved,
        impact
      );
      log('Generated proposed code in What-If Simulator (with API Compatibility & Merge Gate check).');
    } catch (err) {
      log(`Simulation error: ${err.message}`);
    } finally {
      setIsLoading(false);
    }
  };

  const handleProposedCodeChange = (nextCode) => {
    setProposedCode(nextCode);
    refreshMergeGateAndCompat(
      activeFile,
      targetFunction,
      nextCode,
      testRunResult?.summary || null,
      reviewerApproved,
      impact
    );
  };

  const handleAnalyzeImpact = async () => {
    setIsLoading(true);
    log(`Analyzing ripple impact & API compatibility for ${targetFunction || activeFile}...`);
    try {
      await refreshDependencies(targetFunction, activeFile);
      const res = await fetch('/api/analyze/impact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          filePath: activeFile,
          targetFunction,
          instruction,
        }),
      });
      const data = await res.json();
      setImpact(data);
      setProblems(data.breakingChanges || []);
      await refreshMergeGateAndCompat(
        activeFile,
        targetFunction,
        proposedCode ?? files[activeFile] ?? '',
        testRunResult?.summary || null,
        reviewerApproved,
        data
      );
      setSidebarView('impact');
      log(`Impact analysis complete: ${data.riskLevel} risk (Score: ${data.riskScore}/100).`);
    } catch (err) {
      log(`Impact analysis error: ${err.message}`);
    } finally {
      setIsLoading(false);
    }
  };

  const handleRunTests = async () => {
    setIsLoading(true);
    setMergeBlockBanner(null);
    const selectedNames = tests.filter((t) => t.selected).map((t) => t.name);
    log(`Running ${selectedNames.length || 'all'} tests in isolated sandbox...`);
    try {
      const overrides = proposedCode !== null && activeFile ? { [activeFile]: proposedCode } : {};
      const res = await fetch('/api/tests/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          proposedOverrides: overrides,
          selectedTests: selectedNames.length > 0 ? selectedNames : null,
        }),
      });
      const data = await res.json();
      setTestRunResult(data);
      log(
        `Tests finished: ${data.summary.passed} passed, ${data.summary.failed} failed, ${data.summary.skipped} skipped (${data.summary.durationMs} ms).`
      );

      await refreshMergeGateAndCompat(
        activeFile,
        targetFunction,
        proposedCode,
        data.summary,
        reviewerApproved,
        impact
      );

      if (data.summary.failed > 0) {
        const bugRes = await fetch('/api/analyze/bugs', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            testResults: data.results,
            proposedCode: proposedCode ?? files[activeFile] ?? '',
            targetFile: activeFile,
          }),
        });
        const bugData = await bugRes.json();
        setBugAnalysis(bugData);
        setAssistantOpen(true);
      } else {
        setBugAnalysis({
          hasFailures: false,
          summary: 'All executed tests passed! No bugs detected.',
          rootCauses: [],
          suggestedFix: null,
        });
      }
    } catch (err) {
      log(`Test execution error: ${err.message}`);
    } finally {
      setIsLoading(false);
    }
  };

  const handleAcceptChange = async () => {
    if (!activeFile || proposedCode === null) return;
    setIsLoading(true);
    setMergeBlockBanner(null);
    try {
      const res = await fetch('/api/project/apply-change', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          filePath: activeFile,
          newContent: proposedCode,
          targetFunction: targetFunction || '',
          description: instruction || `Modified ${targetFunction || activeFile}`,
          approver: currentUser?.fullName || (isAdmin ? 'Admin Reviewer' : 'Developer'),
          approverRole: isAdmin ? 'Admin' : 'Developer',
          reviewerApproved,
          testSummary: testRunResult?.summary || null,
          testResults: testRunResult?.results || null,
          impact,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (res.status === 409 && data.detail?.blockingReasons) {
          setMergeBlockBanner(data.detail.blockingReasons);
          if (data.detail.gate) setMergeGate(data.detail.gate);
          setProblems(data.detail.blockingReasons);
          log(`MERGE BLOCKED by GitHub Check: ${data.detail.blockingReasons.join(' | ')}`);
          return;
        }
        throw new Error(data.detail?.message || data.detail || 'Apply failed');
      }

      setFiles((prev) => ({ ...prev, [activeFile]: proposedCode }));
      setGraph(data.graph);
      setApprovalStatus('Approved & Applied');
      setProposedCode(null);
      setCenterMode('editor');
      await refreshContextSignals(activeFile, targetFunction);
      if (data.autoChangeNote) {
        setActiveChangeNote(data.autoChangeNote);
      }
      log(
        `Approved & applied ${activeFile}. Saved immutable Change Record ${data.changeRecord?.recordUid || ''} & generated Auto Change Notes.`
      );
    } catch (err) {
      log(`Apply change error: ${err.message}`);
    } finally {
      setIsLoading(false);
    }
  };

  const handleRejectChange = () => {
    setProposedCode(null);
    setMergeBlockBanner(null);
    setApprovalStatus('Rejected');
    setCenterMode('editor');
    log(`Rejected proposed changes for ${activeFile}. Original file untouched.`);
  };

  // Why-Notes & Incidents handlers
  const handleAddWhyNote = async (payload) => {
    const res = await fetch('/api/why-notes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...payload, role: isAdmin ? 'admin' : 'developer' }),
    });
    if (res.ok) {
      await refreshContextSignals(activeFile, targetFunction);
      log(`Pinned Why-Note to ${payload.filePath}::${payload.functionName || '*'}`);
    }
  };

  const handleAddIncident = async (payload) => {
    const res = await fetch('/api/incidents', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      await refreshContextSignals(activeFile, targetFunction);
      log(`Logged team incident memory for ${payload.filePath}::${payload.functionName || '*'}`);
    }
  };

  // Heads-Up Alerts handlers
  const handleSendAlerts = async (channelOverride) => {
    if (!activeFile) return;
    setIsLoading(true);
    try {
      const res = await fetch('/api/alerts/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          targetFile: activeFile,
          targetFunction: targetFunction || '',
          description: instruction,
          channelOverride,
        }),
      });
      const data = await res.json();
      setAlerts(data.alerts || []);
      log(`Dispatched ${data.sentCount} Heads-Up Alert(s) to affected file owners.`);
      await refreshMergeGateAndCompat(
        activeFile,
        targetFunction,
        proposedCode,
        testRunResult?.summary || null,
        reviewerApproved,
        impact
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleRespondAlert = async (alertId, status, responseNote) => {
    const res = await fetch(`/api/alerts/${alertId}/respond`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status, responseNote }),
    });
    if (res.ok) {
      await refreshContextSignals(activeFile, targetFunction);
      await refreshMergeGateAndCompat(
        activeFile,
        targetFunction,
        proposedCode,
        testRunResult?.summary || null,
        reviewerApproved,
        impact
      );
      log(`Owner responded "${status}" on Heads-Up Alert #${alertId}.`);
    }
  };

  // Auto Change Notes handlers
  const handleGenerateAutoChangeNote = async () => {
    const res = await fetch('/api/change-notes/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        targetFile: activeFile,
        targetFunction,
        description: instruction,
        impact,
        testSummary: testRunResult?.summary || null,
        apiCompat,
      }),
    });
    if (res.ok) {
      const created = await res.json();
      await refreshContextSignals(activeFile, targetFunction);
      setActiveChangeNote(created);
    }
  };

  const handlePublishChangeNote = async (noteId, payload) => {
    setIsLoading(true);
    try {
      const res = await fetch(`/api/change-notes/${noteId}/publish`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        const updated = await res.json();
        setActiveChangeNote(updated);
        await refreshContextSignals(activeFile, targetFunction);
        log(`Published Auto Change Notes #${noteId} (PR description, release note, QA checklist).`);
      }
    } finally {
      setIsLoading(false);
    }
  };

  // Admin Login / Logout
  const handleAdminLogin = async (passcode) => {
    const res = await fetch('/api/admin/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ passcode }),
    });
    if (res.ok) {
      setIsAdmin(true);
      localStorage.setItem('coderipple_role', 'admin');
      log('Switched to Admin Governance mode.');
      return true;
    }
    return false;
  };

  const handleAdminLogout = () => {
    setIsAdmin(false);
    localStorage.setItem('coderipple_role', 'developer');
    log('Switched back to Developer mode.');
  };

  const handleOpenReport = async () => {
    const res = await fetch('/api/report/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        modifiedFiles: [activeFile],
        targetFunction,
        impact,
        testSummary: testRunResult?.summary || null,
        approvalStatus,
        bugAnalysis,
      }),
    });
    const data = await res.json();
    setReportModal(data.markdown);
  };

  const handleDownloadReport = () => {
    if (!reportModal) return;
    const blob = new Blob([reportModal], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `coderipple-report-${projectName}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (!authReady) {
    return (
      <div className="h-screen w-screen bg-[#111318] flex items-center justify-center text-xs text-slate-400">
        Loading CodeRipple...
      </div>
    );
  }

  if (!currentUser) {
    return <HomePage onAuthenticated={handleAuthenticated} />;
  }

  return (
    <div className="h-screen w-screen flex flex-col bg-[#111318] text-slate-200 overflow-hidden">
      <TopNav
        projectName={projectName}
        onUploadZip={handleUploadZip}
        onImportGithub={handleImportGithub}
        onLoadSample={handleLoadSample}
        onAnalyzeChanges={handleAnalyzeImpact}
        onToggleAssistant={() => setAssistantOpen(!assistantOpen)}
        assistantOpen={assistantOpen}
        onOpenReport={handleOpenReport}
        onOpenAdmin={() => setAdminOpen(true)}
        isAdmin={isAdmin}
        currentUser={currentUser}
        onLogout={handleLogout}
        isLoading={isLoading}
      />

      <div className="flex-1 flex min-h-0">
        <LeftSidebar
          files={files}
          graph={graph}
          activeFile={activeFile}
          onSelectFile={handleSelectFile}
          activeView={sidebarView}
          onChangeView={(v) => {
            setSidebarView(v);
            if (v === 'dependencies') setCenterMode('graph');
          }}
          rippleData={rippleData}
          impact={impact}
          apiCompat={apiCompat}
          tests={tests}
          onToggleTest={(id) =>
            setTests((prev) =>
              prev.map((t) => (t.id === id ? { ...t, selected: !t.selected } : t))
            )
          }
          onToggleAllTests={() => {
            const all = tests.every((t) => t.selected);
            setTests((prev) => prev.map((t) => ({ ...t, selected: !all })));
          }}
          onRunSelectedTests={handleRunTests}
          onSelectFunction={handleSelectFunction}
          targetFunction={targetFunction}
          alerts={alerts}
          onSendAlerts={handleSendAlerts}
          onRespondAlert={handleRespondAlert}
          auditRecords={auditRecords}
          autoChangeNotes={autoChangeNotes}
          onOpenAutoChangeNote={(n) => setActiveChangeNote(n)}
          onGenerateAutoChangeNote={handleGenerateAutoChangeNote}
          isLoading={isLoading}
        />

        {/* Center Workspace */}
        <main className="flex-1 flex flex-col min-w-0 min-h-0 bg-[#101319]">
          {/* Editor / Graph / Simulator Tabs */}
          <div className="h-9 bg-[#151820] border-b border-[#232733] flex items-center justify-between px-2 shrink-0 select-none">
            <div className="flex items-center gap-1 overflow-x-auto">
              {openTabs.map((tab) => (
                <div
                  key={tab}
                  onClick={() => {
                    setActiveFile(tab);
                    setCenterMode('editor');
                  }}
                  className={`flex items-center gap-2 px-3 py-1.5 text-xs rounded-t cursor-pointer border-t-2 transition ${
                    centerMode === 'editor' && activeFile === tab
                      ? 'bg-[#101319] text-white border-[#36D6C5]'
                      : 'text-slate-400 hover:text-slate-200 border-transparent'
                  }`}
                >
                  <Code2 className="w-3.5 h-3.5 text-[#36D6C5]" />
                  <span className="font-mono">{tab}</span>
                  {openTabs.length > 1 && (
                    <X
                      onClick={(e) => handleCloseTab(e, tab)}
                      className="w-3 h-3 text-slate-500 hover:text-white"
                    />
                  )}
                </div>
              ))}
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                onClick={() => setCenterMode('editor')}
                className={`flex items-center gap-1 px-2.5 py-1 rounded text-xs transition cursor-pointer ${
                  centerMode === 'editor'
                    ? 'bg-[#1f2430] text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Code2 className="w-3.5 h-3.5" />
                <span>Editor</span>
              </button>
              <button
                onClick={() => setCenterMode('graph')}
                className={`flex items-center gap-1 px-2.5 py-1 rounded text-xs transition cursor-pointer ${
                  centerMode === 'graph'
                    ? 'bg-[#1f2430] text-[#36D6C5]'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <GitFork className="w-3.5 h-3.5" />
                <span>Dependency Graph</span>
              </button>
              <button
                onClick={() => setCenterMode('simulator')}
                className={`flex items-center gap-1 px-2.5 py-1 rounded text-xs transition cursor-pointer ${
                  centerMode === 'simulator'
                    ? 'bg-[#1f2430] text-[#9275FF]'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <GitCompare className="w-3.5 h-3.5" />
                <span>What-If Simulator</span>
              </button>
            </div>
          </div>

          {/* Simplified Live Warning Bar in Editor (no colored glow) */}
          {centerMode === 'editor' && liveWarnings && (
            <div className="px-3 py-1 bg-[#13161e] border-b border-[#232733] flex items-center justify-between gap-3 text-[11px] text-slate-300 shrink-0">
              <div className="flex items-center gap-3 flex-wrap">
                <span className="font-mono text-slate-300">{liveWarnings.usageSummary}</span>

                {liveWarnings.isCritical && (
                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#1b1f2a] border border-amber-500/40 text-amber-300 font-medium">
                    <ShieldAlert className="w-3 h-3" />
                    <span>
                      Critical File ({liveWarnings.criticalMatches.map((m) => m.category).join(', ')})
                    </span>
                  </span>
                )}

                {incidents.length > 0 && (
                  <span className="inline-flex items-center gap-1 text-amber-300">
                    <AlertTriangle className="w-3 h-3" />
                    <span>{incidents.length} past incident(s) in team memory</span>
                  </span>
                )}

                {whyNotes.length > 0 && (
                  <span className="inline-flex items-center gap-1 text-[#36D6C5]">
                    <Pin className="w-3 h-3" />
                    <span>{whyNotes.length} Why-Note(s) pinned</span>
                  </span>
                )}
              </div>
              <span className="text-[10px] text-slate-500 font-mono">
                {targetFunction ? `${targetFunction}()` : activeFile}
              </span>
            </div>
          )}

          {/* Merge Blocked Inline Alert (shown if Accept Change was blocked by Merge Rules) */}
          {mergeBlockBanner && (
            <div className="px-3 py-2 bg-red-950/40 border-b border-red-500/40 flex items-start justify-between gap-3 text-xs shrink-0">
              <div className="space-y-1">
                <div className="font-semibold text-red-300">
                  Merge Blocked by CodeRipple GitHub Check Rules:
                </div>
                <ul className="list-disc list-inside text-[11px] text-red-200 space-y-0.5">
                  {mergeBlockBanner.map((reason, idx) => (
                    <li key={idx}>{reason}</li>
                  ))}
                </ul>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  onClick={() => setSidebarView('alerts')}
                  className="px-2.5 py-1 rounded text-[11px] bg-[#1b1f2a] border border-[#2a3040] text-amber-300 hover:text-white cursor-pointer"
                >
                  Open Owner Alerts
                </button>
                <button
                  onClick={() => setMergeBlockBanner(null)}
                  className="text-slate-400 hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* Center Content */}
          <div className="flex-1 min-h-0">
            {centerMode === 'editor' && (
              <Editor
                height="100%"
                language={getEditorLanguage(activeFile)}
                value={files[activeFile] || ''}
                onChange={(val) => {
                  setFiles((prev) => ({ ...prev, [activeFile]: val ?? '' }));
                }}
                onMount={(editor) => {
                  editor.onDidChangeCursorSelection(() => {
                    const model = editor.getModel();
                    const sel = editor.getSelection();
                    if (model && sel && !sel.isEmpty()) {
                      setSelectedCode(model.getValueInRange(sel));
                    }
                  });
                }}
                theme="vs-dark"
                options={{
                  minimap: { enabled: true },
                  fontSize: 13,
                  scrollBeyondLastLine: false,
                  automaticLayout: true,
                }}
              />
            )}

            {centerMode === 'graph' && (
              <DependencyGraph
                rippleData={rippleData}
                onNodeInspect={(node) => {
                  const file = node.data?.file;
                  if (file && files[file]) {
                    handleSelectFile(file);
                  }
                }}
              />
            )}

            {centerMode === 'simulator' && (
              <WhatIfSimulator
                activeFile={activeFile}
                originalCode={files[activeFile] || ''}
                proposedCode={proposedCode}
                onChangeProposedCode={handleProposedCodeChange}
                alternatives={alternatives}
                onSelectAlternative={(code) => handleProposedCodeChange(code)}
                onGenerateChange={handleGenerateChange}
                onAnalyzeImpact={handleAnalyzeImpact}
                onRunTests={handleRunTests}
                onAcceptChange={handleAcceptChange}
                onRejectChange={handleRejectChange}
                mergeGate={mergeGate}
                apiCompat={apiCompat}
                reviewerApproved={reviewerApproved}
                onToggleReviewerApproval={setReviewerApproved}
                onGoToAlerts={() => setSidebarView('alerts')}
                rippleData={rippleData}
                isLoading={isLoading}
              />
            )}
          </div>

          <BottomPanel
            testRunResult={testRunResult}
            problems={problems}
            terminalLogs={terminalLogs}
          />
        </main>

        {assistantOpen && (
          <RightSidebar
            activeFile={activeFile}
            targetFunction={targetFunction}
            selectedCode={selectedCode}
            instruction={instruction}
            onChangeInstruction={setInstruction}
            onGenerateChange={handleGenerateChange}
            aiExplanation={aiExplanation}
            bugAnalysis={bugAnalysis}
            onApplySuggestedFix={(fix) => {
              handleProposedCodeChange(fix);
              setCenterMode('simulator');
              log('Applied AI suggested fix to What-If Simulator sandbox.');
            }}
            whyNotes={whyNotes}
            onAddWhyNote={handleAddWhyNote}
            incidents={incidents}
            incidentBanner={incidentBanner}
            onAddIncident={handleAddIncident}
            isLoading={isLoading}
          />
        )}
      </div>

      {/* Admin Governance Modal */}
      <AdminPanel
        isOpen={adminOpen}
        onClose={() => setAdminOpen(false)}
        isAdmin={isAdmin}
        onAdminLogin={handleAdminLogin}
        onAdminLogout={handleAdminLogout}
        projectName={projectName}
        onRefreshAppState={() => {
          refreshContextSignals(activeFile, targetFunction);
          refreshMergeGateAndCompat(
            activeFile,
            targetFunction,
            proposedCode,
            testRunResult?.summary || null,
            reviewerApproved,
            impact
          );
        }}
      />

      {/* Auto Change Notes Editor & Publisher Modal */}
      <AutoChangeNotesModal
        note={activeChangeNote}
        onClose={() => setActiveChangeNote(null)}
        onPublish={handlePublishChangeNote}
        isLoading={isLoading}
      />

      {/* Final Report Modal */}
      {reportModal && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="bg-[#151820] border border-[#2a3040] rounded-lg w-full max-w-2xl max-h-[80vh] flex flex-col shadow-2xl">
            <div className="px-4 py-3 border-b border-[#232733] flex items-center justify-between">
              <h3 className="text-sm font-semibold text-white">CodeRipple Final Report</h3>
              <div className="flex items-center gap-2">
                <button
                  onClick={handleDownloadReport}
                  className="flex items-center gap-1.5 px-3 py-1 rounded text-xs font-semibold bg-[#36D6C5] text-[#0d1117] hover:bg-[#2ec2b2] cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download .md</span>
                </button>
                <button
                  onClick={() => setReportModal(null)}
                  className="text-slate-400 hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <pre className="p-4 overflow-y-auto text-xs font-mono text-slate-300 whitespace-pre-wrap">
              {reportModal}
            </pre>
          </div>
        </div>
      )}
    </div>
  );
}
