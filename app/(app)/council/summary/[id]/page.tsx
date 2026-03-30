import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/sheets/client";
import { notFound, redirect } from "next/navigation";
import { Card } from "@/components/ui/index";
import { TopicStatusBadge } from "@/components/domain/topic-components";
import { calculateTotalScore, PASSING_SCORE } from "@/lib/constants";
import { formatDate } from "@/lib/utils";
import { ShieldAlert, Lock } from "lucide-react";
import { FinalizeButton } from "./finalize-button";
import { RequestRevisionButton } from "./request-revision-button";

export default async function CouncilSummaryPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await getServerSession(authOptions);
  const userId = session!.user.id;

  const topic = await db.topics.findById(id);
  if (!topic) notFound();

  const committee = await db.committees.findByTopic(id);
  if (!committee) redirect("/council/dashboard");

  // CHỈ thư ký mới được xem trang này
  if (committee.secretary_id !== userId) {
    return (
      <div className="max-w-lg mx-auto mt-20 text-center">
        <div className="w-16 h-16 bg-red-50 rounded-2xl flex items-center justify-center mx-auto mb-4">
          <Lock className="w-8 h-8 text-red-400" />
        </div>
        <h2 className="text-lg font-semibold text-slate-800">Không có quyền truy cập</h2>
        <p className="text-sm text-slate-500 mt-2">
          Trang tổng hợp điểm chỉ dành cho Thư ký hội đồng.
          Nếu bạn cần xem kết quả, vui lòng liên hệ Thư ký hội đồng.
        </p>
      </div>
    );
  }

  // Lấy toàn bộ dữ liệu
  const [student, supervisor, reviewer, allScores, revisions] = await Promise.all([
    db.users.findById(topic.student_id),
    topic.supervisor_id ? db.users.findById(topic.supervisor_id) : null,
    topic.reviewer_id ? db.users.findById(topic.reviewer_id) : null,
    db.scores.filter({ topic_id: id }),
    db.revisions.filter({ topic_id: id }),
  ]);

  const svScore = allScores.find((s) => s.score_role === "SUPERVISOR");
  const pbScore = allScores.find((s) => s.score_role === "REVIEWER");
  const committeeScores = allScores.filter((s) => s.score_role === "COMMITTEE_MEMBER");

  // Lấy tên từng thành viên HĐ
  const committeeMembers = await Promise.all(
    committeeScores.map(async (s) => {
      const user = await db.users.findById(s.scorer_id);
      return { ...s, scorerName: user?.full_name ?? "—" };
    })
  );

  // Tính tổng điểm (chỉ thư ký thấy)
  const totalScore = calculateTotalScore(
    svScore ? Number(svScore.score_value) : undefined,
    pbScore ? Number(pbScore.score_value) : undefined,
    committeeScores.map((s) => Number(s.score_value))
  );

  const hasPendingRevision = revisions.some((r) => r.is_approved !== "true" && !r.revised_file_id);
  const canFinalize = topic.current_status === "DANG_CHAM_HOI_DONG" ||
    topic.current_status === "DA_NOP_BAN_CHINH_SUA";

  return (
    <div className="space-y-6 max-w-4xl">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <div className="flex items-center gap-3 mb-2">
            <span className="text-xs px-2.5 py-1 bg-purple-100 text-purple-700 rounded-full font-medium">
              🔐 Trang Thư ký hội đồng
            </span>
            <TopicStatusBadge status={topic.current_status} type="KLTN" />
          </div>
          <h1 className="text-xl font-bold text-slate-900">{topic.title}</h1>
          <p className="text-sm text-slate-500 mt-1">
            SV: {student?.full_name} · {student?.student_code} · Hội đồng: {committee.committee_name}
          </p>
        </div>
      </div>

      {/* TỔNG HỢP ĐIỂM - chỉ thư ký thấy */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Điểm GVHD */}
        <ScoreBlock
          label="Điểm GVHD (30%)"
          scorer={supervisor?.full_name ?? "—"}
          score={svScore ? Number(svScore.score_value) : null}
          comment={svScore?.comment}
          weight={0.3}
        />
        {/* Điểm GVPB */}
        <ScoreBlock
          label="Điểm GVPB (30%)"
          scorer={reviewer?.full_name ?? "—"}
          score={pbScore ? Number(pbScore.score_value) : null}
          comment={pbScore?.comment}
          weight={0.3}
        />
        {/* Điểm HĐ */}
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
          <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-3">
            Điểm Hội đồng (40%)
          </p>
          {committeeMembers.length === 0 ? (
            <p className="text-sm text-slate-400 italic">Chưa có thành viên nào chấm</p>
          ) : (
            <div className="space-y-2">
              {committeeMembers.map((m, i) => (
                <div key={i} className="flex items-center justify-between">
                  <p className="text-xs text-slate-600 truncate">{m.scorerName}</p>
                  <span className={`text-sm font-bold ${Number(m.score_value) > PASSING_SCORE ? "text-green-600" : "text-red-600"}`}>
                    {Number(m.score_value).toFixed(1)}
                  </span>
                </div>
              ))}
              {committeeMembers.length > 0 && (
                <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
                  <p className="text-xs text-slate-400">Trung bình HĐ</p>
                  <span className="text-sm font-bold text-blue-600">
                    {(committeeMembers.reduce((a, m) => a + Number(m.score_value), 0) / committeeMembers.length).toFixed(2)}
                  </span>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* TỔNG ĐIỂM CUỐI - CHỈ THẤY Ở ĐÂY */}
      {totalScore !== null ? (
        <div className={`rounded-2xl p-6 border-2 ${totalScore > PASSING_SCORE ? "bg-green-50 border-green-300" : "bg-red-50 border-red-300"}`}>
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-semibold text-slate-600">TỔNG ĐIỂM KẾT CUỐI</p>
              <p className="text-xs text-slate-400 mt-0.5">
                = GVHD×30% + GVPB×30% + HĐ(TB)×40%
              </p>
            </div>
            <div className="text-right">
              <p className={`text-5xl font-black ${totalScore > PASSING_SCORE ? "text-green-700" : "text-red-700"}`}>
                {totalScore.toFixed(2)}
              </p>
              <p className="text-sm text-slate-400">/ 10 điểm</p>
              <span className={`text-sm px-3 py-1 rounded-full font-semibold mt-1 inline-block ${totalScore > PASSING_SCORE ? "bg-green-200 text-green-800" : "bg-red-200 text-red-800"}`}>
                {totalScore > PASSING_SCORE ? "✓ ĐẠT" : "✗ KHÔNG ĐẠT"}
              </span>
            </div>
          </div>
        </div>
      ) : (
        <div className="bg-slate-50 border border-slate-200 rounded-xl p-5 text-center text-sm text-slate-500">
          Chưa đủ dữ liệu để tính điểm tổng (cần tất cả điểm GVHD, GVPB và ít nhất 1 thành viên HĐ)
        </div>
      )}

      {/* Thông tin hội đồng */}
      <Card title="Thành phần hội đồng">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
          {[
            { role: "Thư ký", id: committee.secretary_id },
            { role: "Chủ tịch", id: committee.chair_id },
            { role: "Thành viên 1", id: committee.member_1_id },
            { role: "Thành viên 2", id: committee.member_2_id },
          ].map(async ({ role, id: memberId }) => {
            if (!memberId) return null;
            const member = await db.users.findById(memberId);
            const memberScore = committeeMembers.find((m) => m.scorer_id === memberId);
            return (
              <div key={memberId} className="p-3 bg-slate-50 rounded-lg border border-slate-200">
                <p className="text-xs text-slate-400 font-medium">{role}</p>
                <p className="text-sm font-semibold text-slate-800 mt-0.5">{member?.full_name ?? "—"}</p>
                {memberScore ? (
                  <p className={`text-xs mt-1 font-bold ${Number(memberScore.score_value) > PASSING_SCORE ? "text-green-600" : "text-red-600"}`}>
                    {Number(memberScore.score_value).toFixed(1)}/10
                  </p>
                ) : memberId !== committee.secretary_id ? (
                  <p className="text-xs mt-1 text-amber-500">Chưa chấm</p>
                ) : null}
              </div>
            );
          })}
        </div>
      </Card>

      {/* Yêu cầu chỉnh sửa */}
      {revisions.length > 0 && (
        <Card title="Lịch sử chỉnh sửa">
          <div className="space-y-3">
            {revisions.map((r) => (
              <div key={r.id} className={`p-3 rounded-lg border ${r.is_approved === "true" ? "bg-green-50 border-green-200" : "bg-orange-50 border-orange-200"}`}>
                <p className="text-sm font-medium text-slate-800">{r.request_note}</p>
                <p className="text-xs text-slate-400 mt-1">{formatDate(r.created_at)}</p>
                {r.is_approved === "true" && <p className="text-xs text-green-600 mt-1">✓ Đã xác nhận</p>}
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Actions */}
      {canFinalize && (
        <Card title="Thao tác thư ký">
          <div className="flex gap-3">
            <RequestRevisionButton topicId={id} />
            <FinalizeButton topicId={id} />
          </div>
        </Card>
      )}
    </div>
  );
}

// Score block component
function ScoreBlock({ label, scorer, score, comment, weight }: {
  label: string; scorer: string; score: number | null; comment?: string; weight: number;
}) {
  return (
    <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
      <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-1">{label}</p>
      <p className="text-xs text-slate-400 mb-3">Chấm bởi: {scorer}</p>
      {score === null ? (
        <p className="text-sm text-slate-400 italic">Chưa chấm</p>
      ) : (
        <>
          <p className={`text-3xl font-bold ${score > PASSING_SCORE ? "text-green-600" : "text-red-600"}`}>
            {score.toFixed(1)}
          </p>
          <p className="text-xs text-slate-400 mt-0.5">/ 10 · đóng góp {(weight * 100).toFixed(0)}%</p>
          <p className="text-xs text-slate-500 font-medium mt-1">
            Đóng góp: <span className="text-blue-600">{(score * weight).toFixed(2)} điểm</span>
          </p>
          {comment && <p className="text-xs text-slate-500 italic mt-2 line-clamp-2">"{comment}"</p>}
        </>
      )}
    </div>
  );
}
