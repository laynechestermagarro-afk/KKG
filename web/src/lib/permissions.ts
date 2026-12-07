export type AppRole = "Superadmin" | "Admin" | "User";

export const SPRINT1_RIGHTS = [
  "CUST_ADD","CUST_EDIT","CUST_DELETE",
  "PROD_ADD","PROD_EDIT","PROD_DELETE","PRICE_ADD","PRICE_EDIT","PRICE_DELETE",
  "JOB_ADD","JOB_EDIT","JOB_DELETE","DEPT_ADD","DEPT_EDIT","DEPT_DELETE",
  "EMP_ADD","EMP_EDIT","EMP_DELETE","JOBHIST_VIEW","JOBHIST_ADD","JOBHIST_EDIT","JOBHIST_DELETE",
  "SALE_ADD","SALE_EDIT","SALE_DELETE","SALEDETAIL_VIEW","SALEDETAIL_ADD","SALEDETAIL_EDIT","SALEDETAIL_DELETE",
  "REPORT_TOP_CUSTOMERS","REPORT_PRODUCT_MASTER","REPORT_TOP_PRODUCTS","REPORT_ACTIVE_EMPLOYEES",
  "REPORT_ALL_EMPLOYEES","REPORT_EMP_JOB_HISTORY","REPORT_TOP_SALES",
] as const;

export function canAccess(
  role: AppRole,
  blocked: boolean,
  right?: (typeof SPRINT1_RIGHTS)[number],
  grantedRights: readonly string[] = [],
) {
  if (blocked) return false;
  if (role === "Superadmin") return true;
  if (role === "Admin") return true;
  return right ? grantedRights.includes(right) : true;
}
