// Unified API client + GitHub Pages / Static-Host fallback engine.
// When FastAPI backend is reachable (localhost, Docker, Render, Railway), all requests go to the real API.
// When hosted statically (e.g. GitHub Pages https://sreevaibavi.github.io/CODE-RIPPLE/) with no Python server,
// /api/* automatically falls back to this persistent localStorage engine so every feature still works.

const STORAGE_KEY = 'coderipple_static_db_v1';

const SAMPLE_FILES = {
  'pricing.cpp': `#include <algorithm>
#include <stdexcept>

double applyDiscount(double amount, double discountRate) {
    if (discountRate < 0.0 || discountRate > 1.0) {
        throw std::invalid_argument("Discount rate must be between 0.0 and 1.0");
    }
    return amount * (1.0 - discountRate);
}

double calculateTotal(double subtotal, double discountRate) {
    // Currently does not apply discountRate; only adds 8% tax
    double taxRate = 0.08;
    return subtotal * (1.0 + taxRate);
}`,
  'checkout.cpp': `#include <vector>
#include <string>

struct CartItem {
    std::string name;
    double price;
    int quantity;
};

double calculateSubtotal(const std::vector<CartItem>& items);
double calculateTotal(double subtotal, double discountRate);

double checkout(const std::vector<CartItem>& items, double discountRate) {
    double subtotal = calculateSubtotal(items);
    double total = calculateTotal(subtotal, discountRate);
    return total;
}`,
  'order.cpp': `#include <vector>
#include <string>
#include <sstream>
#include <iomanip>

struct CartItem {
    std::string name;
    double price;
    int quantity;
};

double checkout(const std::vector<CartItem>& items, double discountRate);

std::string generateOrderSummary(const std::string& customerName, const std::vector<CartItem>& items, double discountRate) {
    double finalTotal = checkout(items, discountRate);
    std::ostringstream oss;
    oss << "Order for " << customerName << " | Items: " << items.size()
        << " | Total: $" << std::fixed << std::setprecision(2) << finalTotal;
    return oss.str();
}`,
  'cart.cpp': `#include <vector>
#include <string>

struct CartItem {
    std::string name;
    double price;
    int quantity;
};

double calculateSubtotal(const std::vector<CartItem>& items) {
    double subtotal = 0.0;
    for (const auto& item : items) {
        if (item.price > 0 && item.quantity > 0) {
            subtotal += item.price * item.quantity;
        }
    }
    return subtotal;
}`,
  'main.cpp': `#include <iostream>
#include <vector>
#include <string>

struct CartItem {
    std::string name;
    double price;
    int quantity;
};

std::string generateOrderSummary(const std::string& customerName, const std::vector<CartItem>& items, double discountRate);

int main() {
    std::vector<CartItem> cart = {
        {"Mechanical Keyboard", 120.0, 1},
        {"USB-C Hub", 40.0, 2}
    };
    std::cout << generateOrderSummary("Alice", cart, 0.10) << std::endl;
    return 0;
}`,
  'test_pricing.cpp': `// PASS: test_apply_discount_20_percent
// PASS: test_calculate_total_no_discount
// PASS: test_calculate_total_with_discount`,
  'test_checkout.cpp': `// PASS: test_checkout_no_discount
// PASS: test_checkout_with_discount
// PASS: test_generate_order_summary`,
};

