import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/sheets/client";
import { PASSING_SCORE } from "@/lib/constants";
import type { SystemRole } from "@/types";
import { redirect } from "next/navigation";

// ============================================================
// LẤY SESSION HIỆN TẠI
// ============================================================

export async function getCurrentUser() {
  const session = await getServerSession(authOptions);
  if (!session?.user) return null;
  return session.user;
}

export async function requireAuth() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

// ============================================================
// KIỂM TRA QUYỀN HỆ THỐNG (system-level)
// ============================================================

export async function requireRole(allowedRoles: SystemRole[]) {
  const user = await requireAuth();
  if (!allowedRoles.includes(user.system_role)) {
    redirect("/unauthorized");
  }
  return user;
}

export async function requireAdmin() {
  return requireRole(["ADMIN"]);
}

export async function requireDean() {
  return requireRole(["DEAN", "ADMIN"]);
}

export async function requireLecturer() {
  return requireRole(["LECTURER", "DEAN", "ADMIN"]);
}

// ============================================================
// KIỂM TRA QUYỀN NGHIỆP VỤ (context-based, per-topic)
// Đây là phần quan trọng nhất — phân quyền theo đề tài cụ thể
// ============================================================

/**
 * Kiểm tra user có phải là GVHD của đề tài này không.
 */
export async function isTopicSupervisor(topicId: string, userId: string): Promise<boolean> {
  const topic = await db.topics.findById(topicId);
  return topic?.supervisor_id === userId;
}

/**
 * Kiểm tra user có phải là GVPB của đề tài này không.
 * QUAN TRỌNG: Cũng phải kiểm tra điểm GVHD > ngưỡng.
 */
export async function isTopicReviewer(topicId: string, userId: string): Promise<boolean> {
  const topic = await db.topics.findById(topicId);
  if (topic?.reviewer_id !== userId) return false;

  // GVPB chỉ được xem khi GVHD đã chấm > ngưỡng
  const scores = await db.scores.filter({ topic_id: topicId, score_role: "SUPERVISOR" });
  if (scores.length === 0) return false;

  const supervisorScore = Number(scores[0].score_value);
  return supervisorScore > PASSING_SCORE;
}

/**
 * Kiểm tra user có phải là thành viên hội đồng của đề tài này không.
 * QUAN TRỌNG: Cả GVHD và GVPB phải đã chấm > ngưỡng.
 */
export async function isTopicCouncilMember(topicId: string, userId: string): Promise<boolean> {
  const committee = await db.committees.findByTopic(topicId);
  if (!committee) return false;

  const isInCommittee = [
    committee.member_1_id,
    committee.member_2_id,
    committee.chair_id,
  ].includes(userId);

  if (!isInCommittee) return false;

  // Phải đã qua cả GVHD và GVPB
  return await bothScoresPassed(topicId);
}

/**
 * Kiểm tra user có phải là thư ký hội đồng của đề tài này không.
 */
export async function isTopicSecretary(topicId: string, userId: string): Promise<boolean> {
  const committee = await db.committees.findByTopic(topicId);
  return committee?.secretary_id === userId;
}

/**
 * Kiểm tra user có phải là sinh viên của đề tài này không.
 */
export async function isTopicStudent(topicId: string, userId: string): Promise<boolean> {
  const topic = await db.topics.findById(topicId);
  return topic?.student_id === userId;
}

// ============================================================
// HELPERS
// ============================================================

async function bothScoresPassed(topicId: string): Promise<boolean> {
  const scores = await db.scores.filter({ topic_id: topicId });

  const supervisorScore = scores.find((s) => s.score_role === "SUPERVISOR");
  const reviewerScore = scores.find((s) => s.score_role === "REVIEWER");

  return (
    supervisorScore !== undefined &&
    reviewerScore !== undefined &&
    Number(supervisorScore.score_value) > PASSING_SCORE &&
    Number(reviewerScore.score_value) > PASSING_SCORE
  );
}

// ============================================================
// SERVER ACTION GUARDS
// Dùng trong server actions để kiểm tra quyền trước khi xử lý
// ============================================================

export async function guardSupervisorAction(topicId: string) {
  const user = await requireAuth();
  if (user.system_role !== "LECTURER" && user.system_role !== "DEAN") {
    throw new Error("Không có quyền thực hiện thao tác này");
  }
  const ok = await isTopicSupervisor(topicId, user.id);
  if (!ok) throw new Error("Bạn không phải giảng viên hướng dẫn của đề tài này");
  return user;
}

export async function guardReviewerAction(topicId: string) {
  const user = await requireAuth();
  const ok = await isTopicReviewer(topicId, user.id);
  if (!ok) throw new Error("Bạn không có quyền phản biện đề tài này hoặc hồ sơ chưa đủ điều kiện");
  return user;
}

export async function guardCouncilAction(topicId: string) {
  const user = await requireAuth();
  const ok = await isTopicCouncilMember(topicId, user.id);
  if (!ok) throw new Error("Bạn không phải thành viên hội đồng của đề tài này");
  return user;
}

export async function guardSecretaryAction(topicId: string) {
  const user = await requireAuth();
  const ok = await isTopicSecretary(topicId, user.id);
  if (!ok) throw new Error("Bạn không phải thư ký hội đồng của đề tài này");
  return user;
}

export async function guardStudentAction(topicId: string) {
  const user = await requireAuth();
  if (user.system_role !== "STUDENT") throw new Error("Chỉ sinh viên mới có thể thực hiện thao tác này");
  const ok = await isTopicStudent(topicId, user.id);
  if (!ok) throw new Error("Đây không phải đề tài của bạn");
  return user;
}
