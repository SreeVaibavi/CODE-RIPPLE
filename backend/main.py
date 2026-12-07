import io
import os
import csv
import hmac
import json
import uuid
import base64
import hashlib
import zipfile
import tempfile
import urllib.request
import urllib.error
from datetime import datetime, timezone
from typing import Dict, List, Any, Optional

from fastapi import FastAPI, UploadFile, File, HTTPException, Depends, Header, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import PlainTextResponse, FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel
from sqlalchemy.orm import Session

try:
    from dotenv import load_dotenv
    load_dotenv(os.path.join(os.path.dirname(__file__), ".env"))
    load_dotenv(os.path.join(os.path.dirname(__file__), "..", ".env"))
except ImportError:
    pass

from database import (
    init_db,
    get_db,
    ProjectRecord,
    FileOwner,
    HeadsUpAlert,
    WhyNote,
    TeamIncident,
    MergeRule,
    CriticalFilePattern,
    ChangeRecord,
    AutoChangeNote,
    UserAccount,
    hash_password,
    verify_password,
    compute_record_hash,
)
from analyzer import (
    parse_cpp_or_generic_symbols,
    compute_ripple_effect,
    compute_live_editor_warnings,
    check_api_compatibility,
)
from test_runner import run_cpp_tests_isolated
from ai_service import (
    generate_proposed_code,
    analyze_impact_and_risk,
    generate_test_checklist,
    analyze_failed_tests,
    generate_auto_change_notes,
    has_api_key,
)
from git_service import sync_git_history_to_db, resolve_owners_for_files

init_db()

app = FastAPI(title="CodeRipple API", version="2.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

ADMIN_PASSCODE = os.getenv("CODERIPPLE_ADMIN_PASSCODE", "admin123")

STATE: Dict[str, Any] = {
    "projectName": "e-commerce-cpp",
    "projectDir": os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "sample_project")),
    "files": {},
    "graph": {"functions": [], "classes": [], "endpoints": [], "imports": {}, "edges": []},
}


def _load_files_from_dir(directory: str) -> Dict[str, str]:
    loaded: Dict[str, str] = {}
    allowed_ext = {".cpp", ".h", ".hpp", ".c", ".py", ".js", ".jsx", ".ts", ".tsx", ".json", ".md", ".txt"}
    for root, dirs, filenames in os.walk(directory):
        # Skip .git and node_modules directories
        dirs[:] = [d for d in dirs if d not in {".git", "node_modules", "__pycache__", "dist", "build"}]
        for fname in filenames:
            ext = os.path.splitext(fname)[1].lower()
            if ext in allowed_ext:
                full = os.path.join(root, fname)
                rel = os.path.relpath(full, directory).replace("\\", "/")
                try:
                    with open(full, "r", encoding="utf-8", errors="replace") as f:
                        loaded[rel] = f.read()
                except Exception:
                    pass
    return dict(sorted(loaded.items()))


def _refresh_graph():
    STATE["graph"] = parse_cpp_or_generic_symbols(STATE["files"])


def _require_admin(x_coderipple_role: Optional[str] = Header(default="developer")):
    if (x_coderipple_role or "").lower() != "admin":
        raise HTTPException(status_code=403, detail="Admin privileges required for this action.")
    return True


def _get_critical_patterns_list(db: Session, project_name: str) -> List[Dict[str, Any]]:
    rows = db.query(CriticalFilePattern).filter_by(project_name=project_name).all()
    return [
        {
            "id": r.id,
            "pattern": r.pattern,
            "category": r.category,
            "reason": r.reason,
            "enabled": r.enabled,
        }
        for r in rows
    ]


def _serialize_why_note(n: WhyNote) -> Dict[str, Any]:
    return {
        "id": n.id,
        "projectName": n.project_name,
        "filePath": n.file_path,
        "functionName": n.function_name,
        "author": n.author,
        "role": n.role,
        "note": n.note,
        "isPinned": n.is_pinned,
        "verifiedByAdmin": n.verified_by_admin,
        "createdAt": n.created_at.isoformat() if n.created_at else None,
    }


def _serialize_incident(inc: TeamIncident) -> Dict[str, Any]:
    return {
        "id": inc.id,
        "projectName": inc.project_name,
        "filePath": inc.file_path,
        "functionName": inc.function_name,
        "commitHash": inc.commit_hash,
        "commitType": inc.commit_type,
        "author": inc.author,
        "summary": inc.summary,
        "rootCause": inc.root_cause,
        "occurredAt": inc.occurred_at.isoformat() if inc.occurred_at else None,
        "source": inc.source,
    }


def _serialize_alert(a: HeadsUpAlert) -> Dict[str, Any]:
    return {
        "id": a.id,
        "projectName": a.project_name,
        "targetFile": a.target_file,
        "targetFunction": a.target_function,
        "affectedFile": a.affected_file,
        "ownerName": a.owner_name,
        "ownerEmail": a.owner_email,
        "teamName": a.team_name,
        "channel": a.channel,
        "message": a.message,
        "status": a.status,
        "responseNote": a.response_note,
        "respondedAt": a.responded_at.isoformat() if a.responded_at else None,
        "createdAt": a.created_at.isoformat() if a.created_at else None,
    }


def _serialize_rule(r: MergeRule) -> Dict[str, Any]:
    return {
        "id": r.id,
        "projectName": r.project_name,
        "name": r.name,
        "description": r.description,
        "ruleType": r.rule_type,
        "thresholdValue": r.threshold_value,
        "enabled": r.enabled,
        "createdBy": r.created_by,
        "createdAt": r.created_at.isoformat() if r.created_at else None,
    }


def _serialize_change_record(rec: ChangeRecord) -> Dict[str, Any]:
    return {
        "id": rec.id,
        "recordUid": rec.record_uid,
        "projectName": rec.project_name,
        "targetFile": rec.target_file,
        "targetFunction": rec.target_function,
        "description": rec.description,
        "riskScore": rec.risk_score,
        "riskLevel": rec.risk_level,
        "testsTotal": rec.tests_total,
        "testsPassed": rec.tests_passed,
        "testsFailed": rec.tests_failed,
        "testsSkipped": rec.tests_skipped,
        "testsDetail": json.loads(rec.tests_detail_json or "[]"),
        "ownersNotified": json.loads(rec.owners_notified_json or "[]"),
        "apiCompatStatus": rec.api_compat_status,
        "approver": rec.approver,
        "approverRole": rec.approver_role,
        "approvalStatus": rec.approval_status,
        "integrityHash": rec.integrity_hash,
        "immutable": True,
        "createdAt": rec.created_at.isoformat() if rec.created_at else None,
    }


