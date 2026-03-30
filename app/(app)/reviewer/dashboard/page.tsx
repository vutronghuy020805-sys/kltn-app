import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/sheets/client";
import { Card, Table, Thead, Tbody, Th, Td, Tr } from "@/components/ui/index";
import { TopicStatusBadge } from "@/components/domain/topic-components";
import { PASSING_SCORE } from "@/lib/constants";
import Link from "next/link";
import { Lock } from "lucide-react";

export default async function ReviewerDashboard() {
  const session = await getServerSession(authOptions);
  const userId = session!.user.id;

  const allTopics = await db.topics.filter({ reviewer_id: userId });

  const visibleTopics = await Promise.all(
    allTopics.map(async (t) => {
      const scores = await db.scores.filter({
        topic_id: t.id,
        score_role: "SUPERVISOR",
      });
      const supervisorScore = scores[0] ? Number(scores[0].score_value) : null;
      const isVisible =
        supervisorScore !== null && supervisorScore > PASSING_SCORE;
      const student = await db.users.findById(t.student_id);
      const myScore = await db.scores.filter({
        topic_id: t.id,
        scorer_id: userId,
        score_role: "REVIEWER",
      });
      return {
        ...t,
        isVisible,
        supervisorScore,
        student,
        myScore: myScore[0] ?? null,
      };
    }),
  );

  const visible = visibleTopics.filter((t) => t.isVisible);
  const hidden = visibleTopics.filter((t) => !t.isVisible);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-slate-900">
          Dashboard Giảng viên phản biện
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          Chỉ hiển thị hồ sơ khi giảng viên hướng dẫn đã chấm đạt ({">"}{" "}
          {PASSING_SCORE} điểm)
        </p>
      </div>

      <Card title={`Hồ sơ cần phản biện (${visible.length})`}>
        {visible.length === 0 ? (
          /* FIX: bỏ icon prop, dùng div thay EmptyState để tránh truyền function từ Server Component */
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <div className="w-14 h-14 rounded-2xl bg-slate-100 flex items-center justify-center mb-4">
              <svg
                className="w-7 h-7 text-slate-400"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={1.5}
                  d="M11.48 3.499a.562.562 0 011.04 0l2.125 5.111a.563.563 0 00.475.345l5.518.442c.499.04.701.663.321.988l-4.204 3.602a.563.563 0 00-.182.557l1.285 5.385a.562.562 0 01-.84.61l-4.725-2.885a.563.563 0 00-.586 0L6.982 20.54a.562.562 0 01-.84-.61l1.285-5.386a.562.562 0 00-.182-.557l-4.204-3.602a.562.562 0 01.321-.988l5.518-.442a.563.563 0 00.475-.345L11.48 3.5z"
                />
              </svg>
            </div>
            <h3 className="text-sm font-semibold text-slate-700">
              Chưa có hồ sơ nào sẵn sàng
            </h3>
            <p className="text-sm text-slate-400 mt-1 max-w-xs">
              Hồ sơ sẽ xuất hiện khi giảng viên hướng dẫn đã chấm điểm đạt
            </p>
          </div>
        ) : (
          <Table>
            <Thead>
              <tr>
                <Th>Sinh viên</Th>
                <Th>Đề tài</Th>
                <Th>Điểm GVHD</Th>
                <Th>Trạng thái</Th>
                <Th>Điểm PB</Th>
                <Th>Thao tác</Th>
              </tr>
            </Thead>
            <Tbody>
              {visible.map((topic) => (
                <Tr key={topic.id}>
                  <Td>
                    <p className="font-medium text-slate-800">
                      {topic.student?.full_name ?? "—"}
                    </p>
                    <p className="text-xs text-slate-400">
                      {topic.student?.student_code}
                    </p>
                  </Td>
                  <Td>
                    <p className="text-sm text-slate-700 max-w-xs truncate">
                      {topic.title}
                    </p>
                  </Td>
                  <Td>
                    <span className="font-semibold text-green-600">
                      {topic.supervisorScore?.toFixed(1)}
                    </span>
                    <span className="text-xs text-slate-400">/10</span>
                  </Td>
                  <Td>
                    <TopicStatusBadge
                      status={topic.current_status}
                      type="KLTN"
                    />
                  </Td>
                  <Td>
                    {topic.myScore ? (
                      <span
                        className={`font-semibold ${Number(topic.myScore.score_value) > 5 ? "text-green-600" : "text-red-600"}`}
                      >
                        {Number(topic.myScore.score_value).toFixed(1)}/10
                      </span>
                    ) : (
                      <span className="text-xs text-amber-600 font-medium">
                        Chưa chấm
                      </span>
                    )}
                  </Td>
                  <Td>
                    <Link
                      href={`/reviewer/topics/${topic.id}`}
                      className="text-xs text-blue-600 hover:underline font-medium"
                    >
                      Xem & chấm →
                    </Link>
                  </Td>
                </Tr>
              ))}
            </Tbody>
          </Table>
        )}
      </Card>

      {hidden.length > 0 && (
        <div className="flex items-center gap-3 bg-slate-50 border border-slate-200 rounded-xl px-5 py-4 text-sm text-slate-500">
          <Lock className="w-4 h-4 text-slate-400" />
          <span>
            Còn <strong>{hidden.length}</strong> hồ sơ đang chờ GVHD chấm điểm
            đạt để mở phản biện
          </span>
        </div>
      )}
    </div>
  );
}
