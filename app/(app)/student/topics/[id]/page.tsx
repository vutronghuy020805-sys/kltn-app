import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/sheets/client";
import { notFound, redirect } from "next/navigation";
import { Card } from "@/components/ui/index";
import {
  TopicStatusBadge,
  StatusTimeline,
  ScoreDisplay,
} from "@/components/domain/topic-components";
import { FileUpload } from "@/components/domain/file-upload";
import { formatDate, formatFileSize } from "@/lib/utils";
import {
  TOPIC_TYPE_LABELS,
  FILE_TYPE_LABELS,
  PASSING_SCORE,
} from "@/lib/constants";
import {
  ExternalLink,
  FileText,
  Send,
  CheckCircle2,
  Clock,
} from "lucide-react";

// Mô tả trạng thái để sinh viên hiểu rõ bước hiện tại
const STATUS_GUIDE: Record<
  string,
  { label: string; desc: string; color: string }
> = {
  DANG_THUC_HIEN: {
    label: "Đang thực hiện",
    desc: "Nộp bài khóa luận để GVHD kiểm tra và chấm điểm.",
    color: "blue",
  },
  CHO_CHAM_HUONG_DAN: {
    label: "Chờ GVHD chấm điểm",
    desc: "GVHD đang xem xét bài nộp của bạn. Vui lòng chờ kết quả.",
    color: "amber",
  },
  DA_CHAM_HUONG_DAN: {
    label: "GVHD đã chấm xong",
    desc: "GVHD đã chấm điểm. Đang chờ phân công giảng viên phản biện.",
    color: "green",
  },
  CHO_CHAM_PHAN_BIEN: {
    label: "Chờ GVPB chấm điểm",
    desc: "Giảng viên phản biện đang xem xét bài của bạn.",
    color: "amber",
  },
  DA_CHAM_PHAN_BIEN: {
    label: "GVPB đã chấm xong",
    desc: "Đang chờ hội đồng đánh giá.",
    color: "green",
  },
  CHO_HOI_DONG: {
    label: "Chờ hội đồng",
    desc: "Hội đồng đang xem xét hồ sơ của bạn.",
    color: "amber",
  },
  CAN_CHINH_SUA: {
    label: "Cần chỉnh sửa",
    desc: "Hội đồng yêu cầu chỉnh sửa. Xem chi tiết bên dưới.",
    color: "red",
  },
  HOAN_TAT: {
    label: "Hoàn tất",
    desc: "Chúc mừng! Bạn đã hoàn tất toàn bộ quy trình KLTN.",
    color: "green",
  },
};

const COLOR_MAP: Record<string, string> = {
  blue: "bg-blue-50 border-blue-200 text-blue-800",
  amber: "bg-amber-50 border-amber-200 text-amber-800",
  green: "bg-green-50 border-green-200 text-green-800",
  red: "bg-red-50 border-red-200 text-red-800",
};

