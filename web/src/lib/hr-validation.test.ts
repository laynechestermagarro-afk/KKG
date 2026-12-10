import { describe, expect, it } from "vitest";
import { nextSequentialCode, validateDepartment, validateEmployee, validateJob, validateJobHistory } from "./hr-validation";

describe("HR validation helpers", () => {
  it("generates the next sequential HR code", () => {
    expect(nextSequentialCode(["D-001", "D-004"], "D")).toBe("D-005");
    expect(nextSequentialCode([], "E")).toBe("E-001");
  });

  it("validates department and job payloads", () => {
    expect(validateDepartment({ department_code: "D-001", name: " Engineering ", description: " Tech " })).toEqual({
      data: { department_code: "D-001", name: "Engineering", description: "Tech" },
    });
    expect(validateDepartment({ department_code: "D-001", name: "   " })).toHaveProperty("error");

    expect(validateJob({ job_code: "J-001", title: " Engineer ", department_code: "D-001", description: "" })).toHaveProperty("data");
    expect(validateJob({ job_code: "J-001", title: "Engineer", department_code: "" })).toHaveProperty("error");
  });

  it("enforces employee hire and separation date ordering", () => {
    expect(validateEmployee({ employee_code: "E-001", full_name: "Maria Santos", hire_date: "2022-08-01", separation_date: "" })).toEqual({
      data: { employee_code: "E-001", full_name: "Maria Santos", hire_date: "2022-08-01", separation_date: null },
    });
    expect(validateEmployee({ employee_code: "E-001", full_name: "Maria Santos", hire_date: "2022-08-01", separation_date: "2022-07-31" })).toHaveProperty("error");
  });

  it("requires positive 2-decimal salary and valid date for job history", () => {
    expect(validateJobHistory({ job_code: "J-001", department_code: "D-001", effective_date: "2025-01-01", salary: 84000.5 })).toHaveProperty("data");
    expect(validateJobHistory({ job_code: "J-001", department_code: "D-001", effective_date: "2025-01-01", salary: 0 })).toHaveProperty("error");
    expect(validateJobHistory({ job_code: "J-001", department_code: "D-001", effective_date: "2025-02-30", salary: 50000 })).toHaveProperty("error");
    expect(validateJobHistory({ job_code: "J-001", department_code: "D-001", effective_date: "2025-01-01", salary: 50000.123 })).toHaveProperty("error");
  });
});
