import os
import re
import subprocess
from datetime import datetime, timezone
from typing import List, Dict, Any
from sqlalchemy.orm import Session

from database import FileOwner, TeamIncident


def _has_git_repo(project_dir: str) -> bool:
    if not project_dir or not os.path.isdir(project_dir):
        return False
    return os.path.isdir(os.path.join(project_dir, ".git"))


def sync_git_history_to_db(
    db: Session,
    project_name: str,
    project_dir: str,
    files: Dict[str, str],
    graph: Dict[str, Any],
) -> Dict[str, int]:
    """
    If `project_dir` contains a .git directory, extract real Git history:
    - Most frequent / recent authors per file -> FileOwner (source='git_history')
    - Commits matching 'fix:' or 'revert' -> TeamIncident linked to files/functions
    """
    if not _has_git_repo(project_dir):
        return {"ownersSynced": 0, "incidentsSynced": 0}

    owners_synced = 0
    incidents_synced = 0

    # 1. File Owners from Git log
    for rel_path in files.keys():
        try:
            res = subprocess.run(
                ["git", "log", "-n", "10", "--format=%an|%ae", "--", rel_path],
                cwd=project_dir,
                capture_output=True,
                text=True,
                timeout=5,
            )
            if res.returncode == 0 and res.stdout.strip():
                lines = [l.strip() for l in res.stdout.splitlines() if "|" in l]
                if lines:
                    # Pick most frequent author in recent commits
                    counts: Dict[tuple, int] = {}
                    for ln in lines:
                        name, email = ln.split("|", 1)
                        key = (name.strip(), email.strip())
                        counts[key] = counts.get(key, 0) + 1
                    best_name, best_email = max(counts.items(), key=lambda kv: kv[1])[0]
                    exists = (
                        db.query(FileOwner)
                        .filter_by(project_name=project_name, file_pattern=rel_path)
                        .first()
                    )
                    if not exists:
                        handle = "#" + re.sub(r"[^a-z0-9]+", "-", rel_path.split(".")[0].lower()).strip("-")
                        db.add(FileOwner(
                            project_name=project_name,
                            file_pattern=rel_path,
                            owner_name=best_name,
                            owner_email=best_email,
                            team_name="Git Code Owners",
                            slack_handle=handle or "#eng-alerts",
                            teams_handle=f"@{best_name.lower().replace(' ', '.')}",
                            preferred_channel="Slack",
                            source="git_history",
                        ))
                        owners_synced += 1
        except Exception:
            continue

    # 2. Team Incident Memory from revert / fix: commits
    try:
        res = subprocess.run(
            ["git", "log", "-n", "100", "--format=%h|%an|%aI|%s"],
            cwd=project_dir,
            capture_output=True,
            text=True,
            timeout=8,
        )
        if res.returncode == 0 and res.stdout.strip():
            funcs_by_file: Dict[str, List[str]] = {}
            for fn in graph.get("functions", []):
                funcs_by_file.setdefault(fn["file"], []).append(fn["name"])

            for line in res.stdout.splitlines():
                parts = line.split("|", 3)
                if len(parts) < 4:
                    continue
                chash, author, iso_date, subject = [p.strip() for p in parts]
                subj_lower = subject.lower()
                if not ("revert" in subj_lower or subj_lower.startswith("fix") or "fix:" in subj_lower or "hotfix" in subj_lower):
                    continue
                commit_type = "revert" if "revert" in subj_lower else "fix:"

                # Check files touched by commit
                show_res = subprocess.run(
                    ["git", "show", "--name-only", "--format=", chash],
                    cwd=project_dir,
                    capture_output=True,
                    text=True,
                    timeout=5,
                )
                touched_files = [f.strip().replace("\\", "/") for f in show_res.stdout.splitlines() if f.strip()]
                for tf in touched_files:
                    if tf not in files:
                        continue
                    already = (
                        db.query(TeamIncident)
                        .filter_by(project_name=project_name, commit_hash=chash, file_path=tf)
                        .first()
                    )
                    if already:
                        continue
                    # Link to function if mentioned in commit subject, else first function in file
                    linked_fn = ""
                    for fn_name in funcs_by_file.get(tf, []):
                        if fn_name.lower() in subj_lower:
                            linked_fn = fn_name
                            break
                    if not linked_fn and funcs_by_file.get(tf):
                        linked_fn = funcs_by_file[tf][0]

                    try:
                        occurred = datetime.fromisoformat(iso_date.replace("Z", "+00:00"))
                    except Exception:
                        occurred = datetime.now(timezone.utc)

                    db.add(TeamIncident(
                        project_name=project_name,
                        file_path=tf,
                        function_name=linked_fn,
                        commit_hash=chash,
                        commit_type=commit_type,
                        author=author,
                        summary=subject,
                        root_cause=f"Extracted from Git {commit_type} commit {chash}.",
                        occurred_at=occurred,
                        source="git_history",
                    ))
                    incidents_synced += 1
    except Exception:
        pass

    db.commit()
    return {"ownersSynced": owners_synced, "incidentsSynced": incidents_synced}


def resolve_owners_for_files(
    db: Session,
    project_name: str,
    affected_files: List[str],
) -> List[Dict[str, Any]]:
    """
    Resolve team owners for a list of affected files using DB (Git history + Admin mappings).
    Provides deterministic fallback owner if an uploaded file has no git/admin entry yet.
    """
    all_owners = db.query(FileOwner).filter_by(project_name=project_name).all()
    resolved: List[Dict[str, Any]] = []

    for fpath in affected_files:
        matched = None
        for o in all_owners:
            if o.file_pattern == fpath or (o.file_pattern.endswith("*") and fpath.startswith(o.file_pattern[:-1])):
                matched = o
                break
        if not matched:
            for o in all_owners:
                if o.file_pattern.lower() in fpath.lower():
                    matched = o
                    break
        if matched:
            resolved.append({
                "affectedFile": fpath,
                "ownerName": matched.owner_name,
                "ownerEmail": matched.owner_email,
                "teamName": matched.team_name,
                "channel": matched.preferred_channel,
                "destination": (
                    matched.slack_handle
                    if matched.preferred_channel == "Slack"
                    else matched.teams_handle
                    if matched.preferred_channel == "Teams"
                    else matched.owner_email
                ),
                "source": matched.source,
            })
        else:
            resolved.append({
                "affectedFile": fpath,
                "ownerName": "Module Maintainer",
                "ownerEmail": "maintainers@coderipple.dev",
                "teamName": "Core Engineering",
                "channel": "Slack",
                "destination": "#eng-code-reviews",
                "source": "default_fallback",
            })

    return resolved
