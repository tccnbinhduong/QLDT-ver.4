export interface Teacher {
  id?: number;
  title: string;
  full_name: string;
  phone: string;
  bank_account: string;
  bank_name: string;
  subjects: string;
  rate_per_lesson: number;
}

export interface Subject {
  id?: number;
  code: string;
  name: string;
  department: string;
  total_lessons_day: number;
  total_lessons_night: number;
  is_general: boolean;
  teacher_id_1?: number;
  teacher_id_2?: number;
}

export interface ClassInfo {
  id?: number;
  name: string;
  department: string;
  quantity: number;
  academic_year: string;
  system: string;
  campus: string;
  shift: string;
}

export const DEPARTMENTS = [
  "Văn hóa",
  "6 môn chung",
  "Văn hóa 8 môn",
  "Kế toán Doanh nghiệp",
  "Công nghệ thông tin",
  "Điện công nghiệp",
  "Điện – điện tử"
];

export const SYSTEMS = ["4 môn", "8 môn", "TN THPT"];
export const CAMPUSES = ["1", "2"];
export const SHIFTS = ["Ban ngày", "Tối"];

export interface Schedule {
  id?: number;
  class_id: number;
  subject_id: number;
  teacher_id: number;
  room: string;
  date: string; // YYYY-MM-DD
  start_period: number;
  num_periods: number;
  practice_group?: number;
  status: 'Sẽ học' | 'Đang học' | 'Đã học' | 'Tiết bổ sung' | 'Nghỉ' | 'Thi';
  is_exam: boolean;
  combined_class_ids?: string; // JSON string of array
}

export interface ClassSubjectProgress {
  id?: number;
  class_id: number;
  subject_id: number;
  status: 'Tự động' | 'Sắp học' | 'Đang học' | 'Đã học';
  manual_start_date?: string;
  manual_end_date?: string;
  manual_exam_date?: string;
  manual_taught_periods?: number;
}

export const SCHEDULE_STATUSES = ['Sẽ học', 'Đang học', 'Đã học', 'Tiết bổ sung', 'Nghỉ'];
export const PRACTICE_GROUPS = [1, 2, 3, 4];
