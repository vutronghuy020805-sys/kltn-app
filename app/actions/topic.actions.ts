"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/sheets/client";
import {
  guardSupervisorAction,
  guardReviewerAction,
  guardCouncilAction,
  guardSecretaryAction,
  guardStudentAction,
  requireAuth,
  requireDean,
} from "@/lib/permissions";
import { generateId, nowISO, ok, err, type ActionResult } from "@/lib/utils";
import {
  writeAuditLog,
  sendNotification,
  recordStatusChange,
} from "@/lib/server-helpers";
import { PASSING_SCORE, calculateTotalScore } from "@/lib/constants";
import type {
  RegisterTopicFormData,
  AssignCommitteeFormData,
  TopicStatus,
} from "@/types";

// ============================================================
// 1. ĐĂNG KÝ ĐỀ TÀI (Sinh viên)
// ============================================================

export async function registerTopicAction(
  formData: RegisterTopicFormData,
): Promise<ActionResult<{ topicId: string }>> {
  try {
    const user = await requireAuth();
    if (user.system_role !== "STUDENT")
      return err("Chỉ sinh viên mới được đăng ký đề tài");

    const term = await db.terms.getActive();
    if (!term) return err("Chưa có học kỳ đang hoạt động. Liên hệ Admin.");

    const quota = await db.quotas.findByLecturer(
      formData.supervisor_id,
      term.academic_year,
      term.semester,
    );

    if (!quota)
      return err("Giảng viên này chưa có hạn mức trong học kỳ hiện tại");
    if (Number(quota.current_count) >= Number(quota.quota)) {
      return err("Giảng viên này đã đạt giới hạn số lượng sinh viên hướng dẫn");
    }

    const existingTopics = await db.topics.filter({ student_id: user.id });
    const activeStatuses: TopicStatus[] = [
      "MOI_DANG_KY",
      "CHO_GVHD_DUYET",
      "CHO_TRUONG_KHOA_DUYET",
      "DANG_THUC_HIEN",
    ];
    const hasActive = existingTopics.some((t) =>
      activeStatuses.includes(t.current_status as TopicStatus),
    );
    if (hasActive)
      return err("Bạn đang có đề tài chưa hoàn thành. Không thể đăng ký thêm.");

    const topicId = generateId();
    const now = nowISO();

    await db.topics.create({
      id: topicId,
      student_id: user.id,
      supervisor_id: formData.supervisor_id,
      reviewer_id: "",
      title: formData.title,
      field: formData.field,
      company_name: formData.company_name ?? "",
      topic_type: formData.topic_type,
      academic_year: term.academic_year,
      semester: term.semester,
      batch: term.batch,
      summary: formData.summary ?? "",
      current_status: "CHO_GVHD_DUYET",
      created_at: now,
      updated_at: now,
    });

    await recordStatusChange(
      topicId,
      "",
      "CHO_GVHD_DUYET",
      user.id,
      "Sinh viên đăng ký đề tài",
    );

    const supervisor = await db.users.findById(formData.supervisor_id);
    if (supervisor) {
      await sendNotification(
        supervisor.id,
        "Sinh viên mới chờ xác nhận hướng dẫn",
        `${user.name} đã đăng ký ${formData.topic_type === "KLTN" ? "khóa luận" : "thực tập"} với đề tài: "${formData.title}". Vui lòng xem và xác nhận.`,
      );
    }

    await writeAuditLog(user.id, "REGISTER_TOPIC", "topics", topicId, {
      title: formData.title,
    });
    revalidatePath("/");

    return ok(
      { topicId },
      "Đăng ký đề tài thành công! Đang chờ giảng viên hướng dẫn xác nhận.",
    );
  } catch (e) {
    return err(
      e instanceof Error ? e.message : "Đã xảy ra lỗi, vui lòng thử lại",
    );
  }
}

// ============================================================
// 2. GVHD ĐỒNG Ý / TỪ CHỐI HƯỚNG DẪN
// ============================================================

