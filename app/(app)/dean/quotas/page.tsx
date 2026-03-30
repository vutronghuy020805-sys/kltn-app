import { db } from "@/lib/sheets/client";
import { Card, Table, Thead, Tbody, Th, Td, Tr } from "@/components/ui/index";
import { UpdateQuotaForm } from "./update-quota-form";

export default async function DeanQuotasPage() {
  const [allLecturers, allQuotas, activeTerm] = await Promise.all([
    db.users.filter({ system_role: "LECTURER" }),
    db.quotas.getAll(),
    db.terms.getActive(),
  ]);

  const lecturersWithQuota = allLecturers.map((l) => {
    const quota = allQuotas.find(
      (q) =>
        q.lecturer_id === l.id &&
        q.academic_year === activeTerm?.academic_year &&
        q.semester === activeTerm?.semester
    );
    return {
      ...l,
      quota: quota ? Number(quota.quota) : 0,
      current_count: quota ? Number(quota.current_count) : 0,
      quota_id: quota?.id,
    };
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-slate-900">Hạn mức giảng viên</h1>
        <p className="text-sm text-slate-500 mt-1">
          Học kỳ đang hoạt động:{" "}
          {activeTerm
            ? `${activeTerm.academic_year} · HK${activeTerm.semester} · Đợt ${activeTerm.batch}`
            : "Chưa có học kỳ đang hoạt động"}
        </p>
      </div>

      <Card>
        <Table>
          <Thead>
            <tr>
              <Th>Giảng viên</Th>
              <Th>Email</Th>
              <Th>Hạn mức (quota)</Th>
              <Th>Đang hướng dẫn</Th>
              <Th>Còn lại</Th>
              <Th>Cập nhật</Th>
            </tr>
          </Thead>
          <Tbody>
            {lecturersWithQuota.map((l) => {
              const remaining = l.quota - l.current_count;
              const isFull = remaining <= 0 && l.quota > 0;
              return (
                <Tr key={l.id}>
                  <Td>
                    <p className="font-medium text-slate-800">{l.full_name}</p>
                    <p className="text-xs text-slate-400">{l.department}</p>
                  </Td>
                  <Td><p className="text-slate-600">{l.email}</p></Td>
                  <Td>
                    <span className="font-semibold text-slate-800">{l.quota}</span>
                    <span className="text-xs text-slate-400 ml-1">SV</span>
                  </Td>
                  <Td>
                    <span className="font-semibold text-blue-600">{l.current_count}</span>
                  </Td>
                  <Td>
                    <span className={`font-semibold ${isFull ? "text-red-600" : "text-green-600"}`}>
                      {remaining < 0 ? 0 : remaining}
                    </span>
                    {isFull && (
                      <span className="ml-2 text-xs bg-red-100 text-red-600 px-2 py-0.5 rounded-full">
                        Đã đầy
                      </span>
                    )}
                  </Td>
                  <Td>
                    {activeTerm && (
                      <UpdateQuotaForm
                        lecturerId={l.id}
                        currentQuota={l.quota}
                        academicYear={activeTerm.academic_year}
                        semester={activeTerm.semester}
                        batch={activeTerm.batch}
                      />
                    )}
                  </Td>
                </Tr>
              );
            })}
          </Tbody>
        </Table>
      </Card>
    </div>
  );
}
