import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/sheets/client";
import { Card, Table, Thead, Tbody, Th, Td, Tr } from "@/components/ui/index";
import { TopicStatusBadge } from "@/components/domain/topic-components";
import Link from "next/link";

export default async function SupervisorStudentsPage() {
  const session = await getServerSession(authOptions);
  const userId = session!.user.id;

  const allTopics = await db.topics.filter({ supervisor_id: userId });

  const topicsWithStudents = await Promise.all(
    allTopics.map(async (t) => {
      const student = await db.users.findById(t.student_id);
      return { ...t, student };
    }),
  );

  const active = topicsWithStudents.filter(
    (t) => !["GVHD_TU_CHOI"].includes(t.current_status),
  );

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-slate-900">
          Danh sách sinh viên hướng dẫn
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          Tổng: {active.length} sinh viên đang hướng dẫn
        </p>
      </div>

      <Card>
        {active.length === 0 ? (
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
                  d="M15 19.128a9.38 9.38 0 002.625.372 9.337 9.337 0 004.121-.952 4.125 4.125 0 00-7.533-2.493M15 19.128v-.003c0-1.113-.285-2.16-.786-3.07M15 19.128v.106A12.318 12.318 0 018.624 21c-2.331 0-4.512-.645-6.374-1.766l-.001-.109a6.375 6.375 0 0111.964-3.07M12 6.375a3.375 3.375 0 11-6.75 0 3.375 3.375 0 016.75 0zm8.25 2.25a2.625 2.625 0 11-5.25 0 2.625 2.625 0 015.25 0z"
                />
              </svg>
            </div>
            <h3 className="text-sm font-semibold text-slate-700">
              Chưa có sinh viên nào
            </h3>
            <p className="text-sm text-slate-400 mt-1 max-w-xs">
              Sinh viên sẽ xuất hiện sau khi bạn xác nhận hướng dẫn
            </p>
          </div>
        ) : (
          <Table>
            <Thead>
              <tr>
                <Th>Sinh viên</Th>
                <Th>MSSV</Th>
                <Th>Khoa / Ngành</Th>
                <Th>Đề tài</Th>
                <Th>Loại</Th>
                <Th>Trạng thái</Th>
                <Th>Thao tác</Th>
              </tr>
            </Thead>
            <Tbody>
              {active.map((t) => (
                <Tr key={t.id}>
                  <Td>
                    <p className="font-medium text-slate-800">
                      {t.student?.full_name ?? "—"}
                    </p>
                    <p className="text-xs text-slate-400">{t.student?.email}</p>
                  </Td>
                  <Td>
                    <p className="text-slate-600">
                      {t.student?.student_code || "—"}
                    </p>
                  </Td>
                  <Td>
                    <p className="text-slate-600">
                      {t.student?.department || "—"}
                    </p>
                    <p className="text-xs text-slate-400">
                      {t.student?.major || ""}
                    </p>
                  </Td>
                  <Td>
                    <p className="text-slate-700 max-w-xs truncate font-medium">
                      {t.title}
                    </p>
                  </Td>
                  <Td>
                    <span className="text-xs px-2 py-0.5 bg-slate-100 text-slate-600 rounded-full">
                      {t.topic_type}
                    </span>
                  </Td>
                  <Td>
                    <TopicStatusBadge
                      status={t.current_status}
                      type={t.topic_type as "KLTN" | "BCTT"}
                    />
                  </Td>
                  <Td>
                    <Link
                      href={`/supervisor/topics/${t.id}`}
                      className="text-xs text-blue-600 hover:underline font-medium"
                    >
                      Xem chi tiết →
                    </Link>
                  </Td>
                </Tr>
              ))}
            </Tbody>
          </Table>
        )}
      </Card>
    </div>
  );
}