export async function approveSupervisorAction(
  topicId: string,
): Promise<ActionResult> {
  try {
    const user = await guardSupervisorAction(topicId);
    const topic = await db.topics.findById(topicId);
    if (!topic) return err("Không tìm thấy đề tài");
    if (topic.current_status !== "CHO_GVHD_DUYET") {
      return err("Đề tài không ở trạng thái chờ xác nhận");
    }

    const term = await db.terms.getActive();
    if (term) {
      const quota = await db.quotas.findByLecturer(
        user.id,
        term.academic_year,
        term.semester,
      );
      if (quota) {
        await db.quotas.update(quota.id, {
          current_count: Number(quota.current_count) + 1,
          updated_at: nowISO(),
        });
      }
    }

    await db.topics.update(topicId, {
      current_status: "CHO_TRUONG_KHOA_DUYET",
      updated_at: nowISO(),
    });

    await recordStatusChange(
      topicId,
      "CHO_GVHD_DUYET",
      "CHO_TRUONG_KHOA_DUYET",
      user.id,
      "GVHD đồng ý hướng dẫn",
    );

    await sendNotification(
      topic.student_id,
      "Giảng viên hướng dẫn đã xác nhận",
      `Giảng viên hướng dẫn đã đồng ý hướng dẫn đề tài của bạn. Đang chờ Trưởng khoa phê duyệt.`,
    );

    const deans = await db.users.filter({ system_role: "DEAN" });
    for (const dean of deans) {
      await sendNotification(
        dean.id,
        "Đề tài mới chờ phê duyệt",
        `Đề tài "${topic.title}" đã được GVHD xác nhận. Vui lòng kiểm tra và phê duyệt.`,
      );
    }

    await writeAuditLog(user.id, "APPROVE_SUPERVISION", "topics", topicId);
    revalidatePath("/");
    return ok(undefined, "Đã xác nhận hướng dẫn thành công");
  } catch (e) {
    return err(e instanceof Error ? e.message : "Đã xảy ra lỗi");
  }
}

export async function rejectSupervisorAction(
  topicId: string,
  reason: string,
): Promise<ActionResult> {
  try {
    const user = await guardSupervisorAction(topicId);
    const topic = await db.topics.findById(topicId);
    if (!topic) return err("Không tìm thấy đề tài");

    await db.topics.update(topicId, {
      current_status: "GVHD_TU_CHOI",
      updated_at: nowISO(),
    });

    await recordStatusChange(
      topicId,
      "CHO_GVHD_DUYET",
      "GVHD_TU_CHOI",
      user.id,
      reason,
    );

    await sendNotification(
      topic.student_id,
      "Giảng viên hướng dẫn từ chối",
      `Đáng tiếc, giảng viên đã từ chối hướng dẫn đề tài của bạn. Lý do: ${reason}. Vui lòng chọn giảng viên khác.`,
    );

    await writeAuditLog(user.id, "REJECT_SUPERVISION", "topics", topicId, {
      reason,
    });
    revalidatePath("/");
    return ok(undefined, "Đã từ chối hướng dẫn");
  } catch (e) {
    return err(e instanceof Error ? e.message : "Đã xảy ra lỗi");
  }
}

// ============================================================
// 3. TRƯỞNG KHOA DUYỆT
// ============================================================

export async function approveDeanAction(
  topicId: string,
): Promise<ActionResult> {
  try {
    const user = await requireDean();
    const topic = await db.topics.findById(topicId);
    if (!topic) return err("Không tìm thấy đề tài");
    if (topic.current_status !== "CHO_TRUONG_KHOA_DUYET") {
      return err("Đề tài không ở trạng thái chờ Trưởng khoa duyệt");
    }

    await db.topics.update(topicId, {
      current_status: "DANG_THUC_HIEN",
      updated_at: nowISO(),
    });

    await recordStatusChange(
      topicId,
      "CHO_TRUONG_KHOA_DUYET",
      "DANG_THUC_HIEN",
      user.id,
      "Trưởng khoa phê duyệt",
    );

    await sendNotification(
      topic.student_id,
      "Đề tài đã được phê duyệt!",
      `Chúc mừng! Đề tài "${topic.title}" của bạn đã được Trưởng khoa phê duyệt. Bắt đầu thực hiện ngay nhé!`,
    );

    await writeAuditLog(user.id, "APPROVE_TOPIC_DEAN", "topics", topicId);
    revalidatePath("/");
    return ok(undefined, "Đã phê duyệt đề tài");
  } catch (e) {
    return err(e instanceof Error ? e.message : "Đã xảy ra lỗi");
  }
}