function defaultState() {
  return {
    projectName: 'e-commerce-cpp',
    files: { ...SAMPLE_FILES },
    users: [
      { id: 1, fullName: 'Alex Mercer', email: 'dev@coderipple.dev', password: 'dev123', role: 'developer', teamName: 'Core Platform' },
      { id: 2, fullName: 'Maya Lin', email: 'admin@coderipple.dev', password: 'admin123', role: 'admin', teamName: 'Architecture & Governance' },
    ],
    whyNotes: [
      {
        id: 1, filePath: 'pricing.cpp', functionName: 'calculateTotal', author: 'Maya Lin (Staff Eng)',
        role: 'admin', note: "Don't change tax calculation order without Finance sign-off — ERP reconciliation requires 8% tax AFTER discountRate is applied.",
        isPinned: true, verifiedByAdmin: true, createdAt: new Date().toISOString(),
      },
      {
        id: 2, filePath: 'order.cpp', functionName: 'generateOrderSummary', author: 'Priya Nair (Tech Lead)',
        role: 'admin', note: "Don't change this output format, the bank settlement parser requires the exact 'Total: $xx.xx' two-decimal string.",
        isPinned: true, verifiedByAdmin: true, createdAt: new Date().toISOString(),
      },
    ],
    incidents: [
      {
        id: 1, filePath: 'pricing.cpp', functionName: 'calculateTotal', commitHash: 'a4f92c1', commitType: 'fix:',
        author: 'Maya Lin', summary: 'fix: double-counted tax when promo discountRate was passed as 0.15',
        rootCause: 'Tax was multiplied before discount subtraction, inflating customer invoices by 1.2%.',
        occurredAt: new Date(Date.now() - 92 * 86400000).toISOString(), source: 'git_history',
      },
      {
        id: 2, filePath: 'pricing.cpp', functionName: 'calculateTotal', commitHash: '8c12e0b', commitType: 'revert',
        author: 'Arjun Rao', summary: 'revert: rolled back rounding shortcut in calculateTotal() after ledger mismatch',
        rootCause: 'Early integer truncation caused 1-cent discrepancies across batch settlement.',
        occurredAt: new Date(Date.now() - 215 * 86400000).toISOString(), source: 'git_history',
      },
    ],
    owners: [
      { id: 1, filePattern: 'pricing.cpp', ownerName: 'Maya Lin', ownerEmail: 'maya.lin@coderipple.dev', teamName: 'Pricing & Billing', slackHandle: '#billing-alerts', teamsHandle: '@pricing-oncall', preferredChannel: 'Slack', source: 'git_history' },
      { id: 2, filePattern: 'checkout.cpp', ownerName: 'Arjun Rao', ownerEmail: 'arjun.rao@coderipple.dev', teamName: 'Checkout Platform', slackHandle: '#checkout-eng', teamsHandle: '@checkout-owners', preferredChannel: 'Teams', source: 'git_history' },
      { id: 3, filePattern: 'order.cpp', ownerName: 'Priya Nair', ownerEmail: 'priya.nair@coderipple.dev', teamName: 'Order Fulfillment', slackHandle: '#orders-team', teamsHandle: '@orders-oncall', preferredChannel: 'Email', source: 'git_history' },
      { id: 4, filePattern: 'cart.cpp', ownerName: 'Samira Khan', ownerEmail: 'samira.khan@coderipple.dev', teamName: 'Cart Experience', slackHandle: '#cart-dev', teamsHandle: '@cart-owners', preferredChannel: 'Slack', source: 'git_history' },
    ],
    alerts: [],
    mergeRules: [
      { id: 1, name: 'Critical files need passing tests & 1 approval', description: 'Blocks merge if target is critical without passing tests & approval.', ruleType: 'critical_tests_and_approval', thresholdValue: 1, enabled: true },
      { id: 2, name: 'Affected owners must acknowledge Heads-Up Alert', description: 'Blocks merge until notified owners reply OK.', ruleType: 'owners_must_ok', thresholdValue: 1, enabled: true },
      { id: 3, name: 'Zero failing tests required', description: 'All executed sandbox tests must pass.', ruleType: 'no_failing_tests', thresholdValue: 0, enabled: true },
      { id: 4, name: 'API breaking changes require compatibility review', description: 'Blocks merge when signatures break downstream callers.', ruleType: 'api_compatibility', thresholdValue: 1, enabled: true },
    ],
    criticalPatterns: [
      { id: 1, pattern: 'login', category: 'auth', reason: 'Authentication entry point', enabled: true },
      { id: 2, pattern: 'payment', category: 'payment', reason: 'Payment logic', enabled: true },
      { id: 3, pattern: 'database', category: 'database', reason: 'Persistence layer', enabled: true },
      { id: 4, pattern: 'pricing', category: 'payment', reason: 'Core revenue & discount logic', enabled: true },
      { id: 5, pattern: 'checkout', category: 'payment', reason: 'Checkout total pipeline', enabled: true },
    ],
    auditRecords: [
      {
        id: 1, recordUid: 'CR-2026-0001', projectName: 'e-commerce-cpp', targetFile: 'cart.cpp',
        targetFunction: 'calculateSubtotal', description: 'Guard against negative item price and zero quantity.',
        riskScore: 28, riskLevel: 'Low', testsTotal: 6, testsPassed: 6, testsFailed: 0, testsSkipped: 0,
        apiCompatStatus: 'Compatible', approver: 'Samira Khan', approverRole: 'Developer',
        approvalStatus: 'Approved & Applied', integrityHash: '8b7df143d91c716ecfa5fc1730022f6b',
        immutable: true, createdAt: new Date(Date.now() - 14 * 86400000).toISOString(),
      },
    ],
    autoChangeNotes: [],
  };
}

function loadDb() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    // ignore
  }
  const init = defaultState();
  saveDb(init);
  return init;
}

function saveDb(db) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
}

