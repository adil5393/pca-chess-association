export type Role = "admin" | "reviewer" | "viewer" | "school";
export type StaffRole = Exclude<Role, "school">;
export const STAFF_ROLES: StaffRole[] = ["admin", "reviewer", "viewer"];

export interface StaffUser {
  id: number;
  email: string;
  role: StaffRole;
  is_active: boolean;
  created_at: string;
  password_set: boolean;
  permissions: string[];
  is_owner: boolean;
}

export interface PortalSettings {
  max_players_per_school: number;
  from_env: boolean;
  updated_at: string | null;
  updated_by: string | null;
  schools_at_or_over_cap: number;
}
export type SchoolStatus = "pending" | "approved" | "rejected";

export interface Me {
  id: number;
  email: string;
  role: Role;
  permissions: string[];
  is_owner?: boolean;
  school: { id: number; name: string; status: SchoolStatus; code: string | null } | null;
}

export interface SchoolFields {
  name: string;
  board: string | null;
  affiliation_no: string | null;
  address: string | null;
  block: string | null;
  principal_name: string | null;
  principal_phone: string | null;
  contact_name: string;
  contact_phone: string;
}

export interface School extends SchoolFields {
  id: number;
  code: string | null;
  app_ref: string;
  district: string;
  status: SchoolStatus;
  rejection_reason: string | null;
  created_at: string;
  reviewed_at: string | null;
}

export interface SchoolAdminRow extends School {
  email: string;
  student_count: number;
}

export interface StudentFields {
  full_name: string;
  gender: string;
  date_of_birth: string;
  student_class: string | null;
  guardian_name: string | null;
  guardian_phone: string | null;
  fide_id: string | null;
  aicf_id: string | null;
}

export interface Student extends StudentFields {
  id: number;
  school_id: number;
  reg_no: string | null;
  category: string | null;
  created_at: string;
  consent_at: string | null;
  has_photo: boolean;
  photo_v: string | null;
}

export interface StudentAdminRow extends Student {
  school_name: string;
  school_block: string | null;
}

export interface Meta {
  boards: string[];
  genders: string[];
  tehsils: string[];
  classes: string[];
  class_bands: string[];
  categories: string[];
  season_year: number;
  office_email: string;
  max_players: number;
}

export interface AdminStats {
  schools: Record<SchoolStatus, number>;
  fide_rated: number;
  tehsils_covered: number;
  students_total: number;
  students_by_gender: Record<string, number>;
  students_by_category: Record<string, number>;
}

export interface ActivityEntry {
  id: number;
  created_at: string;
  actor_email: string | null;
  actor_role: string | null;
  action: string;
  summary: string;
  target_type: string | null;
  target_id: number | null;
  has_details: boolean;
  unread: boolean;
  details?: Record<string, unknown>;
  ip?: string | null;
}