export default async function StudentTopicDetail({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const session = await getServerSession(authOptions);
  const userId = session!.user.id;

  const topic = await db.topics.findById(id);
  if (!topic) notFound();
  if (topic.student_id !== userId) redirect("/student/dashboard");

  const [supervisor, reviewer, files, histories, scores, revisions] =
    await Promise.all([
      topic.supervisor_id ? db.users.findById(topic.supervisor_id) : null,
      topic.reviewer_id ? db.users.findById(topic.reviewer_id) : null,
      db.files.filter({ topic_id: id }),
      db.statusHistories.filter({ topic_id: id }),
      db.scores.filter({ topic_id: id }),
      db.revisions.filter({ topic_id: id }),
    ]);

  const supervisorScore = scores.find((s) => s.score_role === "SUPERVISOR");
  const reviewerScore = scores.find((s) => s.score_role === "REVIEWER");

  // Phân loại file
  const thesisFiles = files.filter((f) => f.file_type === "KHOA_LUAN");
  const turnitinFiles = files.filter((f) => f.file_type === "TURNITIN");
  const otherFiles = files.filter(
    (f) => !["KHOA_LUAN", "TURNITIN"].includes(f.file_type),
  );

  const canUploadThesis = topic.current_status === "DANG_THUC_HIEN";
  const canUploadRevision = topic.current_status === "CAN_CHINH_SUA";
  const hasSubmitted = thesisFiles.length > 0;

  const historiesWithNames = await Promise.all(
    histories.map(async (h) => {
      const changer = h.changed_by
        ? await db.users.findById(h.changed_by)
        : null;
      return { ...h, changer_name: changer?.full_name };
    }),
  );

  const pendingRevision = revisions.find(
    (r) => r.is_approved !== "true" && !r.revised_file_id,
  );
  const guide = STATUS_GUIDE[topic.current_status];

  return (
    <div className="space-y-6 max-w-4xl">
      {/* Header */}
      <div>
        <div className="flex items-center gap-3 mb-2">
          <span className="text-xs px-2.5 py-1 bg-slate-100 text-slate-600 rounded-full font-medium">
            {TOPIC_TYPE_LABELS[topic.topic_type as "KLTN" | "BCTT"]}
          </span>
          <TopicStatusBadge
            status={topic.current_status}
            type={topic.topic_type as "KLTN" | "BCTT"}
          />
        </div>
        <h1 className="text-xl font-bold text-slate-900">{topic.title}</h1>
        <p className="text-sm text-slate-500 mt-1">
          Năm học {topic.academic_year} · Học kỳ {topic.semester} · Đợt{" "}
          {topic.batch}· Đăng ký {formatDate(topic.created_at)}
        </p>
      </div>

      {/* Hướng dẫn bước hiện tại */}
      {guide && (
        <div
          className={`border rounded-xl px-4 py-3 flex items-start gap-3 ${COLOR_MAP[guide.color]}`}
        >
          <Clock className="w-4 h-4 mt-0.5 shrink-0" />
          <div>
            <p className="text-sm font-semibold">{guide.label}</p>
            <p className="text-xs mt-0.5 opacity-80">{guide.desc}</p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="md:col-span-2 space-y-5">
          {/* Thông tin đề tài */}
          <Card title="Thông tin đề tài">
            <dl className="grid grid-cols-2 gap-x-6 gap-y-4 text-sm">
              <div>
                <dt className="text-slate-400 text-xs font-medium mb-0.5">
                  Lĩnh vực
                </dt>
                <dd className="font-medium text-slate-800">
                  {topic.field || "—"}
                </dd>
              </div>
              {topic.company_name && (
                <div>
                  <dt className="text-slate-400 text-xs font-medium mb-0.5">
                    Công ty
                  </dt>
                  <dd className="font-medium text-slate-800">
                    {topic.company_name}
                  </dd>
                </div>
              )}
              <div>
                <dt className="text-slate-400 text-xs font-medium mb-0.5">
                  GVHD
                </dt>
                <dd className="font-medium text-slate-800">
                  {supervisor?.full_name ?? "Chưa phân công"}
                </dd>
              </div>
              <div>
                <dt className="text-slate-400 text-xs font-medium mb-0.5">
                  GVPB
                </dt>
                <dd className="font-medium text-slate-800">
                  {reviewer?.full_name ?? "Chưa phân công"}
                </dd>
              </div>
              {topic.summary && (
                <div className="col-span-2">
                  <dt className="text-slate-400 text-xs font-medium mb-0.5">
                    Mô tả
                  </dt>
                  <dd className="text-slate-700">{topic.summary}</dd>
                </div>
              )}
            </dl>
          </Card>

          {/* ====== NỘP BÀI KHÓA LUẬN ====== */}
          {canUploadThesis && (
            <Card title="📤 Nộp bài khóa luận cho GVHD">
              <div className="space-y-3">
                <div className="bg-blue-50 border border-blue-200 rounded-lg px-4 py-3 text-sm text-blue-700">
                  <p className="font-medium mb-1">Hướng dẫn nộp bài:</p>
                  <ul className="text-xs space-y-1 list-disc list-inside opacity-90">
                    <li>Upload file PDF hoặc Word của bài khóa luận</li>
                    <li>
                      Sau khi upload, hệ thống sẽ tự động thông báo cho GVHD
                    </li>
                    <li>
                      GVHD sẽ kiểm tra và chấm điểm trong thời gian sớm nhất
                    </li>
                    <li>Bạn có thể nộp lại nhiều lần nếu cần cập nhật</li>
                  </ul>
                </div>
                <FileUpload
                  topicId={id}
                  fileType="KHOA_LUAN"
                  label="Bài khóa luận"
                  accept=".pdf,.doc,.docx"
                />
                {hasSubmitted && (
                  <div className="flex items-center gap-2 text-xs text-green-700 bg-green-50 border border-green-200 rounded-lg px-3 py-2">
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                    Bạn đã nộp {thesisFiles.length} file. Có thể nộp lại để cập
                    nhật bản mới nhất.
                  </div>
                )}
              </div>
            </Card>
          )}

          {/* ====== YÊU CẦU CHỈNH SỬA ====== */}
          {pendingRevision && (
            <div className="bg-orange-50 border border-orange-200 rounded-xl p-4">
              <p className="text-sm font-semibold text-orange-800 mb-1">
                ⚠️ Yêu cầu chỉnh sửa từ hội đồng
              </p>
              <p className="text-sm text-orange-700">
                {pendingRevision.request_note}
              </p>
              <p className="text-xs text-orange-500 mt-2">
                Vui lòng upload bản chỉnh sửa bên dưới sau khi hoàn chỉnh.
              </p>
            </div>
          )}

          {canUploadRevision && (
            <Card title="📤 Nộp bản chỉnh sửa">
              <FileUpload
                topicId={id}
                fileType="CHINH_SUA"
                label="Bản chỉnh sửa theo yêu cầu hội đồng"
                accept=".pdf,.doc,.docx"
              />
            </Card>
          )}

          {/* ====== KẾT QUẢ CHẤM ĐIỂM ====== */}
          {(supervisorScore || reviewerScore) && (
            <Card title="Kết quả chấm điểm">
              <div className="space-y-3">
                {supervisorScore && (
                  <ScoreDisplay
                    label="Điểm giảng viên hướng dẫn"
                    score={Number(supervisorScore.score_value)}
                    comment={supervisorScore.comment}
                    showScore={true}
                  />
                )}
                {reviewerScore && (
                  <ScoreDisplay
                    label="Điểm giảng viên phản biện"
                    score={Number(reviewerScore.score_value)}
                    comment={reviewerScore.comment}
                    showScore={true}
                  />
                )}
                <p className="text-xs text-slate-400 text-center mt-2">
                  * Điểm hội đồng và điểm tổng kết sẽ được công bố sau khi hoàn
                  tất quy trình
                </p>
              </div>
            </Card>
          )}

          {/* ====== KẾT QUẢ TURNITIN (nếu có) ====== */}
          {turnitinFiles.length > 0 && (
            <Card title="Kết quả kiểm tra đạo văn (Turnitin)">
              <div className="space-y-2">
                {turnitinFiles.map((f) => (
                  <div
                    key={f.id}
                    className="flex items-center justify-between p-3 bg-slate-50 rounded-lg border border-slate-200"
                  >
                    <div className="flex items-center gap-3">
                      <FileText className="w-4 h-4 text-purple-400 shrink-0" />
                      <div>
                        <p className="text-sm font-medium text-slate-800">
                          {f.original_name}
                        </p>
                        <p className="text-xs text-slate-400">
                          Upload bởi GVHD · {formatDate(f.uploaded_at)}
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

          {/* ====== HỒ SƠ ĐÃ NỘP ====== */}
          {(thesisFiles.length > 0 || otherFiles.length > 0) && (
            <Card
              title={`Hồ sơ đã nộp (${thesisFiles.length + otherFiles.length} file)`}
            >
              <div className="space-y-2">
                {[...thesisFiles, ...otherFiles].map((f) => (
                  <div
                    key={f.id}
                    className="flex items-center justify-between p-3 bg-slate-50 rounded-lg border border-slate-200"
                  >
                    <div className="flex items-center gap-3">
                      <FileText className="w-4 h-4 text-slate-400 shrink-0" />
                      <div>
                        <p className="text-sm font-medium text-slate-800 truncate max-w-xs">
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