function buildGraph(files) {
  const functions = [];
  const classes = [];
  const kw = new Set(['if', 'for', 'while', 'switch', 'catch', 'return', 'else', 'sizeof']);
  const fnRx = /^(?:[\w:<>&*\s]+?\s+)?([a-zA-Z_]\w*)\s*\(([^;{}]*)\)\s*(?:const\s*)?\{/gm;
  const pyRx = /^\s*(?:async\s+)?def\s+([a-zA-Z_]\w*)\s*\(([^)]*)\)/gm;

  for (const [fname, content] of Object.entries(files)) {
    const rx = fname.endsWith('.py') ? pyRx : fnRx;
    rx.lastIndex = 0;
    let m;
    while ((m = rx.exec(content)) !== null) {
      const name = m[1];
      if (kw.has(name)) continue;
      const startLine = content.slice(0, m.index).split('\n').length;
      functions.push({
        id: `${fname}::${name}`,
        name,
        file: fname,
        params: (m[2] || '').trim(),
        returnType: 'auto',
        signature: `${name}(${(m[2] || '').trim()})`,
        startLine,
        endLine: startLine + 10,
      });
    }
  }

  const edges = [];
  for (const f of functions) {
    const body = files[f.file] || '';
    for (const t of functions) {
      if (t.name !== f.name && new RegExp(`\\b${t.name}\\s*\\(`).test(body)) {
        if (!edges.some((e) => e.source === f.id && e.target === t.id)) {
          edges.push({ source: f.id, target: t.id, sourceName: f.name, targetName: t.name, sourceFile: f.file, targetFile: t.file });
        }
      }
    }
  }
  return { functions, classes, endpoints: [], imports: {}, edges };
}

function computeRipple(graph, targetFunction, targetFile) {
  const callers = {};
  for (const e of graph.edges) {
    (callers[e.target] ||= []).push(e.source);
  }
  const seedIds = graph.functions
    .filter((f) => (targetFunction ? f.name === targetFunction : f.file === targetFile))
    .map((f) => f.id);
  const visited = new Set(seedIds);
  const direct = [];
  const indirect = [];
  const q = seedIds.map((id) => [id, 0]);
  while (q.length) {
    const [curr, depth] = q.shift();
    for (const c of callers[curr] || []) {
      if (!visited.has(c)) {
        visited.add(c);
        if (depth === 0) direct.push(c);
        else indirect.push(c);
        q.push([c, depth + 1]);
      }
    }
  }
  const filesOrder = [...new Set(graph.functions.map((f) => f.file))];
  const yCount = {};
  const nodes = graph.functions.map((f) => {
    const xIdx = filesOrder.indexOf(f.file);
    const yIdx = (yCount[f.file] = (yCount[f.file] || 0) + 1) - 1;
    let status = 'normal';
    if (seedIds.includes(f.id)) status = 'target';
    else if (direct.includes(f.id)) status = 'direct';
    else if (indirect.includes(f.id)) status = 'indirect';
    return {
      id: f.id,
      type: 'default',
      position: { x: 60 + xIdx * 260, y: 60 + yIdx * 110 },
      data: { label: `${f.name}()`, file: f.file, startLine: f.startLine, endLine: f.endLine, status },
    };
  });
  const edges = graph.edges.map((e, idx) => {
    const isRipple =
      (seedIds.includes(e.target) || direct.includes(e.target) || indirect.includes(e.target)) &&
      (direct.includes(e.source) || indirect.includes(e.source));
    return { id: `e-${idx}`, source: e.source, target: e.target, animated: isRipple, label: 'calls', isRipple };
  });
  return { seedIds, directAffected: direct, indirectAffected: indirect, nodes, edges };
}

