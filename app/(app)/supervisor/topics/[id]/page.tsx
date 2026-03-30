import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/sheets/client";
import { notFound, redirect } from "next/navigation";
import { Card, Badge } from "@/components/ui/index";
import {
  TopicStatusBadge,
  StatusTimeline,
} from "@/components/domain/topic-components";
import { FileUpload } from "@/components/domain/file-upload";
import { ScoreForm } from "@/components/domain/score-form";
import { formatDate, formatFileSize } from "@/lib/utils";
import { FILE_TYPE_LABELS } from "@/lib/constants";
import { ExternalLink, FileText, ShieldCheck, Star } from "lucide-react";

export default async function SupervisorTopicDetail({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const session = await getServerSession(authOptions);
  const userId = session!.user.id;

  const topic = await db.topics.findById(id);
  if (!topic) notFound();
  if (topic.supervisor_id !== userId) redirect("/supervisor/dashboard");

  const [student, files, histories, scores] = await Promise.all([
    db.users.findById(topic.student_id),
    db.files.filter({ topic_id: id }),
    db.statusHistories.filter({ topic_id: id }),
    db.scores.filter({ topic_id: id }),
  ]);

  const myScore = scores.find(
    (s) => s.score_role === "SUPERVISOR" && s.scorer_id === userId,
  );

  // Phân loại file
  const thesisFiles = files.filter((f) => f.file_type === "KHOA_LUAN");
  const turnitinFiles = files.filter((f) => f.file_type === "TURNITIN");
  const otherFiles = files.filter(
    (f) => !["KHOA_LUAN", "TURNITIN"].includes(f.file_type),
  );

  // Có thể chấm điểm khi SV đã nộp bài
  const canScore = ["CHO_CHAM_HUONG_DAN", "DA_CHAM_HUONG_DAN"].includes(
    topic.current_status,
  );

  // Có thể upload Turnitin khi SV đã nộp bài
  const canUploadTurnitin =
    thesisFiles.length > 0 &&
    ["CHO_CHAM_HUONG_DAN", "DA_CHAM_HUONG_DAN", "DA_NOP_BAI"].includes(
      topic.current_status,
    );

  const historiesWithNames = await Promise.all(
    histories.map(async (h) => {
      const changer = h.changed_by
        ? await db.users.findById(h.changed_by)
        : null;
      return { ...h, changer_name: changer?.full_name };
    }),
  );

  return (
    <div className="space-y-6 max-w-4xl">
      {/* Header */}
      <div>
        <div className="flex items-center gap-3 mb-2">
          <span className="text-xs px-2.5 py-1 bg-slate-100 text-slate-600 rounded-full font-medium">
            {topic.topic_type === "KLTN"
              ? "Khóa luận tốt nghiệp"
              : "Báo cáo thực tập"}
          </span>
          <TopicStatusBadge
            status={topic.current_status}
            type={topic.topic_type as "KLTN" | "BCTT"}
          />
        </div>
        <h1 className="text-xl font-bold text-slate-900">{topic.title}</h1>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="md:col-span-2 space-y-5">
          {/* Thông tin sinh viên */}
          <Card title="Thông tin sinh viên">
            <dl className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <dt className="text-xs text-slate-400 font-medium mb-0.5">
                  Họ và tên
                </dt>
                <dd className="font-semibold text-slate-800">
                  {student?.full_name ?? "—"}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-400 font-medium mb-0.5">
                  MSSV
                </dt>
                <dd className="font-medium text-slate-700">
                  {student?.student_code ?? "—"}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-400 font-medium mb-0.5">
                  Khoa
                </dt>
                <dd className="text-slate-700">{student?.department ?? "—"}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-400 font-medium mb-0.5">
                  Ngành
                </dt>
                <dd className="text-slate-700">{student?.major ?? "—"}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-400 font-medium mb-0.5">
                  Email
                </dt>
                <dd className="text-slate-700">{student?.email ?? "—"}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-400 font-medium mb-0.5">
                  Năm học
                </dt>
                <dd className="text-slate-700">
                  {topic.academic_year} · HK{topic.semester} · Đợt {topic.batch}
                </dd>
              </div>
            </dl>
          </Card>

          {/* ====== BÀI NỘP CỦA SINH VIÊN ====== */}
          <Card
            title={`Bài khóa luận sinh viên nộp (${thesisFiles.length} file)`}
          >
            {thesisFiles.length === 0 ? (
              <div className="text-center py-6 text-slate-400">
                <FileText className="w-8 h-8 mx-auto mb-2 opacity-30" />
                <p className="text-sm">Sinh viên chưa nộp bài khóa luận</p>
                <p className="text-xs mt-1">
                  Bạn sẽ nhận được thông báo khi sinh viên nộp bài
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                {thesisFiles.map((f) => (
                  <div
                    key={f.id}
                    className="flex items-center justify-between p-3 bg-blue-50 rounded-lg border border-blue-200"
                  >
                    <div className="flex items-center gap-3">
                      <FileText className="w-4 h-4 text-blue-500 shrink-0" />
                      <div>
                        <p className="text-sm font-medium text-slate-800">
                          {f.original_name}
                        </p>
                        <p className="text-xs text-slate-400">
                          {formatFileSize(Number(f.file_size))} · Nộp lúc{" "}
                          {formatDate(f.uploaded_at)}
                        </p>
                      </div>
                    </div>
                    <a
                      href={f.file_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-1 text-xs text-blue-600 hover:text-blue-700 font-medium whitespace-nowrap"
                    >
                      <ExternalLink className="w-3.5 h-3.5" /> Tải về & xem
                    </a>
                  </div>
                ))}
              </div>
            )}
          </Card>

          {/* ====== UPLOAD TURNITIN ====== */}
          <Card title="Kiểm tra đạo văn (Turnitin)">
            {turnitinFiles.length > 0 && (
              <div className="space-y-2 mb-4">
                <p className="text-xs font-medium text-slate-500 uppercase tracking-wide">
                  Đã upload
                </p>
                {turnitinFiles.map((f) => (
                  <div
                    key={f.id}
                    className="flex items-center justify-between p-3 bg-purple-50 rounded-lg border border-purple-200"
                  >
                    <div className="flex items-center gap-3">
                      <ShieldCheck className="w-4 h-4 text-purple-500 shrink-0" />
                      <div>
                        <p className="text-sm font-medium text-slate-800">
                          {f.original_name}
                        </p>
                        <p className="text-xs text-slate-400">
                          {formatDate(f.uploaded_at)}
                        </p>
                      </div>
                    </div>
                    <a
                      href={f.file_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-1 text-xs text-purple-600 hover:text-purple-700 font-medium"
                    >
                      <ExternalLink className="w-3.5 h-3.5" /> Xem
                    </a>
                  </div>
                ))}
              </div>
            )}

            {canUploadTurnitin ? (
              <div className="space-y-3">
                <p className="text-xs text-slate-500">
                  Upload báo cáo Turnitin sau khi kiểm tra đạo văn. Sinh viên sẽ
                  thấy kết quả này.
                </p>
                <FileUpload
                  topicId={id}
                  fileType="TURNITIN"
                  label="Báo cáo Turnitin"
                  accept=".pdf"
                />
              </div>
            ) : thesisFiles.length === 0 ? (
              <p className="text-sm text-slate-400 text-center py-3">
                Chờ sinh viên nộp bài trước khi upload Turnitin
              </p>
            ) : null}
          </Card>

          {/* ====== CHẤM ĐIỂM ====== */}
          {canScore && (
            <Card
              title={
                myScore
                  ? "✏️ Cập nhật điểm hướng dẫn"
                  : "⭐ Nhập điểm hướng dẫn"
              }
            >
              {!myScore && (
                <div className="bg-amber-50 border border-amber-200 rounded-lg px-4 py-3 mb-4 text-sm text-amber-700">
                  <p className="font-medium mb-1">Lưu ý khi chấm điểm:</p>
                  <ul className="text-xs space-y-1 list-disc list-inside opacity-90">
                    <li>
                      Điểm &gt; 5.0 = Đạt, sinh viên chuyển sang bước phản biện
                    </li>
                    <li>Điểm ≤ 5.0 = Không đạt, hồ sơ dừng lại</li>
                    <li>Có thể cập nhật điểm sau khi đã lưu</li>
                  </ul>
                </div>
              )}
              <ScoreForm
                topicId={id}
                role="SUPERVISOR"
                existingScore={
                  myScore ? Number(myScore.score_value) : undefined
                }
                existingComment={myScore?.comment}
              />
            </Card>
          )}

          {/* Điểm đã chấm (khi không còn trong trạng thái chấm) */}
          {myScore && !canScore && (
            <Card title="Điểm đã chấm">
              <div className="flex items-center gap-4">
                <div
                  className={`text-3xl font-bold ${Number(myScore.score_value) > 5 ? "text-green-600" : "text-red-600"}`}
                >
                  {Number(myScore.score_value).toFixed(1)}
                </div>
                <div>
                  <p className="text-xs text-slate-400 font-medium">/ 10</p>
                  <span
                    className={`text-xs px-2 py-0.5 rounded-full font-medium ${Number(myScore.score_value) > 5 ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"}`}
                  >
                    {Number(myScore.score_value) > 5 ? "Đạt" : "Không đạt"}
                  </span>
                </div>
                {myScore.comment && (
                  <p className="text-sm text-slate-600 italic flex-1">
                    "{myScore.comment}"
                  </p>
                )}
              </div>
            </Card>
          )}

          {/* Các file khác */}
          {otherFiles.length > 0 && (
            <Card title="Hồ sơ khác">
              <div className="space-y-2">
                {otherFiles.map((f) => (
                  <div
                    key={f.id}
                    className="flex items-center justify-between p-3 bg-slate-50 rounded-lg border border-slate-200"
                  >
                    <div className="flex items-center gap-3">
                      <FileText className="w-4 h-4 text-slate-400 shrink-0" />
                      <div>
                        <p className="text-sm font-medium text-slate-800">
                          {f.original_name}
                        </p>
                        <p className="text-xs text-slate-400">
                          {
                            FILE_TYPE_LABELS[
                              f.file_type as keyof typeof FILE_TYPE_LABELS
                            ]
                          }{" "}
                          · {formatFileSize(Number(f.file_size))} ·{" "}
                          {formatDate(f.uploaded_at)}
                        </p>
                      </div>
                    </div>
                    <a
                      href={f.file_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-1 text-xs text-blue-600 hover:text-blue-700 font-medium"
                    >
                      <ExternalLink className="w-3.5 h-3.5" /> Xem
                    </a>
                  </div>
                ))}
              </div>
            </Card>
          )}
        </div>

        {/* Timeline */}
        <div>
          <Card title="Tiến trình">
            <StatusTimeline
              items={
                historiesWithNames as Parameters<
                  typeof StatusTimeline
                >[0]["items"]
              }
            />
          </Card>
        </div>
      </div>
    </div>
  );
}
