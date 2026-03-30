import type { KltnStatus, BcttStatus, ScoreRole, FileType, SystemRole, TopicType } from "@/types";

// ============================================================
// NHÃN TIẾNG VIỆT
// ============================================================

export const KLTN_STATUS_LABELS: Record<KltnStatus, string> = {
  MOI_DANG_KY: "Mới đăng ký",
  CHO_GVHD_DUYET: "Chờ GVHD xác nhận",
  GVHD_TU_CHOI: "GVHD từ chối",
  CHO_TRUONG_KHOA_DUYET: "Chờ Trưởng khoa duyệt",
  DANG_THUC_HIEN: "Đang thực hiện",
  DA_NOP_BAI: "Đã nộp bài",
  CHO_CHAM_HUONG_DAN: "Chờ chấm hướng dẫn",
  KHONG_DAT_HUONG_DAN: "Không đạt (GVHD)",
  DA_CHAM_HUONG_DAN: "Đã thông qua GVHD",
  CHO_CHAM_PHAN_BIEN: "Chờ chấm phản biện",
  KHONG_DAT_PHAN_BIEN: "Không đạt (Phản biện)",
  DA_CHAM_PHAN_BIEN: "Đã thông qua phản biện",
  CHO_HOI_DONG: "Chờ hội đồng",
  DANG_CHAM_HOI_DONG: "Đang chấm hội đồng",
  CAN_CHINH_SUA: "Cần chỉnh sửa",
  DA_NOP_BAN_CHINH_SUA: "Đã nộp bản chỉnh sửa",
  HOAN_TAT: "Hoàn tất",
};

export const BCTT_STATUS_LABELS: Record<BcttStatus, string> = {
  MOI_DANG_KY: "Mới đăng ký",
  CHO_GVHD_DUYET: "Chờ GVHD duyệt",
  CAN_CHINH_SUA: "Cần chỉnh sửa",
  DA_DUYET: "Đã duyệt",
  DANG_THUC_HIEN: "Đang thực hiện",
  DA_NOP_BAO_CAO: "Đã nộp báo cáo",
  HOAN_TAT: "Hoàn tất",
};

export const SCORE_ROLE_LABELS: Record<ScoreRole, string> = {
  SUPERVISOR: "Giảng viên hướng dẫn",
  REVIEWER: "Giảng viên phản biện",
  COMMITTEE_MEMBER: "Thành viên hội đồng",
};

export const FILE_TYPE_LABELS: Record<FileType, string> = {
  DANG_KY: "Hồ sơ đăng ký",
  BAO_CAO: "Báo cáo thực tập",
  KHOA_LUAN: "Bài khóa luận",
  TURNITIN: "Kết quả Turnitin",
  CHINH_SUA: "Bản chỉnh sửa",
  XAC_NHAN: "Giấy xác nhận",
  KHAC: "Khác",
};

export const SYSTEM_ROLE_LABELS: Record<SystemRole, string> = {
  ADMIN: "Quản trị viên",
  DEAN: "Trưởng khoa",
  STUDENT: "Sinh viên",
  LECTURER: "Giảng viên",
};

export const TOPIC_TYPE_LABELS: Record<TopicType, string> = {
  BCTT: "Báo cáo thực tập",
  KLTN: "Khóa luận tốt nghiệp",
};

// ============================================================
// MÀU BADGE THEO TRẠNG THÁI
// ============================================================

export const KLTN_STATUS_COLORS: Record<KltnStatus, string> = {
  MOI_DANG_KY: "bg-slate-100 text-slate-700",
  CHO_GVHD_DUYET: "bg-amber-100 text-amber-700",
  GVHD_TU_CHOI: "bg-red-100 text-red-700",
  CHO_TRUONG_KHOA_DUYET: "bg-amber-100 text-amber-700",
  DANG_THUC_HIEN: "bg-blue-100 text-blue-700",
  DA_NOP_BAI: "bg-indigo-100 text-indigo-700",
  CHO_CHAM_HUONG_DAN: "bg-amber-100 text-amber-700",
  KHONG_DAT_HUONG_DAN: "bg-red-100 text-red-700",
  DA_CHAM_HUONG_DAN: "bg-emerald-100 text-emerald-700",
  CHO_CHAM_PHAN_BIEN: "bg-amber-100 text-amber-700",
  KHONG_DAT_PHAN_BIEN: "bg-red-100 text-red-700",
  DA_CHAM_PHAN_BIEN: "bg-emerald-100 text-emerald-700",
  CHO_HOI_DONG: "bg-purple-100 text-purple-700",
  DANG_CHAM_HOI_DONG: "bg-purple-100 text-purple-700",
  CAN_CHINH_SUA: "bg-orange-100 text-orange-700",
  DA_NOP_BAN_CHINH_SUA: "bg-indigo-100 text-indigo-700",
  HOAN_TAT: "bg-green-100 text-green-700",
};

// ============================================================
// TÊN SHEET TABS
// ============================================================

export const SHEET_NAMES = {
  USERS: "users",
  LECTURER_QUOTAS: "lecturer_quotas",
  TOPICS: "topics",
  TOPIC_STATUS_HISTORIES: "topic_status_histories",
  FILES: "files",
  COMMITTEE_ASSIGNMENTS: "committee_assignments",
  SCORES: "scores",
  REVISIONS: "revisions",
  NOTIFICATIONS: "notifications",
  AUDIT_LOGS: "audit_logs",
  ACADEMIC_TERMS: "academic_terms",
} as const;

// ============================================================
// ĐIỂM NGƯỠNG
// ============================================================

export const PASSING_SCORE = 5; // Ngưỡng điểm đạt

// ============================================================
// TRỌNG SỐ TÍNH ĐIỂM TỔNG (tuỳ chỉnh)
// ============================================================
export const SCORE_WEIGHTS = {
  SUPERVISOR: 0.3,    // 30%
  REVIEWER: 0.3,      // 30%
  COMMITTEE: 0.4,     // 40% (trung bình các TV hội đồng)
};

export function calculateTotalScore(
  supervisorScore?: number,
  reviewerScore?: number,
  committeeScores: number[] = []
): number | null {
  if (supervisorScore === undefined || reviewerScore === undefined || committeeScores.length === 0) {
    return null;
  }
  const avgCommittee = committeeScores.reduce((a, b) => a + b, 0) / committeeScores.length;
  const total =
    supervisorScore * SCORE_WEIGHTS.SUPERVISOR +
    reviewerScore * SCORE_WEIGHTS.REVIEWER +
    avgCommittee * SCORE_WEIGHTS.COMMITTEE;
  return Math.round(total * 100) / 100;
}
