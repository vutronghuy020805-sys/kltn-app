import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/sheets/client";
import { notFound, redirect } from "next/navigation";
import { Card } from "@/components/ui/index";
import { TopicStatusBadge } from "@/components/domain/topic-components";
import { ScoreForm } from "@/components/domain/score-form";
import { PASSING_SCORE, FILE_TYPE_LABELS } from "@/lib/constants";
import { formatDate, formatFileSize } from "@/lib/utils";
import { ExternalLink, FileText, ShieldAlert, Eye } from "lucide-react";
import Link from "next/link";

export default async function CouncilTopicDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await getServerSession(authOptions);
  const userId = session!.user.id;

  const topic = await db.topics.findById(id);
  if (!topic) notFound();

  // Kiểm tra user có trong hội đồng không
  const committee = await db.committees.findByTopic(id);
  if (!committee) redirect("/council/dashboard");

  const isInCommittee = [
    committee.secretary_id,
    committee.chair_id,
    committee.member_1_id,
    committee.member_2_id,
  ].includes(userId);

  if (!isInCommittee) redirect("/council/dashboard");

  // Kiểm tra điều kiện cả GVHD và GVPB đã chấm > ngưỡng
  const scores = await db.scores.filter({ topic_id: id });
  const svScore = scores.find((s) => s.score_role === "SUPERVISOR");
  const pbScore = scores.find((s) => s.score_role === "REVIEWER");

  const bothPassed =
    svScore && pbScore &&
    Number(svScore.score_value) > PASSING_SCORE &&
    Number(pbScore.score_value) > PASSING_SCORE;

  if (!bothPassed) {
    return (
      <div className="max-w-lg mx-auto mt-20 text-center">
        <div className="w-16 h-16 bg-slate-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
          <ShieldAlert className="w-8 h-8 text-slate-400" />
        </div>
        <h2 className="text-lg font-semibold text-slate-800">Hồ sơ chưa sẵn sàng</h2>
        <p className="text-sm text-slate-500 mt-2">
          Hội đồng chỉ được xem hồ sơ khi cả GVHD và GVPB đã chấm điểm đạt ({">"} {PASSING_SCORE}).
        </p>
      </div>
    );
  }

  const isSecretary = committee.secretary_id === userId;
  const [student, files] = await Promise.all([
    db.users.findById(topic.student_id),
    db.files.filter({ topic_id: id }),
  ]);

  // Điểm của chính mình trong HĐ
  const myCommitteeScore = scores.find(
    (s) => s.score_role === "COMMITTEE_MEMBER" && s.scorer_id === userId
  );

  const canScore = ["CHO_HOI_DONG", "DANG_CHAM_HOI_DONG"].includes(topic.current_status);
  const relevantFiles = files.filter((f) => ["KHOA_LUAN", "TURNITIN"].includes(f.file_type));

  return (
    <div className="space-y-6 max-w-3xl">
      <div className="flex items-start justify-between">
        <div>
          <div className="flex items-center gap-3 mb-2">
            <TopicStatusBadge status={topic.current_status} type="KLTN" />
            {isSecretary && (
              <span className="text-xs px-2.5 py-1 bg-purple-100 text-purple-700 rounded-full font-medium">
                Bạn là Thư ký hội đồng
              </span>
            )}
          </div>
          <h1 className="text-xl font-bold text-slate-900">{topic.title}</h1>
          <p className="text-sm text-slate-500 mt-1">SV: {student?.full_name} · {student?.student_code}</p>
        </div>
        {isSecretary && (
          <Link
            href={`/council/summary/${id}`}
            className="flex items-center gap-2 px-4 py-2 bg-purple-600 text-white text-sm font-medium rounded-lg hover:bg-purple-700 transition-colors"
          >
            <Eye className="w-4 h-4" /> Xem tổng hợp điểm
          </Link>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="md:col-span-2 space-y-5">
          {/* Thông tin sinh viên */}
          <Card title="Thông tin sinh viên & đề tài">
            <dl className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <dt className="text-xs text-slate-400 mb-0.5">Họ và tên</dt>
                <dd className="font-semibold text-slate-800">{student?.full_name}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-400 mb-0.5">MSSV</dt>
                <dd className="text-slate-700">{student?.student_code}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-400 mb-0.5">Khoa / Ngành</dt>
                <dd className="text-slate-700">{student?.department} / {student?.major}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-400 mb-0.5">Lĩnh vực</dt>
                <dd className="text-slate-700">{topic.field}</dd>
              </div>
              {topic.summary && (
                <div className="col-span-2">
                  <dt className="text-xs text-slate-400 mb-0.5">Mô tả</dt>
                  <dd className="text-slate-600">{topic.summary}</dd>
                </div>
              )}
            </dl>
          </Card>

          {/* Điểm thành phần (KHÔNG có tổng) */}
          <Card title="Điểm thành phần">
            <div className="grid grid-cols-2 gap-3">
              <div className="p-3 bg-green-50 border border-green-200 rounded-lg">
                <p className="text-xs text-green-600 font-medium mb-1">Điểm GVHD</p>
                <p className="text-xl font-bold text-green-700">{Number(svScore!.score_value).toFixed(1)}/10</p>
              </div>
              <div className="p-3 bg-green-50 border border-green-200 rounded-lg">
                <p className="text-xs text-green-600 font-medium mb-1">Điểm GVPB</p>
                <p className="text-xl font-bold text-green-700">{Number(pbScore!.score_value).toFixed(1)}/10</p>
              </div>
            </div>
            {/* KHÔNG hiển thị điểm tổng cho thành viên hội đồng */}
            {!isSecretary && (
              <p className="text-xs text-slate-400 text-center mt-3">
                * Điểm tổng kết được quản lý bởi Thư ký hội đồng
              </p>
            )}
          </Card>

          {/* Files */}
          <Card title="Tài liệu khóa luận">
            {relevantFiles.length === 0 ? (
              <p className="text-sm text-slate-400 text-center py-4">Chưa có file nào</p>
            ) : (
              <div className="space-y-2">
                {relevantFiles.map((f) => (
                  <div key={f.id} className="flex items-center justify-between p-3 bg-slate-50 rounded-lg border border-slate-200">
                    <div className="flex items-center gap-3">
                      <FileText className="w-4 h-4 text-slate-400" />
                      <div>
                        <p className="text-sm font-medium text-slate-800">{f.original_name}</p>
                        <p className="text-xs text-slate-400">
                          {FILE_TYPE_LABELS[f.file_type as keyof typeof FILE_TYPE_LABELS]} · {formatFileSize(Number(f.file_size))} · {formatDate(f.uploaded_at)}
                        </p>
                      </div>
                    </div>
                    <a href={f.file_url} target="_blank" rel="noopener noreferrer"
                      className="flex items-center gap-1 text-xs text-blue-600 hover:text-blue-700 font-medium">
                      <ExternalLink className="w-3.5 h-3.5" /> Tải về
                    </a>
                  </div>
                ))}
              </div>
            )}
          </Card>

          {/* Form chấm điểm - KHÔNG trả về tổng điểm */}
          {canScore && (
            <Card title={myCommitteeScore ? "Cập nhật điểm hội đồng" : "Nhập điểm hội đồng"}>
              <div className="mb-4 p-3 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-700">
                ℹ️ Bạn đang nhập điểm hội đồng của mình. Điểm tổng kết cuối chỉ được xem bởi Thư ký hội đồng.
              </div>
              <ScoreForm
                topicId={id}
                role="COMMITTEE_MEMBER"
                existingScore={myCommitteeScore ? Number(myCommitteeScore.score_value) : undefined}
                existingComment={myCommitteeScore?.comment}
              />
            </Card>
          )}
        </div>

        {/* Sidebar */}
        <div>
          <Card title="Điểm của bạn (HĐ)">
            {myCommitteeScore ? (
              <div className="text-center">
                <p className={`text-3xl font-bold ${Number(myCommitteeScore.score_value) > PASSING_SCORE ? "text-green-600" : "text-red-600"}`}>
                  {Number(myCommitteeScore.score_value).toFixed(1)}
                </p>
                <p className="text-sm text-slate-400 mt-1">/ 10 điểm</p>
                {myCommitteeScore.comment && (
                  <p className="text-xs text-slate-500 italic mt-3 text-left">"{myCommitteeScore.comment}"</p>
                )}
              </div>
            ) : (
              <p className="text-sm text-slate-400 text-center py-2">Chưa chấm điểm</p>
            )}
          </Card>

          <div className="mt-4 p-4 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-500">
            <p className="font-medium text-slate-600 mb-2">Hội đồng: {committee.committee_name}</p>
            <p className="text-slate-400">Để xem điểm tổng hợp và tổng kết, vui lòng liên hệ Thư ký hội đồng.</p>
          </div>
        </div>
      </div>
    </div>
  );
}
