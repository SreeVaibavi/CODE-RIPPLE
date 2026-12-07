import os
import re
from typing import Dict, List, Any, Set, Optional
from collections import deque


def parse_cpp_or_generic_symbols(files: Dict[str, str]) -> Dict[str, Any]:
    """
    Parse functions, classes/structs, REST endpoints, and call-graph dependencies across project files.
    """
    functions: List[Dict[str, Any]] = []
    classes: List[Dict[str, Any]] = []
    endpoints: List[Dict[str, Any]] = []
    file_imports: Dict[str, List[str]] = {}

    func_pattern = re.compile(
        r'^(?:[\w:<>&*\s]+?\s+)?([a-zA-Z_]\w*)\s*\(([^;{}]*)\)\s*(?:const\s*)?\{',
        re.MULTILINE,
    )
    js_arrow_pattern = re.compile(
        r'^(?:export\s+)?(?:const|let|var)\s+([a-zA-Z_]\w*)\s*=\s*(?:async\s*)?\(([^)]*)\)\s*=>\s*\{',
        re.MULTILINE,
    )
    class_pattern = re.compile(
        r'^\s*(?:class|struct)\s+([a-zA-Z_]\w*)\s*(?:\{|:)',
        re.MULTILINE,
    )
    include_pattern = re.compile(
        r'^\s*(?:#include\s+[<"]([^>"]+)[>"]|(?:import|from)\s+([^\s;]+))',
        re.MULTILINE,
    )
    py_def_pattern = re.compile(
        r'^\s*(?:async\s+)?def\s+([a-zA-Z_]\w*)\s*\(([^)]*)\)\s*(?:->\s*([^:]+))?:',
        re.MULTILINE,
    )
    endpoint_pattern = re.compile(
        r'@(?:app|router)\.(get|post|put|patch|delete|route)\(\s*["\']([^"\']+)["\']',
        re.IGNORECASE,
    )

    keywords = {'if', 'for', 'while', 'switch', 'catch', 'return', 'else', 'sizeof'}

    for filename, content in files.items():
        lines = content.splitlines()
        raw_imports = include_pattern.findall(content)
        file_imports[filename] = [a or b for (a, b) in raw_imports if (a or b)]

        # Endpoints (FastAPI / Flask / Express decorators)
        for m in endpoint_pattern.finditer(content):
            start_line = content[:m.start()].count('\n') + 1
            endpoints.append({
                "method": m.group(1).upper(),
                "path": m.group(2),
                "file": filename,
                "startLine": start_line,
            })

        # Classes / Structs
        for m in class_pattern.finditer(content):
            start_line = content[:m.start()].count('\n') + 1
            classes.append({
                "name": m.group(1),
                "file": filename,
                "startLine": start_line,
            })

        # Functions
        if filename.endswith('.py'):
            for m in py_def_pattern.finditer(content):
                name = m.group(1)
                start_line = content[:m.start()].count('\n') + 1
                ret_type = (m.group(3) or "Any").strip()
                functions.append({
                    "id": f"{filename}::{name}",
                    "name": name,
                    "file": filename,
                    "params": m.group(2).strip(),
                    "returnType": ret_type,
                    "signature": f"def {name}({m.group(2).strip()}) -> {ret_type}",
                    "startLine": start_line,
                    "endLine": min(len(lines), start_line + 25),
                })
        else:
            for m in func_pattern.finditer(content):
                name = m.group(1)
                if name in keywords:
                    continue
                start_line = content[:m.start()].count('\n') + 1
                line_text = lines[start_line - 1].strip() if start_line - 1 < len(lines) else ""
                ret_prefix = line_text.split(name)[0].strip() if name in line_text else ""
                brace_depth = 0
                end_line = start_line
                in_func = False
                for idx in range(start_line - 1, len(lines)):
                    line = lines[idx]
                    brace_depth += line.count('{') - line.count('}')
                    if '{' in line:
                        in_func = True
                    if in_func and brace_depth <= 0:
                        end_line = idx + 1
                        break
                params = m.group(2).strip()
                functions.append({
                    "id": f"{filename}::{name}",
                    "name": name,
                    "file": filename,
                    "params": params,
                    "returnType": ret_prefix or "auto",
                    "signature": f"{ret_prefix} {name}({params})".strip(),
                    "startLine": start_line,
                    "endLine": end_line,
                })

            if filename.endswith(('.js', '.jsx', '.ts', '.tsx')):
                for m in js_arrow_pattern.finditer(content):
                    name = m.group(1)
                    start_line = content[:m.start()].count('\n') + 1
                    params = m.group(2).strip()
                    functions.append({
                        "id": f"{filename}::{name}",
                        "name": name,
                        "file": filename,
                        "params": params,
                        "returnType": "any",
                        "signature": f"const {name} = ({params}) => ...",
                        "startLine": start_line,
                        "endLine": min(len(lines), start_line + 20),
                    })

    # Build call edges: function A -> function B if A's body calls B(
    func_names = {f["name"] for f in functions}
    edges: List[Dict[str, str]] = []
    seen_edges: Set[tuple] = set()

    for func in functions:
        content_lines = files[func["file"]].splitlines()
        body = "\n".join(content_lines[func["startLine"] - 1 : func["endLine"]])
        for target_name in func_names:
            if target_name == func["name"]:
                continue
            if re.search(rf'\b{re.escape(target_name)}\s*\(', body):
                for target_func in functions:
                    if target_func["name"] == target_name:
                        edge_key = (func["id"], target_func["id"])
                        if edge_key not in seen_edges:
                            seen_edges.add(edge_key)
                            edges.append({
                                "source": func["id"],
                                "target": target_func["id"],
                                "sourceName": func["name"],
                                "targetName": target_func["name"],
                                "sourceFile": func["file"],
                                "targetFile": target_func["file"],
                            })

    return {
        "functions": functions,
        "classes": classes,
        "endpoints": endpoints,
        "imports": file_imports,
        "edges": edges,
    }