// ============================================================
// 4. CHẤM ĐIỂM
// ============================================================

export async function submitScoreAction(
  topicId: string,
  scoreValue: number,
  comment: string,
  role: "SUPERVISOR" | "REVIEWER" | "COMMITTEE_MEMBER",
): Promise<ActionResult> {
  try {
    if (scoreValue < 0 || scoreValue > 10) {
      return err("Điểm phải trong khoảng 0 - 10");
    }

    let user;
    if (role === "SUPERVISOR") user = await guardSupervisorAction(topicId);
    else if (role === "REVIEWER") user = await guardReviewerAction(topicId);
    else user = await guardCouncilAction(topicId);

    const existing = await db.scores.filter({
      topic_id: topicId,
      scorer_id: user.id,
      score_role: role,
    });
    if (existing.length > 0) {
      await db.scores.update(existing[0].id, {
        score_value: scoreValue,
        comment,
        updated_at: nowISO(),
      });
    } else {
      await db.scores.create({
        id: generateId(),
        topic_id: topicId,
        scorer_id: user.id,
        score_role: role,
        score_value: scoreValue,
        comment,
        created_at: nowISO(),
        updated_at: nowISO(),
      });
    }

    const topic = await db.topics.findById(topicId);
    if (!topic) return err("Không tìm thấy đề tài");

    if (role === "SUPERVISOR") {
      const newStatus =
        scoreValue > PASSING_SCORE
          ? "DA_CHAM_HUONG_DAN"
          : "KHONG_DAT_HUONG_DAN";
      await db.topics.update(topicId, {
        current_status: newStatus,
        updated_at: nowISO(),
      });
      await recordStatusChange(
        topicId,
        topic.current_status,
        newStatus,
        user.id,
        `GVHD chấm điểm: ${scoreValue}/10`,
      );

      if (scoreValue > PASSING_SCORE) {
        await sendNotification(
          topic.student_id,
          "Đã thông qua giai đoạn hướng dẫn",
          `Bài của bạn đã được GVHD chấm đạt. Đang chờ phân công giảng viên phản biện.`,
        );
      } else {
        await sendNotification(
          topic.student_id,
          "Bài khóa luận chưa đạt",
          `Bài của bạn chưa đạt yêu cầu của GVHD. Vui lòng liên hệ giảng viên để được hướng dẫn thêm.`,
        );
      }
    }

    if (role === "REVIEWER") {
      const newStatus =
        scoreValue > PASSING_SCORE
          ? "DA_CHAM_PHAN_BIEN"
          : "KHONG_DAT_PHAN_BIEN";
      await db.topics.update(topicId, {
        current_status: newStatus,
        updated_at: nowISO(),
      });
      await recordStatusChange(
        topicId,
        topic.current_status,
        newStatus,
        user.id,
        `GVPB chấm điểm: ${scoreValue}/10`,
      );

      if (scoreValue > PASSING_SCORE) {
        await sendNotification(
          topic.student_id,
          "Đã thông qua phản biện",
          `Bài của bạn đã được GVPB chấm đạt. Đang chờ hội đồng.`,
        );
      } else {
        await sendNotification(
          topic.student_id,
          "Không đạt giai đoạn phản biện",
          `Bài của bạn chưa đạt yêu cầu của giảng viên phản biện.`,
        );
      }
    }

    await writeAuditLog(user.id, `SUBMIT_SCORE_${role}`, "scores", topicId, {
      scoreValue,
      comment,
    });
    revalidatePath("/");
    return ok(undefined, "Đã lưu điểm thành công");
  } catch (e) {
    return err(e instanceof Error ? e.message : "Đã xảy ra lỗi");
  }
}

