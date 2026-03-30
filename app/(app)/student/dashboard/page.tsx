import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/sheets/client";
import { StatCard, Card, EmptyState } from "@/components/ui/index";
import { TopicStatusBadge } from "@/components/domain/topic-components";
import { BookOpen, Clock, CheckCircle2, AlertCircle, Plus } from "lucide-react";
import Link from "next/link";
import { formatDate } from "@/lib/utils";
import { TOPIC_TYPE_LABELS } from "@/lib/constants";

export default async function StudentDashboard() {
  const session = await getServerSession(authOptions);
  const userId = session!.user.id;

  const allTopics = await db.topics.filter({ student_id: userId });
  const activeTopics = allTopics.filter(
    (t) =>
      ![
        "HOAN_TAT",
        "KHONG_DAT_HUONG_DAN",
        "KHONG_DAT_PHAN_BIEN",
        "GVHD_TU_CHOI",
      ].includes(t.current_status),
  );
  const completedTopics = allTopics.filter(
    (t) => t.current_status === "HOAN_TAT",
  );
  const notifs = await db.notifications.filter({
    user_id: userId,
    is_read: "false",
  });

  const topicsWithDetails = await Promise.all(
    allTopics.map(async (t) => {
      const supervisor = t.supervisor_id
        ? await db.users.findById(t.supervisor_id)
        : null;
      return {
        ...t,
        supervisorName: supervisor?.full_name ?? "Chưa phân công",
      };
    }),
  );

  return (
    <div className="space-y-6">
      {/* Greeting */}
      <div>
        <h1 className="text-xl font-bold text-slate-900">
          Xin chào, {session!.user.name}! 👋
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          {session!.user.student_code &&
            `MSSV: ${session!.user.student_code} · `}
          Đây là tổng quan tiến trình học vụ của bạn
        </p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard
          label="Tổng đề tài"
          value={allTopics.length}
          icon={<BookOpen className="w-5 h-5" />}
          color="blue"
        />
        <StatCard
          label="Đang thực hiện"
          value={activeTopics.length}
          icon={<Clock className="w-5 h-5" />}
          color="amber"
        />
        <StatCard
          label="Hoàn tất"
          value={completedTopics.length}
          icon={<CheckCircle2 className="w-5 h-5" />}
          color="green"
        />
        <StatCard
          label="Thông báo mới"
          value={notifs.length}
          icon={<AlertCircle className="w-5 h-5" />}
          color="red"
        />
      </div>

      {/* Topics list */}
      <Card
        title="Đề tài của tôi"
        action={
          <Link
            href="/student/topics/register"
            className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 text-white text-xs font-medium rounded-lg hover:bg-blue-700 transition-colors"
          >
            <Plus className="w-3.5 h-3.5" /> Đăng ký mới
          </Link>
        }
      >
        {topicsWithDetails.length === 0 ? (
          <EmptyState
            icon={<BookOpen className="w-7 h-7 text-slate-400" />}
            title="Bạn chưa có đề tài nào"
            description="Hãy đăng ký đề tài KLTN hoặc báo cáo thực tập để bắt đầu."
            action={
              <Link
                href="/student/topics/register"
                className="px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700 transition-colors"
              >
                Đăng ký ngay
              </Link>
            }
          />
        ) : (
          <div className="space-y-3">
            {topicsWithDetails.map((topic) => (
              <Link
                key={topic.id}
                href={`/student/topics/${topic.id}`}
                className="flex items-start justify-between p-4 rounded-xl border border-slate-200 hover:border-blue-300 hover:bg-blue-50/30 transition-all group"
              >
                <div className="flex-1 min-w-0 pr-4">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-xs px-2 py-0.5 bg-slate-100 text-slate-600 rounded-full font-medium">
                      {TOPIC_TYPE_LABELS[topic.topic_type as "KLTN" | "BCTT"]}
                    </span>
                    <TopicStatusBadge
                      status={topic.current_status}
                      type={topic.topic_type as "KLTN" | "BCTT"}
                    />
                  </div>
                  <p className="text-sm font-semibold text-slate-900 group-hover:text-blue-700 truncate">
                    {topic.title}
                  </p>
                  <p className="text-xs text-slate-400 mt-1">
                    GVHD: {topic.supervisorName} · Đăng ký:{" "}
                    {formatDate(topic.created_at)}
                  </p>
                </div>
                <div className="text-slate-300 group-hover:text-blue-400 transition-colors mt-1">
                  ›
                </div>
              </Link>
            ))}
          </div>
        )}
      </Card>

      {/* Quick guide */}
      <Card title="Hướng dẫn nhanh">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {[
            {
              step: "1",
              title: "Đăng ký đề tài",
              desc: "Chọn GVHD, điền tên đề tài và nộp đơn đăng ký",
            },
            {
              step: "2",
              title: "Chờ xác nhận",
              desc: "GVHD xem xét và xác nhận hướng dẫn, TK phê duyệt",
            },
            {
              step: "3",
              title: "Thực hiện & nộp bài",
              desc: "Làm đề tài và upload bài khóa luận khi hoàn thành",
            },
            {
              step: "4",
              title: "Chấm điểm",
              desc: "GVHD, GVPB và Hội đồng đánh giá, nhận kết quả",
            },
          ].map((item) => (
            <div
              key={item.step}
              className="flex gap-3 p-3 bg-slate-50 rounded-lg"
            >
              <div className="w-6 h-6 bg-blue-600 text-white text-xs font-bold rounded-full flex items-center justify-center shrink-0 mt-0.5">
                {item.step}
              </div>
              <div>
                <p className="text-sm font-medium text-slate-800">
                  {item.title}
                </p>
                <p className="text-xs text-slate-500 mt-0.5">{item.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
