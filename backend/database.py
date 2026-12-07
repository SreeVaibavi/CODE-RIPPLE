import os
import json
import hashlib
from datetime import datetime, timezone, timedelta
from typing import Dict, Any, List, Optional

from sqlalchemy import (
    create_engine,
    Column,
    Integer,
    String,
    Text,
    Boolean,
    Float,
    DateTime,
)
from sqlalchemy.orm import declarative_base, sessionmaker, Session

DB_PATH = os.path.abspath(os.path.join(os.path.dirname(__file__), "coderipple.db"))
DATABASE_URL = f"sqlite:///{DB_PATH}"

engine = create_engine(
    DATABASE_URL,
    connect_args={"check_same_thread": False},
    future=True,
)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine, future=True)
Base = declarative_base()


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class ProjectRecord(Base):
    __tablename__ = "projects"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(255), unique=True, index=True, nullable=False)
    source_type = Column(String(50), default="sample")
    project_dir = Column(Text, nullable=True)
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime, default=utcnow)
    updated_at = Column(DateTime, default=utcnow)


class FileOwner(Base):
    __tablename__ = "file_owners"

    id = Column(Integer, primary_key=True, index=True)
    project_name = Column(String(255), index=True, nullable=False)
    file_pattern = Column(String(255), nullable=False)
    owner_name = Column(String(120), nullable=False)
    owner_email = Column(String(180), nullable=False)
    team_name = Column(String(120), default="Core Engineering")
    slack_handle = Column(String(120), default="#eng-alerts")
    teams_handle = Column(String(120), default="@eng-oncall")
    preferred_channel = Column(String(30), default="Slack")  # Slack | Teams | Email
    source = Column(String(50), default="git_history")  # git_history | admin
    created_at = Column(DateTime, default=utcnow)


class HeadsUpAlert(Base):
    __tablename__ = "heads_up_alerts"

    id = Column(Integer, primary_key=True, index=True)
    project_name = Column(String(255), index=True, nullable=False)
    target_file = Column(String(255), nullable=False)
    target_function = Column(String(255), default="")
    affected_file = Column(String(255), nullable=False)
    owner_name = Column(String(120), nullable=False)
    owner_email = Column(String(180), nullable=False)
    team_name = Column(String(120), default="")
    channel = Column(String(30), default="Slack")
    message = Column(Text, nullable=False)
    status = Column(String(50), default="Pending")  # Pending | OK | Wait, this breaks us
    response_note = Column(Text, default="")
    responded_at = Column(DateTime, nullable=True)
    created_at = Column(DateTime, default=utcnow)


class WhyNote(Base):
    __tablename__ = "why_notes"

    id = Column(Integer, primary_key=True, index=True)
    project_name = Column(String(255), index=True, nullable=False)
    file_path = Column(String(255), nullable=False)
    function_name = Column(String(255), default="")
    author = Column(String(120), default="Senior Developer")
    role = Column(String(40), default="developer")
    note = Column(Text, nullable=False)
    is_pinned = Column(Boolean, default=True)
    verified_by_admin = Column(Boolean, default=False)
    created_at = Column(DateTime, default=utcnow)


class TeamIncident(Base):
    __tablename__ = "team_incidents"

    id = Column(Integer, primary_key=True, index=True)
    project_name = Column(String(255), index=True, nullable=False)
    file_path = Column(String(255), nullable=False)
    function_name = Column(String(255), default="")
    commit_hash = Column(String(40), default="local")
    commit_type = Column(String(40), default="fix:")  # fix: | revert | incident
    author = Column(String(120), default="Team")
    summary = Column(Text, nullable=False)
    root_cause = Column(Text, default="")
    occurred_at = Column(DateTime, default=utcnow)
    source = Column(String(40), default="git_history")  # git_history | manual
    created_at = Column(DateTime, default=utcnow)


class MergeRule(Base):
    __tablename__ = "merge_rules"

    id = Column(Integer, primary_key=True, index=True)
    project_name = Column(String(255), index=True, nullable=False)
    name = Column(String(200), nullable=False)
    description = Column(Text, default="")
    rule_type = Column(String(80), nullable=False)
    # Supported rule_type values:
    # - critical_tests_and_approval
    # - owners_must_ok
    # - no_failing_tests
    # - max_risk_score
    # - api_compatibility
    threshold_value = Column(Integer, default=1)
    enabled = Column(Boolean, default=True)
    created_by = Column(String(120), default="Admin")
    created_at = Column(DateTime, default=utcnow)