def compute_ripple_effect(
    graph: Dict[str, Any],
    target_function: str = "",
    target_file: str = "",
) -> Dict[str, Any]:
    """
    Given a target function or file, compute direct and indirect callers (reverse dependencies)
    and callees (forward dependencies) using BFS.
    """
    functions = graph["functions"]
    edges = graph["edges"]

    callers_map: Dict[str, List[str]] = {}
    for e in edges:
        callers_map.setdefault(e["target"], []).append(e["source"])

    seed_ids: List[str] = []
    for f in functions:
        if target_function and f["name"] == target_function:
            if not target_file or f["file"] == target_file:
                seed_ids.append(f["id"])
    if not seed_ids:
        for f in functions:
            if target_function and f["name"] == target_function:
                seed_ids.append(f["id"])
            elif not target_function and target_file and f["file"] == target_file:
                seed_ids.append(f["id"])

    direct_affected: Set[str] = set()
    indirect_affected: Set[str] = set()
    visited: Set[str] = set(seed_ids)
    queue = deque([(sid, 0) for sid in seed_ids])

    while queue:
        curr, depth = queue.popleft()
        for caller in callers_map.get(curr, []):
            if caller not in visited:
                visited.add(caller)
                if depth == 0:
                    direct_affected.add(caller)
                else:
                    indirect_affected.add(caller)
                queue.append((caller, depth + 1))

    rf_nodes = []
    rf_edges = []

    files_order = list(dict.fromkeys(f["file"] for f in functions))
    file_y_counters: Dict[str, int] = {fn: 0 for fn in files_order}

    for f in functions:
        fid = f["id"]
        file_idx = files_order.index(f["file"])
        y_idx = file_y_counters[f["file"]]
        file_y_counters[f["file"]] += 1

        status = "normal"
        if fid in seed_ids:
            status = "target"
        elif fid in direct_affected:
            status = "direct"
        elif fid in indirect_affected:
            status = "indirect"

        rf_nodes.append({
            "id": fid,
            "type": "default",
            "position": {"x": 60 + file_idx * 260, "y": 60 + y_idx * 110},
            "data": {
                "label": f"{f['name']}()",
                "file": f["file"],
                "startLine": f["startLine"],
                "endLine": f["endLine"],
                "status": status,
            },
        })

    for idx, e in enumerate(edges):
        is_ripple = (e["target"] in seed_ids or e["target"] in direct_affected or e["target"] in indirect_affected) and (
            e["source"] in direct_affected or e["source"] in indirect_affected
        )
        rf_edges.append({
            "id": f"e-{idx}",
            "source": e["source"],
            "target": e["target"],
            "animated": is_ripple,
            "label": "calls",
            "isRipple": is_ripple,
        })

    return {
        "seedIds": seed_ids,
        "directAffected": list(direct_affected),
        "indirectAffected": list(indirect_affected),
        "nodes": rf_nodes,
        "edges": rf_edges,
    }