// ============================================================
// 5. PHÂN CÔNG GIẢNG VIÊN PHẢN BIỆN
// ============================================================

export async function assignReviewerAction(
  topicId: string,
  reviewerId: string,
): Promise<ActionResult> {
  try {
    const user = await requireDean();
    const topic = await db.topics.findById(topicId);
    if (!topic) return err("Không tìm thấy đề tài");

    if (topic.supervisor_id === reviewerId) {
      return err(
        "Không thể phân công giảng viên hướng dẫn làm giảng viên phản biện cho cùng đề tài",
      );
    }

    await db.topics.update(topicId, {
      reviewer_id: reviewerId,
      current_status: "CHO_CHAM_PHAN_BIEN",
      updated_at: nowISO(),
    });

    await recordStatusChange(
      topicId,
      topic.current_status,
      "CHO_CHAM_PHAN_BIEN",
      user.id,
      `Phân công GVPB`,
    );

    const reviewer = await db.users.findById(reviewerId);
    if (reviewer) {
      await sendNotification(
        reviewer.id,
        "Bạn được phân công phản biện",
        `Bạn được phân công làm giảng viên phản biện cho đề tài: "${topic.title}". Vui lòng vào hệ thống để xem hồ sơ.`,
      );
    }

    await writeAuditLog(user.id, "ASSIGN_REVIEWER", "topics", topicId, {
      reviewerId,
    });
    revalidatePath("/");
    return ok(undefined, "Phân công giảng viên phản biện thành công");
  } catch (e) {
    return err(e instanceof Error ? e.message : "Đã xảy ra lỗi");
  }
}

// ============================================================
// 6. PHÂN CÔNG HỘI ĐỒNG
// ============================================================

export async function assignCommitteeAction(
  topicId: string,
  data: AssignCommitteeFormData,
): Promise<ActionResult> {
  try {
    const user = await requireDean();
    const topic = await db.topics.findById(topicId);
    if (!topic) return err("Không tìm thấy đề tài");

    await db.committees.create({
      id: generateId(),
      topic_id: topicId,
      committee_name: data.committee_name,
      secretary_id: data.secretary_id,
      chair_id: data.chair_id ?? "",
      member_1_id: data.member_1_id ?? "",
      member_2_id: data.member_2_id ?? "",
      created_by: user.id,
      created_at: nowISO(),
    });

    await db.topics.update(topicId, {
      current_status: "CHO_HOI_DONG",
      updated_at: nowISO(),
    });

    await recordStatusChange(
      topicId,
      topic.current_status,
      "CHO_HOI_DONG",
      user.id,
      `Phân công hội đồng: ${data.committee_name}`,
    );

    const memberIds = [
      data.secretary_id,
      data.chair_id,
      data.member_1_id,
      data.member_2_id,
    ].filter(Boolean) as string[];
    for (const memberId of memberIds) {
      await sendNotification(
        memberId,
        "Bạn được phân công vào hội đồng",
        `Bạn được phân công vào hội đồng "${data.committee_name}" để đánh giá đề tài: "${topic.title}".`,
      );
    }

    await writeAuditLog(user.id, "ASSIGN_COMMITTEE", "topics", topicId, data);
    revalidatePath("/");
    return ok(undefined, "Phân công hội đồng thành công");
  } catch (e) {
    return err(e instanceof Error ? e.message : "Đã xảy ra lỗi");
  }
}

// ============================================================
// 7. YÊU CẦU CHỈNH SỬA & XÁC NHẬN (Secretary)
// ============================================================

