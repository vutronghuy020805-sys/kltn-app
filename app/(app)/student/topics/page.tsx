import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/sheets/client";
import { Card, EmptyState } from "@/components/ui/index";
import { TopicStatusBadge } from "@/components/domain/topic-components";
import { BookOpen, Plus } from "lucide-react";
import Link from "next/link";
import { TOPIC_TYPE_LABELS } from "@/lib/constants";
import { formatDate } from "@/lib/utils";

export default async function StudentTopicsPage() {
  const session = await getServerSession(authOptions);
  const userId = session!.user.id;

  const topics = await db.topics.filter({ student_id: userId });
  topics.sort((a, b) => b.created_at.localeCompare(a.created_at));

  const topicsWithDetails = await Promise.all(
    topics.map(async (t) => {
      const supervisor = t.supervisor_id
        ? await db.users.findById(t.supervisor_id)
        : null;
      const scores = await db.scores.filter({ topic_id: t.id });
      return { ...t, supervisor, scores };
    }),
  );

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Đề tài của tôi</h1>
          <p className="text-sm text-slate-500 mt-1">
            Tổng: {topics.length} đề tài
          </p>
        </div>
        <Link
          href="/student/topics/register"
          className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700 transition-colors"
        >
          <Plus className="w-4 h-4" /> Đăng ký mới
        </Link>
      </div>

      {topicsWithDetails.length === 0 ? (
        <Card>
          <EmptyState
            icon={<BookOpen className="w-7 h-7 text-slate-400" />}
            title="Bạn chưa có đề tài nào"
            description="Hãy đăng ký KLTN hoặc báo cáo thực tập để bắt đầu."
            action={
              <Link
                href="/student/topics/register"
                className="px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700 transition-colors"
              >
                Đăng ký ngay
              </Link>
            }
          />
        </Card>
      ) : (
        <div className="space-y-3">
          {topicsWithDetails.map((topic) => {
            const svScore = topic.scores.find(
              (s) => s.score_role === "SUPERVISOR",
            );
            const pbScore = topic.scores.find(
              (s) => s.score_role === "REVIEWER",
            );
            return (
              <Link
                key={topic.id}
                href={`/student/topics/${topic.id}`}
                className="block bg-white rounded-xl border border-slate-200 hover:border-blue-300 hover:shadow-md transition-all p-5 group"
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-2">
                      <span className="text-xs px-2 py-0.5 bg-slate-100 text-slate-600 rounded-full font-medium">
                        {TOPIC_TYPE_LABELS[topic.topic_type as "KLTN" | "BCTT"]}
                      </span>
                      <TopicStatusBadge
                        status={topic.current_status}
                        type={topic.topic_type as "KLTN" | "BCTT"}
                      />
                    </div>
                    <h3 className="text-base font-semibold text-slate-900 group-hover:text-blue-700 truncate">
                      {topic.title}
                    </h3>
                    <p className="text-xs text-slate-400 mt-1">
                      GVHD: {topic.supervisor?.full_name ?? "Chưa phân công"} ·
                      Đăng ký: {formatDate(topic.created_at)} · Năm học:{" "}
                      {topic.academic_year}
                    </p>
                  </div>

                  {/* Điểm nhanh */}
                  {(svScore || pbScore) && (
                    <div className="shrink-0 text-right">
                      {svScore && (
                        <div className="text-xs">
                          <span className="text-slate-400">GVHD: </span>
                          <span
                            className={`font-bold ${Number(svScore.score_value) > 5 ? "text-green-600" : "text-red-600"}`}
                          >
                            {Number(svScore.score_value).toFixed(1)}
                          </span>
                        </div>
                      )}
                      {pbScore && (
                        <div className="text-xs mt-0.5">
                          <span className="text-slate-400">GVPB: </span>
                          <span
                            className={`font-bold ${Number(pbScore.score_value) > 5 ? "text-green-600" : "text-red-600"}`}
                          >
                            {Number(pbScore.score_value).toFixed(1)}
                          </span>
                        </div>
                      )}
                    </div>
                  )}

                  <div className="text-slate-300 group-hover:text-blue-400 mt-1">
                    ›
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