def compute_live_editor_warnings(
    files: Dict[str, str],
    graph: Dict[str, Any],
    file_path: str,
    target_function: str = "",
    critical_patterns: Optional[List[Dict[str, Any]]] = None,
) -> Dict[str, Any]:
    """
    Simplified Live Warning in the Editor:
    - "Used in X places, Y without tests"
    - Flag on critical files (login, payment, database, pricing, checkout, etc.)
    """
    functions = graph.get("functions", [])
    file_funcs = [f for f in functions if f["file"] == file_path]
    if target_function:
        matching = [f for f in file_funcs if f["name"] == target_function]
        if matching:
            file_funcs = matching

    symbol_names = [f["name"] for f in file_funcs if f["name"] != "main"]
    test_files = {k: v for k, v in files.items() if os.path.basename(k).startswith("test_")}
    non_test_files = {k: v for k, v in files.items() if k != file_path and not os.path.basename(k).startswith("test_")}

    used_places = 0
    places_without_tests = 0
    caller_details: List[Dict[str, Any]] = []

    for sym in symbol_names:
        call_pattern = re.compile(rf'\b{re.escape(sym)}\s*\(')
        # Count call-sites in non-test files + same file (excluding declaration/definition)
        for fname, content in files.items():
            if os.path.basename(fname).startswith("test_"):
                continue
            lines = content.splitlines()
            for idx, line in enumerate(lines, start=1):
                if call_pattern.search(line):
                    # Skip function definition line itself or forward declaration ending in ;
                    stripped = line.strip()
                    if fname == file_path and re.match(r'^[\w:<>&*\s]+\b' + re.escape(sym) + r'\s*\([^)]*\)\s*(?:const\s*)?\{', stripped):
                        continue
                    if stripped.endswith(";") and re.match(r'^(?:[\w:<>&*\s]+)\b' + re.escape(sym) + r'\s*\(', stripped) and "=" not in stripped and "return" not in stripped:
                        continue
                    used_places += 1
                    # Check if caller file or symbol is covered by any test file
                    has_test = any(
                        re.search(rf'\b{re.escape(sym)}\b', tcontent)
                        or any(
                            re.search(rf'\b{re.escape(cf["name"])}\b', tcontent)
                            for cf in functions if cf["file"] == fname and cf["name"] != "main"
                        )
                        for tcontent in test_files.values()
                    )
                    if not has_test:
                        places_without_tests += 1
                    caller_details.append({
                        "file": fname,
                        "line": idx,
                        "symbol": sym,
                        "hasTests": has_test,
                    })

    # Also count edges pointing to functions in this file if symbol scan found fewer
    edge_callers = [e for e in graph.get("edges", []) if e["targetFile"] == file_path]
    if used_places == 0 and edge_callers:
        used_places = len(edge_callers)
        for ec in edge_callers:
            has_test = any(
                re.search(rf'\b{re.escape(ec["sourceName"])}\b', tcontent)
                or re.search(rf'\b{re.escape(ec["targetName"])}\b', tcontent)
                for tcontent in test_files.values()
            )
            if not has_test:
                places_without_tests += 1

    # Check if this file matches any critical pattern
    patterns = critical_patterns or [
        {"pattern": "login", "category": "auth", "reason": "Authentication logic", "enabled": True},
        {"pattern": "auth", "category": "auth", "reason": "Authorization logic", "enabled": True},
        {"pattern": "payment", "category": "payment", "reason": "Payment logic", "enabled": True},
        {"pattern": "database", "category": "database", "reason": "Database layer", "enabled": True},
        {"pattern": "pricing", "category": "payment", "reason": "Pricing logic", "enabled": True},
        {"pattern": "checkout", "category": "payment", "reason": "Checkout logic", "enabled": True},
    ]

    fname_lower = file_path.lower()
    content_lower = files.get(file_path, "").lower()
    matched_critical = []
    for p in patterns:
        if not p.get("enabled", True):
            continue
        pat = str(p.get("pattern", "")).lower().strip()
        if pat and (pat in fname_lower or f" {pat}" in content_lower):
            matched_critical.append({
                "pattern": p["pattern"],
                "category": p.get("category", "critical"),
                "reason": p.get("reason", "Critical module"),
            })

    is_critical = len(matched_critical) > 0
    is_test_file = os.path.basename(file_path).startswith("test_")
    if is_test_file:
        is_critical = False
        matched_critical = []

    usage_text = (
        f"Used in {used_places} place{'s' if used_places != 1 else ''}, "
        f"{places_without_tests} without tests"
    )

    return {
        "filePath": file_path,
        "targetFunction": target_function,
        "usedPlaces": used_places,
        "placesWithoutTests": places_without_tests,
        "usageSummary": usage_text,
        "isCritical": is_critical,
        "criticalMatches": matched_critical,
        "callerDetails": caller_details[:20],
    }