export async function requestRevisionAction(
  topicId: string,
  note: string,
): Promise<ActionResult> {
  try {
    const user = await guardSecretaryAction(topicId);
    const topic = await db.topics.findById(topicId);
    if (!topic) return err("Không tìm thấy đề tài");

    await db.revisions.create({
      id: generateId(),
      topic_id: topicId,
      requested_by: user.id,
      request_note: note,
      revised_file_id: "",
      is_approved: false,
      approved_by: "",
      approved_at: "",
      created_at: nowISO(),
      updated_at: nowISO(),
    });

    await db.topics.update(topicId, {
      current_status: "CAN_CHINH_SUA",
      updated_at: nowISO(),
    });

    await recordStatusChange(
      topicId,
      topic.current_status,
      "CAN_CHINH_SUA",
      user.id,
      note,
    );

    await sendNotification(
      topic.student_id,
      "Yêu cầu chỉnh sửa bài",
      `Hội đồng yêu cầu bạn chỉnh sửa bài. Nội dung: ${note}. Vui lòng upload bản chỉnh sửa.`,
    );

    await writeAuditLog(user.id, "REQUEST_REVISION", "revisions", topicId, {
      note,
    });
    revalidatePath("/");
    return ok(undefined, "Đã gửi yêu cầu chỉnh sửa");
  } catch (e) {
    return err(e instanceof Error ? e.message : "Đã xảy ra lỗi");
  }
}

export async function finalizeTopicAction(
  topicId: string,
): Promise<ActionResult> {
  try {
    const user = await guardSecretaryAction(topicId);
    const topic = await db.topics.findById(topicId);
    if (!topic) return err("Không tìm thấy đề tài");

    await db.topics.update(topicId, {
      current_status: "HOAN_TAT",
      updated_at: nowISO(),
    });

    await recordStatusChange(
      topicId,
      topic.current_status,
      "HOAN_TAT",
      user.id,
      "Thư ký xác nhận hoàn tất",
    );

    await sendNotification(
      topic.student_id,
      "Hoàn tất quy trình KLTN!",
      `Chúc mừng! Khóa luận tốt nghiệp của bạn đã hoàn tất toàn bộ quy trình. Kết quả sẽ được thông báo chính thức.`,
    );

    await writeAuditLog(user.id, "FINALIZE_TOPIC", "topics", topicId);
    revalidatePath("/");
    return ok(undefined, "Đã xác nhận hoàn tất");
  } catch (e) {
    return err(e instanceof Error ? e.message : "Đã xảy ra lỗi");
  }
}

// ============================================================
// 8. LẤY ĐIỂM TỔNG HỢP
// ============================================================

export async function getScoreSummaryAction(topicId: string) {
  try {
    const user = await requireAuth();

    const scores = await db.scores.filter({ topic_id: topicId });
    const isSecretary =
      (await db.committees.findByTopic(topicId))?.secretary_id === user.id;

    const supervisorScore = scores.find((s) => s.score_role === "SUPERVISOR");
    const reviewerScore = scores.find((s) => s.score_role === "REVIEWER");
    const committeeScores = scores.filter(
      (s) => s.score_role === "COMMITTEE_MEMBER",
    );

    let totalScore: number | null = null;
    if (isSecretary) {
      const svScore = supervisorScore
        ? Number(supervisorScore.score_value)
        : undefined;
      const rvScore = reviewerScore
        ? Number(reviewerScore.score_value)
        : undefined;
      const cmScores = committeeScores.map((s) => Number(s.score_value));
      totalScore = calculateTotalScore(svScore, rvScore, cmScores);
    }

    return ok({
      supervisorScore: supervisorScore
        ? Number(supervisorScore.score_value)
        : null,
      supervisorComment: supervisorScore?.comment ?? null,
      reviewerScore: reviewerScore ? Number(reviewerScore.score_value) : null,
      reviewerComment: reviewerScore?.comment ?? null,
      committeeScores: committeeScores.map((s) => ({
        scorerId: s.scorer_id,
        score: Number(s.score_value),
        comment: s.comment,
      })),
      totalScore,
      isSecretary,
    });
  } catch (e) {
    return err(e instanceof Error ? e.message : "Đã xảy ra lỗi");
  }
}
