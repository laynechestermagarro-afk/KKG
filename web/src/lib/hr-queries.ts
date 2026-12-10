import "server-only";
import type { createAdminClient } from "@/lib/supabase/admin";

// A HOPE job has no department of its own. The department shown for a job is
// the one on its most recent active jobhistory row.
export async function latestJobDepartments(admin: ReturnType<typeof createAdminClient>) {
  const { data } = await admin
    .from("jobhistory")
    .select("jobcode,deptcode,effdate")
    .eq("is_deleted", false)
    .order("effdate", { ascending: false })
    .limit(5000);
  const departments = new Map<string, string>();
  for (const row of data ?? []) {
    if (!departments.has(row.jobcode) && row.deptcode) departments.set(row.jobcode, row.deptcode);
  }
  return departments;
}
