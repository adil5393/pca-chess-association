"""users (who logs in), schools (one per school user), students, password reset tokens."""
from datetime import date, datetime

from sqlalchemy import JSON, Boolean, Date, DateTime, ForeignKey, Integer, String, Text, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .database import Base

ROLE_ADMIN = "admin"        # everything, including managing staff accounts
ROLE_REVIEWER = "reviewer"  # approve/reject/edit schools, see everything
ROLE_VIEWER = "viewer"      # read-only: schools, players, export
ROLE_SCHOOL = "school"
STAFF_ROLES = (ROLE_ADMIN, ROLE_REVIEWER, ROLE_VIEWER)

# Extra permissions an admin can grant to a reviewer or viewer. Admins have all of them.
PERMISSIONS = {
    "settings": "Change portal settings (player cap per school)",
}

STATUS_PENDING = "pending"
STATUS_APPROVED = "approved"
STATUS_REJECTED = "rejected"
SCHOOL_STATUSES = (STATUS_PENDING, STATUS_APPROVED, STATUS_REJECTED)


class Timestamped:
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )


class User(Timestamped, Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(primary_key=True)
    email: Mapped[str] = mapped_column(String(200), unique=True, index=True)
    password_hash: Mapped[str] = mapped_column(String(200))
    role: Mapped[str] = mapped_column(String(20), default=ROLE_SCHOOL)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    # Comma-separated keys from PERMISSIONS, e.g. "settings".
    permissions: Mapped[str] = mapped_column(String(200), default="", server_default="")
    # Activity newer than this shows as unread in the staff notifications.
    notifications_seen_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    school: Mapped["School | None"] = relationship(back_populates="user", uselist=False)


class ActivityLog(Base):
    """One row per change made through the portal (and sign-ins), shown to staff as notifications.
    actor_email/actor_role are copied in so the entry still reads right if the user is later deleted."""

    __tablename__ = "activity_log"

    id: Mapped[int] = mapped_column(primary_key=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), index=True)
    actor_id: Mapped[int | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    actor_email: Mapped[str | None] = mapped_column(String(200), nullable=True)
    actor_role: Mapped[str | None] = mapped_column(String(20), nullable=True)
    action: Mapped[str] = mapped_column(String(50), index=True)
    summary: Mapped[str] = mapped_column(Text)
    target_type: Mapped[str | None] = mapped_column(String(30), nullable=True)
    target_id: Mapped[int | None] = mapped_column(Integer, nullable=True)
    details: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    ip: Mapped[str | None] = mapped_column(String(64), nullable=True)


class AppSetting(Base):
    """Portal settings editable from the admin screens. A missing row means: use the .env default."""

    __tablename__ = "app_settings"

    key: Mapped[str] = mapped_column(String(50), primary_key=True)
    value: Mapped[str] = mapped_column(Text)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())
    updated_by_id: Mapped[int | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"), nullable=True)

    updated_by: Mapped["User | None"] = relationship()


class PasswordResetToken(Base):
    """One-time reset link. Only a SHA-256 of the token is stored."""

    __tablename__ = "password_reset_tokens"

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    token_hash: Mapped[str] = mapped_column(String(64), unique=True)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    used_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    user: Mapped[User] = relationship()


class School(Timestamped, Base):
    __tablename__ = "schools"

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), unique=True)
    # Assigned on first approval, e.g. PCA-SCH-014. Before that the school is
    # referred to by its application ref (PCA-APP-26-089, derived from id).
    code: Mapped[str | None] = mapped_column(String(20), unique=True)
    name: Mapped[str] = mapped_column(String(200), index=True)
    board: Mapped[str | None] = mapped_column(String(40))
    affiliation_no: Mapped[str | None] = mapped_column(String(60))
    address: Mapped[str | None] = mapped_column(Text)
    block: Mapped[str | None] = mapped_column(String(100))
    district: Mapped[str] = mapped_column(String(100), default="Pratapgarh")
    principal_name: Mapped[str | None] = mapped_column(String(160))
    principal_phone: Mapped[str | None] = mapped_column(String(20))
    contact_name: Mapped[str] = mapped_column(String(160))
    contact_phone: Mapped[str] = mapped_column(String(20))
    status: Mapped[str] = mapped_column(String(20), default=STATUS_PENDING, index=True)
    rejection_reason: Mapped[str | None] = mapped_column(Text)
    reviewed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))

    user: Mapped[User] = relationship(back_populates="school")
    students: Mapped[list["Student"]] = relationship(
        back_populates="school", cascade="all, delete-orphan", order_by="Student.full_name"
    )


class Student(Timestamped, Base):
    __tablename__ = "students"

    id: Mapped[int] = mapped_column(primary_key=True)
    school_id: Mapped[int] = mapped_column(ForeignKey("schools.id", ondelete="CASCADE"), index=True)
    # Assigned after insert, e.g. PCA-26-00042.
    reg_no: Mapped[str | None] = mapped_column(String(20), unique=True, index=True)
    full_name: Mapped[str] = mapped_column(String(160))
    gender: Mapped[str] = mapped_column(String(10))
    date_of_birth: Mapped[date] = mapped_column(Date)
    student_class: Mapped[str | None] = mapped_column(String(20))
    guardian_name: Mapped[str | None] = mapped_column(String(160))
    guardian_phone: Mapped[str | None] = mapped_column(String(20))
    fide_id: Mapped[str | None] = mapped_column(String(20))
    aicf_id: Mapped[str | None] = mapped_column(String(30))
    # File name under settings.upload_dir/photos; served only to the owning school and admins.
    photo_filename: Mapped[str | None] = mapped_column(String(80))
    # When the school confirmed DOB matches records and guardian consent was obtained.
    consent_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))

    school: Mapped[School] = relationship(back_populates="students")
