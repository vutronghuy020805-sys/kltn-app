import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/sheets/client";
import { Card, Table, Thead, Tbody, Th, Td, Tr } from "@/components/ui/index";
import { TopicStatusBadge } from "@/components/domain/topic-components";
import Link from "next/link";
import { Lock } from "lucide-react";
import { PASSING_SCORE } from "@/lib/constants";

export default async function CouncilDashboard() {
  const session = await getServerSession(authOptions);
  const userId = session!.user.id;

  const allCommittees = await db.committees.getAll();
  const myCommittees = allCommittees.filter(
    (c) =>
      c.secretary_id === userId ||
      c.chair_id === userId ||
      c.member_1_id === userId ||
      c.member_2_id === userId,
  );

  const topicsData = await Promise.all(
    myCommittees.map(async (committee) => {
      const topic = await db.topics.findById(committee.topic_id);
      if (!topic) return null;

      const scores = await db.scores.filter({ topic_id: committee.topic_id });
      const svScore = scores.find((s) => s.score_role === "SUPERVISOR");
      const pbScore = scores.find((s) => s.score_role === "REVIEWER");
      const bothPassed =
        svScore &&
        pbScore &&
        Number(svScore.score_value) > PASSING_SCORE &&
        Number(pbScore.score_value) > PASSING_SCORE;

      const student = await db.users.findById(topic.student_id);
      const isSecretary = committee.secretary_id === userId;
      const myScore = scores.find(
        (s) => s.scorer_id === userId && s.score_role === "COMMITTEE_MEMBER",
      );

      return { topic, committee, bothPassed, student, isSecretary, myScore };
    }),
  );

  const valid = topicsData.filter(Boolean) as NonNullable<
    (typeof topicsData)[0]
  >[];
  const accessible = valid.filter((d) => d.bothPassed);
  const locked = valid.filter((d) => !d.bothPassed);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-slate-900">Dashboard Hội đồng</h1>
        <p className="text-sm text-slate-500 mt-1">
          Hồ sơ chỉ hiển thị khi cả GVHD và GVPB đã chấm điểm đạt
        </p>
      </div>

      <Card title={`Hồ sơ hội đồng (${accessible.length})`}>
        {accessible.length === 0 ? (
          /* FIX: bỏ EmptyState với icon prop, dùng div inline */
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
                  d="M16.5 18.75h-9m9 0a3 3 0 013 3h-15a3 3 0 013-3m9 0v-3.375c0-.621-.503-1.125-1.125-1.125h-.871M7.5 18.75v-3.375c0-.621.504-1.125 1.125-1.125h.872m5.007 0H9.497m5.007 0a7.454 7.454 0 01-.982-3.172M9.497 14.25a7.454 7.454 0 00.981-3.172M5.25 4.236c-.982.143-1.954.317-2.916.52A6.003 6.003 0 007.73 9.728M5.25 4.236V4.5c0 2.108.966 3.99 2.48 5.228M5.25 4.236V2.721C7.456 2.41 9.71 2.25 12 2.25c2.291 0 4.545.16 6.75.47v1.516M7.73 9.728a6.726 6.726 0 002.748 1.35m8.272-6.842V4.5c0 2.108-.966 3.99-2.48 5.228m2.48-5.492a46.32 46.32 0 012.916.52 6.003 6.003 0 01-5.395 4.972m0 0a6.726 6.726 0 01-2.749 1.35m0 0a6.772 6.772 0 01-3.044 0"
                />
              </svg>
            </div>
            <h3 className="text-sm font-semibold text-slate-700">
              Chưa có hồ sơ nào sẵn sàng
            </h3>
            <p className="text-sm text-slate-400 mt-1 max-w-xs">
              Hồ sơ sẽ xuất hiện sau khi GVHD và GVPB đều đã chấm điểm đạt
            </p>
          </div>
        ) : (
          <Table>
            <Thead>
              <tr>
                <Th>Sinh viên</Th>
                <Th>Đề tài</Th>
                <Th>Hội đồng</Th>
                <Th>Vai trò của bạn</Th>
                <Th>Trạng thái</Th>
                <Th>Điểm HĐ</Th>
                <Th>Thao tác</Th>
              </tr>
            </Thead>
            <Tbody>
              {accessible.map((d) => (
                <Tr key={d.topic.id}>
                  <Td>
                    <p className="font-medium text-slate-800">
                      {d.student?.full_name ?? "—"}
                    </p>
                    <p className="text-xs text-slate-400">
                      {d.student?.student_code}
                    </p>
                  </Td>
                  <Td>
                    <p className="text-sm text-slate-700 max-w-xs truncate">
                      {d.topic.title}
                    </p>
                  </Td>
                  <Td>
                    <p className="text-xs text-slate-600">
                      {d.committee.committee_name}
                    </p>
                  </Td>
                  <Td>
                    <span
                      className={`text-xs px-2 py-0.5 rounded-full font-medium ${d.isSecretary ? "bg-purple-100 text-purple-700" : "bg-slate-100 text-slate-600"}`}
                    >
                      {d.isSecretary ? "Thư ký" : "Thành viên"}
                    </span>
                  </Td>
                  <Td>
                    <TopicStatusBadge
                      status={d.topic.current_status}
                      type="KLTN"
                    />
                  </Td>
                  <Td>
                    {d.myScore ? (
                      <span className="font-semibold text-blue-600">
                        {Number(d.myScore.score_value).toFixed(1)}/10
                      </span>
                    ) : (
                      <span className="text-xs text-amber-600">Chưa chấm</span>
                    )}
                  </Td>
                  <Td>
                    <div className="flex gap-2">
                      <Link
                        href={`/council/topics/${d.topic.id}`}
                        className="text-xs text-blue-600 hover:underline font-medium"
                      >
                        Chấm điểm
                      </Link>
                      {d.isSecretary && (
                        <Link
                          href={`/council/summary/${d.topic.id}`}
                          className="text-xs text-purple-600 hover:underline font-medium"
                        >
                          Tổng hợp
                        </Link>
                      )}
                    </div>
                  </Td>
                </Tr>
              ))}
            </Tbody>
          </Table>
        )}
      </Card>

      {locked.length > 0 && (
        <div className="flex items-center gap-3 bg-slate-50 border border-slate-200 rounded-xl px-5 py-4 text-sm text-slate-500">
          <Lock className="w-4 h-4 text-slate-400" />
          <span>
            Còn <strong>{locked.length}</strong> hồ sơ đang chờ GVHD/GVPB chấm
            điểm đạt
          </span>
        </div>
      )}
    </div>
  );
}
