import { describe, expect, it } from "vitest";
import { nextSequentialCode, validateDepartment, validateEmployee, validateJob, validateJobHistory } from "./hr-validation";

describe("HR validation helpers", () => {
  it("generates the next sequential HR code", () => {
    expect(nextSequentialCode(["D-001", "D-004"], "D")).toBe("D-005");
    expect(nextSequentialCode([], "E")).toBe("E-001");
  });

  it("validates department and job payloads", () => {
    expect(validateDepartment({ department_code: "ENG", name: " Engineering ", description: " Tech " })).toEqual({
      data: { department_code: "ENG", name: "Engineering", description: "Tech" },
    });
    expect(validateDepartment({ department_code: "ENG", name: "   " })).toHaveProperty("error");

    expect(validateJob({ job_code: "ENG1", title: " Engineer ", department_code: "ENG", description: "" })).toHaveProperty("data");
    expect(validateJob({ job_code: "ENG1", title: "Engineer", department_code: "" })).toHaveProperty("data");
    expect(validateJob({ job_code: "ENGINEER", title: "Engineer" })).toHaveProperty("error");
    expect(validateDepartment({ department_code: "ENGG", name: "Engineering" })).toHaveProperty("error");
  });

  it("enforces employee hire and separation date ordering", () => {
    expect(validateEmployee({ employee_code: "00064", full_name: "Maria Santos", hire_date: "2022-08-01", separation_date: "" })).toEqual({
      data: { employee_code: "00064", full_name: "Maria Santos", hire_date: "2022-08-01", separation_date: null },
    });
    expect(validateEmployee({ employee_code: "00064", full_name: "Maria Santos", hire_date: "2022-08-01", separation_date: "2022-07-31" })).toHaveProperty("error");
  });

  it("requires a first and last name that fit the HOPE columns", () => {
    expect(validateEmployee({ employee_code: "00064", full_name: "Maria", hire_date: "2022-08-01" })).toHaveProperty("error");
    expect(validateEmployee({ employee_code: "00064", full_name: "Maria Santos Dela Cruz", hire_date: "2022-08-01" })).toHaveProperty("error");
    expect(validateEmployee({ employee_code: "000640", full_name: "Maria Santos", hire_date: "2022-08-01" })).toHaveProperty("error");
  });

  it("requires positive 2-decimal salary and valid date for job history", () => {
    expect(validateJobHistory({ job_code: "ENG1", department_code: "ENG", effective_date: "2025-01-01", salary: 84000.5 })).toHaveProperty("data");
    expect(validateJobHistory({ job_code: "ENG1", department_code: "ENG", effective_date: "2025-01-01", salary: 0 })).toHaveProperty("error");
    expect(validateJobHistory({ job_code: "ENG1", department_code: "ENG", effective_date: "2025-02-30", salary: 50000 })).toHaveProperty("error");
    expect(validateJobHistory({ job_code: "ENG1", department_code: "ENG", effective_date: "2025-01-01", salary: 50000.123 })).toHaveProperty("error");
  });
});
