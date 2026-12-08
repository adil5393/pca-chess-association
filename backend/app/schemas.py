import re
from datetime import date, datetime

from pydantic import BaseModel, ConfigDict, EmailStr, Field, computed_field, field_validator

from .categories import age_category
from .options import BOARDS, CLASSES, GENDERS, TEHSILS
_PHONE = re.compile(r"^[6-9]\d{9}$")


def _clean_phone(v: str | None) -> str | None:
    if v is None or v == "":
        return None
    digits = re.sub(r"\D", "", v)
    if len(digits) == 12 and digits.startswith("91"):
        digits = digits[2:]
    if not _PHONE.match(digits):
        raise ValueError("Enter a valid 10-digit Indian mobile number")
    return digits


# ---------- schools ----------
class SchoolFields(BaseModel):
    name: str = Field(min_length=2, max_length=200)
    board: str | None = None
    affiliation_no: str | None = Field(default=None, max_length=60)
    address: str | None = None
    block: str | None = Field(default=None, max_length=100)
    principal_name: str | None = Field(default=None, max_length=160)
    principal_phone: str | None = None
    contact_name: str = Field(min_length=2, max_length=160)
    contact_phone: str

    @field_validator("principal_phone")
    @classmethod
    def _principal_phone(cls, v: str | None) -> str | None:
        return _clean_phone(v)

    @field_validator("block")
    @classmethod
    def _block(cls, v: str | None) -> str | None:
        if v and v not in TEHSILS:
            raise ValueError(f"Tehsil must be one of {', '.join(TEHSILS)}")
        return v or None

    @field_validator("contact_phone")
    @classmethod
    def _phone(cls, v: str) -> str:
        cleaned = _clean_phone(v)
        if not cleaned:
            raise ValueError("Contact phone is required")
        return cleaned

    @field_validator("board")
    @classmethod
    def _board(cls, v: str | None) -> str | None:
        if v and v not in BOARDS:
            raise ValueError(f"Board must be one of {', '.join(BOARDS)}")
        return v or None


class SchoolRegister(SchoolFields):
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)


class SchoolOut(SchoolFields):
    model_config = ConfigDict(from_attributes=True)
    id: int
    code: str | None
    district: str
    status: str
    rejection_reason: str | None
    created_at: datetime
    reviewed_at: datetime | None

    @computed_field
    @property
    def app_ref(self) -> str:
        """Application reference shown before a school code exists, e.g. PCA-APP-26-089."""
        return f"PCA-APP-{self.created_at.year % 100:02d}-{self.id:03d}"


class SchoolAdminRow(SchoolOut):
    email: str
    student_count: int


# ---------- students ----------
class StudentFields(BaseModel):
    full_name: str = Field(min_length=2, max_length=160)
    gender: str
    date_of_birth: date
    student_class: str | None = Field(default=None, max_length=20)
    guardian_name: str | None = Field(default=None, max_length=160)
    guardian_phone: str | None = None
    fide_id: str | None = Field(default=None, max_length=20)
    aicf_id: str | None = Field(default=None, max_length=30)

    @field_validator("gender")
    @classmethod
    def _gender(cls, v: str) -> str:
        if v not in GENDERS:
            raise ValueError(f"Gender must be one of {', '.join(GENDERS)}")
        return v

    @field_validator("student_class")
    @classmethod
    def _class(cls, v: str | None) -> str | None:
        if v and v not in CLASSES:
            raise ValueError(f"Class must be one of {', '.join(CLASSES)}")
        return v or None

    @field_validator("guardian_phone")
    @classmethod
    def _phone(cls, v: str | None) -> str | None:
        return _clean_phone(v)

    @field_validator("date_of_birth")
    @classmethod
    def _dob(cls, v: date) -> date:
        today = date.today()
        if v >= today or v.year < today.year - 25:
            raise ValueError("Enter a valid date of birth")
        return v


class StudentIn(StudentFields):
    # The school confirms DOB matches its records and guardian consent was obtained.
    consent: bool = False


class StudentBulkIn(BaseModel):
    players: list[StudentFields] = Field(min_length=1, max_length=100)
    consent: bool = False


class StudentOut(StudentFields):
    model_config = ConfigDict(from_attributes=True)
    id: int
    school_id: int
    reg_no: str | None
    created_at: datetime
    consent_at: datetime | None
    photo_filename: str | None = Field(default=None, exclude=True)

    @computed_field
    @property
    def has_photo(self) -> bool:
        return bool(self.photo_filename)

    @computed_field
    @property
    def photo_v(self) -> str | None:
        """Changes whenever the photo is replaced, so browsers don't show a cached old one."""
        return self.photo_filename.rsplit("-", 1)[-1].split(".")[0] if self.photo_filename else None

    @computed_field
    @property
    def category(self) -> str | None:
        return age_category(self.date_of_birth)


class StudentAdminRow(StudentOut):
    school_name: str
    school_block: str | None


# ---------- staff accounts ----------
class StaffUserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    email: str
    role: str
    is_active: bool
    created_at: datetime
    password_set: bool = False
    permissions: list[str] = []
    is_owner: bool = False


class StaffCreateIn(BaseModel):
    email: str = Field(min_length=3, max_length=200)
    role: str
    permissions: list[str] = []
    # Set it now and share it yourself; leave empty to email a set-password link instead.
    password: str | None = Field(default=None, min_length=8, max_length=128)

    @field_validator("email")
    @classmethod
    def _email(cls, v: str) -> str:
        v = v.strip().lower()
        if not re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+", v):
            raise ValueError("Enter a valid email address")
        return v


class StaffUpdateIn(BaseModel):
    role: str | None = None
    is_active: bool | None = None
    permissions: list[str] | None = None


class StaffPasswordIn(BaseModel):
    password: str = Field(min_length=8, max_length=128)


class PortalSettingsIn(BaseModel):
    max_players_per_school: int = Field(ge=1, le=1000)


# ---------- auth ----------
class LoginIn(BaseModel):
    email: str
    password: str


class ChangePasswordIn(BaseModel):
    current_password: str
    new_password: str = Field(min_length=8, max_length=128)


class ForgotPasswordIn(BaseModel):
    email: str


class ResetPasswordIn(BaseModel):
    token: str
    new_password: str = Field(min_length=8, max_length=128)


class RejectIn(BaseModel):
    reason: str = Field(min_length=3, max_length=500)
