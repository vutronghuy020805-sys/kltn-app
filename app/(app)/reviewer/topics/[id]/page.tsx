import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/sheets/client";
import { notFound, redirect } from "next/navigation";
import { Card } from "@/components/ui/index";
import { TopicStatusBadge } from "@/components/domain/topic-components";
import { ScoreForm } from "@/components/domain/score-form";
import { PASSING_SCORE, FILE_TYPE_LABELS } from "@/lib/constants";
import { formatDate, formatFileSize } from "@/lib/utils";
import { ExternalLink, FileText, ShieldAlert } from "lucide-react";

export default async function ReviewerTopicDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await getServerSession(authOptions);
  const userId = session!.user.id;

  const topic = await db.topics.findById(id);
  if (!topic) notFound();

  // Kiểm tra quyền: phải là GVPB của topic này
  if (topic.reviewer_id !== userId) redirect("/reviewer/dashboard");

  // QUAN TRỌNG: Kiểm tra GVHD đã chấm > ngưỡng chưa
  const supervisorScores = await db.scores.filter({ topic_id: id, score_role: "SUPERVISOR" });
  const supervisorScore = supervisorScores[0] ? Number(supervisorScores[0].score_value) : null;

  if (supervisorScore === null || supervisorScore <= PASSING_SCORE) {
    // Hiển thị trang blocked thay vì 404 để UX tốt hơn
    return (
      <div className="max-w-lg mx-auto mt-20 text-center">
        <div className="w-16 h-16 bg-slate-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
          <ShieldAlert className="w-8 h-8 text-slate-400" />
        </div>
        <h2 className="text-lg font-semibold text-slate-800">Hồ sơ chưa sẵn sàng</h2>
        <p className="text-sm text-slate-500 mt-2">
          Hồ sơ này chưa thể phản biện vì giảng viên hướng dẫn chưa chấm điểm đạt ({">"} {PASSING_SCORE}).
        </p>
      </div>
    );
  }

  const [student, files, myScore] = await Promise.all([
    db.users.findById(topic.student_id),
    db.files.filter({ topic_id: id }),
    db.scores.filter({ topic_id: id, scorer_id: userId, score_role: "REVIEWER" }),
  ]);

  const existingScore = myScore[0] ?? null;
  const canScore = ["CHO_CHAM_PHAN_BIEN", "DA_CHAM_PHAN_BIEN"].includes(topic.current_status);

  // Lọc file liên quan (bài khóa luận và Turnitin)
  const relevantFiles = files.filter((f) =>
    ["KHOA_LUAN", "TURNITIN"].includes(f.file_type)
  );

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <div className="flex items-center gap-3 mb-2">
          <TopicStatusBadge status={topic.current_status} type="KLTN" />
        </div>
        <h1 className="text-xl font-bold text-slate-900">{topic.title}</h1>
        <p className="text-sm text-slate-500 mt-1">
          SV: {student?.full_name} · {student?.student_code}
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="md:col-span-2 space-y-5">
          {/* Thông tin cơ bản */}
          <Card title="Thông tin đề tài">
            <dl className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <dt className="text-xs text-slate-400 mb-0.5">Sinh viên</dt>
                <dd className="font-medium text-slate-800">{student?.full_name}</dd>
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
              <div className="col-span-2">
                <dt className="text-xs text-slate-400 mb-0.5">Điểm GVHD (đã thông qua)</dt>
                <dd className="font-bold text-green-600 text-lg">{supervisorScore.toFixed(1)}/10</dd>
              </div>
              {topic.summary && (
                <div className="col-span-2">
                  <dt className="text-xs text-slate-400 mb-0.5">Mô tả</dt>
                  <dd className="text-slate-700">{topic.summary}</dd>
                </div>
              )}
            </dl>
          </Card>

          {/* Files bài khóa luận */}
          <Card title="Bài khóa luận & Turnitin">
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
                          {FILE_TYPE_LABELS[f.file_type as keyof typeof FILE_TYPE_LABELS]} · {formatFileSize(Number(f.file_size))}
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

          {/* Score form */}
          {canScore && (
            <Card title={existingScore ? "Cập nhật điểm phản biện" : "Nhập điểm phản biện"}>
              <ScoreForm
                topicId={id}
                role="REVIEWER"
                existingScore={existingScore ? Number(existingScore.score_value) : undefined}
                existingComment={existingScore?.comment}
              />
            </Card>
          )}
        </div>

        {/* Sidebar info */}
        <div>
          <Card title="Thông tin phản biện">
            <div className="space-y-3 text-sm">
              <div className="p-3 bg-green-50 rounded-lg border border-green-200">
                <p className="text-xs text-green-600 font-medium mb-1">Điểm GVHD</p>
                <p className="text-xl font-bold text-green-700">{supervisorScore.toFixed(1)}/10</p>
                <p className="text-xs text-green-600">✓ Đã thông qua</p>
              </div>
              {existingScore && (
                <div className={`p-3 rounded-lg border ${Number(existingScore.score_value) > PASSING_SCORE ? "bg-green-50 border-green-200" : "bg-red-50 border-red-200"}`}>
                  <p className="text-xs text-slate-500 font-medium mb-1">Điểm phản biện (của bạn)</p>
                  <p className={`text-xl font-bold ${Number(existingScore.score_value) > PASSING_SCORE ? "text-green-700" : "text-red-700"}`}>
                    {Number(existingScore.score_value).toFixed(1)}/10
                  </p>
                  {existingScore.comment && <p className="text-xs text-slate-500 italic mt-1">"{existingScore.comment}"</p>}
                </div>
              )}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
