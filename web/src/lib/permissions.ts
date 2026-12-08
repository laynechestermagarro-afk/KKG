export type AppRole = "superadmin" | "admin" | "user";
export type AppModule =
  | "Dashboard"
  | "Customers"
  | "Products"
  | "Human Resources"
  | "Sales"
  | "Payments"
  | "Reports"
  | "User Management"
  | "System Settings";

export const SPRINT1_RIGHTS = [
  "add_customer", "edit_customer", "delete_customer",
  "add_product", "edit_product", "delete_product", "add_price", "edit_price", "delete_price",
  "add_job", "edit_job", "delete_job", "add_department", "edit_department", "delete_department",
  "add_employee", "edit_employee", "delete_employee", "view_job_history", "add_job_history", "edit_job_history", "delete_job_history",
  "add_sale", "edit_sale", "delete_sale", "view_sale_detail", "add_sale_detail", "edit_sale_detail", "delete_sale_detail",
  "view_top_customers", "view_product_master_list", "view_top_products", "view_active_employees",
  "view_all_employees", "view_employee_job_history", "view_top_sales",
] as const;

const MODULE_RIGHT_PREFIXES: Partial<Record<AppModule, readonly string[]>> = {
  Customers: ["add_customer", "edit_customer", "delete_customer"],
  Products: ["add_product", "edit_product", "delete_product", "add_price", "edit_price", "delete_price"],
  "Human Resources": ["add_job", "edit_job", "delete_job", "add_department", "edit_department", "delete_department", "add_employee", "edit_employee", "delete_employee", "view_job_history", "add_job_history", "edit_job_history", "delete_job_history"],
  Sales: ["add_sale", "edit_sale", "delete_sale", "view_sale_detail", "add_sale_detail", "edit_sale_detail", "delete_sale_detail"],
  Payments: ["add_sale", "edit_sale", "delete_sale", "view_sale_detail"],
  Reports: SPRINT1_RIGHTS.slice(29),
};

export function canAccess(
  role: AppRole,
  blocked: boolean,
  right?: (typeof SPRINT1_RIGHTS)[number] | string,
  grantedRights: readonly string[] = [],
) {
  if (blocked) return false;
  if (role === "superadmin" || role === "admin") return true;
  return right ? grantedRights.includes(right) : false;
}

export function getAccessibleModules(role: AppRole, grantedRights: readonly string[] = []): AppModule[] {
  if (role === "superadmin") {
    return ["Dashboard", "Customers", "Products", "Human Resources", "Sales", "Payments", "Reports", "User Management", "System Settings"];
  }
  if (role === "admin") {
    return ["Dashboard", "Customers", "Products", "Human Resources", "Sales", "Payments", "Reports", "User Management"];
  }

  const modules: AppModule[] = ["Dashboard"];
  for (const [module, codes] of Object.entries(MODULE_RIGHT_PREFIXES) as [AppModule, readonly string[]][]) {
    if (codes.some((code) => grantedRights.includes(code))) modules.push(module);
  }
  return modules;
}