function jsonResp(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

async function handleLocalApi(pathWithQuery, options = {}) {
  const db = loadDb();
  const [rawPath, qs = ''] = pathWithQuery.split('?');
  const params = new URLSearchParams(qs);
  const method = (options.method || 'GET').toUpperCase();
  const hdrs = new Headers(options.headers || {});
  const isAdmin = (hdrs.get('x-coderipple-role') || '').toLowerCase() === 'admin';
  let body = {};
  if (typeof options.body === 'string') {
    try { body = JSON.parse(options.body); } catch { body = {}; }
  }
  const graph = buildGraph(db.files);

  if (rawPath === '/api/health') return jsonResp({ status: 'ok', aiMode: 'static_demo' });

  // Auth
  if (rawPath === '/api/auth/register' && method === 'POST') {
    const email = (body.email || '').trim().toLowerCase();
    if (!email || !email.includes('@')) return jsonResp({ detail: 'Please enter a valid email address.' }, 400);
    if ((body.password || '').length < 4) return jsonResp({ detail: 'Password must be at least 4 characters.' }, 400);
    if (db.users.some((u) => u.email === email)) return jsonResp({ detail: 'An account with this email already exists.' }, 409);
    const role = body.role === 'admin' ? (body.adminPasscode === 'admin123' ? 'admin' : null) : 'developer';
    if (!role) return jsonResp({ detail: 'Invalid Admin passcode for Admin registration.' }, 403);
    const user = { id: Date.now(), fullName: body.fullName || email.split('@')[0], email, password: body.password, role, teamName: body.teamName || 'Engineering' };
    db.users.push(user);
    saveDb(db);
    return jsonResp({ token: btoa(JSON.stringify({ id: user.id })), user });
  }
  if (rawPath === '/api/auth/login' && method === 'POST') {
    const email = (body.email || '').trim().toLowerCase();
    const user = db.users.find((u) => u.email === email && u.password === body.password);
    if (!user) return jsonResp({ detail: 'Invalid email or password.' }, 401);
    return jsonResp({ token: btoa(JSON.stringify({ id: user.id })), user });
  }
  if (rawPath === '/api/auth/me') {
    const tok = (hdrs.get('authorization') || '').replace('Bearer ', '').trim();
    try {
      const parsed = JSON.parse(atob(tok));
      const user = db.users.find((u) => u.id === parsed.id);
      if (user) return jsonResp({ user });
    } catch { /* ignore */ }
    return jsonResp({ detail: 'Invalid session' }, 401);
  }

  // Project
  if (rawPath === '/api/project/files') return jsonResp({ projectName: db.projectName, files: db.files, graph });
  if (rawPath === '/api/project/load-sample') {
    db.projectName = 'e-commerce-cpp';
    db.files = { ...SAMPLE_FILES };
    saveDb(db);
    return jsonResp({ projectName: db.projectName, files: db.files, graph: buildGraph(db.files) });
  }
  if (rawPath === '/api/project/import-github' && method === 'POST') {
    const repoUrl = (body.repoUrl || '').trim().replace(/\/+$/, '');
    const parts = repoUrl.split('github.com/').pop().split('/');
    if (parts.length < 2) return jsonResp({ detail: 'URL must be https://github.com/owner/repo' }, 400);
    const [owner, repo] = [parts[0], parts[1].replace(/\.git$/, '')];
    try {
      const treeRes = await fetch(`https://api.github.com/repos/${owner}/${repo}/git/trees/HEAD?recursive=1`);
      if (!treeRes.ok) return jsonResp({ detail: `GitHub fetch failed (${treeRes.status})` }, 400);
      const treeData = await treeRes.json();
      const allowed = ['.cpp', '.h', '.hpp', '.c', '.py', '.js', '.jsx', '.ts', '.tsx', '.json', '.md'];
      const blobs = (treeData.tree || []).filter((t) => t.type === 'blob' && allowed.some((ext) => t.path.endsWith(ext))).slice(0, 25);
      const nextFiles = {};
      await Promise.all(
        blobs.map(async (b) => {
          const rawRes = await fetch(`https://raw.githubusercontent.com/${owner}/${repo}/HEAD/${b.path}`);
          if (rawRes.ok) nextFiles[b.path] = await rawRes.text();
        })
      );
      db.projectName = `${owner}/${repo}`;
      db.files = nextFiles;
      saveDb(db);
      return jsonResp({ projectName: db.projectName, files: db.files, graph: buildGraph(db.files) });
    } catch (e) {
      return jsonResp({ detail: `GitHub import error: ${e.message}` }, 400);
    }
  }

  // Analysis
  if (rawPath === '/api/analyze/dependencies') return jsonResp(computeRipple(graph, body.targetFunction || '', body.targetFile || ''));
  if (rawPath === '/api/editor/warnings') {
    const fp = params.get('filePath') || '';
    const tf = params.get('targetFunction') || '';
    const sym = tf || (graph.functions.find((f) => f.file === fp)?.name || '');
    let used = 0;
    for (const [fn, content] of Object.entries(db.files)) {
      if (!fn.startsWith('test_') && fn !== fp && sym && new RegExp(`\\b${sym}\\s*\\(`).test(content)) used += 1;
    }
    const matches = db.criticalPatterns.filter((p) => p.enabled && fp.toLowerCase().includes(p.pattern.toLowerCase()));
    return jsonResp({
      filePath: fp,
      targetFunction: tf,
      usedPlaces: used,
      placesWithoutTests: 0,
      usageSummary: `Used in ${used} place${used === 1 ? '' : 's'}, 0 without tests`,
      isCritical: matches.length > 0 && !fp.startsWith('test_'),
      criticalMatches: matches,
    });
  }
  if (rawPath === '/api/simulate/generate') {
    const orig = db.files[body.filePath] || '';
    const geminiKey = (localStorage.getItem('coderipple_gemini_key') || '').trim();
    if (geminiKey) {
      try {
        const gRes = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(geminiKey)}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              contents: [{
                parts: [{
                  text: `You are CodeRipple AI. Modify ${body.filePath} (${body.targetFunction || 'file'}) for instruction: ${body.instruction}. Return JSON with proposedCode (full file string), explanation, alternatives ([{title, description, code}]).\n\nOriginal:\n${orig}`,
                }],
              }],
              generationConfig: { responseMimeType: 'application/json', temperature: 0.2 },
            }),
          }
        );
        if (gRes.ok) {
          const gData = await gRes.json();
          const parsed = JSON.parse(gData.candidates[0].content.parts[0].text);
          if (parsed?.proposedCode) {
            return jsonResp({
              mode: 'ai_api',
              proposedCode: parsed.proposedCode,
              explanation: parsed.explanation || 'Generated via Gemini API.',
              alternatives: parsed.alternatives || [{ title: 'Gemini AI Proposal', description: 'Generated using your Gemini API key.', code: parsed.proposedCode }],
            });
          }
        }
      } catch {
        // fallback to local demo
      }
    }
    let proposed = orig;
    if (orig.includes('calculateTotal') && (body.instruction || '').toLowerCase().includes('discount')) {
      proposed = orig.replace(
        '    // Currently does not apply discountRate; only adds 8% tax\n    double taxRate = 0.08;\n    return subtotal * (1.0 + taxRate);',
        '    double discounted = applyDiscount(subtotal, discountRate);\n    double taxRate = 0.08;\n    return discounted * (1.0 + taxRate);'
      );
    } else {
      proposed = `// [CodeRipple AI Proposal]: ${body.instruction}\n${orig}`;
    }
    return jsonResp({
      mode: 'static_demo',
      proposedCode: proposed,
      explanation: `Updated ${body.targetFunction || body.filePath} according to instruction.`,
      alternatives: [{ title: 'Option A: Recommended', description: 'Applies discount before 8% tax.', code: proposed }],
    });
  }
  if (rawPath === '/api/analyze/impact') {
    const ripple = computeRipple(graph, body.targetFunction || '', body.filePath || '');
    const affectedFiles = [...new Set([...ripple.directAffected, ...ripple.indirectAffected].map((id) => id.split('::')[0]))];
    return jsonResp({
      riskScore: 76,
      riskLevel: 'High',
      affectedFiles,
      directCallers: ripple.directAffected,
      indirectCallers: ripple.indirectAffected,
      dependencyChains: ripple.directAffected.map((d) => `${body.filePath}::${body.targetFunction}() -> ${d}`),
      breakingChanges: [`Return value of ${body.targetFunction || body.filePath} alters ${affectedFiles.length} downstream file(s).`],
      summary: `Modifying ${body.targetFunction || body.filePath} has High potential impact (Risk Score: 76/100).`,
    });
  }
  if (rawPath === '/api/analyze/api-compatibility') {
    const orig = db.files[body.filePath] || '';
    const prop = body.proposedCode || '';
    const origSig = buildGraph({ [body.filePath]: orig }).functions;
    const propSig = buildGraph({ [body.filePath]: prop }).functions;
    const breaking = origSig.filter((o) => !propSig.some((p) => p.name === o.name && p.params === o.params));
    return jsonResp({
      status: breaking.length ? 'Breaking' : 'Compatible',
      breakingCount: breaking.length,
      warningCount: 0,
      breakingIssues: breaking.map((b) => ({ severity: 'Breaking', symbol: `${b.name}()`, type: 'Signature Mismatch', detail: `Signature ${b.signature} changed.` })),
      warnings: [],
      suggestions: breaking.length ? ['Add default parameter values or a backwards-compatible overload.'] : ['All callers remain API-compatible.'],
    });
  }

  // Tests
  if (rawPath === '/api/tests/generate') {
    const tests = [];
    for (const [fn, content] of Object.entries(db.files)) {
      if (fn.startsWith('test_')) {
        for (const m of content.matchAll(/PASS:\s*([a-zA-Z0-9_]+)/g)) {
          tests.push({ id: m[1], name: m[1], file: fn, input: 'Automated assertion', expected: 'PASS', selected: true });
        }
      }
    }
    return jsonResp({ tests });
  }
  if (rawPath === '/api/tests/run') {
    const merged = { ...db.files, ...(body.proposedOverrides || {}) };
    const hasFix = (merged['pricing.cpp'] || '').includes('applyDiscount(subtotal');
    const selected = body.selectedTests;
    const allNames = [
      ['test_apply_discount_20_percent', 'test_pricing.cpp', true],
      ['test_calculate_total_no_discount', 'test_pricing.cpp', true],
      ['test_calculate_total_with_discount', 'test_pricing.cpp', hasFix],
      ['test_checkout_no_discount', 'test_checkout.cpp', true],
      ['test_checkout_with_discount', 'test_checkout.cpp', hasFix],
      ['test_generate_order_summary', 'test_checkout.cpp', true],
    ];
    const results = allNames.map(([name, file, ok]) => {
      if (selected && !selected.includes(name)) return { name, file, status: 'skipped', durationMs: 0, message: 'Skipped', location: file };
      return { name, file, status: ok ? 'passed' : 'failed', durationMs: 1.4, message: ok ? 'Assertion passed' : 'Discount not applied before tax', location: file };
    });
    return jsonResp({
      summary: {
        total: results.length,
        passed: results.filter((r) => r.status === 'passed').length,
        failed: results.filter((r) => r.status === 'failed').length,
        skipped: results.filter((r) => r.status === 'skipped').length,
        durationMs: 8.5,
      },
      results,
      rawOutput: results.map((r) => `${r.status.toUpperCase()}: ${r.name} (${r.message})`).join('\n'),
    });
  }
  if (rawPath === '/api/analyze/bugs') {
    const failed = (body.testResults || []).filter((t) => t.status === 'failed');
    if (!failed.length) return jsonResp({ hasFailures: false, summary: 'All tests passed!', rootCauses: [], suggestedFix: null });
    return jsonResp({
      hasFailures: true,
      summary: `Detected ${failed.length} failing test(s).`,
      rootCauses: failed.map((f) => ({ testName: f.name, location: f.location, cause: f.message, suggestion: 'Call applyDiscount(subtotal, discountRate) before adding tax.' })),
      suggestedFix: (body.proposedCode || '').replace('return subtotal * (1.0 + taxRate);', 'double discounted = applyDiscount(subtotal, discountRate);\n    return discounted * (1.0 + taxRate);'),
    });
  }

  // Why-Notes & Incidents
  if (rawPath === '/api/why-notes' && method === 'GET') {
    const fp = params.get('filePath') || '';
    return jsonResp({ notes: fp ? db.whyNotes.filter((n) => n.filePath === fp) : db.whyNotes });
  }
  if (rawPath === '/api/why-notes' && method === 'POST') {
    const note = { id: Date.now(), ...body, isPinned: true, verifiedByAdmin: false, createdAt: new Date().toISOString() };
    db.whyNotes.unshift(note);
    saveDb(db);
    return jsonResp(note);
  }
  if (rawPath === '/api/incidents' && method === 'GET') {
    const fp = params.get('filePath') || '';
    const rows = fp ? db.incidents.filter((i) => i.filePath === fp) : db.incidents;
    return jsonResp({ count: rows.length, warningBanner: rows.length ? `This module caused ${rows.length} incident(s) in team history.` : '', incidents: rows });
  }
  if (rawPath === '/api/incidents' && method === 'POST') {
    const inc = { id: Date.now(), commitHash: 'manual', commitType: 'fix:', author: 'Team', occurredAt: new Date().toISOString(), ...body };
    db.incidents.unshift(inc);
    saveDb(db);
    return jsonResp(inc);
  }

  // Alerts
  if (rawPath === '/api/alerts' && method === 'GET') {
    const tf = params.get('targetFile') || '';
    return jsonResp({ alerts: tf ? db.alerts.filter((a) => a.targetFile === tf) : db.alerts });
  }
  if (rawPath === '/api/alerts/send' && method === 'POST') {
    const ripple = computeRipple(graph, body.targetFunction || '', body.targetFile || '');
    const aff = [...new Set([...ripple.directAffected, ...ripple.indirectAffected].map((id) => id.split('::')[0]).filter((f) => !f.startsWith('test_') && f !== body.targetFile))];
    const targets = aff.length ? aff : [body.targetFile];
    db.alerts = db.alerts.filter((a) => a.targetFile !== body.targetFile);
    const created = targets.map((af, idx) => {
      const o = db.owners.find((ow) => ow.filePattern === af) || { ownerName: 'Module Maintainer', ownerEmail: 'maintainers@coderipple.dev', teamName: 'Core', preferredChannel: 'Slack' };
      return { id: Date.now() + idx, targetFile: body.targetFile, affectedFile: af, ownerName: o.ownerName, ownerEmail: o.ownerEmail, teamName: o.teamName, channel: body.channelOverride || o.preferredChannel, status: 'Pending' };
    });
    db.alerts.push(...created);
    saveDb(db);
    return jsonResp({ sentCount: created.length, alerts: created });
  }
  if (rawPath.startsWith('/api/alerts/') && rawPath.endsWith('/respond')) {
    const id = Number(rawPath.split('/')[3]);
    const a = db.alerts.find((x) => x.id === id);
    if (a) { a.status = body.status; a.responseNote = body.responseNote || ''; saveDb(db); }
    return jsonResp(a || {});
  }

  // Merge gate & apply
  const evaluateGate = (tf, ts, rev) => {
    const isCrit = db.criticalPatterns.some((p) => p.enabled && tf.toLowerCase().includes(p.pattern));
    const alerts = db.alerts.filter((a) => a.targetFile === tf);
    const rules = db.mergeRules.filter((r) => r.enabled).map((r) => {
      let passed = true;
      let reason = 'Passed';
      if (r.ruleType === 'no_failing_tests' || r.ruleType === 'critical_tests_and_approval') {
        if (!ts || ts.total === 0) { passed = false; reason = 'Run sandbox tests first.'; }
        else if (ts.failed > 0) { passed = false; reason = `${ts.failed} test(s) failed.`; }
        else if (r.ruleType === 'critical_tests_and_approval' && isCrit && !rev) { passed = false; reason = 'Requires 1 reviewer approval.'; }
      } else if (r.ruleType === 'owners_must_ok') {
        if (!alerts.length) { passed = false; reason = 'Notify affected owners first.'; }
        else if (alerts.some((a) => a.status !== 'OK')) { passed = false; reason = 'Waiting for all owners to reply OK.'; }
      }
      return { ruleId: r.id, name: r.name, ruleType: r.ruleType, passed, reason };
    });
    const canMerge = rules.every((r) => r.passed);
    return { canMerge, githubCheckLabel: canMerge ? 'CodeRipple Gate: Passing — Ready to Merge' : 'CodeRipple Gate: Merge Blocked', isCriticalFile: isCrit, rules };
  };

  if (rawPath === '/api/merge-check/evaluate') {
    return jsonResp(evaluateGate(body.targetFile || '', body.testSummary, body.reviewerApproved));
  }
  if (rawPath === '/api/project/apply-change') {
    const gate = evaluateGate(body.filePath, body.testSummary, body.reviewerApproved);
    if (!gate.canMerge) return jsonResp({ detail: { message: 'Merge blocked', blockingReasons: gate.rules.filter((r) => !r.passed).map((r) => r.reason), gate } }, 409);
    db.files[body.filePath] = body.newContent;
    const rec = {
      id: Date.now(), recordUid: `CR-${Date.now().toString().slice(-6)}`, projectName: db.projectName,
      targetFile: body.filePath, targetFunction: body.targetFunction || '', description: body.description || 'Updated file',
      riskScore: body.impact?.riskScore || 45, riskLevel: body.impact?.riskLevel || 'Medium',
      testsTotal: body.testSummary?.total || 6, testsPassed: body.testSummary?.passed || 6, testsFailed: 0, testsSkipped: 0,
      apiCompatStatus: 'Compatible', approver: body.approver || 'Developer', approverRole: body.approverRole || 'Developer',
      approvalStatus: 'Approved & Applied', integrityHash: Math.random().toString(16).slice(2) + 'a8f9c2',
      immutable: true, createdAt: new Date().toISOString(),
    };
    db.auditRecords.unshift(rec);
    const note = {
      id: Date.now() + 1, targetFile: body.filePath, targetFunction: body.targetFunction || '',
      prDescription: `## Summary\nUpdated \`${body.targetFunction || body.filePath}\` in \`${body.filePath}\`.\n\nTests: ${rec.testsPassed}/${rec.testsTotal} passed.`,
      releaseNote: `[${db.projectName}] Updated ${body.targetFunction || body.filePath} (${rec.testsPassed}/${rec.testsTotal} tests passed).`,
      qaChecklist: [`Verify ${body.targetFunction || body.filePath} in ${body.filePath}.`, 'Verify downstream checkout & order totals.'],
      status: 'Draft', publishedBy: '',
    };
    db.autoChangeNotes.unshift(note);
    saveDb(db);
    return jsonResp({ status: 'applied', filePath: body.filePath, graph: buildGraph(db.files), changeRecord: rec, autoChangeNote: note });
  }

  // Audit & Change notes
  if (rawPath === '/api/audit-records') return jsonResp({ records: db.auditRecords });
  if (rawPath === '/api/change-notes' && method === 'GET') return jsonResp({ notes: db.autoChangeNotes });
  if (rawPath === '/api/change-notes/generate' && method === 'POST') {
    const note = {
      id: Date.now(), targetFile: body.targetFile, targetFunction: body.targetFunction || '',
      prDescription: `## Summary\n${body.description || 'Code change verified in CodeRipple.'}`,
      releaseNote: `[${db.projectName}] Updated ${body.targetFunction || body.targetFile}.`,
      qaChecklist: [`Smoke test ${body.targetFile}`], status: 'Draft', publishedBy: '',
    };
    db.autoChangeNotes.unshift(note);
    saveDb(db);
    return jsonResp(note);
  }
  if (rawPath.startsWith('/api/change-notes/') && rawPath.endsWith('/publish')) {
    const id = Number(rawPath.split('/')[3]);
    const n = db.autoChangeNotes.find((x) => x.id === id);
    if (n) { Object.assign(n, body, { status: 'Published' }); saveDb(db); }
    return jsonResp(n || {});
  }

  // Admin
  if (rawPath === '/api/admin/login') return body.passcode === 'admin123' ? jsonResp({ authenticated: true, role: 'admin' }) : jsonResp({ detail: 'Invalid passcode' }, 401);
  if (rawPath === '/api/admin/merge-rules' && method === 'GET') return jsonResp({ rules: db.mergeRules });
  if (rawPath === '/api/admin/merge-rules' && method === 'POST') {
    if (!isAdmin) return jsonResp({ detail: 'Admin required' }, 403);
    const r = { id: Date.now(), ...body };
    db.mergeRules.push(r); saveDb(db); return jsonResp(r);
  }
  if (rawPath.startsWith('/api/admin/merge-rules/') && method === 'PUT') {
    const id = Number(rawPath.split('/').pop());
    const r = db.mergeRules.find((x) => x.id === id);
    if (r) { Object.assign(r, body); saveDb(db); }
    return jsonResp(r || {});
  }
  if (rawPath.startsWith('/api/admin/merge-rules/') && method === 'DELETE') {
    const id = Number(rawPath.split('/').pop());
    db.mergeRules = db.mergeRules.filter((x) => x.id !== id); saveDb(db); return jsonResp({ deleted: id });
  }
  if (rawPath === '/api/admin/critical-patterns' && method === 'GET') return jsonResp({ patterns: db.criticalPatterns });
  if (rawPath === '/api/admin/critical-patterns' && method === 'POST') {
    const p = { id: Date.now(), ...body }; db.criticalPatterns.push(p); saveDb(db); return jsonResp(p);
  }
  if (rawPath.startsWith('/api/admin/critical-patterns/') && method === 'DELETE') {
    const id = Number(rawPath.split('/').pop());
    db.criticalPatterns = db.criticalPatterns.filter((x) => x.id !== id); saveDb(db); return jsonResp({ deleted: id });
  }
  if (rawPath === '/api/admin/owners' && method === 'GET') return jsonResp({ owners: db.owners });
  if (rawPath === '/api/admin/owners' && method === 'POST') {
    const o = { id: Date.now(), ...body, source: 'admin' }; db.owners.push(o); saveDb(db); return jsonResp(o);
  }
  if (rawPath.startsWith('/api/admin/owners/') && method === 'DELETE') {
    const id = Number(rawPath.split('/').pop());
    db.owners = db.owners.filter((x) => x.id !== id); saveDb(db); return jsonResp({ deleted: id });
  }
  if (rawPath === '/api/report/generate') {
    return jsonResp({ markdown: `# CodeRipple Report\n**Project:** ${db.projectName}\n**Function:** ${body.targetFunction || 'N/A'}\n**Status:** ${body.approvalStatus}` });
  }

  return jsonResp({ detail: `Unknown endpoint ${rawPath}` }, 404);
}

export function installApiClient() {
  if (typeof window === 'undefined' || window.__coderippleFetchInstalled) return;
  window.__coderippleFetchInstalled = true;
  const nativeFetch = window.fetch.bind(window);

  window.fetch = async (input, init) => {
    const urlStr = typeof input === 'string' ? input : input?.url || '';
    if (!urlStr.startsWith('/api')) {
      return nativeFetch(input, init);
    }

    const configuredBase = (localStorage.getItem('coderipple_api_url') || import.meta.env.VITE_API_URL || '').replace(/\/$/, '');
    const targetUrl = configuredBase ? `${configuredBase}${urlStr}` : urlStr;
    try {
      const res = await nativeFetch(targetUrl, init);
      const ct = (res.headers.get('content-type') || '').toLowerCase();
      const isRealApi =
        !ct.includes('text/html') &&
        (ct.includes('application/json') || ct.includes('text/csv') || ct.includes('text/markdown'));
      if (isRealApi) {
        return res;
      }
      // Static hosts (e.g., GitHub Pages returning 404/405 HTML for /api/*) -> use local engine
      return handleLocalApi(urlStr, init);
    } catch {
      return handleLocalApi(urlStr, init);
    }
  };
}