class CriticalFilePattern(Base):
    __tablename__ = "critical_file_patterns"

    id = Column(Integer, primary_key=True, index=True)
    project_name = Column(String(255), index=True, nullable=False)
    pattern = Column(String(120), nullable=False)
    category = Column(String(80), default="security")
    reason = Column(Text, default="Contains sensitive business or security logic.")
    enabled = Column(Boolean, default=True)
    created_at = Column(DateTime, default=utcnow)


class ChangeRecord(Base):
    """
    Immutable append-only audit trail record. Never updated or deleted once created.
    """
    __tablename__ = "change_records"

    id = Column(Integer, primary_key=True, index=True)
    record_uid = Column(String(64), unique=True, index=True, nullable=False)
    project_name = Column(String(255), index=True, nullable=False)
    target_file = Column(String(255), nullable=False)
    target_function = Column(String(255), default="")
    description = Column(Text, nullable=False)
    risk_score = Column(Integer, default=0)
    risk_level = Column(String(30), default="Low")
    tests_total = Column(Integer, default=0)
    tests_passed = Column(Integer, default=0)
    tests_failed = Column(Integer, default=0)
    tests_skipped = Column(Integer, default=0)
    tests_detail_json = Column(Text, default="[]")
    owners_notified_json = Column(Text, default="[]")
    api_compat_status = Column(String(40), default="Compatible")
    approver = Column(String(120), nullable=False)
    approver_role = Column(String(40), default="Developer")
    approval_status = Column(String(60), default="Approved & Applied")
    integrity_hash = Column(String(128), nullable=False)
    created_at = Column(DateTime, default=utcnow)


class AutoChangeNote(Base):
    __tablename__ = "auto_change_notes"

    id = Column(Integer, primary_key=True, index=True)
    project_name = Column(String(255), index=True, nullable=False)
    change_record_id = Column(Integer, nullable=True)
    target_file = Column(String(255), nullable=False)
    target_function = Column(String(255), default="")
    pr_description = Column(Text, nullable=False)
    release_note = Column(Text, nullable=False)
    qa_checklist_json = Column(Text, default="[]")
    status = Column(String(40), default="Draft")  # Draft | Published
    published_by = Column(String(120), default="")
    published_at = Column(DateTime, nullable=True)
    created_at = Column(DateTime, default=utcnow)


class UserAccount(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    full_name = Column(String(120), nullable=False)
    email = Column(String(180), unique=True, index=True, nullable=False)
    password_hash = Column(String(255), nullable=False)
    role = Column(String(40), default="developer")  # developer | admin
    team_name = Column(String(120), default="Engineering")
    created_at = Column(DateTime, default=utcnow)


def hash_password(password: str, salt: str = "") -> str:
    if not salt:
        salt = os.urandom(16).hex()
    dk = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt.encode("utf-8"), 100_000)
    return f"{salt}${dk.hex()}"


def verify_password(password: str, stored_hash: str) -> bool:
    if "$" not in stored_hash:
        return False
    salt, _ = stored_hash.split("$", 1)
    return hash_password(password, salt) == stored_hash


def compute_record_hash(payload: Dict[str, Any]) -> str:
    canonical = json.dumps(payload, sort_keys=True, default=str)
    return hashlib.sha256(canonical.encode("utf-8")).hexdigest()