def _serialize_change_note(n: AutoChangeNote) -> Dict[str, Any]:
    return {
        "id": n.id,
        "projectName": n.project_name,
        "changeRecordId": n.change_record_id,
        "targetFile": n.target_file,
        "targetFunction": n.target_function,
        "prDescription": n.pr_description,
        "releaseNote": n.release_note,
        "qaChecklist": json.loads(n.qa_checklist_json or "[]"),
        "status": n.status,
        "publishedBy": n.published_by,
        "publishedAt": n.published_at.isoformat() if n.published_at else None,
        "createdAt": n.created_at.isoformat() if n.created_at else None,
    }


# Load sample project on startup
if os.path.exists(STATE["projectDir"]):
    STATE["files"] = _load_files_from_dir(STATE["projectDir"])
    _refresh_graph()


# ---------------- Pydantic Models ---------------- #

class GitHubImportRequest(BaseModel):
    repoUrl: str


class DependencyRequest(BaseModel):
    targetFunction: str = ""
    targetFile: str = ""


class SimulateRequest(BaseModel):
    filePath: str
    selectedCode: str = ""
    targetFunction: str = ""
    instruction: str


class ImpactRequest(BaseModel):
    filePath: str
    targetFunction: str = ""
    instruction: str = ""


class RunTestsRequest(BaseModel):
    proposedOverrides: Dict[str, str] = {}
    selectedTests: Optional[List[str]] = None


class BugAnalysisRequest(BaseModel):
    testResults: List[Dict[str, Any]]
    proposedCode: str
    targetFile: str


class ApiCompatRequest(BaseModel):
    filePath: str
    proposedCode: str


class ApplyChangeRequest(BaseModel):
    filePath: str
    newContent: str
    targetFunction: str = ""
    description: str = ""
    approver: str = "Developer"
    approverRole: str = "Developer"
    reviewerApproved: bool = True
    testSummary: Optional[Dict[str, Any]] = None
    testResults: Optional[List[Dict[str, Any]]] = None
    impact: Optional[Dict[str, Any]] = None


class ReportRequest(BaseModel):
    modifiedFiles: List[str]
    targetFunction: str
    impact: Optional[Dict[str, Any]] = None
    testSummary: Optional[Dict[str, Any]] = None
    approvalStatus: str = "Approved"
    bugAnalysis: Optional[Dict[str, Any]] = None


class WhyNoteCreateRequest(BaseModel):
    filePath: str
    functionName: str = ""
    author: str = "Senior Developer"
    role: str = "developer"
    note: str
    isPinned: bool = True


class IncidentCreateRequest(BaseModel):
    filePath: str
    functionName: str = ""
    commitHash: str = "manual"
    commitType: str = "fix:"
    author: str = "Team"
    summary: str
    rootCause: str = ""


class SendAlertsRequest(BaseModel):
    targetFile: str
    targetFunction: str = ""
    description: str = ""
    channelOverride: Optional[str] = None


class RespondAlertRequest(BaseModel):
    status: str  # "OK" | "Wait, this breaks us"
    responseNote: str = ""


class MergeEvaluateRequest(BaseModel):
    targetFile: str
    targetFunction: str = ""
    proposedCode: Optional[str] = None
    testSummary: Optional[Dict[str, Any]] = None
    reviewerApproved: bool = True
    riskScore: Optional[int] = None


class GenerateChangeNoteRequest(BaseModel):
    targetFile: str
    targetFunction: str = ""
    description: str = ""
    changeRecordId: Optional[int] = None
    impact: Optional[Dict[str, Any]] = None
    testSummary: Optional[Dict[str, Any]] = None
    apiCompat: Optional[Dict[str, Any]] = None


class PublishChangeNoteRequest(BaseModel):
    prDescription: str
    releaseNote: str
    qaChecklist: List[str]
    publishedBy: str = "Developer"


class AdminLoginRequest(BaseModel):
    passcode: str


class MergeRuleCreateRequest(BaseModel):
    name: str
    description: str = ""
    ruleType: str
    thresholdValue: int = 1
    enabled: bool = True


