export type Role = "admin" | "school";
export type SchoolStatus = "pending" | "approved" | "rejected";

export interface Me {
  id: number;
  email: string;
  role: Role;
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