def seed_defaults_for_project(db: Session, project_name: str):
    """
    Seed baseline governance rules, critical file patterns, and (for the sample project)
    realistic Git-derived owners, Why-Notes, Team Incidents, and an initial audit record.
    """
    # 1. Critical file patterns (idempotent per project)
    existing_patterns = db.query(CriticalFilePattern).filter_by(project_name=project_name).count()
    if existing_patterns == 0:
        defaults = [
            ("login", "auth", "Authentication & session entry point"),
            ("auth", "auth", "Authorization / credential verification"),
            ("payment", "payment", "Payment processing & transaction integrity"),
            ("database", "database", "Database connection & persistence layer"),
            ("pricing", "payment", "Core revenue & discount calculation logic"),
            ("checkout", "payment", "Order checkout & payment total pipeline"),
        ]
        for pat, cat, reason in defaults:
            db.add(CriticalFilePattern(
                project_name=project_name,
                pattern=pat,
                category=cat,
                reason=reason,
                enabled=True,
            ))

    # 2. Merge rules (idempotent per project)
    existing_rules = db.query(MergeRule).filter_by(project_name=project_name).count()
    if existing_rules == 0:
        rules = [
            MergeRule(
                project_name=project_name,
                name="Critical files need passing tests & 1 approval",
                description="Blocks merge if the target or affected file matches a critical pattern and tests are failing or not run, or lacks reviewer approval.",
                rule_type="critical_tests_and_approval",
                threshold_value=1,
                enabled=True,
                created_by="Admin",
            ),
            MergeRule(
                project_name=project_name,
                name="Affected owners must acknowledge Heads-Up Alert",
                description="Blocks merge until notified owners of affected files respond 'OK' (and blocks if any owner replies 'Wait, this breaks us').",
                rule_type="owners_must_ok",
                threshold_value=1,
                enabled=True,
                created_by="Admin",
            ),
            MergeRule(
                project_name=project_name,
                name="Zero failing tests required",
                description="All executed sandbox tests must pass before changes can be approved.",
                rule_type="no_failing_tests",
                threshold_value=0,
                enabled=True,
                created_by="Admin",
            ),
            MergeRule(
                project_name=project_name,
                name="API breaking changes require compatibility review",
                description="Blocks merge when public signatures or endpoints break downstream callers without compatibility handling.",
                rule_type="api_compatibility",
                threshold_value=1,
                enabled=True,
                created_by="Admin",
            ),
        ]
        db.add_all(rules)

    # 3. Sample project specific rich defaults
    if project_name == "e-commerce-cpp":
        if db.query(FileOwner).filter_by(project_name=project_name).count() == 0:
            owners = [
                FileOwner(
                    project_name=project_name,
                    file_pattern="pricing.cpp",
                    owner_name="Maya Lin",
                    owner_email="maya.lin@coderipple.dev",
                    team_name="Pricing & Billing",
                    slack_handle="#billing-alerts",
                    teams_handle="@pricing-oncall",
                    preferred_channel="Slack",
                    source="git_history",
                ),
                FileOwner(
                    project_name=project_name,
                    file_pattern="checkout.cpp",
                    owner_name="Arjun Rao",
                    owner_email="arjun.rao@coderipple.dev",
                    team_name="Checkout Platform",
                    slack_handle="#checkout-eng",
                    teams_handle="@checkout-owners",
                    preferred_channel="Teams",
                    source="git_history",
                ),
                FileOwner(
                    project_name=project_name,
                    file_pattern="order.cpp",
                    owner_name="Priya Nair",
                    owner_email="priya.nair@coderipple.dev",
                    team_name="Order Fulfillment",
                    slack_handle="#orders-team",
                    teams_handle="@orders-oncall",
                    preferred_channel="Email",
                    source="git_history",
                ),
                FileOwner(
                    project_name=project_name,
                    file_pattern="cart.cpp",
                    owner_name="Samira Khan",
                    owner_email="samira.khan@coderipple.dev",
                    team_name="Cart Experience",
                    slack_handle="#cart-dev",
                    teams_handle="@cart-owners",
                    preferred_channel="Slack",
                    source="git_history",
                ),
            ]
            db.add_all(owners)

        if db.query(WhyNote).filter_by(project_name=project_name).count() == 0:
            notes = [
                WhyNote(
                    project_name=project_name,
                    file_path="pricing.cpp",
                    function_name="calculateTotal",
                    author="Maya Lin (Staff Eng)",
                    role="admin",
                    note="Don't change tax calculation order without Finance sign-off — ERP reconciliation requires 8% tax AFTER discountRate is applied.",
                    is_pinned=True,
                    verified_by_admin=True,
                ),
                WhyNote(
                    project_name=project_name,
                    file_path="pricing.cpp",
                    function_name="applyDiscount",
                    author="Maya Lin (Staff Eng)",
                    role="developer",
                    note="Must throw std::invalid_argument outside [0.0, 1.0]; fraud-check gateway catches this exact exception type.",
                    is_pinned=True,
                    verified_by_admin=True,
                ),
                WhyNote(
                    project_name=project_name,
                    file_path="order.cpp",
                    function_name="generateOrderSummary",
                    author="Priya Nair (Tech Lead)",
                    role="admin",
                    note="Don't change this output format, the bank settlement parser requires the exact 'Total: $xx.xx' two-decimal string.",
                    is_pinned=True,
                    verified_by_admin=True,
                ),
            ]
            db.add_all(notes)

        if db.query(TeamIncident).filter_by(project_name=project_name).count() == 0:
            now = utcnow()
            incidents = [
                TeamIncident(
                    project_name=project_name,
                    file_path="pricing.cpp",
                    function_name="calculateTotal",
                    commit_hash="a4f92c1",
                    commit_type="fix:",
                    author="Maya Lin",
                    summary="fix: double-counted tax when promo discountRate was passed as 0.15",
                    root_cause="Tax was multiplied before discount subtraction, inflating customer invoices by 1.2%.",
                    occurred_at=now - timedelta(days=92),
                    source="git_history",
                ),
                TeamIncident(
                    project_name=project_name,
                    file_path="pricing.cpp",
                    function_name="calculateTotal",
                    commit_hash="8c12e0b",
                    commit_type="revert",
                    author="Arjun Rao",
                    summary="revert: rolled back rounding shortcut in calculateTotal() after ledger mismatch",
                    root_cause="Early integer truncation caused 1-cent discrepancies across batch settlement.",
                    occurred_at=now - timedelta(days=215),
                    source="git_history",
                ),
                TeamIncident(
                    project_name=project_name,
                    file_path="checkout.cpp",
                    function_name="checkout",
                    commit_hash="3d71b90",
                    commit_type="fix:",
                    author="Arjun Rao",
                    summary="fix: forward discountRate parameter from checkout() into pricing engine",
                    root_cause="Hardcoded 0.0 discount in hotfix branch dropped VIP coupon codes during Black Friday.",
                    occurred_at=now - timedelta(days=140),
                    source="git_history",
                ),
            ]
            db.add_all(incidents)

        if db.query(ChangeRecord).filter_by(project_name=project_name).count() == 0:
            created = utcnow() - timedelta(days=14)
            payload = {
                "record_uid": "CR-2026-0001",
                "project_name": project_name,
                "target_file": "cart.cpp",
                "target_function": "calculateSubtotal",
                "description": "Guard against negative item price and zero quantity in cart subtotal calculation.",
                "risk_score": 28,
                "risk_level": "Low",
                "tests_total": 6,
                "tests_passed": 6,
                "tests_failed": 0,
                "approver": "Samira Khan",
                "created_at": created.isoformat(),
            }
            db.add(ChangeRecord(
                record_uid="CR-2026-0001",
                project_name=project_name,
                target_file="cart.cpp",
                target_function="calculateSubtotal",
                description=payload["description"],
                risk_score=28,
                risk_level="Low",
                tests_total=6,
                tests_passed=6,
                tests_failed=0,
                tests_skipped=0,
                tests_detail_json=json.dumps([
                    {"name": "test_checkout_no_discount", "status": "passed"},
                    {"name": "test_generate_order_summary", "status": "passed"},
                ]),
                owners_notified_json=json.dumps([
                    {"owner": "Samira Khan", "channel": "Slack", "status": "OK"}
                ]),
                api_compat_status="Compatible",
                approver="Samira Khan",
                approver_role="Developer",
                approval_status="Approved & Applied",
                integrity_hash=compute_record_hash(payload),
                created_at=created,
            ))

    db.commit()


def seed_default_users(db: Session):
    if db.query(UserAccount).count() == 0:
        db.add_all([
            UserAccount(
                full_name="Alex Mercer",
                email="dev@coderipple.dev",
                password_hash=hash_password("dev123"),
                role="developer",
                team_name="Core Platform",
            ),
            UserAccount(
                full_name="Maya Lin",
                email="admin@coderipple.dev",
                password_hash=hash_password("admin123"),
                role="admin",
                team_name="Architecture & Governance",
            ),
        ])
        db.commit()


def init_db():
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        seed_default_users(db)
        seed_defaults_for_project(db, "e-commerce-cpp")
    finally:
        db.close()


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