class MergeRuleUpdateRequest(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    thresholdValue: Optional[int] = None
    enabled: Optional[bool] = None


class CriticalPatternCreateRequest(BaseModel):
    pattern: str
    category: str = "security"
    reason: str = ""
    enabled: bool = True


class OwnerCreateRequest(BaseModel):
    filePattern: str
    ownerName: str
    ownerEmail: str
    teamName: str = "Core Engineering"
    slackHandle: str = "#eng-alerts"
    teamsHandle: str = "@eng-oncall"
    preferredChannel: str = "Slack"


class AuthRegisterRequest(BaseModel):
    fullName: str
    email: str
    password: str
    teamName: str = "Engineering"
    role: str = "developer"
    adminPasscode: str = ""


class AuthLoginRequest(BaseModel):
    email: str
    password: str


AUTH_SECRET = os.getenv("CODERIPPLE_AUTH_SECRET", "coderipple-local-session-secret")


def _sign_token(user: UserAccount) -> str:
    payload = json.dumps({
        "id": user.id,
        "email": user.email,
        "role": user.role,
        "exp": int(datetime.now(timezone.utc).timestamp()) + 86400 * 7,
    })
    b64 = base64.urlsafe_b64encode(payload.encode("utf-8")).decode("utf-8")
    sig = hmac.new(AUTH_SECRET.encode("utf-8"), b64.encode("utf-8"), hashlib.sha256).hexdigest()
    return f"{b64}.{sig}"


def _verify_token(token: str) -> Optional[Dict[str, Any]]:
    try:
        b64, sig = token.split(".", 1)
        expected = hmac.new(AUTH_SECRET.encode("utf-8"), b64.encode("utf-8"), hashlib.sha256).hexdigest()
        if not hmac.compare_digest(sig, expected):
            return None
        data = json.loads(base64.urlsafe_b64decode(b64.encode("utf-8")).decode("utf-8"))
        if data.get("exp", 0) < datetime.now(timezone.utc).timestamp():
            return None
        return data
    except Exception:
        return None


def _serialize_user(u: UserAccount) -> Dict[str, Any]:
    return {
        "id": u.id,
        "fullName": u.full_name,
        "email": u.email,
        "role": u.role,
        "teamName": u.team_name,
        "createdAt": u.created_at.isoformat() if u.created_at else None,
    }


# ---------------- Auth Endpoints ---------------- #

@app.post("/api/auth/register")
def auth_register(req: AuthRegisterRequest, db: Session = Depends(get_db)):
    email = req.email.strip().lower()
    if not email or "@" not in email:
        raise HTTPException(status_code=400, detail="Please enter a valid email address.")
    if len(req.password) < 4:
        raise HTTPException(status_code=400, detail="Password must be at least 4 characters.")
    if db.query(UserAccount).filter_by(email=email).first():
        raise HTTPException(status_code=409, detail="An account with this email already exists.")

    role = "developer"
    if req.role.lower() == "admin":
        if req.adminPasscode != ADMIN_PASSCODE:
            raise HTTPException(status_code=403, detail="Invalid Admin passcode for Admin registration.")
        role = "admin"

    user = UserAccount(
        full_name=req.fullName.strip() or email.split("@")[0],
        email=email,
        password_hash=hash_password(req.password),
        role=role,
        team_name=req.teamName.strip() or "Engineering",
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return {"token": _sign_token(user), "user": _serialize_user(user)}


@app.post("/api/auth/login")
def auth_login(req: AuthLoginRequest, db: Session = Depends(get_db)):
    email = req.email.strip().lower()
    user = db.query(UserAccount).filter_by(email=email).first()
    if not user or not verify_password(req.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Invalid email or password.")
    return {"token": _sign_token(user), "user": _serialize_user(user)}


@app.get("/api/auth/me")
def auth_me(authorization: Optional[str] = Header(default=""), db: Session = Depends(get_db)):
    token = (authorization or "").replace("Bearer ", "").strip()
    claims = _verify_token(token)
    if not claims:
        raise HTTPException(status_code=401, detail="Session expired or invalid.")
    user = db.query(UserAccount).filter_by(id=claims["id"]).first()
    if not user:
        raise HTTPException(status_code=401, detail="User not found.")
    return {"user": _serialize_user(user)}


# ---------------- Core & Project Endpoints ---------------- #

@app.get("/api/health")
def health():
    return {"status": "ok", "aiMode": "api" if has_api_key() else "local_demo"}


@app.post("/api/project/load-sample")
def load_sample(db: Session = Depends(get_db)):
    from database import seed_defaults_for_project
    sample_dir = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "sample_project"))
    STATE["projectName"] = "e-commerce-cpp"
    STATE["projectDir"] = sample_dir
    STATE["files"] = _load_files_from_dir(sample_dir)
    _refresh_graph()
    seed_defaults_for_project(db, "e-commerce-cpp")
    return {
        "projectName": STATE["projectName"],
        "files": STATE["files"],
        "graph": STATE["graph"],
    }


@app.post("/api/project/upload-zip")
async def upload_zip(file: UploadFile = File(...), db: Session = Depends(get_db)):
    from database import seed_defaults_for_project
    if not file.filename.endswith(".zip"):
        raise HTTPException(status_code=400, detail="Please upload a .zip archive.")
    data = await file.read()
    tmpdir = tempfile.mkdtemp(prefix="coderipple_zip_")
    try:
        with zipfile.ZipFile(io.BytesIO(data)) as zf:
            zf.extractall(tmpdir)
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Invalid zip file: {e}")

    proj_name = os.path.splitext(file.filename)[0]
    STATE["projectName"] = proj_name
    STATE["projectDir"] = tmpdir
    STATE["files"] = _load_files_from_dir(tmpdir)
    _refresh_graph()
    seed_defaults_for_project(db, proj_name)
    git_sync = sync_git_history_to_db(db, proj_name, tmpdir, STATE["files"], STATE["graph"])
    return {
        "projectName": STATE["projectName"],
        "files": STATE["files"],
        "graph": STATE["graph"],
        "gitSync": git_sync,
    }


@app.post("/api/project/import-github")
def import_github(req: GitHubImportRequest, db: Session = Depends(get_db)):
    from database import seed_defaults_for_project
    url = req.repoUrl.strip().rstrip("/")
    if "github.com/" not in url:
        raise HTTPException(status_code=400, detail="Invalid GitHub repository URL.")
    parts = url.split("github.com/")[-1].split("/")
    if len(parts) < 2:
        raise HTTPException(status_code=400, detail="URL must be in format https://github.com/owner/repo")
    owner, repo = parts[0], parts[1].replace(".git", "")

    zip_url = f"https://api.github.com/repos/{owner}/{repo}/zipball"
    req_obj = urllib.request.Request(zip_url, headers={"User-Agent": "CodeRipple/2.0"})
    try:
        with urllib.request.urlopen(req_obj, timeout=20) as resp:
            zip_bytes = resp.read()
    except urllib.error.HTTPError as e:
        raise HTTPException(status_code=400, detail=f"Failed to fetch GitHub repo (status {e.code}).")
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Failed to fetch GitHub repo: {e}")

    tmpdir = tempfile.mkdtemp(prefix="coderipple_gh_")
    with zipfile.ZipFile(io.BytesIO(zip_bytes)) as zf:
        zf.extractall(tmpdir)

    proj_name = f"{owner}/{repo}"
    STATE["projectName"] = proj_name
    STATE["projectDir"] = tmpdir
    STATE["files"] = _load_files_from_dir(tmpdir)
    _refresh_graph()
    seed_defaults_for_project(db, proj_name)
    return {
        "projectName": STATE["projectName"],
        "files": STATE["files"],
        "graph": STATE["graph"],
    }


@app.get("/api/project/files")
def get_files():
    return {
        "projectName": STATE["projectName"],
        "files": STATE["files"],
        "graph": STATE["graph"],
    }


# ---------------- Analysis, Simulator & Tests ---------------- #

@app.post("/api/analyze/dependencies")
def analyze_dependencies(req: DependencyRequest):
    return compute_ripple_effect(STATE["graph"], req.targetFunction, req.targetFile)


@app.post("/api/simulate/generate")
def simulate_generate(req: SimulateRequest):
    original = STATE["files"].get(req.filePath)
    if original is None:
        raise HTTPException(status_code=404, detail=f"File not found: {req.filePath}")
    return generate_proposed_code(
        file_path=req.filePath,
        original_code=original,
        selected_code=req.selectedCode,
        target_function=req.targetFunction,
        instruction=req.instruction,
    )


@app.post("/api/analyze/impact")
def analyze_impact(req: ImpactRequest, db: Session = Depends(get_db)):
    ripple = compute_ripple_effect(STATE["graph"], req.targetFunction, req.filePath)
    patterns = _get_critical_patterns_list(db, STATE["projectName"])
    warnings = compute_live_editor_warnings(
        STATE["files"], STATE["graph"], req.filePath, req.targetFunction, patterns
    )
    inc_count = (
        db.query(TeamIncident)
        .filter_by(project_name=STATE["projectName"], file_path=req.filePath)
        .count()
    )
    return analyze_impact_and_risk(
        target_function=req.targetFunction,
        target_file=req.filePath,
        ripple_data=ripple,
        instruction=req.instruction,
        is_critical=warnings["isCritical"],
        incident_count=inc_count,
    )


@app.post("/api/analyze/api-compatibility")
def api_compatibility(req: ApiCompatRequest):
    original = STATE["files"].get(req.filePath)
    if original is None:
        raise HTTPException(status_code=404, detail=f"File not found: {req.filePath}")
    return check_api_compatibility(
        files=STATE["files"],
        original_code=original,
        proposed_code=req.proposedCode,
        target_file=req.filePath,
        graph=STATE["graph"],
    )


@app.post("/api/tests/generate")
def tests_generate(req: DependencyRequest):
    return {"tests": generate_test_checklist(req.targetFunction, STATE["files"])}


@app.post("/api/tests/run")
def tests_run(req: RunTestsRequest):
    return run_cpp_tests_isolated(
        files=STATE["files"],
        proposed_overrides=req.proposedOverrides,
        selected_tests=req.selectedTests,
    )


@app.post("/api/analyze/bugs")
def analyze_bugs(req: BugAnalysisRequest):
    return analyze_failed_tests(
        test_results=req.testResults,
        proposed_code=req.proposedCode,
        target_file=req.targetFile,
    )


# ---------------- Live Warning in Editor ---------------- #

@app.get("/api/editor/warnings")
def get_editor_warnings(
    filePath: str,
    targetFunction: str = "",
    db: Session = Depends(get_db),
):
    patterns = _get_critical_patterns_list(db, STATE["projectName"])
    return compute_live_editor_warnings(
        files=STATE["files"],
        graph=STATE["graph"],
        file_path=filePath,
        target_function=targetFunction,
        critical_patterns=patterns,
    )


# ---------------- Why-Notes (Knowledge That Stays) ---------------- #

@app.get("/api/why-notes")
def list_why_notes(
    filePath: str = "",
    functionName: str = "",
    db: Session = Depends(get_db),
):
    q = db.query(WhyNote).filter_by(project_name=STATE["projectName"])
    if filePath:
        q = q.filter(WhyNote.file_path == filePath)
    if functionName:
        q = q.filter((WhyNote.function_name == functionName) | (WhyNote.function_name == ""))
    rows = q.order_by(WhyNote.is_pinned.desc(), WhyNote.created_at.desc()).all()
    return {"notes": [_serialize_why_note(r) for r in rows]}


@app.post("/api/why-notes")
def create_why_note(req: WhyNoteCreateRequest, db: Session = Depends(get_db)):
    if not req.note.strip():
        raise HTTPException(status_code=400, detail="Why-Note text cannot be empty.")
    row = WhyNote(
        project_name=STATE["projectName"],
        file_path=req.filePath,
        function_name=req.functionName,
        author=req.author or "Developer",
        role=req.role or "developer",
        note=req.note.strip(),
        is_pinned=req.isPinned,
        verified_by_admin=(req.role == "admin"),
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    return _serialize_why_note(row)


@app.patch("/api/why-notes/{note_id}/verify")
def verify_why_note(
    note_id: int,
    _: bool = Depends(_require_admin),
    db: Session = Depends(get_db),
):
    row = db.query(WhyNote).filter_by(id=note_id).first()
    if not row:
        raise HTTPException(status_code=404, detail="Why-Note not found.")
    row.verified_by_admin = not row.verified_by_admin
    row.is_pinned = True
    db.commit()
    db.refresh(row)
    return _serialize_why_note(row)


@app.delete("/api/why-notes/{note_id}")
def delete_why_note(
    note_id: int,
    _: bool = Depends(_require_admin),
    db: Session = Depends(get_db),
):
    row = db.query(WhyNote).filter_by(id=note_id).first()
    if not row:
        raise HTTPException(status_code=404, detail="Why-Note not found.")
    db.delete(row)
    db.commit()
    return {"deleted": note_id}


# ---------------- Team Incident Memory ---------------- #

@app.get("/api/incidents")
def list_incidents(
    filePath: str = "",
    functionName: str = "",
    db: Session = Depends(get_db),
):
    q = db.query(TeamIncident).filter_by(project_name=STATE["projectName"])
    if filePath:
        q = q.filter(TeamIncident.file_path == filePath)
    if functionName:
        q = q.filter((TeamIncident.function_name == functionName) | (TeamIncident.function_name == ""))
    rows = q.order_by(TeamIncident.occurred_at.desc()).all()
    warning_banner = ""
    if rows:
        target_label = f"{functionName}()" if functionName else filePath
        warning_banner = f"This {'function' if functionName else 'file'} ({target_label}) caused {len(rows)} incident(s) in team history."
    return {
        "count": len(rows),
        "warningBanner": warning_banner,
        "incidents": [_serialize_incident(r) for r in rows],
    }


@app.post("/api/incidents")
def create_incident(req: IncidentCreateRequest, db: Session = Depends(get_db)):
    if not req.summary.strip():
        raise HTTPException(status_code=400, detail="Incident summary cannot be empty.")
    row = TeamIncident(
        project_name=STATE["projectName"],
        file_path=req.filePath,
        function_name=req.functionName,
        commit_hash=req.commitHash or "manual",
        commit_type=req.commitType or "fix:",
        author=req.author or "Team",
        summary=req.summary.strip(),
        root_cause=req.rootCause.strip(),
        source="manual",
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    return _serialize_incident(row)


@app.delete("/api/incidents/{incident_id}")
def delete_incident(
    incident_id: int,
    _: bool = Depends(_require_admin),
    db: Session = Depends(get_db),
):
    row = db.query(TeamIncident).filter_by(id=incident_id).first()
    if not row:
        raise HTTPException(status_code=404, detail="Incident not found.")
    db.delete(row)
    db.commit()
    return {"deleted": incident_id}


# ---------------- Heads-Up Alerts to Affected Owners ---------------- #

@app.get("/api/alerts")
def list_alerts(targetFile: str = "", db: Session = Depends(get_db)):
    q = db.query(HeadsUpAlert).filter_by(project_name=STATE["projectName"])
    if targetFile:
        q = q.filter(HeadsUpAlert.target_file == targetFile)
    rows = q.order_by(HeadsUpAlert.created_at.desc()).all()
    return {"alerts": [_serialize_alert(r) for r in rows]}


@app.post("/api/alerts/send")
def send_heads_up_alerts(req: SendAlertsRequest, db: Session = Depends(get_db)):
    ripple = compute_ripple_effect(STATE["graph"], req.targetFunction, req.targetFile)
    affected_ids = ripple.get("directAffected", []) + ripple.get("indirectAffected", [])
    affected_files = sorted(
        list({fid.split("::")[0] for fid in affected_ids if "::" in fid and fid.split("::")[0] != req.targetFile})
    )
    # Exclude test_ files from external owner notifications, keep production modules
    prod_affected = [f for f in affected_files if not os.path.basename(f).startswith("test_")]
    if not prod_affected:
        prod_affected = [req.targetFile]

    owners = resolve_owners_for_files(db, STATE["projectName"], prod_affected)

    # Clear previous alerts for the same (project, target_file, target_function) to start fresh round
    db.query(HeadsUpAlert).filter_by(
        project_name=STATE["projectName"],
        target_file=req.targetFile,
        target_function=req.targetFunction,
    ).delete()

    created: List[HeadsUpAlert] = []
    for o in owners:
        channel = req.channelOverride or o["channel"]
        msg = (
            f"[CodeRipple Heads-Up via {channel} -> {o['destination']}] "
            f"Proposed change to `{req.targetFunction or req.targetFile}` in `{req.targetFile}` "
            f"affects your module `{o['affectedFile']}`. "
            f"Intent: {req.description or 'Pending code modification'}. Please reply 'OK' or 'Wait, this breaks us'."
        )
        alert = HeadsUpAlert(
            project_name=STATE["projectName"],
            target_file=req.targetFile,
            target_function=req.targetFunction,
            affected_file=o["affectedFile"],
            owner_name=o["ownerName"],
            owner_email=o["ownerEmail"],
            team_name=o["teamName"],
            channel=channel,
            message=msg,
            status="Pending",
        )
        db.add(alert)
        created.append(alert)

    db.commit()
    for a in created:
        db.refresh(a)

    return {
        "sentCount": len(created),
        "alerts": [_serialize_alert(a) for a in created],
    }


@app.post("/api/alerts/{alert_id}/respond")
def respond_to_alert(alert_id: int, req: RespondAlertRequest, db: Session = Depends(get_db)):
    alert = db.query(HeadsUpAlert).filter_by(id=alert_id).first()
    if not alert:
        raise HTTPException(status_code=404, detail="Heads-Up Alert not found.")
    if req.status not in {"OK", "Wait, this breaks us"}:
        raise HTTPException(status_code=400, detail="Status must be 'OK' or 'Wait, this breaks us'.")
    alert.status = req.status
    alert.response_note = req.responseNote.strip()
    alert.responded_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(alert)
    return _serialize_alert(alert)


# ---------------- Merge Rules Evaluation (GitHub Check Gate) ---------------- #

def _evaluate_merge_gate(
    db: Session,
    project_name: str,
    target_file: str,
    target_function: str,
    proposed_code: Optional[str],
    test_summary: Optional[Dict[str, Any]],
    reviewer_approved: bool,
    risk_score: Optional[int],
) -> Dict[str, Any]:
    rules = db.query(MergeRule).filter_by(project_name=project_name, enabled=True).all()
    patterns = _get_critical_patterns_list(db, project_name)
    warnings = compute_live_editor_warnings(
        STATE["files"], STATE["graph"], target_file, target_function, patterns
    )
    ripple = compute_ripple_effect(STATE["graph"], target_function, target_file)
    affected_prod = sorted(
        list({
            fid.split("::")[0]
            for fid in (ripple.get("directAffected", []) + ripple.get("indirectAffected", []))
            if "::" in fid and not os.path.basename(fid.split("::")[0]).startswith("test_")
            and fid.split("::")[0] != target_file
        })
    )

    alerts = (
        db.query(HeadsUpAlert)
        .filter_by(project_name=project_name, target_file=target_file)
        .all()
    )

    api_compat = None
    if proposed_code is not None and target_file in STATE["files"]:
        api_compat = check_api_compatibility(
            STATE["files"], STATE["files"][target_file], proposed_code, target_file, STATE["graph"]
        )

    evaluations: List[Dict[str, Any]] = []
    all_passed = True

    for rule in rules:
        passed = True
        reason = "Passed"

        if rule.rule_type == "critical_tests_and_approval":
            if warnings["isCritical"]:
                has_tests = bool(test_summary) and test_summary.get("total", 0) > 0
                zero_fail = bool(test_summary) and test_summary.get("failed", 0) == 0 and test_summary.get("passed", 0) > 0
                if not has_tests:
                    passed = False
                    reason = f"Critical file `{target_file}` requires running sandbox tests first."
                elif not zero_fail:
                    passed = False
                    reason = f"Critical file `{target_file}` has {test_summary.get('failed', 0)} failing test(s)."
                elif not reviewer_approved:
                    passed = False
                    reason = "Critical file requires 1 reviewer approval checkbox."
                else:
                    reason = "Critical file has passing tests & 1 approval."
            else:
                reason = "File is not critical; check satisfied."

        elif rule.rule_type == "owners_must_ok":
            if not alerts and affected_prod:
                passed = False
                reason = f"Send Heads-Up Alerts to affected owners ({', '.join(affected_prod)}) and wait for 'OK'."
            elif any(a.status == "Wait, this breaks us" for a in alerts):
                blockers = [a.owner_name for a in alerts if a.status == "Wait, this breaks us"]
                passed = False
                reason = f"Blocked by owner(s): {', '.join(blockers)} replied 'Wait, this breaks us'."
            elif any(a.status == "Pending" for a in alerts):
                pending = [a.owner_name for a in alerts if a.status == "Pending"]
                passed = False
                reason = f"Waiting for owner response from: {', '.join(pending)}."
            elif alerts:
                reason = f"All {len(alerts)} notified owner(s) replied OK."
            else:
                reason = "No external affected owners required."

        elif rule.rule_type == "no_failing_tests":
            if not test_summary or test_summary.get("total", 0) == 0:
                passed = False
                reason = "Run sandbox tests before merging."
            elif test_summary.get("failed", 0) > 0:
                passed = False
                reason = f"{test_summary.get('failed')} test(s) failed in sandbox."
            else:
                reason = f"All {test_summary.get('passed', 0)} executed test(s) passed."

        elif rule.rule_type == "api_compatibility":
            if api_compat and api_compat.get("status") == "Breaking":
                passed = False
                reason = f"{api_compat.get('breakingCount', 1)} breaking API change(s) detected."
            else:
                reason = "No breaking API signature/endpoint changes."

        elif rule.rule_type == "max_risk_score":
            score_val = risk_score if risk_score is not None else 50
            if score_val > rule.threshold_value:
                passed = False
                reason = f"Risk score {score_val} exceeds threshold {rule.threshold_value}."
            else:
                reason = f"Risk score {score_val} <= {rule.threshold_value}."

        if not passed:
            all_passed = False

        evaluations.append({
            "ruleId": rule.id,
            "name": rule.name,
            "ruleType": rule.rule_type,
            "passed": passed,
            "reason": reason,
        })

    return {
        "canMerge": all_passed,
        "githubCheckStatus": "success" if all_passed else "failure",
        "githubCheckLabel": "CodeRipple Gate: Passing — Ready to Merge" if all_passed else "CodeRipple Gate: Merge Blocked",
        "isCriticalFile": warnings["isCritical"],
        "rules": evaluations,
        "apiCompatibility": api_compat,
    }


@app.post("/api/merge-check/evaluate")
def evaluate_merge_check(req: MergeEvaluateRequest, db: Session = Depends(get_db)):
    return _evaluate_merge_gate(
        db=db,
        project_name=STATE["projectName"],
        target_file=req.targetFile,
        target_function=req.targetFunction,
        proposed_code=req.proposedCode,
        test_summary=req.testSummary,
        reviewer_approved=req.reviewerApproved,
        risk_score=req.riskScore,
    )


# ---------------- Apply Change + Immutable Change Record + Auto Notes ---------------- #

@app.post("/api/project/apply-change")
def apply_change(req: ApplyChangeRequest, db: Session = Depends(get_db)):
    if req.filePath not in STATE["files"]:
        raise HTTPException(status_code=404, detail="File not found in active project.")

    risk_score = (req.impact or {}).get("riskScore", 35)
    gate = _evaluate_merge_gate(
        db=db,
        project_name=STATE["projectName"],
        target_file=req.filePath,
        target_function=req.targetFunction,
        proposed_code=req.newContent,
        test_summary=req.testSummary,
        reviewer_approved=req.reviewerApproved,
        risk_score=risk_score,
    )
    if not gate["canMerge"]:
        failing = [r["reason"] for r in gate["rules"] if not r["passed"]]
        raise HTTPException(
            status_code=409,
            detail={
                "message": "Merge blocked by CodeRipple Merge Rules / GitHub Check.",
                "blockingReasons": failing,
                "gate": gate,
            },
        )

    # Apply file change on disk & memory
    STATE["files"][req.filePath] = req.newContent
    full_path = os.path.join(STATE["projectDir"], os.path.normpath(req.filePath))
    os.makedirs(os.path.dirname(full_path), exist_ok=True)
    with open(full_path, "w", encoding="utf-8") as f:
        f.write(req.newContent)
    _refresh_graph()

    # Collect owners notified
    alerts = (
        db.query(HeadsUpAlert)
        .filter_by(project_name=STATE["projectName"], target_file=req.filePath)
        .all()
    )
    owners_snapshot = [
        {
            "ownerName": a.owner_name,
            "affectedFile": a.affected_file,
            "channel": a.channel,
            "status": a.status,
        }
        for a in alerts
    ]

    ts = req.testSummary or {"total": 0, "passed": 0, "failed": 0, "skipped": 0}
    risk_level = (req.impact or {}).get("riskLevel", "Medium" if gate["isCriticalFile"] else "Low")
    compat_status = (gate.get("apiCompatibility") or {}).get("status", "Compatible")
    created_at = datetime.now(timezone.utc)
    record_uid = f"CR-{created_at.strftime('%Y%m%d')}-{uuid.uuid4().hex[:6].upper()}"

    hash_payload = {
        "record_uid": record_uid,
        "project_name": STATE["projectName"],
        "target_file": req.filePath,
        "target_function": req.targetFunction,
        "description": req.description or f"Updated {req.targetFunction or req.filePath}",
        "risk_score": risk_score,
        "risk_level": risk_level,
        "tests_total": ts.get("total", 0),
        "tests_passed": ts.get("passed", 0),
        "tests_failed": ts.get("failed", 0),
        "approver": req.approver,
        "created_at": created_at.isoformat(),
    }

    rec = ChangeRecord(
        record_uid=record_uid,
        project_name=STATE["projectName"],
        target_file=req.filePath,
        target_function=req.targetFunction,
        description=hash_payload["description"],
        risk_score=risk_score,
        risk_level=risk_level,
        tests_total=ts.get("total", 0),
        tests_passed=ts.get("passed", 0),
        tests_failed=ts.get("failed", 0),
        tests_skipped=ts.get("skipped", 0),
        tests_detail_json=json.dumps(req.testResults or []),
        owners_notified_json=json.dumps(owners_snapshot),
        api_compat_status=compat_status,
        approver=req.approver or "Developer",
        approver_role=req.approverRole or "Developer",
        approval_status="Approved & Applied",
        integrity_hash=compute_record_hash(hash_payload),
        created_at=created_at,
    )
    db.add(rec)
    db.commit()
    db.refresh(rec)

    # Auto-generate draft Auto Change Notes
    affected_files = (req.impact or {}).get("affectedFiles", [])
    notes_data = generate_auto_change_notes(
        project_name=STATE["projectName"],
        target_file=req.filePath,
        target_function=req.targetFunction,
        description=hash_payload["description"],
        affected_files=affected_files,
        risk_level=risk_level,
        risk_score=risk_score,
        test_summary=ts,
        owners_status=owners_snapshot,
        api_compat=gate.get("apiCompatibility"),
        is_critical=gate["isCriticalFile"],
    )
    draft_note = AutoChangeNote(
        project_name=STATE["projectName"],
        change_record_id=rec.id,
        target_file=req.filePath,
        target_function=req.targetFunction,
        pr_description=notes_data["prDescription"],
        release_note=notes_data["releaseNote"],
        qa_checklist_json=json.dumps(notes_data["qaChecklist"]),
        status="Draft",
    )
    db.add(draft_note)
    db.commit()
    db.refresh(draft_note)

    return {
        "status": "applied",
        "filePath": req.filePath,
        "graph": STATE["graph"],
        "changeRecord": _serialize_change_record(rec),
        "autoChangeNote": _serialize_change_note(draft_note),
    }


# ---------------- Change Records (Immutable Audit Trail) ---------------- #

@app.get("/api/audit-records")
def list_audit_records(allProjects: bool = False, db: Session = Depends(get_db)):
    q = db.query(ChangeRecord)
    if not allProjects:
        q = q.filter_by(project_name=STATE["projectName"])
    rows = q.order_by(ChangeRecord.created_at.desc()).all()
    return {"records": [_serialize_change_record(r) for r in rows]}


@app.get("/api/audit-records/export")
def export_audit_records(
    format: str = Query(default="json", pattern="^(json|csv|md)$"),
    allProjects: bool = False,
    db: Session = Depends(get_db),
):
    q = db.query(ChangeRecord)
    if not allProjects:
        q = q.filter_by(project_name=STATE["projectName"])
    rows = q.order_by(ChangeRecord.created_at.desc()).all()
    serialized = [_serialize_change_record(r) for r in rows]

    if format == "json":
        return PlainTextResponse(
            content=json.dumps(serialized, indent=2),
            media_type="application/json",
            headers={"Content-Disposition": "attachment; filename=coderipple-audit-trail.json"},
        )
    elif format == "csv":
        buf = io.StringIO()
        writer = csv.writer(buf)
        writer.writerow([
            "RecordUID", "Project", "File", "Function", "Description",
            "RiskLevel", "RiskScore", "TestsPassed", "TestsTotal",
            "APICompat", "Approver", "Role", "Status", "IntegrityHash", "Timestamp",
        ])
        for r in serialized:
            writer.writerow([
                r["recordUid"], r["projectName"], r["targetFile"], r["targetFunction"],
                r["description"], r["riskLevel"], r["riskScore"], r["testsPassed"],
                r["testsTotal"], r["apiCompatStatus"], r["approver"], r["approverRole"],
                r["approvalStatus"], r["integrityHash"], r["createdAt"],
            ])
        return PlainTextResponse(
            content=buf.getvalue(),
            media_type="text/csv",
            headers={"Content-Disposition": "attachment; filename=coderipple-audit-trail.csv"},
        )
    else:
        lines = ["# CodeRipple Immutable Change Audit Trail", ""]
        for r in serialized:
            lines.extend([
                f"## {r['recordUid']} — `{r['targetFile']}::{r['targetFunction'] or '*'}`",
                f"- **Project:** {r['projectName']}",
                f"- **Description:** {r['description']}",
                f"- **Risk:** {r['riskLevel']} ({r['riskScore']}/100)",
                f"- **Tests Run:** {r['testsPassed']}/{r['testsTotal']} passed ({r['testsFailed']} failed)",
                f"- **API Compatibility:** {r['apiCompatStatus']}",
                f"- **Approver:** {r['approver']} ({r['approverRole']})",
                f"- **Timestamp:** {r['createdAt']}",
                f"- **SHA-256 Integrity Hash:** `{r['integrityHash']}`",
                "",
            ])
        return PlainTextResponse(
            content="\n".join(lines),
            media_type="text/markdown",
            headers={"Content-Disposition": "attachment; filename=coderipple-audit-trail.md"},
        )


# ---------------- Auto Change Notes (PR / Release / QA Checklist) ---------------- #

@app.get("/api/change-notes")
def list_change_notes(db: Session = Depends(get_db)):
    rows = (
        db.query(AutoChangeNote)
        .filter_by(project_name=STATE["projectName"])
        .order_by(AutoChangeNote.created_at.desc())
        .all()
    )
    return {"notes": [_serialize_change_note(r) for r in rows]}


@app.post("/api/change-notes/generate")
def create_auto_change_note(req: GenerateChangeNoteRequest, db: Session = Depends(get_db)):
    patterns = _get_critical_patterns_list(db, STATE["projectName"])
    warnings = compute_live_editor_warnings(
        STATE["files"], STATE["graph"], req.targetFile, req.targetFunction, patterns
    )
    alerts = (
        db.query(HeadsUpAlert)
        .filter_by(project_name=STATE["projectName"], target_file=req.targetFile)
        .all()
    )
    owners_snapshot = [
        {"ownerName": a.owner_name, "affectedFile": a.affected_file, "status": a.status}
        for a in alerts
    ]
    generated = generate_auto_change_notes(
        project_name=STATE["projectName"],
        target_file=req.targetFile,
        target_function=req.targetFunction,
        description=req.description,
        affected_files=(req.impact or {}).get("affectedFiles", []),
        risk_level=(req.impact or {}).get("riskLevel", "Medium" if warnings["isCritical"] else "Low"),
        risk_score=(req.impact or {}).get("riskScore", 40),
        test_summary=req.testSummary,
        owners_status=owners_snapshot,
        api_compat=req.apiCompat,
        is_critical=warnings["isCritical"],
    )
    note = AutoChangeNote(
        project_name=STATE["projectName"],
        change_record_id=req.changeRecordId,
        target_file=req.targetFile,
        target_function=req.targetFunction,
        pr_description=generated["prDescription"],
        release_note=generated["releaseNote"],
        qa_checklist_json=json.dumps(generated["qaChecklist"]),
        status="Draft",
    )
    db.add(note)
    db.commit()
    db.refresh(note)
    return _serialize_change_note(note)


@app.post("/api/change-notes/{note_id}/publish")
def publish_change_note(note_id: int, req: PublishChangeNoteRequest, db: Session = Depends(get_db)):
    note = db.query(AutoChangeNote).filter_by(id=note_id).first()
    if not note:
        raise HTTPException(status_code=404, detail="Auto Change Note not found.")
    note.pr_description = req.prDescription
    note.release_note = req.releaseNote
    note.qa_checklist_json = json.dumps(req.qaChecklist)
    note.status = "Published"
    note.published_by = req.publishedBy or "Developer"
    note.published_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(note)
    return _serialize_change_note(note)


# ---------------- Admin Endpoints (Only Where Admin Is Required) ---------------- #

@app.post("/api/admin/login")
def admin_login(req: AdminLoginRequest):
    if req.passcode != ADMIN_PASSCODE:
        raise HTTPException(status_code=401, detail="Invalid Admin passcode.")
    return {"authenticated": True, "role": "admin"}


@app.get("/api/admin/overview")
def admin_overview(_: bool = Depends(_require_admin), db: Session = Depends(get_db)):
    proj = STATE["projectName"]
    return {
        "projectName": proj,
        "mergeRulesCount": db.query(MergeRule).filter_by(project_name=proj).count(),
        "enabledRulesCount": db.query(MergeRule).filter_by(project_name=proj, enabled=True).count(),
        "criticalPatternsCount": db.query(CriticalFilePattern).filter_by(project_name=proj, enabled=True).count(),
        "ownersCount": db.query(FileOwner).filter_by(project_name=proj).count(),
        "auditRecordsCount": db.query(ChangeRecord).count(),
        "whyNotesCount": db.query(WhyNote).filter_by(project_name=proj).count(),
        "incidentsCount": db.query(TeamIncident).filter_by(project_name=proj).count(),
    }


@app.get("/api/admin/merge-rules")
def get_merge_rules(db: Session = Depends(get_db)):
    rows = db.query(MergeRule).filter_by(project_name=STATE["projectName"]).all()
    return {"rules": [_serialize_rule(r) for r in rows]}


@app.post("/api/admin/merge-rules")
def create_merge_rule(
    req: MergeRuleCreateRequest,
    _: bool = Depends(_require_admin),
    db: Session = Depends(get_db),
):
    row = MergeRule(
        project_name=STATE["projectName"],
        name=req.name.strip(),
        description=req.description.strip(),
        rule_type=req.ruleType,
        threshold_value=req.thresholdValue,
        enabled=req.enabled,
        created_by="Admin",
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    return _serialize_rule(row)


@app.put("/api/admin/merge-rules/{rule_id}")
def update_merge_rule(
    rule_id: int,
    req: MergeRuleUpdateRequest,
    _: bool = Depends(_require_admin),
    db: Session = Depends(get_db),
):
    row = db.query(MergeRule).filter_by(id=rule_id).first()
    if not row:
        raise HTTPException(status_code=404, detail="Merge rule not found.")
    if req.name is not None:
        row.name = req.name
    if req.description is not None:
        row.description = req.description
    if req.thresholdValue is not None:
        row.threshold_value = req.thresholdValue
    if req.enabled is not None:
        row.enabled = req.enabled
    db.commit()
    db.refresh(row)
    return _serialize_rule(row)


@app.delete("/api/admin/merge-rules/{rule_id}")
def delete_merge_rule(
    rule_id: int,
    _: bool = Depends(_require_admin),
    db: Session = Depends(get_db),
):
    row = db.query(MergeRule).filter_by(id=rule_id).first()
    if not row:
        raise HTTPException(status_code=404, detail="Merge rule not found.")
    db.delete(row)
    db.commit()
    return {"deleted": rule_id}


@app.get("/api/admin/critical-patterns")
def get_critical_patterns(db: Session = Depends(get_db)):
    return {"patterns": _get_critical_patterns_list(db, STATE["projectName"])}


@app.post("/api/admin/critical-patterns")
def create_critical_pattern(
    req: CriticalPatternCreateRequest,
    _: bool = Depends(_require_admin),
    db: Session = Depends(get_db),
):
    row = CriticalFilePattern(
        project_name=STATE["projectName"],
        pattern=req.pattern.strip().lower(),
        category=req.category.strip() or "security",
        reason=req.reason.strip() or "Critical file pattern configured by Admin.",
        enabled=req.enabled,
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    return {
        "id": row.id,
        "pattern": row.pattern,
        "category": row.category,
        "reason": row.reason,
        "enabled": row.enabled,
    }


@app.delete("/api/admin/critical-patterns/{pattern_id}")
def delete_critical_pattern(
    pattern_id: int,
    _: bool = Depends(_require_admin),
    db: Session = Depends(get_db),
):
    row = db.query(CriticalFilePattern).filter_by(id=pattern_id).first()
    if not row:
        raise HTTPException(status_code=404, detail="Critical pattern not found.")
    db.delete(row)
    db.commit()
    return {"deleted": pattern_id}


@app.get("/api/admin/owners")
def get_owners(db: Session = Depends(get_db)):
    rows = db.query(FileOwner).filter_by(project_name=STATE["projectName"]).all()
    return {
        "owners": [
            {
                "id": o.id,
                "filePattern": o.file_pattern,
                "ownerName": o.owner_name,
                "ownerEmail": o.owner_email,
                "teamName": o.team_name,
                "slackHandle": o.slack_handle,
                "teamsHandle": o.teams_handle,
                "preferredChannel": o.preferred_channel,
                "source": o.source,
            }
            for o in rows
        ]
    }


@app.post("/api/admin/owners")
def create_owner(
    req: OwnerCreateRequest,
    _: bool = Depends(_require_admin),
    db: Session = Depends(get_db),
):
    row = FileOwner(
        project_name=STATE["projectName"],
        file_pattern=req.filePattern.strip(),
        owner_name=req.ownerName.strip(),
        owner_email=req.ownerEmail.strip(),
        team_name=req.teamName.strip(),
        slack_handle=req.slackHandle.strip(),
        teams_handle=req.teamsHandle.strip(),
        preferred_channel=req.preferredChannel,
        source="admin",
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    return {
        "id": row.id,
        "filePattern": row.file_pattern,
        "ownerName": row.owner_name,
        "ownerEmail": row.owner_email,
        "teamName": row.team_name,
        "slackHandle": row.slack_handle,
        "teamsHandle": row.teams_handle,
        "preferredChannel": row.preferred_channel,
        "source": row.source,
    }


@app.delete("/api/admin/owners/{owner_id}")
def delete_owner(
    owner_id: int,
    _: bool = Depends(_require_admin),
    db: Session = Depends(get_db),
):
    row = db.query(FileOwner).filter_by(id=owner_id).first()
    if not row:
        raise HTTPException(status_code=404, detail="Owner mapping not found.")
    db.delete(row)
    db.commit()
    return {"deleted": owner_id}


# ---------------- Report Endpoint ---------------- #

@app.post("/api/report/generate")
def generate_report(req: ReportRequest):
    md_lines = [
        "# CodeRipple Impact & Verification Report",
        f"**Project:** {STATE['projectName']}",
        f"**Target Function:** `{req.targetFunction or 'N/A'}`",
        f"**Approval Status:** {req.approvalStatus}",
        "",
        "## Modified Files",
        *[f"- `{f}`" for f in req.modifiedFiles],
        "",
    ]
    if req.impact:
        md_lines.extend([
            "## Impact & Risk Analysis",
            f"- **Risk Level:** {req.impact.get('riskLevel', 'Unknown')} (Score: {req.impact.get('riskScore', 'N/A')}/100)",
            f"- **Summary:** {req.impact.get('summary', '')}",
            "### Dependency Chains",
            *[f"- `{c}`" for c in req.impact.get("dependencyChains", [])],
            "",
        ])
    if req.testSummary:
        md_lines.extend([
            "## Test Execution Summary",
            f"- **Total:** {req.testSummary.get('total', 0)}",
            f"- **Passed:** {req.testSummary.get('passed', 0)}",
            f"- **Failed:** {req.testSummary.get('failed', 0)}",
            f"- **Skipped:** {req.testSummary.get('skipped', 0)}",
            f"- **Duration:** {req.testSummary.get('durationMs', 0)} ms",
            "",
        ])
    return {"markdown": "\n".join(md_lines)}


# ---------------- Production SPA Static Serving (for easy single-port deploy) ---------------- #

FRONTEND_DIST = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "frontend", "dist"))
if os.path.isdir(FRONTEND_DIST) and os.path.isfile(os.path.join(FRONTEND_DIST, "index.html")):
    assets_dir = os.path.join(FRONTEND_DIST, "assets")
    if os.path.isdir(assets_dir):
        app.mount("/assets", StaticFiles(directory=assets_dir), name="assets")

    @app.get("/{full_path:path}")
    def serve_spa(full_path: str):
        if full_path.startswith("api/"):
            raise HTTPException(status_code=404, detail="API endpoint not found.")
        candidate = os.path.join(FRONTEND_DIST, full_path)
        if full_path and os.path.isfile(candidate):
            return FileResponse(candidate)
        return FileResponse(os.path.join(FRONTEND_DIST, "index.html"))
