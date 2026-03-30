import { db } from "@/lib/sheets/client";
import { Card, EmptyState } from "@/components/ui/index";
import { TopicStatusBadge } from "@/components/domain/topic-components";
import { ClipboardList } from "lucide-react";
import { AssignReviewerForm } from "./assign-reviewer-form";
import { AssignCommitteeForm } from "./assign-committee-form";

export default async function DeanAssignmentsPage({
  searchParams,
}: {
  searchParams: Promise<{ topic?: string; type?: string }>;
}) {
  const { topic: selectedTopicId, type } = await searchParams;

  const [allTopics, allLecturers] = await Promise.all([
    db.topics.getAll(),
    db.users.filter({ system_role: "LECTURER" }),
  ]);

  const readyForReviewer = await Promise.all(
    allTopics
      .filter((t) => t.current_status === "DA_CHAM_HUONG_DAN" && !t.reviewer_id)
      .map(async (t) => {
        const student = await db.users.findById(t.student_id);
        const supervisor = t.supervisor_id
          ? await db.users.findById(t.supervisor_id)
          : null;
        return { ...t, student, supervisor };
      }),
  );

  const readyForCouncil = await Promise.all(
    allTopics
      .filter((t) => t.current_status === "DA_CHAM_PHAN_BIEN")
      .map(async (t) => {
        const student = await db.users.findById(t.student_id);
        const committee = await db.committees.findByTopic(t.id);
        return { ...t, student, hasCommittee: !!committee };
      }),
  );

  const lecturerOptions = allLecturers.map((l) => ({
    value: l.id,
    label: l.full_name,
  }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-slate-900">
          Phân công giảng viên
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          Phân công giảng viên phản biện và thành lập hội đồng chấm điểm
        </p>
      </div>

      {/* Phân công GVPB */}
      <Card
        title={`Phân công Giảng viên phản biện (${readyForReviewer.length} đề tài)`}
        description="Đề tài đã được GVHD chấm đạt, sẵn sàng phân công phản biện"
      >
        {readyForReviewer.length === 0 ? (
          <EmptyState
            icon={<ClipboardList className="w-7 h-7 text-slate-400" />}
            title="Không có đề tài nào cần phân công"
            description="Đề tài sẽ xuất hiện sau khi GVHD chấm điểm đạt"
          />
        ) : (
          <div className="space-y-3">
            {readyForReviewer.map((t) => (
              <div
                key={t.id}
                className="border border-slate-200 rounded-xl p-4"
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-slate-900">
                      {t.title}
                    </p>
                    <p className="text-xs text-slate-500 mt-1">
                      SV: {t.student?.full_name} ({t.student?.student_code}) ·
                      GVHD: {t.supervisor?.full_name ?? "—"}
                    </p>
                  </div>
                  <TopicStatusBadge status={t.current_status} type="KLTN" />
                </div>
                <div className="mt-3">
                  <AssignReviewerForm
                    topicId={t.id}
                    supervisorId={t.supervisor_id ?? ""}
                    lecturers={lecturerOptions}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Phân công Hội đồng */}
      <Card
        title={`Phân công Hội đồng (${readyForCouncil.filter((t) => !t.hasCommittee).length} đề tài)`}
        description="Đề tài đã qua phản biện, sẵn sàng phân công hội đồng"
      >
        {readyForCouncil.filter((t) => !t.hasCommittee).length === 0 ? (
          <EmptyState
            icon={<ClipboardList className="w-7 h-7 text-slate-400" />}
            title="Không có đề tài nào cần phân công hội đồng"
            description="Đề tài sẽ xuất hiện sau khi GVPB chấm điểm đạt"
          />
        ) : (
          <div className="space-y-3">
            {readyForCouncil
              .filter((t) => !t.hasCommittee)
              .map((t) => (
                <div
                  key={t.id}
                  className="border border-slate-200 rounded-xl p-4"
                >
                  <div className="mb-3">
                    <p className="text-sm font-semibold text-slate-900">
                      {t.title}
                    </p>
                    <p className="text-xs text-slate-500 mt-1">
                      SV: {t.student?.full_name} ({t.student?.student_code})
                    </p>
                  </div>
                  <AssignCommitteeForm
                    topicId={t.id}
                    lecturers={lecturerOptions}
                  />
                </div>
              ))}
          </div>
        )}
      </Card>
    </div>
  );
}