def check_api_compatibility(
    files: Dict[str, str],
    original_code: str,
    proposed_code: str,
    target_file: str,
    graph: Dict[str, Any],
) -> Dict[str, Any]:
    """
    API Compatibility Checker:
    Detects when a code change might break an API (function signature, struct/class contract,
    or HTTP endpoint) used by other modules or services, identifies affected endpoints/callers,
    and suggests compatibility improvements.
    """
    orig_graph = parse_cpp_or_generic_symbols({target_file: original_code})
    prop_graph = parse_cpp_or_generic_symbols({target_file: proposed_code})

    orig_funcs = {f["name"]: f for f in orig_graph["functions"]}
    prop_funcs = {f["name"]: f for f in prop_graph["functions"]}

    orig_eps = {f"{e['method']} {e['path']}": e for e in orig_graph["endpoints"]}
    prop_eps = {f"{e['method']} {e['path']}": e for e in prop_graph["endpoints"]}

    breaking_issues: List[Dict[str, Any]] = []
    warnings: List[Dict[str, Any]] = []
    suggestions: List[str] = []
    affected_endpoints_and_deps: List[Dict[str, Any]] = []

    # 1. Check function signature / removal changes
    for fname, orig_f in orig_funcs.items():
        # Find downstream consumers in other files
        consumers = [
            e for e in graph.get("edges", [])
            if e["targetName"] == fname and e["sourceFile"] != target_file
        ]
        # Also regex-scan forward declarations or calls in other files
        consumer_files = sorted({c["sourceFile"] for c in consumers})
        for other_file, other_content in files.items():
            if other_file == target_file:
                continue
            if re.search(rf'\b{re.escape(fname)}\s*\(', other_content) and other_file not in consumer_files:
                consumer_files.append(other_file)

        if fname not in prop_funcs:
            breaking_issues.append({
                "severity": "Breaking",
                "symbol": f"{fname}()",
                "type": "Removed or Renamed Public Symbol",
                "detail": f"Public function `{orig_f['signature']}` was removed or renamed in `{target_file}`.",
                "affectedConsumers": consumer_files,
            })
            suggestions.append(
                f"Keep a backwards-compatible wrapper `{orig_f['signature']}` that delegates to the new implementation and mark it deprecated."
            )
            for cf in consumer_files:
                affected_endpoints_and_deps.append({
                    "target": f"{fname}()",
                    "consumer": cf,
                    "impact": "Compile/link or runtime failure — symbol missing",
                })
        else:
            prop_f = prop_funcs[fname]
            if orig_f["params"] != prop_f["params"] or orig_f["returnType"] != prop_f["returnType"]:
                breaking_issues.append({
                    "severity": "Breaking",
                    "symbol": f"{fname}()",
                    "type": "Signature / Parameter / Return Type Mismatch",
                    "detail": (
                        f"Signature changed from `{orig_f['signature']}` to `{prop_f['signature']}`."
                    ),
                    "affectedConsumers": consumer_files,
                })
                suggestions.append(
                    f"Preserve compatibility for `{fname}()`: add default values for new parameters or provide an overloaded function matching `({orig_f['params']})`."
                )
                for cf in consumer_files:
                    affected_endpoints_and_deps.append({
                        "target": f"{fname}()",
                        "consumer": cf,
                        "impact": f"Caller passes old contract ({orig_f['params']})",
                    })
            else:
                # Check behavioral contract changes (new exceptions, altered discount/tax behavior)
                orig_body = "\n".join(original_code.splitlines()[orig_f["startLine"] - 1 : orig_f["endLine"]])
                prop_body = "\n".join(proposed_code.splitlines()[prop_f["startLine"] - 1 : prop_f["endLine"]])
                if orig_body != prop_body and consumer_files:
                    newly_throws = ("throw " in prop_body or "raise " in prop_body) and (
                        "throw " not in orig_body and "raise " not in orig_body
                    )
                    calls_throwing_helper = "applyDiscount(" in prop_body and "applyDiscount(" not in orig_body
                    if newly_throws or calls_throwing_helper:
                        warnings.append({
                            "severity": "Behavioral Warning",
                            "symbol": f"{fname}()",
                            "type": "Exception / Error Contract Change",
                            "detail": (
                                f"`{fname}()` now invokes validation or throws exceptions that existing callers ({', '.join(consumer_files)}) may not catch."
                            ),
                            "affectedConsumers": consumer_files,
                        })
                        suggestions.append(
                            f"Document exception behavior on `{fname}()` or clamp/validate inputs at API boundaries (`{', '.join(consumer_files)}`) to prevent unhandled crashes."
                        )
                    else:
                        warnings.append({
                            "severity": "Compatible (Contract Updated)",
                            "symbol": f"{fname}()",
                            "type": "Semantic Output Change",
                            "detail": (
                                f"`{fname}()` signature is backwards-compatible, though return values may change for {len(consumer_files)} consumer(s)."
                            ),
                            "affectedConsumers": consumer_files,
                        })
                    for cf in consumer_files:
                        affected_endpoints_and_deps.append({
                            "target": f"{fname}()",
                            "consumer": cf,
                            "impact": "Return value / error contract updated (signature preserved)",
                        })

    # 2. Check REST Endpoint changes (if Python/JS web services)
    for ep_key, ep in orig_eps.items():
        if ep_key not in prop_eps:
            breaking_issues.append({
                "severity": "Breaking",
                "symbol": ep_key,
                "type": "Removed/Changed HTTP Endpoint",
                "detail": f"API endpoint `{ep_key}` in `{target_file}` was removed or its route path changed.",
                "affectedConsumers": ["External API Clients / Frontend"],
            })
            suggestions.append(
                f"Maintain `{ep_key}` as a versioned alias (e.g. `/v1{ep['path']}`) with a `Deprecation` header before removing it."
            )
            affected_endpoints_and_deps.append({
                "target": ep_key,
                "consumer": "API Clients / Services",
                "impact": "404 Not Found for existing API consumers",
            })

    # 3. Check struct/class changes
    orig_classes = {c["name"] for c in orig_graph["classes"]}
    prop_classes = {c["name"] for c in prop_graph["classes"]}
    for cname in orig_classes - prop_classes:
        breaking_issues.append({
            "severity": "Breaking",
            "symbol": cname,
            "type": "Removed Type / Struct",
            "detail": f"Type/struct `{cname}` was removed from `{target_file}`.",
            "affectedConsumers": [f for f in files if f != target_file and cname in files[f]],
        })
        suggestions.append(f"Keep type alias or backwards-compatible struct `{cname}` for dependent modules.")

    if not suggestions:
        suggestions.append("No breaking signature or endpoint changes detected. Existing callers remain API-compatible.")

    status = "Breaking" if breaking_issues else ("Warning" if warnings else "Compatible")

    return {
        "status": status,
        "targetFile": target_file,
        "breakingCount": len(breaking_issues),
        "warningCount": len(warnings),
        "breakingIssues": breaking_issues,
        "warnings": warnings,
        "affectedDependencies": affected_endpoints_and_deps,
        "suggestions": suggestions,
    }
