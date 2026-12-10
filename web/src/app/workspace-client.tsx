/* eslint-disable @typescript-eslint/no-explicit-any -- Supabase relation payloads are validated at the route boundary. */
"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { HROrganizationScreens } from "@/components/hr-organization-screens";
import { calculateSaleTotal, getPriceEntryAsOf } from "@/lib/sales-pricing";
import { calculateBalance, calculateDueDate, getBalanceStatus } from "@/lib/payment-balances";
import { ReportCenter } from "@/components/report-center";
import { UserManagementScreen } from "@/components/user-management-screen";
import {
  CustomerDeleteModal,
  CustomerEmptyState,
  CustomerErrorBanner,
  CustomerLoadingSkeleton,
} from "@/components/customer-ui-states";
import { createClient as createSupabaseBrowserClient } from "@/lib/supabase/client";
import { PAYMENT_TERMS, PRODUCT_UNITS, validateCustomer } from "@/lib/catalog-validation";
import type { AppModule } from "@/lib/permissions";

type Role = "Superadmin" | "Admin" | "User";
type ModuleName =
  | "Dashboard"
  | "Customers"
  | "Products"
  | "Human Resources"
  | "Sales"
  | "Payments"
  | "Reports"
  | "User Management"
  | "System Settings";

type Customer = {
  code: string;
  name: string;
  address: string;
  terms: string;
  status: "Active" | "Inactive";
  stamp: string;
};

type Product = {
  code: string;
  description: string;
  unit: string;
  status: "Active" | "Inactive";
};

type PriceEntry = {
  id: string;
  productCode: string;
  amount: number;
  effectiveDate: string;
};

type SaleLineItem = {
  id: number;
  productCode: string;
  description: string;
  unit: string;
  quantity: number;
  unitPrice: number;
};

type SaleRecord = {
  code: string;
  customerCode: string;
  customerName: string;
  saleDate: string;
  employeeName: string;
  lineItems: SaleLineItem[];
  total: number;
  status?: "Active" | "Inactive";
  stamp?: string;
};

type PaymentMethod = "Cash" | "Bank transfer" | "Card" | "Check";

type PaymentRecord = {
  code: string;
  saleCode: string;
  customerCode: string;
  customerName: string;
  paymentDate: string;
  method: PaymentMethod;
  reference: string;
  amount: number;
};

type PaymentDraft = {
  saleCode: string;
  paymentDate: string;
  method: PaymentMethod;
  reference: string;
  amount: string;
};

type SaleDraftLine = {
  id: number;
  productCode: string;
  quantity: number;
};

type ApiCustomer = { cust_no: string; cust_name: string; address: string; pay_terms: string; is_deleted: boolean; stamp: string | null };
type ApiCustomerBalance = {
  cust_no: string;
  cust_name: string;
  pay_terms: string;
  sales_count: number;
  open_sales_count: number;
  total_sales: number;
  total_paid: number;
  outstanding_balance: number;
  overdue_balance: number;
  status: "Settled" | "Open" | "Overdue";
};
type ApiProduct = { prod_code: string; description: string; unit: string; is_deleted: boolean; stamp: string | null };
type ApiPrice = { prod_code: string; eff_date: string; unit_price: number | string; is_deleted?: boolean };

function mapCustomer(row: ApiCustomer): Customer {
  return { code: row.cust_no, name: row.cust_name, address: row.address, terms: row.pay_terms, status: row.is_deleted ? "Inactive" : "Active", stamp: row.stamp ?? "" };
}

function mapProduct(row: ApiProduct): Product {
  return { code: row.prod_code, description: row.description, unit: row.unit, status: row.is_deleted ? "Inactive" : "Active" };
}

function mapPrice(row: ApiPrice): PriceEntry {
  return { id: `${row.prod_code}::${row.eff_date}`, productCode: row.prod_code, effectiveDate: row.eff_date, amount: Number(row.unit_price) };
}

async function apiError(response: Response) {
  const body = await response.json().catch(() => ({}));
  return typeof body.error === "string" ? body.error : "The request could not be completed.";
}

type SaleDraft = {
  customerCode: string;
  saleDate: string;
  employeeCode: string;
  lineItems: SaleDraftLine[];
};

type DeleteConfirmation =
  | { kind: "customer"; customer: Customer }
  | { kind: "product"; product: Product }
  | { kind: "price"; entry: PriceEntry; productName: string };


const navItems: { label: ModuleName; displayLabel: string; description: string; icon: string; group: "Overview" | "Operations" | "Administration" }[] = [
  { label: "Dashboard", displayLabel: "Dashboard", description: "Live operations, sales & account metrics", icon: "grid", group: "Overview" },
  { label: "Customers", displayLabel: "Customers", description: "Customer directory, accounts & payment terms", icon: "users", group: "Operations" },
  { label: "Products", displayLabel: "Products", description: "Product catalog & effective-date pricing", icon: "box", group: "Operations" },
  { label: "Sales", displayLabel: "Sales", description: "Itemized transactions & sales orders", icon: "cart", group: "Operations" },
  { label: "Payments", displayLabel: "Payments", description: "Payment receipts & customer balances", icon: "wallet", group: "Operations" },
  { label: "Human Resources", displayLabel: "Human Resources", description: "Departments, jobs, employees & history", icon: "briefcase", group: "Operations" },
  { label: "Reports", displayLabel: "Reports", description: "Business analytics, PDF exports & audit logs", icon: "chart", group: "Administration" },
  { label: "User Management", displayLabel: "User Management", description: "Account approvals & module permissions", icon: "shield", group: "Administration" },
  { label: "System Settings", displayLabel: "System Settings", description: "Organization profile & system configuration", icon: "settings", group: "Administration" },
];

function Icon({ name, size = 18 }: { name: string; size?: number }) {
  const paths: Record<string, ReactNode> = {
    grid: <><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></>,
    cpu: <><rect x="6" y="6" width="12" height="12" rx="2"/><rect x="9" y="9" width="6" height="6" rx="1"/><path d="M9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4"/></>,
    users: <><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/></>,
    box: <><path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/><path d="m3.3 7 8.7 5 8.7-5M12 22V12"/></>,
    briefcase: <><rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16M2 12h20"/></>,
    cart: <><circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/></>,
    wallet: <><rect x="2" y="5" width="20" height="15" rx="2"/><path d="M2 9h20M16 15h.01M6 5V3h13"/></>,
    chart: <><path d="M3 3v18h18"/><path d="m7 16 4-4 4 3 5-8"/></>,
    shield: <><path d="M20 13c0 5-3.5 7.5-8 9-4.5-1.5-8-4-8-9V5l8-3 8 3Z"/><path d="m9 12 2 2 4-4"/></>,
    settings: <><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06-2.83 2.83-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21h-4v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06-2.83-2.83.06-.06A1.65 1.65 0 0 0 4.6 15a1.65 1.65 0 0 0-1.51-1H3v-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06 2.83-2.83.06.06A1.65 1.65 0 0 0 9 4.6a1.65 1.65 0 0 0 1-1.51V3h4v.09A1.65 1.65 0 0 0 15 4.6a1.65 1.65 0 0 0 1.82-.33l.06-.06 2.83 2.83-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21v4h-.09A1.65 1.65 0 0 0 19.4 15Z"/></>,
  };

  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>;
}

function StatusBadge({ status }: { status: "Active" | "Inactive" }) {
  return <span className={`inline-flex rounded-full px-2 py-1 text-[9px] font-bold ${status === "Active" ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700"}`}>{status}</span>;
}

function getCustomerInitials(name: string) {
  return name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase()).join("");
}

export default function WorkspaceClient({
  role,
  currentUser,
  grantedRights,
  allowedModules,
}: {
  role: Role;
  currentUser: { name: string; email: string };
  grantedRights: string[];
  allowedModules: AppModule[];
}) {
  const router = useRouter();
  const [activeModule, setActiveModule] = useState<ModuleName>("Dashboard");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [commandQuery, setCommandQuery] = useState("");
  const [commandIndex, setCommandIndex] = useState(0);
  const [customerQuery, setCustomerQuery] = useState("");
  const [customerTab, setCustomerTab] = useState<"Active" | "Inactive" | "All">("Active");
  const [customerTermsFilter, setCustomerTermsFilter] = useState<string>("All");
  const [customerModal, setCustomerModal] = useState<Customer | null>(null);
  const [customerDetails, setCustomerDetails] = useState<Customer | null>(null);
  const [customerNotice, setCustomerNotice] = useState("");
  const [customerFormError, setCustomerFormError] = useState("");
  const [customerFormBusy, setCustomerFormBusy] = useState(false);
  const [customerLoadError, setCustomerLoadError] = useState("");
  const [customersLoading, setCustomersLoading] = useState(true);
  const [customerReloadKey, setCustomerReloadKey] = useState(0);
  const [customerDeleteBusy, setCustomerDeleteBusy] = useState(false);
  const [customerDeleteError, setCustomerDeleteError] = useState("");
  const [isAddingCustomer, setIsAddingCustomer] = useState(false);
  const [productQuery, setProductQuery] = useState("");
  const [productTab, setProductTab] = useState<"Active" | "Inactive" | "All">("Active");
  const [productModal, setProductModal] = useState<Product | null>(null);
  const [isAddingProduct, setIsAddingProduct] = useState(false);
  const [priceHistoryProduct, setPriceHistoryProduct] = useState<Product | null>(null);
  const [priceForm, setPriceForm] = useState<{ productCode: string; entry: PriceEntry | null } | null>(null);
  const [priceFormError, setPriceFormError] = useState("");
  const [productFormError, setProductFormError] = useState("");
  const [productLoadError, setProductLoadError] = useState("");
  const [priceLoadError, setPriceLoadError] = useState("");
  const [productNotice, setProductNotice] = useState("");
  const [priceNotice, setPriceNotice] = useState("");
  const [deleteConfirmation, setDeleteConfirmation] = useState<DeleteConfirmation | null>(null);
  const [hrTab, setHrTab] = useState<"Employees" | "Jobs" | "Departments">("Departments");
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [customerBalances, setCustomerBalances] = useState<ApiCustomerBalance[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [priceEntries, setPriceEntries] = useState<PriceEntry[]>([]);
  const [sales, setSales] = useState<SaleRecord[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [salesQuery, setSalesQuery] = useState("");
  const [saleEmployees, setSaleEmployees] = useState<{employee_code:string;full_name:string}[]>([]);
  const [salesLoadError, setSalesLoadError] = useState("");
  const [selectedSaleCode, setSelectedSaleCode] = useState("");
  const [detailProduct, setDetailProduct] = useState("");
  const [detailQuantity, setDetailQuantity] = useState("1");
  const [editingDetail, setEditingDetail] = useState<{id:number;productCode:string;quantity:string}|null>(null);
  const [paymentTab, setPaymentTab] = useState<"Payments" | "Balances">("Payments");
  const [paymentDraft, setPaymentDraft] = useState<PaymentDraft | null>(null);
  const [paymentFormError, setPaymentFormError] = useState("");
  const [paymentNotice, setPaymentNotice] = useState("");
  const [paymentQuery, setPaymentQuery] = useState("");
  const [saleDraft, setSaleDraft] = useState<SaleDraft | null>(null);
  const [nextSaleLineId, setNextSaleLineId] = useState(2);
  const [saleFormError, setSaleFormError] = useState("");
  const [saleNotice, setSaleNotice] = useState("");

  const visibleItems = navItems.filter((item) => allowedModules.includes(item.label));
  const canRight = useCallback((code: string) => role !== "User" || grantedRights.includes(code), [grantedRights, role]);

  const loadCustomerBalances = useCallback(async () => {
    if (!allowedModules.includes("Customers") && !allowedModules.includes("Payments") && !allowedModules.includes("Sales")) return;
    try {
      const response = await fetch("/api/customers/balances", { cache: "no-store" });
      if (!response.ok) return;
      const body = await response.json();
      setCustomerBalances((body.customers ?? []) as ApiCustomerBalance[]);
    } catch {
      // Balance cards gracefully fall back to in-memory sales totals when offline.
    }
  }, [allowedModules]);

  useEffect(() => {
    if (activeModule === "Customers" || activeModule === "Payments") {
      void Promise.resolve().then(loadCustomerBalances);
    }
  }, [activeModule, loadCustomerBalances]);

  const loadSales = useCallback(async () => {
    if (!allowedModules.includes("Sales") && !allowedModules.includes("Payments")) return;
    try {
      const response = await fetch(`/api/sales?q=${encodeURIComponent(salesQuery)}`, { cache: "no-store" });
      if (!response.ok) throw new Error(await apiError(response));
      const body = await response.json();
      if (body.customers) {
        const fetchedCustomers = (body.customers as ApiCustomer[]).map(mapCustomer);
        setCustomers((current) => (current.length > 0 ? current : fetchedCustomers));
      }
      const mapped = (body.sales ?? []).map((row: any): SaleRecord => ({
        code: row.sale_no, customerCode: row.cust_no, customerName: row.customer?.cust_name ?? row.cust_no,
        saleDate: row.sale_date, employeeName: row.employee?.full_name ?? row.employee_code,
        lineItems: (row.sale_detail ?? []).map((line: any) => ({ id: line.id, productCode: line.prod_code, description: line.product?.description ?? line.prod_code, unit: line.product?.unit ?? "unit", quantity: Number(line.quantity), unitPrice: Number(line.unit_price) })), total: Number(row.total), status: row.is_deleted ? "Inactive" : "Active", stamp: row.stamp ?? "",
      }));
      setSales(mapped); setSaleEmployees(body.employees ?? []);
      setPayments((body.sales ?? []).flatMap((row: any) => (row.payment ?? []).map((p: any) => ({ code:p.payment_no,saleCode:row.sale_no,customerCode:row.cust_no,customerName:row.customer?.cust_name??row.cust_no,paymentDate:p.payment_date,method:p.method,reference:p.reference,amount:Number(p.amount) }))));
      setSalesLoadError("");
    } catch (error) { setSalesLoadError(error instanceof Error ? error.message : "Could not load sales."); }
  }, [allowedModules, salesQuery]);
  useEffect(() => {
    if (activeModule === "Sales" || activeModule === "Payments") {
      void Promise.resolve().then(loadSales);
    }
  }, [loadSales, activeModule]);

  const visibleCustomers = useMemo(() => customers.filter((customer) => {
    if (!canRight("edit_customer") && customer.status !== "Active") return false;
    if (customerTab !== "All" && canRight("edit_customer") && customer.status !== customerTab) return false;
    if (customerTermsFilter !== "All" && customer.terms !== customerTermsFilter) return false;
    const haystack = `${customer.code} ${customer.name} ${customer.address} ${customer.terms}`.toLowerCase();
    return haystack.includes(customerQuery.trim().toLowerCase());
  }), [customers, customerQuery, customerTab, customerTermsFilter, canRight]);
  const visibleProducts = useMemo(() => products.filter((product) => {
    if (!canRight("edit_product") && product.status !== "Active") return false;
    if (productTab !== "All" && canRight("edit_product") && product.status !== productTab) return false;
    return `${product.code} ${product.description} ${product.unit}`.toLowerCase().includes(productQuery.trim().toLowerCase());
  }), [products, productQuery, productTab, canRight]);

  useEffect(() => {
    if (!allowedModules.includes("Customers") && !allowedModules.includes("Sales")) return;
    let live = true;
    const timer = window.setTimeout(async () => {
      setCustomerLoadError("");
      setCustomersLoading(true);
      try {
        const params = new URLSearchParams({ q: customerQuery, status: "All" });
        if (customerTermsFilter !== "All") params.set("pay_terms", customerTermsFilter);
        const response = await fetch(`/api/customers?${params.toString()}`, { cache: "no-store" });
        if (!response.ok) throw new Error(await apiError(response));
        const result = await response.json();
        if (live) setCustomers((result.customers as ApiCustomer[]).map(mapCustomer));
      } catch (error) {
        if (live) setCustomerLoadError(error instanceof Error ? error.message : "Could not load customers.");
      } finally {
        if (live) setCustomersLoading(false);
      }
    }, 180);
    return () => { live = false; window.clearTimeout(timer); };
  }, [allowedModules, activeModule, customerQuery, customerTermsFilter, customerReloadKey]);

  useEffect(() => {
    if (!allowedModules.includes("Products") && !allowedModules.includes("Sales")) return;
    let live = true;
    const timer = window.setTimeout(async () => {
      setProductLoadError("");
      try {
        const response = await fetch(`/api/products?q=${encodeURIComponent(productQuery)}&status=All`, { cache: "no-store" });
        if (!response.ok) throw new Error(await apiError(response));
        const result = await response.json();
        if (live) {
          setProducts((result.products as ApiProduct[]).map(mapProduct));
          setPriceEntries((result.prices as ApiPrice[]).map(mapPrice));
        }
      } catch (error) {
        if (live) setProductLoadError(error instanceof Error ? error.message : "Could not load products.");
      }
    }, 180);
    return () => { live = false; window.clearTimeout(timer); };
  }, [allowedModules, activeModule, productQuery]);

  useEffect(() => {
    const productCode = priceHistoryProduct?.code;
    if (!productCode) return;
    let live = true;
    void Promise.resolve().then(async () => {
      setPriceLoadError("");
      try {
        const response = await fetch(`/api/products/${encodeURIComponent(productCode)}/prices`, { cache: "no-store" });
        if (!response.ok) throw new Error(await apiError(response));
        const result = await response.json();
        if (live) setPriceEntries((current) => [...current.filter((entry) => entry.productCode !== productCode), ...(result.prices as ApiPrice[]).map(mapPrice)]);
      } catch (error) {
        if (live) setPriceLoadError(error instanceof Error ? error.message : "Could not load price history.");
      }
    });
    return () => { live = false; };
  }, [priceHistoryProduct?.code]);
  function selectModule(module: ModuleName) {
    if (!allowedModules.includes(module)) {
      setActiveModule("Dashboard");
      return;
    }
    setActiveModule(module);
    setSidebarOpen(false);
    setNotificationsOpen(false);
  }

  function getTodayDate() {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  }

  function getSaleBalance(sale: SaleRecord) {
    return calculateBalance(sale.total, payments.filter((payment) => payment.saleCode === sale.code));
  }

  function startPaymentDraft() {
    if (!canRight("edit_sale")) return;
    const firstOpenSale = sales.find((sale) => getSaleBalance(sale) > 0);
    setPaymentDraft({
      saleCode: firstOpenSale?.code ?? "",
      paymentDate: getTodayDate(),
      method: "Bank transfer",
      reference: "",
      amount: firstOpenSale ? getSaleBalance(firstOpenSale).toFixed(2) : "",
    });
    setPaymentFormError("");
    setPaymentNotice("");
    setPaymentTab("Payments");
  }

  function updatePaymentDraft(patch: Partial<PaymentDraft>) {
    setPaymentDraft((current) => current ? { ...current, ...patch } : current);
    setPaymentFormError("");
  }

  function selectPaymentSale(saleCode: string) {
    const sale = sales.find((item) => item.code === saleCode);
    setPaymentDraft((current) => current ? {
      ...current,
      saleCode,
      amount: sale ? getSaleBalance(sale).toFixed(2) : "",
    } : current);
    setPaymentFormError("");
  }

  async function savePayment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canRight("edit_sale") || !paymentDraft) return;

    const sale = sales.find((item) => item.code === paymentDraft.saleCode);
    if (!sale) {
      setPaymentFormError("Choose a sale with an outstanding balance.");
      return;
    }

    const outstanding = getSaleBalance(sale);
    if (outstanding <= 0) {
      setPaymentFormError("This sale has no outstanding balance.");
      return;
    }
    if (!paymentDraft.paymentDate) {
      setPaymentFormError("Choose a payment date.");
      return;
    }
    const amount = Number(paymentDraft.amount);
    if (!Number.isFinite(amount) || amount <= 0) {
      setPaymentFormError("Enter a payment amount greater than zero.");
      return;
    }
    const roundedAmount = Math.round((amount + Number.EPSILON) * 100) / 100;
    if (roundedAmount > outstanding) {
      setPaymentFormError(`Payment cannot exceed the remaining balance of $${outstanding.toFixed(2)}.`);
      return;
    }

    const response = await fetch("/api/payments", {method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({sale_no:sale.code,payment_date:paymentDraft.paymentDate,method:paymentDraft.method,reference:paymentDraft.reference.trim(),amount:roundedAmount})});
    if (!response.ok) { setPaymentFormError(await apiError(response)); return; }
    const {payment} = await response.json();
    const record: PaymentRecord = { code:payment.payment_no,saleCode:sale.code,customerCode:sale.customerCode,customerName:sale.customerName,paymentDate:paymentDraft.paymentDate,method:paymentDraft.method,reference:paymentDraft.reference.trim(),amount:roundedAmount };
    await loadSales();
    await loadCustomerBalances();
    setPaymentDraft(null);
    setPaymentFormError("");
    setPaymentTab("Payments");
    setPaymentNotice(`${record.code} was recorded.`);
  }

  function startSaleDraft() {
    if (!canRight("add_sale")) return;
    setSaleDraft({
      customerCode: "",
      saleDate: getTodayDate(),
      employeeCode: saleEmployees[0]?.employee_code ?? "",
      lineItems: [{ id: 1, productCode: "", quantity: 1 }],
    });
    setNextSaleLineId(2);
    setSaleFormError("");
    setSaleNotice("");
  }

  async function saveSale(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canRight("add_sale") || !saleDraft) return;

    const customer = customers.find((item) => item.code === saleDraft.customerCode && item.status === "Active");
    if (!customer) {
      setSaleFormError("Choose an active customer before saving.");
      return;
    }
    if (!saleDraft.saleDate) {
      setSaleFormError("Choose a sales date before saving.");
      return;
    }
    if (!saleDraft.employeeCode) {
      setSaleFormError("Choose an active salesperson before saving.");
      return;
    }
    if (!saleDraft.lineItems.length) {
      setSaleFormError("Add at least one line item before saving.");
      return;
    }

    const lineItems: SaleLineItem[] = [];
    for (const [index, line] of saleDraft.lineItems.entries()) {
      const product = products.find((item) => item.code === line.productCode && item.status === "Active");
      const priceEntry = getPriceEntryAsOf(priceEntries, line.productCode, saleDraft.saleDate);
      if (!product || !priceEntry || !Number.isFinite(priceEntry.amount) || priceEntry.amount <= 0) {
        setSaleFormError(`Choose an active product with a price effective on the sales date for line ${index + 1}.`);
        return;
      }
      if (!Number.isInteger(line.quantity) || line.quantity < 1) {
        setSaleFormError(`Enter a whole-number quantity of at least 1 for line ${index + 1}.`);
        return;
      }
      lineItems.push({
        id: line.id,
        productCode: product.code,
        description: product.description,
        unit: product.unit,
        quantity: line.quantity,
        unitPrice: priceEntry.amount,
      });
    }

    const response=await fetch("/api/sales",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({cust_no:customer.code,employee_code:saleDraft.employeeCode,sale_date:saleDraft.saleDate,lines:saleDraft.lineItems.map(line=>({prod_code:line.productCode,quantity:line.quantity}))})});
    if(!response.ok){setSaleFormError(await apiError(response));return;}
    const result=await response.json();
    await loadSales();
    setSaleDraft(null);
    setSaleFormError("");
    setSaleNotice(`${result.sale.sale_no} was added.`);
  }

  async function saveCustomer(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (customerFormBusy) return;
    const editingCustomer = customerModal;
    const requiredRight = editingCustomer ? "edit_customer" : "add_customer";
    if (!canRight(requiredRight)) {
      setCustomerFormError(`You do not have permission to ${editingCustomer ? "edit" : "add"} customers.`);
      return;
    }
    const form = new FormData(event.currentTarget);
    const payload = {
      cust_name: String(form.get("name") ?? "").trim(),
      address: String(form.get("address") ?? "").trim(),
      pay_terms: String(form.get("terms") ?? ""),
      ...(editingCustomer ? { cust_no: editingCustomer.code } : {}),
    };
    const validated = validateCustomer({ ...payload, cust_no: editingCustomer?.code ?? "C-000" });
    if ("error" in validated) {
      setCustomerFormError(validated.error ?? "Check the customer fields and try again.");
      return;
    }
    setCustomerFormError("");
    setCustomerFormBusy(true);
    try {
      const response = await fetch(editingCustomer ? `/api/customers/${encodeURIComponent(editingCustomer.code)}` : "/api/customers", {
        method: editingCustomer ? "PATCH" : "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!response.ok) { setCustomerFormError(await apiError(response)); return; }
      const result = await response.json();
      const record = mapCustomer(result.customer as ApiCustomer);
      setCustomers((current) => editingCustomer
        ? current.map((customer) => customer.code === editingCustomer.code ? record : customer)
        : [record, ...current]);
      setCustomerModal(null);
      setIsAddingCustomer(false);
      if (!editingCustomer) { setCustomerQuery(""); setCustomerTermsFilter("All"); setCustomerTab("Active"); }
      setCustomerNotice(`${record.name} was ${editingCustomer ? "updated" : "added"}.`);
    } finally {
      setCustomerFormBusy(false);
    }
  }

  async function toggleCustomer(customer: Customer): Promise<string | null> {
    const action = customer.status === "Active" ? "delete" : "restore";
    const requiredRight = action === "delete" ? "delete_customer" : "edit_customer";
    if (!canRight(requiredRight)) {
      const message = `You do not have permission to ${action} customers.`;
      setCustomerLoadError(message);
      return message;
    }
    setCustomerLoadError("");
    setCustomerNotice("");
    try {
      const response = await fetch(`/api/customers/${encodeURIComponent(customer.code)}`, {
        method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ action }),
      });
      if (!response.ok) {
        const message = await apiError(response);
        setCustomerLoadError(message);
        return message;
      }
      const result = await response.json();
      const updated = mapCustomer(result.customer as ApiCustomer);
      setCustomers((current) => current.map((item) => item.code === customer.code ? updated : item));
      setCustomerNotice(`${customer.name} was ${action === "delete" ? "deleted" : "restored"}.`);
      return null;
    } catch {
      const message = "Could not update customer. Check your connection and try again.";
      setCustomerLoadError(message);
      return message;
    }
  }

  async function saveProduct(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const editingProduct = productModal;
    const payload = { description: String(form.get("description") ?? "").trim(), unit: String(form.get("unit") ?? "").trim() };
    setProductFormError("");
    const response = await fetch(editingProduct ? `/api/products/${encodeURIComponent(editingProduct.code)}` : "/api/products", {
      method: editingProduct ? "PATCH" : "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!response.ok) { setProductFormError(await apiError(response)); return; }
    const result = await response.json();
    const record = mapProduct(result.product as ApiProduct);
    setProducts((current) => editingProduct
      ? current.map((product) => product.code === editingProduct.code ? record : product)
      : [record, ...current]);
    setProductModal(null);
    setIsAddingProduct(false);
    if (!editingProduct) { setProductQuery(""); setProductTab("Active"); }
    setProductNotice(`${record.code} ${editingProduct ? "was updated" : "was added"}.`);
  }

  async function toggleProduct(product: Product) {
    try {
      const action = product.status === "Active" ? "delete" : "restore";
      const response = await fetch(`/api/products/${encodeURIComponent(product.code)}`, {
        method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ action }),
      });
      if (!response.ok) { setProductLoadError(await apiError(response)); return; }
      const result = await response.json();
      const updated = mapProduct(result.product as ApiProduct);
      setProducts((current) => current.map((item) => item.code === product.code ? updated : item));
      setProductNotice(`${product.description} was ${action === "delete" ? "deleted" : "restored"}.`);
    } catch { setProductLoadError("Could not update product. Check your connection and try again."); }
  }

  async function savePrice(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!priceForm) return;
    const form = new FormData(event.currentTarget);
    const amount = Number(form.get("amount"));
    const effectiveDate = String(form.get("effectiveDate") ?? "");
    if (!Number.isFinite(amount) || amount <= 0 || !effectiveDate) {
      setPriceFormError("Enter a price greater than zero and an effective date.");
      return;
    }
    const duplicateDate = priceEntries.some((entry) => entry.productCode === priceForm.productCode && entry.effectiveDate === effectiveDate && entry.id !== priceForm.entry?.id);
    if (duplicateDate) { setPriceFormError("A price record already exists for that effective date."); return; }
    setPriceFormError("");
    const response = await fetch(`/api/products/${encodeURIComponent(priceForm.productCode)}/prices`, {
      method: priceForm.entry ? "PATCH" : "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ eff_date: effectiveDate, unit_price: amount, ...(priceForm.entry ? { original_eff_date: priceForm.entry.effectiveDate } : {}) }),
    });
    if (!response.ok) { setPriceFormError(await apiError(response)); return; }
    const result = await response.json();
    const record = mapPrice(result.price as ApiPrice);
    setPriceEntries((current) => [...current.filter((entry) => entry.id !== priceForm.entry?.id && entry.id !== record.id), record]);
    setPriceNotice(`Price effective ${effectiveDate} was ${priceForm.entry ? "updated" : "added"}.`);
    setPriceForm(null);
  }

  async function deletePrice(entry: PriceEntry) {
    try {
      const response = await fetch(`/api/products/${encodeURIComponent(entry.productCode)}/prices?effectiveDate=${encodeURIComponent(entry.effectiveDate)}`, { method: "DELETE" });
      if (!response.ok) { setPriceLoadError(await apiError(response)); return; }
      setPriceEntries((current) => current.filter((item) => item.id !== entry.id));
      setPriceNotice(`Price effective ${entry.effectiveDate} was deleted.`);
    } catch { setPriceLoadError("Could not delete price. Check your connection and try again."); }
  }

  async function confirmPendingDelete() {
    if (!deleteConfirmation) return;
    if (deleteConfirmation.kind === "customer") {
      setCustomerDeleteBusy(true);
      setCustomerDeleteError("");
      const errorMessage = await toggleCustomer(deleteConfirmation.customer);
      setCustomerDeleteBusy(false);
      if (errorMessage) {
        setCustomerDeleteError(errorMessage);
        return;
      }
      setDeleteConfirmation(null);
      return;
    }
    if (deleteConfirmation.kind === "product") await toggleProduct(deleteConfirmation.product);
    if (deleteConfirmation.kind === "price") await deletePrice(deleteConfirmation.entry);
    setDeleteConfirmation(null);
  }

  function renderDeleteConfirmation() {
    if (!deleteConfirmation) return null;
    if (deleteConfirmation.kind === "customer") {
      return (
        <CustomerDeleteModal
          customer={deleteConfirmation.customer}
          busy={customerDeleteBusy}
          error={customerDeleteError}
          onCancel={() => {
            setCustomerDeleteError("");
            setDeleteConfirmation(null);
          }}
          onConfirm={() => { void confirmPendingDelete(); }}
        />
      );
    }
    const isPrice = deleteConfirmation.kind === "price";
    const subject = deleteConfirmation.kind === "product"
      ? deleteConfirmation.product.description
      : `${deleteConfirmation.productName} · ${deleteConfirmation.entry.effectiveDate}`;
    const title = isPrice
      ? "Delete this price record?"
      : "Delete this product?";

    return (
      <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-[2px]" onMouseDown={(event) => { if (event.target === event.currentTarget) setDeleteConfirmation(null); }} onKeyDown={(event) => { if (event.key === "Escape") { event.stopPropagation(); setDeleteConfirmation(null); } }}>
        <section role="alertdialog" aria-modal="true" aria-labelledby="delete-confirmation-title" aria-describedby="delete-confirmation-description" className="w-full max-w-[440px] overflow-hidden rounded-[15px] border border-white/70 bg-white shadow-[0_28px_90px_rgba(15,23,42,.32)]">
          <div className="p-5 sm:p-6">
            <span className={`flex h-10 w-10 items-center justify-center rounded-full ${isPrice ? "bg-rose-50 text-rose-600" : "bg-amber-50 text-amber-700"}`}><Icon name={isPrice ? "settings" : "shield"} size={17}/></span>
            <h2 id="delete-confirmation-title" className="mt-4 text-[15px] font-bold text-slate-900">{title}</h2>
            <p className="mt-2 text-[10px] leading-5 text-slate-600"><strong className="text-slate-800">{subject}</strong></p>
            <p id="delete-confirmation-description" className="mt-1 text-[9px] leading-5 text-slate-500">{isPrice
              ? "This removes the price from the active timeline while retaining its history. If it is current, the previous effective price becomes current."
              : "This removes the record from active lists. The record and its history are retained, and an administrator can restore it later."}</p>
          </div>
          <footer className="flex justify-end gap-2 border-t border-slate-100 bg-slate-50/60 px-5 py-3 sm:px-6">
            <button type="button" autoFocus onClick={() => setDeleteConfirmation(null)} className="h-9 rounded-[8px] border border-slate-200 bg-white px-3 text-[9px] font-bold text-slate-600 transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-200">Cancel</button>
            <button type="button" onClick={() => { void confirmPendingDelete(); }} className={`h-9 rounded-[8px] px-4 text-[9px] font-bold text-white transition focus-visible:outline-none focus-visible:ring-4 ${isPrice ? "bg-rose-600 hover:bg-rose-700 focus-visible:ring-rose-200" : "bg-rose-600 hover:bg-rose-700 focus-visible:ring-rose-200"}`}>{isPrice ? "Delete price record" : "Delete record"}</button>
          </footer>
        </section>
      </div>
    );
  }

  const dashboardToday = getTodayDate();
  const activeCustomersCount = customers.filter((customer) => customer.status === "Active").length;
  const activeProductsList = products.filter((product) => product.status === "Active");
  const unpricedActiveProducts = activeProductsList.filter((product) => !getPriceEntryAsOf(priceEntries, product.code, dashboardToday)).length;
  const activeSalesList = sales.filter((sale) => sale.status !== "Inactive");
  const totalSalesRevenue = calculateSaleTotal(activeSalesList.map((sale) => ({ quantity: 1, unitPrice: sale.total })));
  const totalCollectedRevenue = payments.reduce((sum, payment) => sum + payment.amount, 0);
  const openSalesCount = activeSalesList.filter((sale) => {
    const salePayments = payments.filter((payment) => payment.saleCode === sale.code);
    return calculateBalance(sale.total, salePayments) > 0;
  }).length;
  const totalOutstandingRevenue = Math.max(0, totalSalesRevenue - totalCollectedRevenue);
  const collectionPercent = totalSalesRevenue > 0
    ? Math.min(100, Math.round((totalCollectedRevenue / totalSalesRevenue) * 100))
    : 100;

  const formatMoneyCompact = (amount: number) => new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: amount >= 1000 ? 0 : 2,
  }).format(amount);

  const formatShortDate = (date: string) => new Date(`${date}T12:00:00`).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });

  useEffect(() => {
    function handleCommandShortcut(event: KeyboardEvent) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setCommandOpen((open) => {
          if (open) setCommandQuery("");
          return !open;
        });
      } else if (event.key === "Escape") {
        setCommandOpen(false);
        setCommandQuery("");
      }
    }
    window.addEventListener("keydown", handleCommandShortcut);
    return () => window.removeEventListener("keydown", handleCommandShortcut);
  }, []);

  const kpis = [
    {
      label: "Active Customers",
      value: String(activeCustomersCount),
      detail: `${customers.length} total customer accounts`,
      icon: "users",
      color: "bg-sky-50 text-sky-600 ring-1 ring-cyan-400/25",
      accentBar: "from-cyan-400 to-sky-500",
    },
    {
      label: "Active Products",
      value: String(activeProductsList.length),
      detail: unpricedActiveProducts > 0 ? `${unpricedActiveProducts} needing an effective price` : "All active products priced",
      icon: "box",
      color: "bg-indigo-50 text-indigo-600 ring-1 ring-indigo-400/25",
      accentBar: "from-indigo-400 to-violet-500",
    },
    {
      label: "Sales Orders",
      value: String(activeSalesList.length),
      detail: openSalesCount > 0 ? `${openSalesCount} with balance due` : "All orders settled",
      icon: "cart",
      color: "bg-amber-50 text-amber-600 ring-1 ring-amber-400/25",
      accentBar: "from-amber-400 to-orange-500",
    },
    {
      label: "Total Revenue",
      value: formatMoneyCompact(totalSalesRevenue),
      detail: `${formatMoneyCompact(totalCollectedRevenue)} collected`,
      icon: "chart",
      color: "bg-emerald-50 text-emerald-600 ring-1 ring-emerald-400/25",
      accentBar: "from-emerald-400 to-teal-500",
    },
  ];

  const recentOrders = [...activeSalesList]
    .sort((left, right) => right.saleDate.localeCompare(left.saleDate))
    .slice(0, 6)
    .map((sale) => {
      const paid = payments
        .filter((payment) => payment.saleCode === sale.code)
        .reduce((sum, payment) => sum + payment.amount, 0);
      const balance = calculateBalance(sale.total, [{ amount: paid }]);
      const status = balance <= 0 ? "Paid" : paid > 0 ? "Partial" : "Unpaid";
      const firstItem = sale.lineItems[0]?.description;
      const summary = firstItem
        ? sale.lineItems.length > 1
          ? `${firstItem} +${sale.lineItems.length - 1} more`
          : firstItem
        : `${sale.lineItems.length || 0} line items`;
      return {
        code: sale.code,
        customer: sale.customerName,
        detail: summary,
        amount: formatMoneyCompact(sale.total),
        status,
        date: formatShortDate(sale.saleDate),
      };
    });

  const shopAlerts = [
    ...(unpricedActiveProducts > 0
      ? [`${unpricedActiveProducts} active product${unpricedActiveProducts === 1 ? "" : "s"} missing a current price.`]
      : []),
    ...(openSalesCount > 0
      ? [`${openSalesCount} open order${openSalesCount === 1 ? "" : "s"} totaling ${formatMoneyCompact(totalOutstandingRevenue)} remaining due.`]
      : []),
  ];

  const activeNavMeta = navItems.find((item) => item.label === activeModule) ?? navItems[0];

  function renderDashboard() {
    return (
      <div className="mx-auto max-w-[1500px] space-y-6 p-5 md:p-8">
        <section
          data-dashboard-hero
          className="kkg-circuit-grid relative overflow-hidden rounded-[20px] border border-sky-400/20 px-6 py-6 text-white sm:px-8 sm:py-7"
        >
          <div aria-hidden="true" className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-sky-400/20 blur-3xl" />
          <div aria-hidden="true" className="pointer-events-none absolute bottom-[-5rem] left-[32%] h-52 w-52 rounded-full bg-cyan-400/15 blur-3xl" />
          <div className="relative flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex items-start gap-4">
              <span className="hidden h-14 w-14 shrink-0 items-center justify-center rounded-[15px] bg-gradient-to-br from-[#38bdf8] via-[#2563eb] to-[#0f766e] text-[24px] font-black text-white shadow-[0_10px_28px_rgba(37,99,235,0.38)] ring-1 ring-white/20 sm:inline-flex">
                H
              </span>
              <div>
                <div className="inline-flex items-center gap-2 rounded-full border border-sky-400/25 bg-sky-400/10 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.16em] text-cyan-200">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_8px_#34d399]" />
                  Hope Technologies ERP · Live Workspace
                </div>
                <h1 className="mt-2.5 text-[26px] font-bold tracking-tight text-white md:text-[30px]">
                  Welcome back, {currentUser.name || "User"}
                </h1>
                <p className="mt-1.5 max-w-[600px] text-[13px] text-slate-300">
                  A clear view of your customers, catalog, sales transactions, balances, and operations in real time.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2.5">
              {allowedModules.includes("Sales") && canRight("add_sale") && (
                <button
                  type="button"
                  onClick={() => {
                    selectModule("Sales");
                    startSaleDraft();
                  }}
                  className="inline-flex h-11 items-center gap-2 rounded-[11px] bg-sky-500 px-4 text-[12px] font-bold text-white shadow-[0_8px_22px_rgba(14,165,233,0.35)] transition hover:bg-sky-400"
                >
                  <Icon name="cart" size={15} />
                  New Sale
                </button>
              )}
              {allowedModules.includes("Products") && canRight("add_product") && (
                <button
                  type="button"
                  onClick={() => {
                    selectModule("Products");
                    setProductFormError("");
                    setProductModal(null);
                    setIsAddingProduct(true);
                  }}
                  className="inline-flex h-11 items-center gap-2 rounded-[11px] border border-white/20 bg-white/10 px-4 text-[12px] font-semibold text-white backdrop-blur-sm transition hover:bg-white/20"
                >
                  <Icon name="box" size={15} />
                  Add Product
                </button>
              )}
              {allowedModules.includes("Reports") && (
                <button
                  type="button"
                  onClick={() => selectModule("Reports")}
                  className="inline-flex h-11 items-center gap-2 rounded-[11px] border border-white/15 bg-slate-900/40 px-4 text-[12px] font-semibold text-sky-100 transition hover:bg-slate-900/70"
                >
                  <Icon name="chart" size={15} />
                  View Reports
                </button>
              )}
            </div>
          </div>
        </section>

        <section aria-labelledby="dashboard-kpi-heading">
          <div className="mb-3 flex items-center justify-between gap-3">
            <h2 id="dashboard-kpi-heading" className="text-[14px] font-bold text-slate-800">Key Indicators</h2>
            <span className="font-mono text-[11px] font-medium text-slate-500">LIVE TELEMETRY</span>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {kpis.map((item) => (
              <article key={item.label} className="relative overflow-hidden rounded-[16px] border border-slate-200 bg-white p-5 transition hover:-translate-y-0.5 hover:border-cyan-400/40">
                <div aria-hidden="true" className={`absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r ${item.accentBar} opacity-80`} />
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-slate-500">{item.label}</div>
                    <div className="mt-2 font-mono text-[28px] font-extrabold tracking-tight tabular-nums text-slate-900">{item.value}</div>
                    <div className="mt-1.5 text-[11px] font-medium text-slate-500">{item.detail}</div>
                  </div>
                  <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] ${item.color}`}>
                    <Icon name={item.icon} size={18} />
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_310px]">
          <article className="overflow-hidden rounded-[16px] border border-slate-200 bg-white">
            <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
              <div>
                <h2 className="text-[15px] font-bold text-slate-900">Recent Orders</h2>
                <p className="mt-0.5 text-[12px] text-slate-500">The latest transactions across your workspace.</p>
              </div>
              {allowedModules.includes("Sales") && (
                <button type="button" onClick={() => selectModule("Sales")} className="inline-flex h-9 items-center gap-1 rounded-[9px] px-3 text-[12px] font-bold text-sky-700 transition hover:bg-sky-50">
                  All orders <span aria-hidden="true">→</span>
                </button>
              )}
            </div>
            {recentOrders.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[660px] text-left">
                  <thead>
                    <tr className="h-10 bg-slate-50 text-[11px] font-bold uppercase tracking-[0.08em] text-slate-500">
                      <th className="px-5">Order</th>
                      <th className="px-3">Customer</th>
                      <th className="px-3">Items</th>
                      <th className="px-3 text-right">Total</th>
                      <th className="px-3">Payment</th>
                      <th className="px-5">Date</th>
                    </tr>
                  </thead>
                  <tbody>
                    {recentOrders.map((row) => (
                      <tr key={row.code} className="h-[56px] border-t border-slate-100 text-[12px] transition hover:bg-sky-50/40">
                        <td className="px-5">
                          <button
                            type="button"
                            onClick={() => {
                              selectModule("Sales");
                              setSelectedSaleCode(row.code);
                            }}
                            className="font-mono font-bold text-sky-700 hover:underline"
                          >
                            {row.code}
                          </button>
                        </td>
                        <td className="px-3 font-semibold text-slate-800">{row.customer}</td>
                        <td className="max-w-[240px] truncate px-3 text-slate-600">{row.detail}</td>
                        <td className="px-3 text-right font-bold text-slate-900">{row.amount}</td>
                        <td className="px-3">
                          <span className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-bold ${row.status === "Paid" ? "bg-emerald-50 text-emerald-700" : row.status === "Partial" ? "bg-sky-50 text-sky-700" : "bg-amber-50 text-amber-700"}`}>
                            {row.status}
                          </span>
                        </td>
                        <td className="px-5 text-slate-500">{row.date}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="px-6 py-12 text-center">
                <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-sky-50 text-sky-600">
                  <Icon name="cart" size={20} />
                </span>
                <p className="mt-3 text-[13px] font-bold text-slate-800">No sales recorded yet</p>
                <p className="mt-1 text-[12px] text-slate-500">Create your first sale to see live order activity here.</p>
                {allowedModules.includes("Sales") && canRight("add_sale") && (
                  <button
                    type="button"
                    onClick={() => {
                      selectModule("Sales");
                      startSaleDraft();
                    }}
                    className="mt-4 inline-flex h-10 items-center gap-2 rounded-[10px] bg-[#2563eb] px-4 text-[12px] font-bold text-white"
                  >
                    + Create first sale
                  </button>
                )}
              </div>
            )}
          </article>

          <div className="space-y-4">
            <aside className="rounded-[16px] border border-slate-200 bg-white p-5">
              <h2 className="text-[14px] font-bold text-slate-900">Quick Actions</h2>
              <p className="mt-0.5 text-[11px] text-slate-500">Go straight to a workspace tool.</p>
              <div className="mt-3.5 space-y-2">
                {([
                  ["cart", "Create sale", "Sales", "add_sale"],
                  ["box", "Add product", "Products", "add_product"],
                  ["users", "Add customer", "Customers", "add_customer"],
                  ["wallet", "Record payment", "Payments", "edit_sale"],
                  ["chart", "Generate report", "Reports", null],
                ] as [string, string, ModuleName, string | null][])
                  .filter(([, , module, right]) => allowedModules.includes(module) && (!right || canRight(right)))
                  .map(([icon, label, module]) => (
                    <button
                      key={label}
                      type="button"
                      onClick={() => {
                        selectModule(module);
                        if (label === "Create sale") startSaleDraft();
                        if (label === "Add product") { setProductFormError(""); setProductModal(null); setIsAddingProduct(true); }
                        if (label === "Add customer") { setCustomerFormError(""); setCustomerModal(null); setIsAddingCustomer(true); }
                      }}
                      className="group flex h-11 w-full items-center gap-3 rounded-[11px] border border-slate-100 bg-slate-50/70 px-3 text-left text-[12px] font-semibold text-slate-700 transition hover:border-sky-200 hover:bg-sky-50/70 hover:text-sky-800"
                    >
                      <span className="flex h-8 w-8 items-center justify-center rounded-[9px] bg-white text-slate-500 shadow-sm transition group-hover:text-sky-600">
                        <Icon name={icon} size={15} />
                      </span>
                      <span className="flex-1">{label}</span>
                      <span aria-hidden="true" className="text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-sky-600">→</span>
                    </button>
                  ))}
              </div>
            </aside>

            <aside className="rounded-[16px] border border-slate-200 bg-white p-5">
              <div className="flex items-center justify-between">
                <h2 className="text-[14px] font-bold text-slate-900">Payment Collection</h2>
                <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">{collectionPercent}%</span>
              </div>
              <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                <div className="h-full rounded-full bg-gradient-to-r from-sky-500 to-emerald-500 transition-all" style={{ width: `${collectionPercent}%` }} />
              </div>
              <dl className="mt-4 space-y-2 text-[12px]">
                <div className="flex justify-between">
                  <dt className="text-slate-500">Collected</dt>
                  <dd className="font-bold text-emerald-700">{formatMoneyCompact(totalCollectedRevenue)}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-500">Outstanding</dt>
                  <dd className="font-bold text-slate-900">{formatMoneyCompact(totalOutstandingRevenue)}</dd>
                </div>
              </dl>
            </aside>
          </div>
        </section>

        <section aria-labelledby="workspace-modules-heading">
          <div className="mb-3">
            <h2 id="workspace-modules-heading" className="text-[14px] font-bold text-slate-800">Your Modules</h2>
            <p className="mt-0.5 text-[12px] text-slate-500">Available areas for your account.</p>
          </div>
          <div className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
            {visibleItems.filter((item) => item.label !== "Dashboard").map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={() => selectModule(item.label)}
                className="group flex min-h-[92px] items-center gap-3.5 rounded-[15px] border border-slate-200 bg-white p-4 text-left transition hover:-translate-y-0.5 hover:border-sky-300 hover:shadow-md focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-sky-100"
              >
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[12px] bg-sky-50 text-sky-700 ring-1 ring-sky-100 transition group-hover:bg-sky-600 group-hover:text-white">
                  <Icon name={item.icon} size={19} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[13px] font-bold text-slate-900">{item.displayLabel}</span>
                  <span className="mt-0.5 block text-[11px] leading-4 text-slate-500">{item.description}</span>
                </span>
                <span aria-hidden="true" className="text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-sky-600">→</span>
              </button>
            ))}
          </div>
        </section>
      </div>
    );
  }

  function renderCustomers() {
    const canManageCustomers = canRight("edit_customer") || canRight("delete_customer");
    const canFilterCustomers = canRight("edit_customer");
    const activeCount = customers.filter((customer) => customer.status === "Active").length;
    const inactiveCount = customers.length - activeCount;
    const counts = {
      Active: activeCount,
      Inactive: inactiveCount,
      All: customers.length,
    };
    const summaryCards = !canFilterCustomers
      ? [{ label: "Available customers", value: activeCount, detail: "Active records visible to your account" }]
      : [
          { label: "Total customers", value: customers.length, detail: "All customer records" },
          { label: "Active", value: activeCount, detail: "Available for new transactions" },
          { label: "Inactive", value: inactiveCount, detail: "Deactivated, retained records" },
        ];

    function closeCustomerDialogs() {
      setCustomerModal(null);
      setCustomerDetails(null);
      setIsAddingCustomer(false);
      setCustomerFormError("");
    }

    return (
      <div className="mx-auto max-w-[1500px] space-y-5 p-5 md:p-8">
        <section className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-[9px] font-bold uppercase tracking-[.16em] text-sky-700">Relationships / directory</p>
            <h1 className="mt-1 text-[24px] font-bold tracking-[-.04em] text-slate-900">Customers</h1>
            <p className="mt-1 text-[12px] text-slate-500">Keep customer records and payment terms clear and up to date.</p>
          </div>
          {canRight("add_customer") && <button type="button" onClick={() => { setCustomerFormError(""); setCustomerModal(null); setIsAddingCustomer(true); }} className="inline-flex h-10 items-center justify-center gap-2 rounded-[9px] bg-[#2563eb] px-4 text-[11px] font-bold text-white shadow-[0_6px_16px_rgba(37,99,235,.18)] transition hover:bg-[#1d4ed8] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-200">
            <span aria-hidden="true" className="text-[16px] leading-none">+</span> Add customer
          </button>}
        </section>

        <CustomerErrorBanner
          message={customerLoadError}
          onRetry={() => setCustomerReloadKey((value) => value + 1)}
          onDismiss={() => setCustomerLoadError("")}
        />
        {customerNotice && <div role="status" aria-live="polite" className="flex items-center justify-between gap-3 rounded-[10px] border border-emerald-100 bg-emerald-50 px-4 py-3 text-[11px] text-emerald-800">
          <span>{customerNotice}</span>
          <button type="button" aria-label="Dismiss customer update" onClick={() => setCustomerNotice("")} className="flex h-7 w-7 items-center justify-center rounded-full text-emerald-700 hover:bg-emerald-100">×</button>
        </div>}

        <section aria-label="Customer summary" className={`grid gap-3 ${summaryCards.length === 1 ? "grid-cols-1 sm:max-w-sm" : "grid-cols-1 sm:grid-cols-3"}`}>
          {summaryCards.map((card, index) => <article key={card.label} className="rounded-[12px] border border-[#e7eaf0] bg-white p-4 shadow-[0_3px_12px_rgba(15,23,42,.025)]">
            <div className="flex items-center justify-between">
              <p className="text-[10px] font-semibold text-slate-500">{card.label}</p>
              <span className={`flex h-8 w-8 items-center justify-center rounded-[9px] ${index === 0 ? "bg-blue-50 text-blue-600" : index === 1 ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"}`}><Icon name="users" size={15}/></span>
            </div>
            <p className="mt-2 text-[24px] font-bold tracking-tight text-slate-900">{card.value}</p>
            <p className="mt-1 text-[9px] text-slate-400">{card.detail}</p>
          </article>)}
        </section>

        <section className="overflow-hidden rounded-[13px] border border-[#e7eaf0] bg-white shadow-[0_3px_12px_rgba(15,23,42,.025)]">
          <div className="flex flex-col gap-4 border-b border-slate-100 px-5 py-4 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <h2 className="text-[13px] font-bold text-slate-800">Customer directory</h2>
              <p className="mt-1 text-[10px] text-slate-400">Search records by customer name, number, address, or payment terms.</p>
            </div>
            <div className="flex w-full flex-col gap-2 sm:flex-row lg:w-auto">
              <label className="relative block w-full lg:w-[280px]">
                <span className="sr-only">Search customers</span>
                <svg aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></svg>
                <input aria-label="Search customers" value={customerQuery} onChange={(event) => setCustomerQuery(event.target.value)} placeholder="Search customers..." className="h-10 w-full rounded-[9px] border border-slate-200 bg-white pl-9 pr-8 text-[12px] text-slate-800 outline-none transition placeholder:text-slate-400 hover:border-slate-300 focus:border-blue-500 focus:ring-4 focus:ring-blue-100/70"/>
                {customerQuery && <button type="button" aria-label="Clear customer search" onClick={() => setCustomerQuery("")} className="absolute right-2 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full text-slate-400 hover:bg-slate-100 hover:text-slate-700">×</button>}
              </label>
              <label className="block w-full sm:w-[160px]">
                <span className="sr-only">Filter customers by payment terms</span>
                <select aria-label="Filter customers by payment terms" value={customerTermsFilter} onChange={(event) => setCustomerTermsFilter(event.target.value)} className="h-10 w-full rounded-[9px] border border-slate-200 bg-white px-3 text-[11px] font-semibold text-slate-700 outline-none transition hover:border-slate-300 focus:border-blue-500 focus:ring-4 focus:ring-blue-100/70">
                  <option value="All">All terms</option>
                  {PAYMENT_TERMS.map((term) => <option key={term} value={term}>{term}</option>)}
                </select>
              </label>
            </div>
          </div>

          <div className="flex flex-col gap-3 border-b border-slate-100 px-5 py-3 sm:flex-row sm:items-center sm:justify-between">
            {canFilterCustomers ? <div role="group" aria-label="Filter customers by status" className="flex w-fit rounded-[9px] border border-slate-200 p-1">
              {(["Active", "Inactive", "All"] as const).map((tab) => <button key={tab} type="button" aria-pressed={customerTab === tab} onClick={() => setCustomerTab(tab)} className={`h-8 rounded-[6px] px-3 text-[10px] font-bold transition ${customerTab === tab ? "bg-blue-50 text-[#1d4ed8]" : "text-slate-500 hover:bg-slate-50 hover:text-slate-800"}`}>
                {tab}<span className="ml-1.5 rounded-full bg-white/80 px-1.5 py-0.5 text-[9px]">{counts[tab]}</span>
              </button>)}
            </div> : <p className="text-[10px] font-semibold text-slate-500">Showing active customer records</p>}
            <p className="text-[10px] text-slate-400">Showing <strong className="text-slate-700">{visibleCustomers.length}</strong> of {!canFilterCustomers ? activeCount : customerTab === "All" ? customers.length : counts[customerTab]}</p>
          </div>

          <div className="overflow-x-auto">
            {customersLoading && customers.length === 0 ? (
              <CustomerLoadingSkeleton />
            ) : visibleCustomers.length > 0 ? (
            <table className="w-full min-w-[900px] text-left">
              <thead><tr className="h-10 bg-[#f8fafc] text-[8px] font-bold uppercase tracking-[.1em] text-slate-400">
                <th scope="col" className="px-5">Customer</th>
                <th scope="col" className="px-3">Business address</th>
                <th scope="col" className="px-3">Payment terms</th>
                {canManageCustomers && <><th scope="col" className="px-3">Status</th><th scope="col" className="px-3">Last activity</th></>}
                <th scope="col" className="px-5 text-right">Actions</th>
              </tr></thead>
              <tbody>
                {visibleCustomers.map((customer) => <tr key={customer.code} className={`h-[68px] border-t border-slate-100 text-[11px] transition hover:bg-slate-50/60 ${customer.status === "Inactive" ? "bg-slate-50/60" : ""}`}>
                  <td className="px-5">
                    <div className="flex items-center gap-3">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-blue-50 text-[9px] font-bold text-[#1d4ed8]">{getCustomerInitials(customer.name)}</span>
                      <span><span className="block font-semibold text-slate-800">{customer.name}</span><span className="mt-0.5 block text-[9px] text-slate-400">{customer.code}</span></span>
                    </div>
                  </td>
                  <td className="max-w-[260px] px-3 text-slate-500"><span className="block truncate">{customer.address || "No address on file"}</span></td>
                  <td className="px-3"><span className="inline-flex rounded-full bg-slate-100 px-2.5 py-1 text-[9px] font-semibold text-slate-600">{customer.terms}</span></td>
                  {canManageCustomers && <><td className="px-3"><StatusBadge status={customer.status}/></td><td className="max-w-[200px] px-3 text-[9px] leading-4 text-slate-400">{customer.stamp}</td></>}
                  <td className="px-5">
                    <div className="flex items-center justify-end gap-1">
                      <button type="button" aria-label={`View ${customer.name}`} onClick={() => setCustomerDetails(customer)} className="rounded-[7px] px-2.5 py-1.5 text-[9px] font-bold text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400">View</button>
                      {(canRight("edit_customer") || (customer.status === "Active" && canRight("delete_customer")) || (customer.status === "Inactive" && canRight("edit_customer"))) && <>
                        {canRight("edit_customer") && <button type="button" aria-label={`Edit ${customer.name}`} onClick={() => { setCustomerFormError(""); setCustomerModal(customer); }} className="rounded-[7px] px-2.5 py-1.5 text-[9px] font-bold text-[#1d4ed8] transition hover:bg-blue-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400">Edit</button>}
                        {customer.status === "Active" ? canRight("delete_customer") && <button type="button" aria-label={`Delete ${customer.name}`} onClick={() => { setCustomerDeleteError(""); setDeleteConfirmation({ kind: "customer", customer }); }} className="rounded-[7px] px-2.5 py-1.5 text-[9px] font-bold text-rose-600 hover:bg-rose-50">Delete</button> : canRight("edit_customer") && <button type="button" aria-label={`Restore ${customer.name}`} onClick={() => { void toggleCustomer(customer); }} className="rounded-[7px] px-2.5 py-1.5 text-[9px] font-bold text-emerald-700 hover:bg-emerald-50">Restore</button>}
                      </>}
                    </div>
                  </td>
                </tr>)}
              </tbody>
            </table>
            ) : (
              <CustomerEmptyState
                hasAnyCustomers={customers.length > 0}
                hasActiveCustomers={activeCount > 0}
                hasSearchQuery={Boolean(customerQuery.trim())}
                hasFilterApplied={customerTermsFilter !== "All" || (canFilterCustomers && customerTab !== "All")}
                activeTabLabel={customerTab}
                canAddCustomer={canRight("add_customer")}
                canFilterCustomers={canFilterCustomers}
                icon={<Icon name="users" size={18} />}
                onAddFirst={() => { setCustomerFormError(""); setIsAddingCustomer(true); }}
                onClearFilters={() => { setCustomerQuery(""); setCustomerTermsFilter("All"); setCustomerTab("All"); }}
              />
            )}
          </div>
        </section>

        {(customerModal || isAddingCustomer) && <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-[2px]" onMouseDown={(event) => { if (event.target === event.currentTarget) closeCustomerDialogs(); }} onKeyDown={(event) => { if (event.key === "Escape") closeCustomerDialogs(); }}>
          <form key={customerModal?.code ?? "new-customer"} role="dialog" aria-modal="true" aria-labelledby="customer-form-title" onSubmit={(event) => { void saveCustomer(event).catch(() => setCustomerFormError("Could not save customer. Check your connection and try again.")); }} className="max-h-[92vh] w-full max-w-[560px] overflow-y-auto rounded-[16px] border border-white/70 bg-white shadow-[0_28px_90px_rgba(15,23,42,.3)]">
            <header className="flex items-start justify-between border-b border-slate-100 px-5 py-4 sm:px-6">
              <div><p className="text-[8px] font-bold uppercase tracking-[.14em] text-[#0f766e]">{customerModal ? "Update customer record" : "New customer record"}</p><h2 id="customer-form-title" className="mt-1 text-[17px] font-bold tracking-tight text-slate-900">{customerModal ? "Edit customer" : "Add customer"}</h2><p className="mt-1 text-[10px] text-slate-500">Maintain the core account and payment information.</p></div>
              <button type="button" aria-label="Close customer form" onClick={closeCustomerDialogs} className="flex h-8 w-8 items-center justify-center rounded-full text-slate-400 transition hover:bg-slate-100 hover:text-slate-700">×</button>
            </header>
            <div className="space-y-4 px-5 py-5 sm:px-6">
              {customerFormError && <p role="alert" className="rounded-[8px] border border-rose-100 bg-rose-50 px-3 py-2 text-[9px] font-medium text-rose-700">{customerFormError}</p>}
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="text-[11px] font-semibold text-slate-700">Customer number
                  <input name="code" readOnly value={customerModal?.code ?? "Assigned on save"} className="mt-1.5 h-10 w-full rounded-[8px] border border-slate-200 bg-slate-50 px-3 text-[12px] text-slate-600 outline-none"/>
                  <span className="mt-1 block text-[9px] font-normal text-slate-400">Assigned automatically and cannot be changed.</span>
                </label>
                <label className="text-[11px] font-semibold text-slate-700">Payment terms
                  <select name="terms" defaultValue={customerModal?.terms ?? "30D"} onChange={() => setCustomerFormError("")} className="mt-1.5 h-10 w-full rounded-[8px] border border-slate-200 bg-white px-3 text-[12px] text-slate-800 outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-100/70">{PAYMENT_TERMS.map((term) => <option key={term} value={term}>{term}</option>)}</select>
                </label>
                <label className="text-[11px] font-semibold text-slate-700 sm:col-span-2">Customer name
                  <input name="name" required autoFocus defaultValue={customerModal?.name ?? ""} onChange={() => setCustomerFormError("")} placeholder="Enter registered customer name" maxLength={20} className="mt-1.5 h-10 w-full rounded-[8px] border border-slate-200 px-3 text-[12px] text-slate-800 outline-none placeholder:text-slate-400 focus:border-blue-500 focus:ring-4 focus:ring-blue-100/70"/>
                </label>
                <label className="text-[11px] font-semibold text-slate-700 sm:col-span-2">Business address
                  <textarea name="address" required maxLength={50} rows={3} defaultValue={customerModal?.address ?? ""} onChange={() => setCustomerFormError("")} placeholder="Street, city, region" className="mt-1.5 w-full resize-y rounded-[8px] border border-slate-200 px-3 py-2.5 text-[12px] leading-5 text-slate-800 outline-none placeholder:text-slate-400 focus:border-blue-500 focus:ring-4 focus:ring-blue-100/70"/>
                </label>
              </div>
            </div>
            <footer className="flex items-center justify-between gap-3 border-t border-slate-100 bg-slate-50/60 px-5 py-3 sm:px-6">
              <p className="text-[9px] text-slate-400">Changes are saved and recorded in the audit log.</p>
              <div className="flex gap-2">
                <button type="button" disabled={customerFormBusy} onClick={closeCustomerDialogs} className="h-9 rounded-[8px] border border-slate-200 bg-white px-3 text-[10px] font-bold text-slate-600 transition hover:bg-slate-50 disabled:opacity-50">Cancel</button>
                <button type="submit" disabled={customerFormBusy} className="h-9 rounded-[8px] bg-[#2563eb] px-4 text-[10px] font-bold text-white transition hover:bg-[#1d4ed8] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-200 disabled:cursor-not-allowed disabled:opacity-60">{customerFormBusy ? "Saving…" : customerModal ? "Save changes" : "Create customer"}</button>
              </div>
            </footer>
          </form>
        </div>}

        {customerDetails && <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-[2px]" onMouseDown={(event) => { if (event.target === event.currentTarget) closeCustomerDialogs(); }} onKeyDown={(event) => { if (event.key === "Escape") closeCustomerDialogs(); }}>
          <section role="dialog" aria-modal="true" aria-labelledby="customer-profile-title" className="max-h-[92vh] w-full max-w-[620px] overflow-y-auto rounded-[16px] border border-white/70 bg-white shadow-[0_28px_90px_rgba(15,23,42,.3)]">
            <header className="flex items-start justify-between border-b border-slate-100 px-5 py-4 sm:px-6">
              <div className="flex items-center gap-3">
                <span className="flex h-11 w-11 items-center justify-center rounded-[12px] bg-blue-50 text-[11px] font-bold text-[#1d4ed8]">{getCustomerInitials(customerDetails.name)}</span>
                <div><p className="text-[8px] font-bold uppercase tracking-[.14em] text-[#0f766e]">Customer profile · {customerDetails.code}</p><h2 id="customer-profile-title" className="mt-1 text-[17px] font-bold text-slate-900">{customerDetails.name}</h2></div>
              </div>
              <button type="button" aria-label="Close customer profile" autoFocus onClick={closeCustomerDialogs} className="flex h-8 w-8 items-center justify-center rounded-full text-slate-400 transition hover:bg-slate-100 hover:text-slate-700">×</button>
            </header>
            <div className="space-y-4 p-5 sm:p-6">
              <div className="flex items-center justify-between rounded-[10px] border border-slate-200 bg-slate-50/70 px-4 py-3">
                <span><span className="block text-[9px] font-semibold uppercase tracking-wide text-slate-400">Account status</span><span className="mt-1 block"><StatusBadge status={customerDetails.status}/></span></span>
                <span className="text-right"><span className="block text-[9px] font-semibold uppercase tracking-wide text-slate-400">Payment terms</span><span className="mt-1 block text-[12px] font-semibold text-slate-800">{customerDetails.terms}</span></span>
              </div>
              <section className="rounded-[10px] border border-slate-200 p-4">
                <h3 className="text-[10px] font-bold uppercase tracking-wide text-slate-400">Business address</h3>
                <p className="mt-2 text-[12px] leading-5 text-slate-700">{customerDetails.address || "No address on file."}</p>
              </section>
              {(() => {
                const accountBalance = customerBalances.find((item) => item.cust_no === customerDetails.code);
                const formatMoney = (value: number) => new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(value);
                return (
                  <section aria-label="Customer balance summary" className="rounded-[10px] border border-slate-200 p-4">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-[10px] font-bold uppercase tracking-wide text-slate-400">Financial balance</h3>
                      {accountBalance && (
                        <span className={`inline-flex rounded-full px-2 py-0.5 text-[9px] font-bold ${accountBalance.status === "Overdue" ? "bg-rose-50 text-rose-700" : accountBalance.status === "Open" ? "bg-blue-50 text-blue-700" : "bg-emerald-50 text-emerald-700"}`}>
                          {accountBalance.status}
                        </span>
                      )}
                    </div>
                    <div className="mt-3 grid grid-cols-3 gap-2">
                      <div className="rounded-[8px] bg-slate-50 px-3 py-2">
                        <span className="block text-[8px] font-semibold uppercase text-slate-400">Total sales</span>
                        <span className="mt-0.5 block text-[12px] font-bold text-slate-800">{formatMoney(accountBalance?.total_sales ?? 0)}</span>
                      </div>
                      <div className="rounded-[8px] bg-slate-50 px-3 py-2">
                        <span className="block text-[8px] font-semibold uppercase text-slate-400">Total paid</span>
                        <span className="mt-0.5 block text-[12px] font-bold text-emerald-700">{formatMoney(accountBalance?.total_paid ?? 0)}</span>
                      </div>
                      <div className="rounded-[8px] bg-slate-50 px-3 py-2">
                        <span className="block text-[8px] font-semibold uppercase text-slate-400">Outstanding</span>
                        <span className="mt-0.5 block text-[12px] font-bold text-slate-900">{formatMoney(accountBalance?.outstanding_balance ?? 0)}</span>
                      </div>
                    </div>
                  </section>
                );
              })()}
              <section className="rounded-[10px] border border-slate-200 p-4">
                <h3 className="text-[10px] font-bold uppercase tracking-wide text-slate-400">Record activity</h3>
                <p className="mt-2 text-[11px] leading-5 text-slate-600">{customerDetails.stamp}</p>
              </section>
            </div>
            <footer className="flex justify-end gap-2 border-t border-slate-100 bg-slate-50/60 px-5 py-3 sm:px-6">
              <button type="button" onClick={closeCustomerDialogs} className="h-9 rounded-[8px] border border-slate-200 bg-white px-3 text-[10px] font-bold text-slate-600 transition hover:bg-slate-50">Close</button>
              {canRight("edit_customer") && <button type="button" onClick={() => { setCustomerFormError(""); setCustomerModal(customerDetails); setCustomerDetails(null); }} className="h-9 rounded-[8px] bg-[#2563eb] px-4 text-[10px] font-bold text-white transition hover:bg-[#1d4ed8]">Edit customer</button>}
            </footer>
          </section>
        </div>}
        {renderDeleteConfirmation()}
      </div>
    );
  }

  function renderProducts() {
    const canFilterProducts = canRight("edit_product");
    const now = new Date();
    const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
    const formatPrice = (amount: number) => new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(amount);
    const getCurrentPrice = (productCode: string) => getPriceEntryAsOf(priceEntries, productCode, today);
    const activeCount = products.filter((product) => product.status === "Active").length;
    const inactiveCount = products.length - activeCount;
    const missingPriceCount = products.filter((product) => product.status === "Active" && !getCurrentPrice(product.code)).length;
    const counts = { Active: activeCount, Inactive: inactiveCount, All: products.length };
    const selectedProduct = priceHistoryProduct
      ? products.find((product) => product.code === priceHistoryProduct.code) ?? priceHistoryProduct
      : null;
    const selectedCurrentPrice = selectedProduct ? getCurrentPrice(selectedProduct.code) : undefined;
    const selectedPriceEntries = selectedProduct
      ? priceEntries.filter((entry) => entry.productCode === selectedProduct.code).sort((left, right) => right.effectiveDate.localeCompare(left.effectiveDate))
      : [];
    const dateLabel = (date: string) => new Date(`${date}T12:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });

    return (
      <div className="mx-auto max-w-[1500px] space-y-5 p-5 md:p-8">
        <section className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-[9px] font-bold uppercase tracking-[.16em] text-sky-700">Catalog / product pricing</p>
            <h1 className="mt-2 text-[24px] font-bold tracking-tight text-slate-900">Products</h1>
            <p className="mt-1 text-[11px] text-slate-500">Manage product details and review prices by effective date.</p>
          </div>
          {canRight("add_product") && <button type="button" onClick={() => { setProductFormError(""); setProductModal(null); setIsAddingProduct(true); }} className="inline-flex h-10 items-center justify-center gap-2 rounded-[10px] bg-[#2563eb] px-4 text-[10px] font-bold text-white shadow-[0_6px_15px_rgba(37,99,235,.18)] transition hover:bg-[#1d4ed8]">
            <span aria-hidden="true" className="text-base leading-none">+</span>Add product
          </button>}
        </section>

        {productLoadError && <div role="alert" className="rounded-[10px] border border-rose-200 bg-rose-50 px-4 py-3 text-[11px] text-rose-800">{productLoadError}</div>}
        {productNotice && <div role="status" aria-live="polite" className="flex items-center justify-between gap-3 rounded-[10px] border border-emerald-100 bg-emerald-50 px-4 py-3 text-[11px] text-emerald-800">
          <span>{productNotice}</span>
          <button type="button" aria-label="Dismiss product update" onClick={() => setProductNotice("")} className="flex h-7 w-7 items-center justify-center rounded-full text-emerald-700 hover:bg-emerald-100">×</button>
        </div>}

        <section aria-label="Product summary" className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {[
            { label: role === "User" ? "Available products" : "Total products", value: role === "User" ? activeCount : products.length, helper: role === "User" ? "Active catalog items" : "All catalog records", color: "text-slate-900", icon: "box" },
            { label: "Active", value: activeCount, helper: "Available for transactions", color: "text-emerald-700", icon: "shield" },
            { label: "Needs a price", value: missingPriceCount, helper: "Active products without a current price", color: missingPriceCount ? "text-amber-700" : "text-slate-900", icon: "chart" },
          ].map((stat) => <article key={stat.label} className="rounded-[12px] border border-[#e7eaf0] bg-white p-4 shadow-[0_3px_12px_rgba(15,23,42,.025)]">
            <div className="flex items-center justify-between"><span className="text-[9px] font-semibold text-slate-500">{stat.label}</span><span className="flex h-8 w-8 items-center justify-center rounded-[9px] bg-slate-50 text-slate-500"><Icon name={stat.icon} size={15}/></span></div>
            <div className={`mt-2 text-[22px] font-bold tracking-tight ${stat.color}`}>{stat.value}</div><p className="mt-0.5 text-[8px] text-slate-400">{stat.helper}</p>
          </article>)}
        </section>

        <section className="overflow-hidden rounded-[14px] border border-[#e7eaf0] bg-white shadow-[0_3px_12px_rgba(15,23,42,.025)]">
          <div className="flex flex-col gap-3 border-b border-slate-100 px-5 py-4 lg:flex-row lg:items-center lg:justify-between">
            <div><h2 className="text-[12px] font-bold text-slate-900">Product catalog</h2><p className="mt-0.5 text-[9px] text-slate-400">Search by product code, description, or unit.</p></div>
            <label className="relative block w-full lg:max-w-[300px]">
              <span className="sr-only">Search products</span>
              <svg aria-hidden="true" className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></svg>
              <input aria-label="Search products" value={productQuery} onChange={(event) => setProductQuery(event.target.value)} placeholder="Search products..." className="h-10 w-full rounded-[9px] border border-slate-200 bg-white pl-9 pr-3 text-[12px] text-slate-800 outline-none transition placeholder:text-slate-400 hover:border-slate-300 focus:border-blue-500 focus:ring-4 focus:ring-blue-100/70"/>
            </label>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-2.5">
            {canFilterProducts ? <div role="group" aria-label="Filter products by status" className="flex w-fit rounded-[9px] border border-slate-200 p-1">
              {(["Active", "Inactive", "All"] as const).map((tab) => <button key={tab} type="button" aria-pressed={productTab === tab} onClick={() => setProductTab(tab)} className={`h-8 rounded-[6px] px-3 text-[9px] font-bold transition ${productTab === tab ? "bg-blue-50 text-[#1d4ed8]" : "text-slate-500 hover:bg-slate-50 hover:text-slate-800"}`}>{tab}<span className="ml-1.5 opacity-70">{counts[tab]}</span></button>)}
            </div> : <p className="text-[9px] font-semibold text-slate-500">Active product records</p>}
            <p className="text-[9px] text-slate-400">Showing <strong className="text-slate-700">{visibleProducts.length}</strong> of {role === "User" ? activeCount : productTab === "All" ? products.length : counts[productTab]}</p>
          </div>

          <div className="overflow-x-auto">
            {visibleProducts.length > 0 ? (
            <table className="w-full min-w-[760px] text-left">
              <thead><tr className="h-10 bg-[#f8fafc] text-[8px] font-bold uppercase tracking-[.1em] text-slate-400"><th className="pl-5">Product</th><th className="px-3">Unit</th><th className="px-3">Current price</th>{(canRight("edit_product") || canRight("delete_product")) && <th className="px-3">Status</th>}<th className="px-5 text-right">Actions</th></tr></thead>
              <tbody>{visibleProducts.map((product) => {
                const currentPrice = getCurrentPrice(product.code);
                return <tr key={product.code} className={`h-[68px] border-t border-slate-100 text-[10px] transition hover:bg-slate-50/60 ${product.status === "Inactive" ? "bg-slate-50/60" : ""}`}>
                  <td className="pl-5"><div className="flex items-center gap-3"><span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-violet-50 text-violet-700"><Icon name="box" size={16}/></span><span><span className="block font-bold text-slate-800">{product.description}</span><span className="mt-0.5 block text-[9px] text-slate-400">{product.code}</span></span></div></td>
                  <td className="px-3"><span className="inline-flex rounded-full bg-slate-100 px-2.5 py-1 text-[9px] font-semibold text-slate-600">{product.unit}</span></td>
                  <td className="px-3"><span className={`block font-bold ${currentPrice ? "text-slate-800" : "text-amber-700"}`}>{currentPrice ? formatPrice(currentPrice.amount) : "No price"}</span><span className="mt-0.5 block text-[8px] text-slate-400">{currentPrice ? `Since ${dateLabel(currentPrice.effectiveDate)}` : "Add an effective price"}</span></td>
                  {(canRight("edit_product") || canRight("delete_product")) && <td className="px-3"><StatusBadge status={product.status}/></td>}
                  <td className="px-5"><div className="flex items-center justify-end gap-1">
                    <button type="button" aria-label={`Price history for ${product.description}`} onClick={() => { setPriceNotice(""); setPriceHistoryProduct(product); }} className="rounded-[7px] px-2.5 py-1.5 text-[9px] font-bold text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400">Price history</button>
                    {(canRight("edit_product") || canRight("delete_product")) && <>
                      {canRight("edit_product") && <button type="button" aria-label={`Edit ${product.description}`} onClick={() => { setProductFormError(""); setProductModal(product); }} className="rounded-[7px] px-2.5 py-1.5 text-[9px] font-bold text-[#1d4ed8] transition hover:bg-blue-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400">Edit</button>}
                      {product.status === "Active" ? canRight("delete_product") && <button type="button" aria-label={`Delete ${product.description}`} onClick={() => setDeleteConfirmation({ kind: "product", product })} className="rounded-[7px] px-2.5 py-1.5 text-[9px] font-bold text-rose-600 hover:bg-rose-50">Delete</button> : canRight("edit_product") && <button type="button" aria-label={`Restore ${product.description}`} onClick={() => toggleProduct(product)} className="rounded-[7px] px-2.5 py-1.5 text-[9px] font-bold text-emerald-700 hover:bg-emerald-50">Restore</button>}
                    </>}
                  </div></td>
                </tr>;
              })}</tbody>
            </table>
            ) : (
              <div className="px-5 py-12 text-center">
                <span className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-slate-100 text-slate-400"><Icon name="box" size={17}/></span>
                <p className="mt-3 text-[11px] font-semibold text-slate-800">{products.length === 0 ? "No products yet" : role === "User" && activeCount === 0 ? "No active products available" : productQuery.trim() ? "No products match your search" : `No ${productTab.toLowerCase()} products`}</p>
                <p className="mt-1 text-[9px] text-slate-500">{products.length === 0 ? "Add a product to build your catalog." : role === "User" && activeCount === 0 ? "There are no active products available in this preview." : productQuery.trim() ? "Try another product code, description, or unit." : "Adjust the status filter to see other product records."}</p>
                <div className="mt-4 flex flex-wrap justify-center gap-2">
                  {products.length === 0 && canRight("add_product") ? <button type="button" onClick={() => { setProductFormError(""); setIsAddingProduct(true); }} className="h-8 rounded-[8px] bg-[#2563eb] px-3 text-[9px] font-bold text-white hover:bg-[#1d4ed8]">Add first product</button> : productQuery.trim() || (canFilterProducts && productTab !== "All") ? <button type="button" onClick={() => { setProductQuery(""); setProductTab("All"); }} className="h-8 rounded-[8px] border border-slate-200 bg-white px-3 text-[9px] font-bold text-slate-600 hover:bg-slate-50">Clear search and filters</button> : null}
                </div>
              </div>
            )}
          </div>
          <div className="border-t border-slate-100 px-5 py-3 text-[8px] text-slate-400">Product records and prices are saved to the shared catalog.</div>
        </section>

        {(productModal || isAddingProduct) && <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-[2px]" onMouseDown={(event) => { if (event.target === event.currentTarget) { setProductModal(null); setIsAddingProduct(false); } }} onKeyDown={(event) => { if (event.key === "Escape") { setProductModal(null); setIsAddingProduct(false); } }}>
          <form key={productModal?.code ?? "new-product"} role="dialog" aria-modal="true" aria-labelledby="product-form-title" onSubmit={(event) => { void saveProduct(event).catch(() => setProductFormError("Could not save product. Check your connection and try again.")); }} className="max-h-[92vh] w-full max-w-[520px] overflow-y-auto rounded-[16px] border border-white/70 bg-white shadow-[0_28px_90px_rgba(15,23,42,.3)]">
            <header className="flex items-start justify-between border-b border-slate-100 px-5 py-4 sm:px-6"><div><p className="text-[8px] font-bold uppercase tracking-[.14em] text-[#0f766e]">{productModal ? "Update catalog record" : "New catalog record"}</p><h2 id="product-form-title" className="mt-1 text-[16px] font-bold tracking-tight text-slate-900">{productModal ? "Edit product" : "Add product"}</h2><p className="mt-1 text-[9px] text-slate-500">Keep product descriptions and units consistent across the catalog.</p></div><button type="button" aria-label="Close product form" onClick={() => { setProductModal(null); setIsAddingProduct(false); setProductFormError(""); }} className="flex h-8 w-8 items-center justify-center rounded-full text-slate-400 transition hover:bg-slate-100 hover:text-slate-700">×</button></header>
            <div className="grid gap-4 px-5 py-5 sm:px-6">
              {productFormError && <p role="alert" className="rounded-[8px] border border-rose-100 bg-rose-50 px-3 py-2 text-[9px] font-medium text-rose-700">{productFormError}</p>}
              <label className="text-[10px] font-semibold text-slate-700">Product code
                <input readOnly value={productModal?.code ?? "Assigned on save"} className="mt-1.5 h-10 w-full rounded-[8px] border border-slate-200 bg-slate-50 px-3 text-[11px] text-slate-600 outline-none"/>
                <span className="mt-1 block text-[8px] font-normal text-slate-400">Assigned automatically and cannot be changed.</span>
              </label>
              <label className="text-[10px] font-semibold text-slate-700">Product description
                <input name="description" required autoFocus defaultValue={productModal?.description ?? ""} onChange={() => setProductFormError("")} placeholder="Enter product description" maxLength={30} className="mt-1.5 h-10 w-full rounded-[8px] border border-slate-200 px-3 text-[11px] text-slate-800 outline-none placeholder:text-slate-400 focus:border-blue-500 focus:ring-4 focus:ring-blue-100/70"/>
              </label>
              <label className="text-[10px] font-semibold text-slate-700">Unit of measure
                <select name="unit" required defaultValue={productModal?.unit ?? "pc"} onChange={() => setProductFormError("")} className="mt-1.5 h-10 w-full rounded-[8px] border border-slate-200 bg-white px-3 text-[11px] text-slate-800 outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-100/70">{PRODUCT_UNITS.map((unit) => <option key={unit}>{unit}</option>)}</select>
              </label>
            </div>
            <footer className="flex items-center justify-between gap-3 border-t border-slate-100 bg-slate-50/60 px-5 py-3 sm:px-6"><p className="text-[8px] text-slate-400">Current price is managed in Price history.</p><div className="flex gap-2"><button type="button" onClick={() => { setProductModal(null); setIsAddingProduct(false); setProductFormError(""); }} className="h-9 rounded-[8px] border border-slate-200 bg-white px-3 text-[9px] font-bold text-slate-600 transition hover:bg-slate-50">Cancel</button><button type="submit" className="h-9 rounded-[8px] bg-[#2563eb] px-4 text-[9px] font-bold text-white transition hover:bg-[#1d4ed8]">{productModal ? "Save changes" : "Create product"}</button></div></footer>
          </form>
        </div>}

        {selectedProduct && <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-3 backdrop-blur-[2px]" onMouseDown={(event) => { if (event.target === event.currentTarget) setPriceHistoryProduct(null); }} onKeyDown={(event) => { if (event.key === "Escape" && !priceForm) setPriceHistoryProduct(null); }}>
          <section role="dialog" aria-modal="true" aria-labelledby="price-history-title" className="max-h-[92vh] w-full max-w-[850px] overflow-hidden rounded-[16px] border border-white/70 bg-white shadow-[0_28px_90px_rgba(15,23,42,.3)]">
            <header className="flex flex-col gap-3 border-b border-slate-100 px-5 py-4 sm:flex-row sm:items-start sm:justify-between sm:px-6">
              <div><p className="text-[8px] font-bold uppercase tracking-[.14em] text-[#0f766e]">Product pricing / {selectedProduct.code}</p><h2 id="price-history-title" className="mt-1 text-[16px] font-bold tracking-tight text-slate-900">Price history</h2><p className="mt-1 text-[10px] text-slate-500">{selectedProduct.description} <span className="mx-1 text-slate-300">·</span> Unit: {selectedProduct.unit}</p></div>
              <div className="flex items-center gap-2">{canRight("add_price") && <button type="button" aria-label="Add price" onClick={() => { setPriceNotice(""); setPriceFormError(""); setPriceForm({ productCode: selectedProduct.code, entry: null }); }} className="inline-flex h-9 items-center gap-1.5 rounded-[9px] bg-[#2563eb] px-3 text-[9px] font-bold text-white transition hover:bg-[#1d4ed8]"><span aria-hidden="true" className="text-base leading-none">+</span>Add price</button>}<button type="button" aria-label="Close price history" onClick={() => setPriceHistoryProduct(null)} className="flex h-8 w-8 items-center justify-center rounded-full text-slate-400 transition hover:bg-slate-100 hover:text-slate-700">×</button></div>
            </header>
            <div className="max-h-[calc(92vh-150px)] overflow-y-auto p-5 sm:p-6">
              {priceLoadError && <div role="alert" className="mb-4 rounded-[9px] border border-rose-200 bg-rose-50 px-3 py-2.5 text-[9px] text-rose-800">{priceLoadError}</div>}
              {priceNotice && <div role="status" aria-live="polite" className="mb-4 flex items-center justify-between gap-3 rounded-[9px] border border-blue-100 bg-blue-50 px-3 py-2.5 text-[9px] text-blue-800"><span>{priceNotice}</span><button type="button" aria-label="Dismiss price update" onClick={() => setPriceNotice("")} className="flex h-6 w-6 items-center justify-center rounded-full hover:bg-blue-100">×</button></div>}
              <section aria-label="Current product price" className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <article className="rounded-[10px] border border-slate-200 bg-slate-50/70 p-3.5"><p className="text-[8px] font-semibold uppercase tracking-wide text-slate-400">Current price</p><p className="mt-1.5 text-[18px] font-bold tracking-tight text-slate-900">{selectedCurrentPrice ? formatPrice(selectedCurrentPrice.amount) : "Not set"}</p></article>
                <article className="rounded-[10px] border border-slate-200 bg-slate-50/70 p-3.5"><p className="text-[8px] font-semibold uppercase tracking-wide text-slate-400">Effective since</p><p className="mt-2 text-[11px] font-semibold text-slate-800">{selectedCurrentPrice ? dateLabel(selectedCurrentPrice.effectiveDate) : "No effective price"}</p></article>
                <article className="rounded-[10px] border border-slate-200 bg-slate-50/70 p-3.5"><p className="text-[8px] font-semibold uppercase tracking-wide text-slate-400">Price records</p><p className="mt-2 text-[11px] font-semibold text-slate-800">{selectedPriceEntries.length} total</p></article>
              </section>
              <div className="mt-5 overflow-hidden rounded-[11px] border border-slate-200">
                <div className="border-b border-slate-100 px-4 py-3"><h3 className="text-[10px] font-bold text-slate-800">Price timeline</h3><p className="mt-0.5 text-[8px] text-slate-400">The latest price effective today or earlier is used as the current price.</p></div>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[600px] text-left">
                    <thead><tr className="h-9 bg-[#f8fafc] text-[8px] font-bold uppercase tracking-[.1em] text-slate-400"><th className="pl-4">Effective date</th><th className="px-3">Price (USD)</th><th className="px-3">Record status</th><th className="px-4 text-right">Actions</th></tr></thead>
                    <tbody>{selectedPriceEntries.map((entry) => {
                      const status = entry.effectiveDate > today ? "Scheduled" : entry.id === selectedCurrentPrice?.id ? "Current" : "Historical";
                      const statusClass = status === "Current" ? "bg-emerald-50 text-emerald-700" : status === "Scheduled" ? "bg-blue-50 text-blue-700" : "bg-slate-100 text-slate-600";
                      return <tr key={entry.id} className="h-[54px] border-t border-slate-100 text-[9px]">
                        <td className="pl-4 font-semibold text-slate-700">{dateLabel(entry.effectiveDate)}</td>
                        <td className="px-3 font-bold text-slate-900">{formatPrice(entry.amount)}</td>
                        <td className="px-3"><span className={`inline-flex rounded-full px-2 py-1 text-[8px] font-bold ${statusClass}`}>{status}</span></td>
                        <td className="px-4"><div className="flex justify-end gap-1"><button type="button" aria-label={`Edit price effective ${entry.effectiveDate}`} hidden={!canRight("edit_price")} onClick={() => { setPriceFormError(""); setPriceForm({ productCode: entry.productCode, entry }); }} className="rounded-[7px] px-2.5 py-1.5 text-[8px] font-bold text-[#1d4ed8] transition hover:bg-blue-50 disabled:hidden">Edit</button><button type="button" aria-label={`Delete price effective ${entry.effectiveDate}`} hidden={!canRight("delete_price")} onClick={() => setDeleteConfirmation({ kind: "price", entry, productName: selectedProduct.description })} className="rounded-[7px] px-2.5 py-1.5 text-[8px] font-bold text-rose-600 transition hover:bg-rose-50 disabled:hidden">Delete</button></div></td>
                      </tr>;
                    })}</tbody>
                  </table>
                  {selectedPriceEntries.length === 0 && <div className="px-4 py-10 text-center"><p className="text-[10px] font-semibold text-slate-700">No price history yet</p><p className="mt-1 text-[9px] text-slate-400">{role === "User" ? "No prices have been added to this product." : "Add a price with its effective date to establish the current price."}</p>{canRight("add_price") && <button type="button" onClick={() => { setPriceNotice(""); setPriceFormError(""); setPriceForm({ productCode: selectedProduct.code, entry: null }); }} className="mt-3 h-8 rounded-[8px] bg-[#2563eb] px-3 text-[9px] font-bold text-white hover:bg-[#1d4ed8]">Add first price</button>}</div>}
                </div>
              </div>
              <p className="mt-3 text-[8px] leading-4 text-slate-400">Price changes are saved to the catalog. Deleted prices are retained in the history and no longer affect the current price.</p>
            </div>
          </section>
        </div>}

        {priceForm && <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-[2px]" onMouseDown={(event) => { if (event.target === event.currentTarget) { setPriceForm(null); setPriceFormError(""); } }} onKeyDown={(event) => { if (event.key === "Escape") { setPriceForm(null); setPriceFormError(""); } }}>
          <form key={priceForm.entry?.id ?? `${priceForm.productCode}-new-price`} role="dialog" aria-modal="true" aria-labelledby="price-form-title" onSubmit={(event) => { void savePrice(event).catch(() => setPriceFormError("Could not save price. Check your connection and try again.")); }} className="w-full max-w-[430px] overflow-hidden rounded-[15px] border border-white/70 bg-white shadow-[0_28px_90px_rgba(15,23,42,.32)]">
            <header className="flex items-start justify-between border-b border-slate-100 px-5 py-4"><div><p className="text-[8px] font-bold uppercase tracking-[.14em] text-[#0f766e]">{priceForm.entry ? "Revise product price" : "New effective price"}</p><h2 id="price-form-title" className="mt-1 text-[15px] font-bold text-slate-900">{priceForm.entry ? "Edit price" : "Add price"}</h2><p className="mt-1 text-[9px] text-slate-500">{selectedProduct?.description}</p></div><button type="button" aria-label="Close price form" onClick={() => { setPriceForm(null); setPriceFormError(""); }} className="flex h-8 w-8 items-center justify-center rounded-full text-slate-400 hover:bg-slate-100">×</button></header>
            <div className="space-y-4 px-5 py-5">
              {priceFormError && <p role="alert" className="rounded-[8px] border border-rose-100 bg-rose-50 px-3 py-2 text-[9px] font-medium text-rose-700">{priceFormError}</p>}
              <label className="block text-[10px] font-semibold text-slate-700">Price (USD)
                <div className="mt-1.5 flex h-10 items-center rounded-[8px] border border-slate-200 px-3 focus-within:border-blue-500 focus-within:ring-4 focus-within:ring-blue-100/70"><span className="text-[11px] text-slate-400">$</span><input name="amount" type="number" min="0.01" step="0.01" required defaultValue={priceForm.entry?.amount ?? ""} onChange={() => setPriceFormError("")} placeholder="0.00" className="h-full w-full border-0 bg-transparent pl-2 text-[12px] text-slate-800 outline-none"/></div>
              </label>
              <label className="block text-[10px] font-semibold text-slate-700">Effective date
                <input name="effectiveDate" type="date" required defaultValue={priceForm.entry?.effectiveDate ?? today} onChange={() => setPriceFormError("")} className="mt-1.5 h-10 w-full rounded-[8px] border border-slate-200 px-3 text-[11px] text-slate-800 outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-100/70"/>
                <span className="mt-1 block text-[8px] font-normal text-slate-400">This date determines when the price becomes current.</span>
              </label>
            </div>
            <footer className="flex justify-end gap-2 border-t border-slate-100 bg-slate-50/60 px-5 py-3"><button type="button" onClick={() => { setPriceForm(null); setPriceFormError(""); }} className="h-9 rounded-[8px] border border-slate-200 bg-white px-3 text-[9px] font-bold text-slate-600 hover:bg-slate-50">Cancel</button><button type="submit" className="h-9 rounded-[8px] bg-[#2563eb] px-4 text-[9px] font-bold text-white hover:bg-[#1d4ed8]">{priceForm.entry ? "Save changes" : "Add price"}</button></footer>
          </form>
        </div>}
        {renderDeleteConfirmation()}
      </div>
    );
  }

  function renderSales() {
    const activeCustomers = customers.filter((customer) => customer.status === "Active");
    const activeProducts = products.filter((product) => product.status === "Active");
    const formatCurrency = (amount: number) => new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
    }).format(amount);
    const formatDate = (date: string) => new Date(`${date}T12:00:00`).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
    const activeSales = sales.filter(sale => sale.status !== "Inactive");
    const salesValue = calculateSaleTotal(activeSales.map((sale) => ({ quantity: 1, unitPrice: sale.total })));
    const averageSale = activeSales.length ? salesValue / activeSales.length : 0;

    if (saleDraft) {
      const customer = customers.find((item) => item.code === saleDraft.customerCode);
      const draftTotal = calculateSaleTotal(saleDraft.lineItems.map((line) => ({
        quantity: Math.max(0, line.quantity),
        unitPrice: getPriceEntryAsOf(priceEntries, line.productCode, saleDraft.saleDate)?.amount ?? 0,
      })));

      function updateDraft(patch: Partial<SaleDraft>) {
        setSaleDraft((current) => current ? { ...current, ...patch } : current);
        setSaleFormError("");
      }

      function updateDraftLine(lineId: number, patch: Partial<SaleDraftLine>) {
        setSaleDraft((current) => current ? {
          ...current,
          lineItems: current.lineItems.map((line) => line.id === lineId ? { ...line, ...patch } : line),
        } : current);
        setSaleFormError("");
      }

      function addDraftLine() {
        const id = nextSaleLineId;
        setNextSaleLineId((current) => current + 1);
        setSaleDraft((current) => current ? {
          ...current,
          lineItems: [...current.lineItems, { id, productCode: "", quantity: 1 }],
        } : current);
        setSaleFormError("");
      }

      function removeDraftLine(lineId: number) {
        setSaleDraft((current) => current ? {
          ...current,
          lineItems: current.lineItems.filter((line) => line.id !== lineId),
        } : current);
        setSaleFormError("");
      }

      return (
        <div data-sprint4-screen="sales" className="mx-auto max-w-[1500px] space-y-5 p-5 md:p-8">
          <section className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-[9px] font-bold uppercase tracking-[.16em] text-[#0f766e]">Transactions / sales</p>
              <h1 className="mt-2 text-[24px] font-bold tracking-tight text-slate-900">New sale</h1>
              <p className="mt-1 text-[11px] text-slate-500">Add customer and transaction details, then build the sale with priced line items.</p>
            </div>
            <button type="button" onClick={() => { setSaleDraft(null); setSaleFormError(""); }} className="inline-flex h-9 items-center justify-center rounded-[9px] border border-slate-200 bg-white px-3 text-[10px] font-bold text-slate-600 transition hover:bg-slate-50">
              Back to sales
            </button>
          </section>

          <form onSubmit={saveSale} className="space-y-5">
            {saleFormError && <p role="alert" className="rounded-[10px] border border-rose-100 bg-rose-50 px-4 py-3 text-[10px] font-medium text-rose-700">{saleFormError}</p>}

            <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_300px]">
              <div className="min-w-0 space-y-5">
                <section aria-labelledby="sale-information-heading" className="rounded-[14px] border border-[#e7eaf0] bg-white p-5 shadow-[0_3px_12px_rgba(15,23,42,.025)] sm:p-6">
                  <div className="mb-4">
                    <h2 id="sale-information-heading" className="text-[12px] font-bold text-slate-900">Sale information</h2>
                    <p className="mt-1 text-[9px] text-slate-400">Choose an active customer and the employee responsible for this sale.</p>
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    <label className="text-[10px] font-semibold text-slate-700">Customer <span className="text-rose-500">*</span>
                      <select aria-label="Sale customer" value={saleDraft.customerCode} onChange={(event) => updateDraft({ customerCode: event.target.value })} className="mt-1.5 h-10 w-full rounded-[8px] border border-slate-200 bg-white px-3 text-[11px] text-slate-800 outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-100/70">
                        <option value="">Select a customer</option>
                        {activeCustomers.map((item) => <option key={item.code} value={item.code}>{item.code} · {item.name}</option>)}
                      </select>
                    </label>
                    <label className="text-[10px] font-semibold text-slate-700">Sales date <span className="text-rose-500">*</span>
                      <input aria-label="Sales date" type="date" value={saleDraft.saleDate} onChange={(event) => updateDraft({ saleDate: event.target.value })} className="mt-1.5 h-10 w-full rounded-[8px] border border-slate-200 px-3 text-[11px] text-slate-800 outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-100/70"/>
                    </label>
                    <label className="text-[10px] font-semibold text-slate-700">Sales employee
                      <select aria-label="Sales employee" value={saleDraft.employeeCode} onChange={(event) => updateDraft({ employeeCode: event.target.value })} className="mt-1.5 h-10 w-full rounded-[8px] border border-slate-200 bg-white px-3 text-[11px] text-slate-800 outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-100/70">
                        <option value="">Select an active employee</option>{saleEmployees.map((employee) => <option key={employee.employee_code} value={employee.employee_code}>{employee.full_name} · {employee.employee_code}</option>)}
                      </select>
                    </label>
                  </div>
                  {customer && <p className="mt-3 text-[9px] text-slate-500">Selected: <span className="font-semibold text-slate-700">{customer.name}</span>{customer.terms ? ` · ${customer.terms} terms` : ""}</p>}
                </section>

                <section aria-labelledby="sale-lines-heading" className="overflow-hidden rounded-[14px] border border-[#e7eaf0] bg-white shadow-[0_3px_12px_rgba(15,23,42,.025)]">
                  <header className="flex flex-col gap-3 border-b border-slate-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
                    <div>
                      <h2 id="sale-lines-heading" className="text-[12px] font-bold text-slate-900">Line items <span className="ml-1 rounded-full bg-slate-100 px-2 py-0.5 text-[9px] font-semibold text-slate-500">{saleDraft.lineItems.length}</span></h2>
                      <p className="mt-1 text-[9px] text-slate-400">Unit prices use the latest catalog price effective on the sales date.</p>
                    </div>
                    <button type="button" onClick={addDraftLine} className="inline-flex h-9 items-center justify-center gap-1.5 rounded-[8px] border border-blue-200 bg-blue-50 px-3 text-[9px] font-bold text-[#1d4ed8] transition hover:bg-blue-100">
                      <span aria-hidden="true" className="text-sm leading-none">+</span>Add item
                    </button>
                  </header>

                  {saleDraft.lineItems.length ? <>
                    <div className="divide-y divide-slate-100 border-t border-slate-100 sm:hidden">
                      {saleDraft.lineItems.map((line, index) => {
                        const priceEntry = getPriceEntryAsOf(priceEntries, line.productCode, saleDraft.saleDate);
                        const lineTotal = priceEntry ? calculateSaleTotal([{ quantity: line.quantity, unitPrice: priceEntry.amount }]) : 0;
                        const product = activeProducts.find((item) => item.code === line.productCode);
                        return <article key={`mobile-${line.id}`} className="space-y-3 p-4">
                          <label className="block text-[9px] font-semibold text-slate-600">Product
                            <select aria-label={`Product for line ${index + 1}`} value={line.productCode} onChange={(event) => updateDraftLine(line.id, { productCode: event.target.value })} className="mt-1.5 h-10 w-full rounded-[8px] border border-slate-200 bg-white px-3 text-[10px] text-slate-800 outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-100/70">
                              <option value="">Select a product</option>
                              {activeProducts.map((item) => {
                                const effectivePrice = getPriceEntryAsOf(priceEntries, item.code, saleDraft.saleDate);
                                return <option key={item.code} value={item.code} disabled={!effectivePrice}>{item.code} · {item.description} — {effectivePrice ? `${formatCurrency(effectivePrice.amount)} / ${item.unit}` : "No price on this date"}</option>;
                              })}
                            </select>
                          </label>
                          <div className="grid grid-cols-2 gap-3">
                            <label className="text-[9px] font-semibold text-slate-600">Quantity
                              <input aria-label={`Quantity for line ${index + 1}`} type="number" inputMode="numeric" step="any" value={line.quantity} onChange={(event) => updateDraftLine(line.id, { quantity: event.target.value === "" ? 0 : Number(event.target.value) })} className="mt-1.5 h-10 w-full rounded-[8px] border border-slate-200 px-3 text-[11px] text-slate-800 outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-100/70"/>
                            </label>
                            <div><p className="text-[9px] font-semibold text-slate-600">Unit price</p><p className="mt-1.5 flex h-10 items-center text-[10px] font-medium text-slate-700">{priceEntry ? `${formatCurrency(priceEntry.amount)} / ${product?.unit}` : "—"}</p></div>
                          </div>
                          <div className="flex items-center justify-between border-t border-slate-100 pt-3">
                            <span className="text-[9px] text-slate-500">Line total <strong className="ml-1 text-[11px] text-slate-900">{formatCurrency(lineTotal)}</strong></span>
                            <button type="button" aria-label={`Remove line ${index + 1}`} onClick={() => removeDraftLine(line.id)} className="h-8 rounded-[8px] px-2 text-[9px] font-semibold text-rose-600 hover:bg-rose-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-300">Remove</button>
                          </div>
                        </article>;
                      })}
                    </div>
                    <div className="hidden overflow-x-auto sm:block">
                    <table className="w-full min-w-[700px] text-left">
                      <thead><tr className="h-10 bg-slate-50 text-[8px] font-bold uppercase tracking-[.1em] text-slate-400">
                        <th className="px-5">Product</th><th className="w-[110px] px-3">Quantity</th><th className="w-[130px] px-3 text-right">Unit price</th><th className="w-[140px] px-3 text-right">Line total</th><th className="w-[60px] px-4"><span className="sr-only">Actions</span></th>
                      </tr></thead>
                      <tbody>
                        {saleDraft.lineItems.map((line, index) => {
                          const priceEntry = getPriceEntryAsOf(priceEntries, line.productCode, saleDraft.saleDate);
                          const lineTotal = priceEntry ? calculateSaleTotal([{ quantity: line.quantity, unitPrice: priceEntry.amount }]) : 0;
                          return <tr key={line.id} className="border-t border-slate-100 align-top">
                            <td className="min-w-[280px] px-5 py-3">
                              <label className="sr-only" htmlFor={`sale-product-${line.id}`}>Product for line {index + 1}</label>
                              <select id={`sale-product-${line.id}`} aria-label={`Product for line ${index + 1}`} value={line.productCode} onChange={(event) => updateDraftLine(line.id, { productCode: event.target.value })} className="h-10 w-full rounded-[8px] border border-slate-200 bg-white px-3 text-[10px] text-slate-800 outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-100/70">
                                <option value="">Select a product</option>
                                {activeProducts.map((product) => {
                                  const effectivePrice = getPriceEntryAsOf(priceEntries, product.code, saleDraft.saleDate);
                                  return <option key={product.code} value={product.code} disabled={!effectivePrice}>{product.code} · {product.description} — {effectivePrice ? `${formatCurrency(effectivePrice.amount)} / ${product.unit}` : "No price on this date"}</option>;
                                })}
                              </select>
                            </td>
                            <td className="px-3 py-3">
                              <label className="sr-only" htmlFor={`sale-quantity-${line.id}`}>Quantity for line {index + 1}</label>
                              <input id={`sale-quantity-${line.id}`} aria-label={`Quantity for line ${index + 1}`} type="number" inputMode="numeric" step="any" value={line.quantity} onChange={(event) => updateDraftLine(line.id, { quantity: event.target.value === "" ? 0 : Number(event.target.value) })} className="h-10 w-full rounded-[8px] border border-slate-200 px-3 text-[11px] text-slate-800 outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-100/70"/>
                            </td>
                            <td className="px-3 py-3 text-right text-[10px] font-medium text-slate-600">{priceEntry ? <>{formatCurrency(priceEntry.amount)}<span className="ml-1 text-[8px] text-slate-400">/{activeProducts.find((product) => product.code === line.productCode)?.unit}</span></> : <span className="text-slate-400">—</span>}</td>
                            <td className="px-3 py-3 text-right text-[10px] font-bold text-slate-800">{formatCurrency(lineTotal)}</td>
                            <td className="px-4 py-3 text-center"><button type="button" aria-label={`Remove line ${index + 1}`} onClick={() => removeDraftLine(line.id)} className="flex h-8 w-8 items-center justify-center rounded-[8px] text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-300">×</button></td>
                          </tr>;
                        })}
                      </tbody>
                    </table>
                    </div>
                  </> : <div className="px-5 py-10 text-center">
                    <p className="text-[11px] font-semibold text-slate-700">No items added yet</p>
                    <p className="mt-1 text-[9px] text-slate-400">Add a product to calculate the sale total.</p>
                    <button type="button" onClick={addDraftLine} className="mt-3 h-8 rounded-[8px] bg-[#2563eb] px-3 text-[9px] font-bold text-white hover:bg-[#1d4ed8]">Add first item</button>
                  </div>}
                  <footer className="flex flex-col gap-1 border-t border-slate-100 bg-slate-50/60 px-5 py-3 text-[8px] leading-4 text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-6">
                    <span>Products without an effective price for this date cannot be selected.</span>
                    <span>Taxes and discounts are not included.</span>
                  </footer>
                </section>
              </div>

              <aside aria-label="Sale summary" className="h-fit rounded-[14px] border border-[#e7eaf0] bg-white p-5 shadow-[0_3px_12px_rgba(15,23,42,.025)] lg:sticky lg:top-5">
                <div className="flex items-start justify-between">
                  <div><h2 className="text-[12px] font-bold text-slate-900">Sale summary</h2><p className="mt-1 text-[9px] text-slate-400">Review before saving.</p></div>
                  <span className="rounded-full bg-blue-50 px-2 py-1 text-[8px] font-bold uppercase tracking-wide text-blue-700">Draft</span>
                </div>
                <dl className="mt-5 space-y-3 text-[9px]">
                  <div className="flex justify-between gap-3"><dt className="text-slate-500">Customer</dt><dd className="max-w-[170px] truncate text-right font-semibold text-slate-700">{customer?.name ?? "Not selected"}</dd></div>
                  <div className="flex justify-between gap-3"><dt className="text-slate-500">Sales date</dt><dd className="font-semibold text-slate-700">{saleDraft.saleDate ? formatDate(saleDraft.saleDate) : "Not selected"}</dd></div>
                  <div className="flex justify-between gap-3"><dt className="text-slate-500">Line items</dt><dd className="font-semibold text-slate-700">{saleDraft.lineItems.length}</dd></div>
                </dl>
                <div className="mt-5 border-t border-slate-100 pt-4">
                  <div className="flex justify-between text-[10px] text-slate-500"><span>Subtotal</span><span>{formatCurrency(draftTotal)}</span></div>
                  <div className="mt-3 flex items-end justify-between gap-3"><span className="text-[10px] font-bold text-slate-800">Total</span><span className="text-[21px] font-bold tracking-tight text-slate-900">{formatCurrency(draftTotal)}</span></div>
                  <p className="mt-2 text-[8px] leading-4 text-slate-400">Amounts are preview estimates based on catalog prices effective on the sales date.</p>
                </div>
                <div className="mt-5 grid grid-cols-2 gap-2">
                  <button type="button" onClick={() => { setSaleDraft(null); setSaleFormError(""); }} className="h-9 rounded-[8px] border border-slate-200 bg-white px-3 text-[9px] font-bold text-slate-600 transition hover:bg-slate-50">Cancel</button>
                  <button type="submit" className="h-9 rounded-[8px] bg-[#2563eb] px-3 text-[9px] font-bold text-white shadow-[0_5px_12px_rgba(37,99,235,.15)] transition hover:bg-[#1d4ed8] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-200">Save sale</button>
                </div>
              </aside>
            </div>
          </form>
        </div>
      );
    }

    return (
      <div data-sprint4-screen="sales" className="mx-auto max-w-[1500px] space-y-5 p-5 md:p-8">
        <section className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-[9px] font-bold uppercase tracking-[.16em] text-sky-700">Transactions / sales</p>
            <h1 className="mt-2 text-[24px] font-bold tracking-tight text-slate-900">Sales</h1>
            <p className="mt-1 text-[11px] text-slate-500">Review transactions and create sales with itemized product lines.</p>
          </div>
          {canRight("add_sale") && <button type="button" onClick={startSaleDraft} className="inline-flex h-10 items-center justify-center gap-2 rounded-[10px] bg-[#2563eb] px-4 text-[10px] font-bold text-white shadow-[0_6px_15px_rgba(37,99,235,.18)] transition hover:bg-[#1d4ed8] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-200">
            <span aria-hidden="true" className="text-base leading-none">+</span>New sale
          </button>}
        </section>

        {salesLoadError && <p role="alert" className="rounded-lg border border-rose-100 bg-rose-50 px-4 py-3 text-xs text-rose-700">{salesLoadError}</p>}
        {saleNotice && <div role="status" aria-live="polite" className="flex items-center justify-between gap-3 rounded-[10px] border border-emerald-100 bg-emerald-50 px-4 py-3 text-[10px] text-emerald-800">
          <span>{saleNotice}</span>
          <button type="button" aria-label="Dismiss sale update" onClick={() => setSaleNotice("")} className="flex h-7 w-7 items-center justify-center rounded-full text-emerald-700 hover:bg-emerald-100">×</button>
        </div>}

        <section aria-label="Sales summary" className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {[
            { label: "Transactions", value: activeSales.length, helper: "Active sales transactions", icon: "cart" },
            { label: "Sales value", value: formatCurrency(salesValue), helper: "Combined transaction total", icon: "chart" },
            { label: "Average sale", value: formatCurrency(averageSale), helper: "Average value per transaction", icon: "box" },
          ].map((stat) => <article key={stat.label} className="rounded-[12px] border border-[#e7eaf0] bg-white p-4 shadow-[0_3px_12px_rgba(15,23,42,.025)]">
            <div className="flex items-center justify-between"><span className="text-[9px] font-semibold text-slate-500">{stat.label}</span><span className="flex h-8 w-8 items-center justify-center rounded-[9px] bg-slate-50 text-slate-500"><Icon name={stat.icon} size={15}/></span></div>
            <div className="mt-2 text-[20px] font-bold tracking-tight text-slate-900">{stat.value}</div><p className="mt-0.5 text-[8px] text-slate-400">{stat.helper}</p>
          </article>)}
        </section>

        <section className="overflow-hidden rounded-[14px] border border-[#e7eaf0] bg-white shadow-[0_3px_12px_rgba(15,23,42,.025)]">
          <header className="border-b border-slate-100 px-5 py-4 sm:px-6">
            <h2 className="text-[12px] font-bold text-slate-900">Sales transactions</h2>
            <p className="mt-1 text-[9px] text-slate-400">Transactions, price snapshots, and status changes are stored in the database.</p>
            <input aria-label="Search sales" value={salesQuery} onChange={(event)=>setSalesQuery(event.target.value)} placeholder="Search transaction, customer, or salesperson" className="mt-3 h-9 w-full max-w-sm rounded-lg border border-slate-200 px-3 text-xs outline-none focus:border-blue-500"/>
          </header>
          {sales.length ? <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left">
              <thead><tr className="h-10 bg-slate-50 text-[8px] font-bold uppercase tracking-[.1em] text-slate-400">
                <th className="px-5">Transaction</th><th className="px-3">Customer</th><th className="px-3">Sales date</th><th className="px-3">Employee</th><th className="px-3 text-center">Line items</th><th className="px-5 text-right">Total (USD)</th><th className="px-4">Status / actions</th>
              </tr></thead>
              <tbody>
                {sales.filter(s=>canRight("delete_sale")||canRight("edit_sale")||s.status!=="Inactive").map((sale) => <tr key={sale.code} className="h-[58px] border-t border-slate-100 text-[10px] transition hover:bg-slate-50/70">
                  <td className="px-5"><button type="button" onClick={()=>setSelectedSaleCode(selectedSaleCode===sale.code?"":sale.code)} className="font-bold text-blue-700 underline">{sale.code}</button></td>
                  <td className="px-3 font-semibold text-slate-700">{sale.customerName}</td>
                  <td className="px-3 text-slate-500">{formatDate(sale.saleDate)}</td>
                  <td className="px-3 text-slate-500">{sale.employeeName}</td>
                  <td className="px-3 text-center text-slate-500">{sale.lineItems.length || "—"}</td>
                  <td className="px-5 text-right font-bold text-slate-800">{formatCurrency(sale.total)}</td>
                  <td className="px-4"><div className="flex flex-wrap items-center gap-2"><span className={`inline-flex rounded-full px-2 py-0.5 text-[9px] font-bold ${sale.status === "Inactive" ? "bg-rose-50 text-rose-700" : "bg-emerald-50 text-emerald-700"}`}>{sale.status??"Active"}</span>{(sale.status==="Inactive"?canRight("edit_sale"):canRight("delete_sale"))&&<button type="button" className="text-blue-700 underline" onClick={async()=>{const action=sale.status==="Inactive"?"restore":"delete";const res=await fetch(`/api/sales/${encodeURIComponent(sale.code)}`,{method:"PATCH",headers:{"content-type":"application/json"},body:JSON.stringify({action})});if(res.ok)await loadSales();else setSalesLoadError(await apiError(res));}}>{sale.status==="Inactive"?"Restore":"Delete"}</button>}</div>{sale.stamp&&<span className="mt-0.5 block text-[8px] text-slate-400">{sale.stamp}</span>}</td>
                </tr>)}
              </tbody>
            </table>
          </div> : <div className="px-5 py-12 text-center">
            <p className="text-[11px] font-semibold text-slate-700">No sales recorded</p>
            <p className="mt-1 text-[9px] text-slate-400">Create a sale to see its transaction summary here.</p>
            {canRight("add_sale") && <button type="button" onClick={startSaleDraft} className="mt-3 h-8 rounded-[8px] bg-[#2563eb] px-3 text-[9px] font-bold text-white hover:bg-[#1d4ed8]">Create first sale</button>}
          </div>}
          {selectedSaleCode&&(()=>{const sale=sales.find(x=>x.code===selectedSaleCode);if(!sale)return null;const canSeeLines=canRight("view_sale_detail")||canRight("edit_sale_detail")||canRight("delete_sale_detail");const isSaleInactive=sale.status==="Inactive";return <section className="border-t border-slate-100 p-5"><div className="flex items-center justify-between"><div><h3 className="text-sm font-bold text-slate-900">Sale details · {sale.code}</h3><p className="text-xs text-slate-500">Unit price is looked up from price history using this transaction&apos;s sales date ({formatDate(sale.saleDate)}).{sale.stamp?` · ${sale.stamp}`:""}</p></div><button type="button" onClick={()=>setSelectedSaleCode("")} className="text-sm text-slate-500">Close</button></div>{canSeeLines||canRight("add_sale_detail")?<>{canSeeLines?<div className="mt-3 divide-y rounded-lg border">{sale.lineItems.map(line=><div key={line.id} className="flex flex-wrap items-center gap-3 p-3 text-xs"><span className="min-w-40 flex-1">{line.productCode} · {line.description}</span>{editingDetail?.id===line.id?<><select aria-label="Edit detail product" className="rounded border p-2" value={editingDetail.productCode} onChange={e=>setEditingDetail({...editingDetail,productCode:e.target.value})}>{products.filter(p=>p.status==="Active").map(p=>{const ep=getPriceEntryAsOf(priceEntries,p.code,sale.saleDate);return <option key={p.code} value={p.code} disabled={!ep}>{p.code} · {p.description} — {ep?formatCurrency(ep.amount):"No price"}</option>;})}</select><input aria-label="Edit detail quantity" className="w-20 rounded border p-2" type="number" min="1" step="1" value={editingDetail.quantity} onChange={e=>setEditingDetail({...editingDetail,quantity:e.target.value})}/><button type="button" className="text-blue-700" onClick={async()=>{const res=await fetch(`/api/sales/${encodeURIComponent(sale.code)}/details`,{method:"PATCH",headers:{"content-type":"application/json"},body:JSON.stringify({id:line.id,prod_code:editingDetail.productCode,quantity:Number(editingDetail.quantity)})});if(!res.ok)setSalesLoadError(await apiError(res));else{setEditingDetail(null);await loadSales();}}}>Save</button><button type="button" className="text-slate-500" onClick={()=>setEditingDetail(null)}>Cancel</button></>:<><span>{line.quantity} × {formatCurrency(line.unitPrice)} = <b>{formatCurrency(line.quantity*line.unitPrice)}</b></span>{!isSaleInactive&&canRight("edit_sale_detail")&&<button type="button" className="text-blue-700 underline" onClick={()=>setEditingDetail({id:line.id,productCode:line.productCode,quantity:String(line.quantity)})}>Edit</button>}{!isSaleInactive&&canRight("delete_sale_detail")&&<button type="button" className="text-rose-700 underline" onClick={async()=>{const res=await fetch(`/api/sales/${encodeURIComponent(sale.code)}/details?id=${line.id}`,{method:"DELETE"});if(!res.ok)setSalesLoadError(await apiError(res));else await loadSales();}}>Delete</button>}</>}</div>)}</div>:<p className="mt-3 text-xs text-slate-500">Existing lines are hidden because View Sale Detail is not granted.</p>}{isSaleInactive?<p className="mt-3 text-xs text-amber-700">This sale is soft-deleted. Restore it to add, edit, or delete line items.</p>:canRight("add_sale_detail")&&<form className="mt-4 flex flex-wrap items-end gap-3" onSubmit={async e=>{e.preventDefault();const res=await fetch(`/api/sales/${encodeURIComponent(sale.code)}/details`,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({prod_code:detailProduct,quantity:Number(detailQuantity)})});if(!res.ok)setSalesLoadError(await apiError(res));else{setDetailProduct("");setDetailQuantity("1");await loadSales();}}}><label className="text-xs font-semibold">Add product<select className="mt-1 block min-w-64 rounded border p-2" required value={detailProduct} onChange={e=>setDetailProduct(e.target.value)}><option value="">Choose active product</option>{products.filter(p=>p.status==="Active").map(p=>{const ep=getPriceEntryAsOf(priceEntries,p.code,sale.saleDate);return <option key={p.code} value={p.code} disabled={!ep}>{p.code} · {p.description} — {ep?formatCurrency(ep.amount):"No price on date"}</option>;})}</select></label><label className="text-xs font-semibold">Quantity<input className="mt-1 block w-24 rounded border p-2" type="number" min="1" step="1" required value={detailQuantity} onChange={e=>setDetailQuantity(e.target.value)}/></label><button className="h-9 rounded bg-blue-600 px-4 text-xs font-semibold text-white">Add item</button></form>}<p className="mt-3 text-right text-sm font-bold">Transaction total: {formatCurrency(sale.total)}</p></>:<p className="mt-3 text-xs text-amber-700">Sale detail access is required to continue.</p>}</section>})()}
          <footer className="border-t border-slate-100 bg-slate-50/60 px-5 py-3 text-[8px] leading-4 text-slate-500 sm:px-6">Transactions are stored in the database; deleted records remain available for authorized restoration.</footer>
        </section>
      </div>
    );
  }

  function renderPayments() {
    const formatCurrency = (amount: number) => new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
    }).format(amount);
    const formatDate = (date: string) => new Date(`${date}T12:00:00`).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
    const today = getTodayDate();
    const balanceRows = sales.filter(sale => sale.status !== "Inactive").map((sale) => {
      const customer = customers.find((item) => item.code === sale.customerCode);
      const salePayments = payments.filter((payment) => payment.saleCode === sale.code);
      const balance = calculateBalance(sale.total, salePayments);
      const dueDate = calculateDueDate(sale.saleDate, customer?.terms ?? "COD");
      return {
        sale,
        terms: customer?.terms ?? "COD",
        paid: salePayments.reduce((total, payment) => total + payment.amount, 0),
        balance,
        dueDate,
        status: getBalanceStatus(balance, dueDate, today),
      };
    });
    const openBalanceRows = balanceRows.filter((row) => row.balance > 0);
    const customerBalanceRows = (customerBalances.length > 0
      ? customerBalances.map((row) => ({
          code: row.cust_no,
          name: row.cust_name,
          terms: row.pay_terms,
          sales: row.sales_count,
          total: row.total_sales,
          paid: row.total_paid,
          balance: row.outstanding_balance,
          status: row.status,
        }))
      : [...balanceRows.reduce((map, row) => {
          const current = map.get(row.sale.customerCode) ?? {
            code: row.sale.customerCode,
            name: row.sale.customerName,
            terms: row.terms,
            sales: 0,
            total: 0,
            paid: 0,
            balance: 0,
            status: "Settled" as "Settled" | "Open" | "Overdue",
          };
          current.sales += 1;
          current.total += row.sale.total;
          current.paid += row.paid;
          current.balance += row.balance;
          if (row.status === "Overdue") current.status = "Overdue";
          else if (current.balance > 0 && current.status !== "Overdue") current.status = "Open";
          map.set(row.sale.customerCode, current);
          return map;
        }, new Map<string, { code: string; name: string; terms: string; sales: number; total: number; paid: number; balance: number; status: "Settled" | "Open" | "Overdue" }>()).values()]
    ).filter((row) => `${row.code} ${row.name} ${row.terms}`.toLowerCase().includes(paymentQuery.trim().toLowerCase()));
    const totalCollected = payments.reduce((total, payment) => total + payment.amount, 0);
    const totalOutstanding = openBalanceRows.reduce((total, row) => total + row.balance, 0);
    const overdueBalance = openBalanceRows
      .filter((row) => row.status === "Overdue")
      .reduce((total, row) => total + row.balance, 0);
    const filteredPayments = payments.filter((payment) => (
      `${payment.code} ${payment.saleCode} ${payment.customerName} ${payment.method} ${payment.reference}`
        .toLowerCase()
        .includes(paymentQuery.trim().toLowerCase())
    ));
    const filteredBalances = openBalanceRows.filter((row) => (
      `${row.sale.code} ${row.sale.customerName} ${row.terms} ${row.dueDate}`
        .toLowerCase()
        .includes(paymentQuery.trim().toLowerCase())
    ));
    const selectedSale = balanceRows.find((row) => row.sale.code === paymentDraft?.saleCode);
    const enteredAmount = Number(paymentDraft?.amount) || 0;
    const exceedsBalance = Boolean(selectedSale && enteredAmount > selectedSale.balance);
    const remainingAfterPayment = selectedSale
      ? calculateBalance(selectedSale.balance, [{ amount: enteredAmount }])
      : 0;

    if (paymentDraft) {
      return (
        <div data-sprint4-screen="payments" className="mx-auto max-w-[1500px] space-y-5 p-5 md:p-8">
          <section className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-[9px] font-bold uppercase tracking-[.16em] text-[#0f766e]">Finance / payments</p>
              <h1 className="mt-2 text-[24px] font-bold tracking-tight text-slate-900">Record payment</h1>
              <p className="mt-1 text-[11px] text-slate-500">Apply a customer payment to one sale and review the remaining balance.</p>
            </div>
            <button type="button" onClick={() => { setPaymentDraft(null); setPaymentFormError(""); }} className="inline-flex h-9 items-center justify-center rounded-[9px] border border-slate-200 bg-white px-3 text-[10px] font-bold text-slate-600 transition hover:bg-slate-50">
              Back to payments
            </button>
          </section>

          <form onSubmit={savePayment} className="space-y-5">
            {paymentFormError && <p role="alert" className="rounded-[10px] border border-rose-100 bg-rose-50 px-4 py-3 text-[10px] font-medium text-rose-700">{paymentFormError}</p>}
            <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_300px]">
              <section aria-labelledby="payment-details-heading" className="min-w-0 rounded-[14px] border border-[#e7eaf0] bg-white p-5 shadow-[0_3px_12px_rgba(15,23,42,.025)] sm:p-6">
                <header className="mb-5">
                  <h2 id="payment-details-heading" className="text-[12px] font-bold text-slate-900">Payment details</h2>
                  <p className="mt-1 text-[9px] text-slate-400">Choose an open sale; the customer is taken from its transaction.</p>
                </header>
                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="text-[10px] font-semibold text-slate-700 sm:col-span-2">Sale <span className="text-rose-500">*</span>
                    <select aria-label="Payment sale" value={paymentDraft.saleCode} onChange={(event) => selectPaymentSale(event.target.value)} className="mt-1.5 h-10 w-full rounded-[8px] border border-slate-200 bg-white px-3 text-[11px] text-slate-800 outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-100/70">
                      <option value="">Select an open sale</option>
                      {openBalanceRows.map((row) => <option key={row.sale.code} value={row.sale.code}>{row.sale.code} · {row.sale.customerName} — {formatCurrency(row.balance)} due</option>)}
                    </select>
                  </label>
                  <label className="text-[10px] font-semibold text-slate-700">Payment date <span className="text-rose-500">*</span>
                    <input aria-label="Payment date" type="date" value={paymentDraft.paymentDate} onChange={(event) => updatePaymentDraft({ paymentDate: event.target.value })} className="mt-1.5 h-10 w-full rounded-[8px] border border-slate-200 px-3 text-[11px] text-slate-800 outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-100/70"/>
                  </label>
                  <label className="text-[10px] font-semibold text-slate-700">Payment method <span className="text-rose-500">*</span>
                    <select aria-label="Payment method" value={paymentDraft.method} onChange={(event) => updatePaymentDraft({ method: event.target.value as PaymentMethod })} className="mt-1.5 h-10 w-full rounded-[8px] border border-slate-200 bg-white px-3 text-[11px] text-slate-800 outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-100/70">
                      <option>Bank transfer</option><option>Cash</option><option>Card</option><option>Check</option>
                    </select>
                  </label>
                  <label className="text-[10px] font-semibold text-slate-700">Customer
                    <input aria-label="Payment customer" readOnly value={selectedSale?.sale.customerName ?? ""} placeholder="Selected from sale" className="mt-1.5 h-10 w-full rounded-[8px] border border-slate-200 bg-slate-50 px-3 text-[11px] text-slate-600 outline-none"/>
                  </label>
                  <label className="text-[10px] font-semibold text-slate-700">Reference (optional)
                    <input aria-label="Payment reference" value={paymentDraft.reference} onChange={(event) => updatePaymentDraft({ reference: event.target.value })} placeholder="Receipt or transfer reference" className="mt-1.5 h-10 w-full rounded-[8px] border border-slate-200 px-3 text-[11px] text-slate-800 outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-100/70"/>
                  </label>
                  <label className="text-[10px] font-semibold text-slate-700 sm:col-span-2">Amount (USD) <span className="text-rose-500">*</span>
                    <div className="mt-1.5 flex h-10 items-center rounded-[8px] border border-slate-200 px-3 focus-within:border-blue-500 focus-within:ring-4 focus-within:ring-blue-100/70">
                      <span className="text-[11px] text-slate-400">$</span>
                      <input aria-label="Payment amount" type="number" inputMode="decimal" min="0.01" step="0.01" value={paymentDraft.amount} onChange={(event) => updatePaymentDraft({ amount: event.target.value })} className="h-full w-full border-0 bg-transparent pl-2 text-[11px] text-slate-800 outline-none"/>
                    </div>
                    <span className="mt-1 block text-[8px] font-normal text-slate-400">Cannot exceed the selected sale&apos;s remaining balance.</span>
                  </label>
                </div>
                {!openBalanceRows.length && <p className="mt-4 rounded-[9px] bg-slate-50 px-3 py-2 text-[9px] text-slate-500">There are no open sale balances to receive a payment against.</p>}
              </section>

              <aside aria-label="Payment summary" className="h-fit rounded-[14px] border border-[#e7eaf0] bg-white p-5 shadow-[0_3px_12px_rgba(15,23,42,.025)] lg:sticky lg:top-5">
                <h2 className="text-[12px] font-bold text-slate-900">Balance summary</h2>
                <p className="mt-1 text-[9px] text-slate-400">Review this allocation before recording.</p>
                <dl className="mt-5 space-y-3 text-[9px]">
                  <div className="flex justify-between gap-3"><dt className="text-slate-500">Customer</dt><dd className="max-w-[170px] truncate text-right font-semibold text-slate-700">{selectedSale?.sale.customerName ?? "Not selected"}</dd></div>
                  <div className="flex justify-between gap-3"><dt className="text-slate-500">Sale</dt><dd className="font-semibold text-slate-700">{selectedSale?.sale.code ?? "—"}</dd></div>
                  <div className="flex justify-between gap-3"><dt className="text-slate-500">Open balance</dt><dd className="font-semibold text-slate-700">{formatCurrency(selectedSale?.balance ?? 0)}</dd></div>
                </dl>
                <div className="mt-5 border-t border-slate-100 pt-4">
                  <div className="flex justify-between text-[10px] text-slate-500"><span>Payment amount</span><span>{formatCurrency(enteredAmount)}</span></div>
                  <div className="mt-3 flex items-end justify-between gap-3"><span className={`text-[10px] font-bold ${exceedsBalance ? "text-rose-700" : "text-slate-800"}`}>{exceedsBalance ? "Over balance by" : "Balance after"}</span><span className={`text-[21px] font-bold tracking-tight ${exceedsBalance ? "text-rose-700" : "text-slate-900"}`}>{formatCurrency(exceedsBalance && selectedSale ? enteredAmount - selectedSale.balance : remainingAfterPayment)}</span></div>
                </div>
                <div className="mt-5 grid grid-cols-2 gap-2">
                  <button type="button" onClick={() => { setPaymentDraft(null); setPaymentFormError(""); }} className="h-9 rounded-[8px] border border-slate-200 bg-white px-3 text-[9px] font-bold text-slate-600 transition hover:bg-slate-50">Cancel</button>
                  <button type="submit" disabled={!openBalanceRows.length} className="h-9 rounded-[8px] bg-[#2563eb] px-3 text-[9px] font-bold text-white shadow-[0_5px_12px_rgba(37,99,235,.15)] transition hover:bg-[#1d4ed8] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-200 disabled:cursor-not-allowed disabled:opacity-50">Record payment</button>
                </div>
                <p className="mt-3 text-[8px] leading-4 text-slate-400">Recorded payments are saved to the database and update the sale balance immediately.</p>
              </aside>
            </div>
          </form>
        </div>
      );
    }

    const tabButtonClass = (tab: "Payments" | "Balances") => `border-b-2 px-4 py-3 text-[10px] font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-400 ${paymentTab === tab ? "border-blue-600 text-blue-700" : "border-transparent text-slate-500 hover:text-slate-800"}`;

    return (
      <div data-sprint4-screen="payments" className="mx-auto max-w-[1500px] space-y-5 p-5 md:p-8">
        <section className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-[9px] font-bold uppercase tracking-[.16em] text-sky-700">Finance / accounts receivable</p>
            <h1 className="mt-2 text-[24px] font-bold tracking-tight text-slate-900">Payments &amp; balances</h1>
            <p className="mt-1 text-[11px] text-slate-500">Review payment history and customer balances from recorded sales.</p>
          </div>
          {canRight("edit_sale") && <div className="flex flex-col items-start gap-1 sm:items-end">
            <button type="button" disabled={!openBalanceRows.length} onClick={startPaymentDraft} className="inline-flex h-10 items-center justify-center gap-2 rounded-[10px] bg-[#2563eb] px-4 text-[10px] font-bold text-white shadow-[0_6px_15px_rgba(37,99,235,.18)] transition hover:bg-[#1d4ed8] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-200 disabled:cursor-not-allowed disabled:opacity-50">
              <span aria-hidden="true" className="text-base leading-none">+</span>Record payment
            </button>
            {!openBalanceRows.length && <span className="text-[8px] text-slate-400">No outstanding balances</span>}
          </div>}
        </section>

        {paymentNotice && <div role="status" aria-live="polite" className="flex items-center justify-between gap-3 rounded-[10px] border border-emerald-100 bg-emerald-50 px-4 py-3 text-[10px] text-emerald-800">
          <span>{paymentNotice}</span>
          <button type="button" aria-label="Dismiss payment update" onClick={() => setPaymentNotice("")} className="flex h-7 w-7 items-center justify-center rounded-full text-emerald-700 hover:bg-emerald-100">×</button>
        </div>}

        <div className="overflow-hidden rounded-[14px] border border-[#e7eaf0] bg-white shadow-[0_3px_12px_rgba(15,23,42,.025)]">
          <div role="tablist" aria-label="Payment views" className="flex border-b border-slate-100 px-2">
            <button type="button" role="tab" id="payments-tab" aria-controls="payments-panel" aria-selected={paymentTab === "Payments"} onClick={() => { setPaymentTab("Payments"); setPaymentQuery(""); }} className={tabButtonClass("Payments")}>Payments</button>
            <button type="button" role="tab" id="balances-tab" aria-controls="balances-panel" aria-selected={paymentTab === "Balances"} onClick={() => { setPaymentTab("Balances"); setPaymentQuery(""); }} className={tabButtonClass("Balances")}>Customer balances</button>
          </div>

          {paymentTab === "Payments" ? <section role="tabpanel" id="payments-panel" aria-labelledby="payments-tab" className="space-y-5 p-5 sm:p-6">
            <div className="grid gap-3 sm:grid-cols-3">
              {[
                { label: "Payments recorded", value: payments.length, helper: "Saved payment entries", icon: "wallet" },
                { label: "Collected", value: formatCurrency(totalCollected), helper: "Applied to sales", icon: "chart" },
                { label: "Outstanding", value: formatCurrency(totalOutstanding), helper: `${openBalanceRows.length} open sales`, icon: "cart" },
              ].map((stat) => <article key={stat.label} className="rounded-[12px] border border-[#e7eaf0] bg-white p-4">
                <div className="flex items-center justify-between"><span className="text-[9px] font-semibold text-slate-500">{stat.label}</span><span className="flex h-8 w-8 items-center justify-center rounded-[9px] bg-slate-50 text-slate-500"><Icon name={stat.icon} size={15}/></span></div>
                <div className="mt-2 text-[20px] font-bold tracking-tight text-slate-900">{stat.value}</div><p className="mt-0.5 text-[8px] text-slate-400">{stat.helper}</p>
              </article>)}
            </div>

            <section aria-label="Payment history" className="overflow-hidden rounded-[12px] border border-[#e7eaf0]">
              <header className="flex flex-col gap-3 border-b border-slate-100 px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
                <div><h2 className="text-[12px] font-bold text-slate-900">Payment history</h2><p className="mt-1 text-[9px] text-slate-400">Search by payment, customer, sale, method, or reference.</p></div>
                <div className="relative w-full sm:max-w-[300px]">
                  <input aria-label="Search payments" value={paymentQuery} onChange={(event) => setPaymentQuery(event.target.value)} placeholder="Search payments" className="h-9 w-full rounded-[8px] border border-slate-200 bg-white pl-3 pr-9 text-[10px] outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-100/70"/>
                  {paymentQuery && <button type="button" aria-label="Clear payment search" onClick={() => setPaymentQuery("")} className="absolute right-2 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full text-slate-400 hover:bg-slate-100 hover:text-slate-700">×</button>}
                </div>
              </header>
              {filteredPayments.length ? <div className="overflow-x-auto">
                <table className="w-full min-w-[760px] text-left">
                  <thead><tr className="h-10 bg-slate-50 text-[8px] font-bold uppercase tracking-[.1em] text-slate-400">
                    <th className="px-4">Payment</th><th className="px-3">Customer</th><th className="px-3">Sale</th><th className="px-3">Date</th><th className="px-3">Method / reference</th><th className="px-4 text-right">Amount</th>
                  </tr></thead>
                  <tbody>{filteredPayments.map((payment) => <tr key={payment.code} className="h-[56px] border-t border-slate-100 text-[10px] hover:bg-slate-50/70">
                    <td className="px-4 font-bold text-slate-700">{payment.code}</td>
                    <td className="px-3 font-semibold text-slate-700">{payment.customerName}</td>
                    <td className="px-3 text-slate-600">{payment.saleCode}</td>
                    <td className="px-3 text-slate-500">{formatDate(payment.paymentDate)}</td>
                    <td className="px-3"><span className="block font-medium text-slate-700">{payment.method}</span><span className="mt-0.5 block text-[8px] text-slate-400">{payment.reference || "No reference"}</span></td>
                    <td className="px-4 text-right font-bold text-slate-800">{formatCurrency(payment.amount)}</td>
                  </tr>)}</tbody>
                </table>
              </div> : <div className="px-5 py-10 text-center">
                <p className="text-[11px] font-semibold text-slate-700">{payments.length ? "No payments match this search" : "No payments recorded"}</p>
                <p className="mt-1 text-[9px] text-slate-400">{payments.length ? "Try another payment, customer, sale, or reference." : "Record a payment against an open sale to start the payment history."}</p>
                {paymentQuery && <button type="button" onClick={() => setPaymentQuery("")} className="mt-3 h-8 rounded-[8px] border border-slate-200 px-3 text-[9px] font-bold text-slate-600 hover:bg-slate-50">Clear search</button>}
              </div>}
            </section>
          </section> : <section role="tabpanel" id="balances-panel" aria-labelledby="balances-tab" className="space-y-5 p-5 sm:p-6">
            <div className="grid gap-3 sm:grid-cols-3">
              {[
                { label: "Open sales", value: openBalanceRows.length, helper: "Transactions with an amount due", icon: "cart" },
                { label: "Total outstanding", value: formatCurrency(totalOutstanding), helper: "Remaining customer balances", icon: "wallet" },
                { label: "Overdue", value: formatCurrency(overdueBalance), helper: "Past their terms-based due date", icon: "chart" },
              ].map((stat) => <article key={stat.label} className="rounded-[12px] border border-[#e7eaf0] bg-white p-4">
                <div className="flex items-center justify-between"><span className="text-[9px] font-semibold text-slate-500">{stat.label}</span><span className="flex h-8 w-8 items-center justify-center rounded-[9px] bg-slate-50 text-slate-500"><Icon name={stat.icon} size={15}/></span></div>
                <div className="mt-2 text-[20px] font-bold tracking-tight text-slate-900">{stat.value}</div><p className="mt-0.5 text-[8px] text-slate-400">{stat.helper}</p>
              </article>)}
            </div>

            <section aria-label="Outstanding customer balances" className="overflow-hidden rounded-[12px] border border-[#e7eaf0]">
              <header className="flex flex-col gap-3 border-b border-slate-100 px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
                <div><h2 className="text-[12px] font-bold text-slate-900">Outstanding balances</h2><p className="mt-1 text-[9px] text-slate-400">Each row is a sale; due dates follow the customer&apos;s payment terms.</p></div>
                <div className="relative w-full sm:max-w-[300px]">
                  <input aria-label="Search balances" value={paymentQuery} onChange={(event) => setPaymentQuery(event.target.value)} placeholder="Search customer or sale" className="h-9 w-full rounded-[8px] border border-slate-200 bg-white pl-3 pr-9 text-[10px] outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-100/70"/>
                  {paymentQuery && <button type="button" aria-label="Clear balance search" onClick={() => setPaymentQuery("")} className="absolute right-2 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full text-slate-400 hover:bg-slate-100 hover:text-slate-700">×</button>}
                </div>
              </header>
              {filteredBalances.length ? <div className="overflow-x-auto">
                <table className="w-full min-w-[850px] text-left">
                  <thead><tr className="h-10 bg-slate-50 text-[8px] font-bold uppercase tracking-[.1em] text-slate-400">
                    <th className="px-4">Customer / sale</th><th className="px-3">Terms</th><th className="px-3">Sale date</th><th className="px-3">Due date</th><th className="px-3 text-right">Paid</th><th className="px-3 text-right">Balance</th><th className="px-4">Status</th>
                  </tr></thead>
                  <tbody>{filteredBalances.map((row) => <tr key={row.sale.code} className="h-[60px] border-t border-slate-100 text-[10px] hover:bg-slate-50/70">
                    <td className="px-4"><span className="block font-semibold text-slate-700">{row.sale.customerName}</span><span className="mt-0.5 block text-[8px] text-slate-400">{row.sale.code}</span></td>
                    <td className="px-3 text-slate-500">{row.terms}</td>
                    <td className="px-3 text-slate-500">{formatDate(row.sale.saleDate)}</td>
                    <td className="px-3 text-slate-500">{formatDate(row.dueDate)}</td>
                    <td className="px-3 text-right text-slate-600">{formatCurrency(row.paid)}</td>
                    <td className="px-3 text-right font-bold text-slate-800">{formatCurrency(row.balance)}</td>
                    <td className="px-4"><span className={`inline-flex rounded-full px-2 py-1 text-[8px] font-bold ${row.status === "Overdue" ? "bg-rose-50 text-rose-700" : row.status === "Due today" ? "bg-amber-50 text-amber-700" : "bg-blue-50 text-blue-700"}`}>{row.status}</span></td>
                  </tr>)}</tbody>
                </table>
              </div> : <div className="px-5 py-10 text-center">
                <p className="text-[11px] font-semibold text-slate-700">{openBalanceRows.length ? "No balances match this search" : "All sales are paid"}</p>
                <p className="mt-1 text-[9px] text-slate-400">{openBalanceRows.length ? "Try another customer or sale number." : "There are no outstanding customer balances."}</p>
                {paymentQuery && <button type="button" onClick={() => setPaymentQuery("")} className="mt-3 h-8 rounded-[8px] border border-slate-200 px-3 text-[9px] font-bold text-slate-600 hover:bg-slate-50">Clear search</button>}
              </div>}
            </section>
            <section aria-label="Customer balances" className="overflow-hidden rounded-[12px] border border-[#e7eaf0]">
              <header className="border-b border-slate-100 px-4 py-4"><h2 className="text-[12px] font-bold text-slate-900">Customer balances</h2><p className="mt-1 text-[9px] text-slate-400">Aggregated sales totals, payments received, and outstanding balances per customer.</p></header>
              {customerBalanceRows.length ? <div className="overflow-x-auto"><table className="w-full min-w-[760px] text-left"><thead><tr className="h-10 bg-slate-50 text-[8px] font-bold uppercase tracking-[.1em] text-slate-400"><th className="px-4">Customer</th><th className="px-3">Terms</th><th className="px-3 text-center">Sales</th><th className="px-3 text-right">Sales total</th><th className="px-3 text-right">Paid</th><th className="px-3 text-right">Balance due</th><th className="px-4">Status</th></tr></thead><tbody>{customerBalanceRows.map((row) => <tr key={row.code} className="h-14 border-t border-slate-100 text-[10px] hover:bg-slate-50/70"><td className="px-4"><span className="block font-semibold text-slate-800">{row.name}</span><span className="mt-0.5 block text-[8px] text-slate-400">{row.code}</span></td><td className="px-3 text-slate-500">{row.terms}</td><td className="px-3 text-center text-slate-600">{row.sales}</td><td className="px-3 text-right text-slate-700">{formatCurrency(row.total)}</td><td className="px-3 text-right text-emerald-700">{formatCurrency(row.paid)}</td><td className="px-3 text-right font-bold text-slate-900">{formatCurrency(row.balance)}</td><td className="px-4"><span className={`inline-flex rounded-full px-2 py-1 text-[8px] font-bold ${row.status === "Overdue" ? "bg-rose-50 text-rose-700" : row.status === "Open" ? "bg-blue-50 text-blue-700" : "bg-emerald-50 text-emerald-700"}`}>{row.status}</span></td></tr>)}</tbody></table></div> : <p className="p-6 text-center text-xs text-slate-500">No customer balance records.</p>}
            </section>
          </section>}
          <footer className="border-t border-slate-100 bg-slate-50/60 px-5 py-3 text-[8px] leading-4 text-slate-500 sm:px-6">Payment entries and balances are stored in the database. Recording a payment updates the sale&apos;s remaining balance immediately.</footer>
        </div>
      </div>
    );
  }

  function renderSimpleModule() {
    if (activeModule === "Human Resources") {
      return <HROrganizationScreens
        activeTab={hrTab}
        onTabChange={setHrTab}
        role={role}
        canViewJobHistory={role !== "User" || grantedRights.includes("view_job_history")}
        grantedRights={grantedRights}
      />;
    }
    if (activeModule === "Reports") return <ReportCenter role={role} grantedRights={grantedRights}/>;
    if (activeModule === "User Management") return <UserManagementScreen role={role}/>;

    const settingsRows = [
      ["Organization", "Hope, Inc.", "Active"],
      ["Platform", "Hope Technologies ERP", "Active"],
      ["Currency", "USD ($)", "Configured"],
      ["Authentication", "Email Confirmation + Google OAuth", "Enabled"],
      ["Audit Logging", "Automatic database change tracking", "Enabled"],
    ];

    return (
      <div className="mx-auto max-w-[1500px] space-y-5 p-5 md:p-8">
        <section className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-[9px] font-bold uppercase tracking-[.16em] text-sky-700">Workspace Configuration</p>
            <h1 className="mt-1 text-[24px] font-bold tracking-tight text-slate-900">System Settings</h1>
            <p className="mt-1 text-[12px] text-slate-500">Organization profile, authentication, and operational defaults for Hope, Inc.</p>
          </div>
        </section>

        <section className="overflow-hidden rounded-[16px] border border-slate-200 bg-white">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 bg-slate-50/70 px-6 py-5">
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-[12px] bg-gradient-to-br from-[#38bdf8] via-[#2563eb] to-[#0f766e] text-[18px] font-black text-white shadow-[0_8px_20px_rgba(37,99,235,0.24)]">H</span>
              <div>
                <div className="text-[15px] font-bold text-slate-900 leading-tight">Hope, Inc. ERP</div>
                <div className="mt-0.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-sky-700">Business system</div>
              </div>
            </div>
            <span className="inline-flex items-center gap-2 rounded-full bg-emerald-50 px-3 py-1 text-[11px] font-bold text-emerald-700">
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              System Operational
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-left">
              <thead>
                <tr className="h-10 bg-slate-50 text-[10px] uppercase tracking-[0.08em] text-slate-500">
                  <th className="px-6">Setting</th>
                  <th className="px-6">Value</th>
                  <th className="px-6 text-right">Status</th>
                </tr>
              </thead>
              <tbody>
                {settingsRows.map(([setting, value, status]) => (
                  <tr key={setting} className="h-[58px] border-t border-slate-100 text-[12px]">
                    <td className="px-6 font-bold text-slate-800">{setting}</td>
                    <td className="px-6 text-slate-600">{value}</td>
                    <td className="px-6 text-right">
                      <span className="inline-flex rounded-full bg-sky-50 px-2.5 py-0.5 text-[11px] font-bold text-sky-700">{status}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    );
  }

  const commandEntries = [
    ...visibleItems.map((item) => ({
      id: `nav-${item.label}`,
      group: "Modules",
      label: item.displayLabel,
      hint: item.description,
      icon: item.icon,
      run: () => selectModule(item.label),
    })),
    ...(allowedModules.includes("Sales") && canRight("add_sale")
      ? [{ id: "act-sale", group: "Quick Actions", label: "Create new sale", hint: "Open a new itemized sales order", icon: "cart", run: () => { selectModule("Sales"); startSaleDraft(); } }]
      : []),
    ...(allowedModules.includes("Products") && canRight("add_product")
      ? [{ id: "act-product", group: "Quick Actions", label: "Add new product", hint: "Create a new catalog record", icon: "box", run: () => { selectModule("Products"); setProductFormError(""); setProductModal(null); setIsAddingProduct(true); } }]
      : []),
    ...(allowedModules.includes("Customers") && canRight("add_customer")
      ? [{ id: "act-customer", group: "Quick Actions", label: "Add new customer", hint: "Create a new customer profile", icon: "users", run: () => { selectModule("Customers"); setCustomerFormError(""); setCustomerModal(null); setIsAddingCustomer(true); } }]
      : []),
  ].filter((entry) => {
    const q = commandQuery.trim().toLowerCase();
    if (!q) return true;
    return `${entry.label} ${entry.hint} ${entry.group}`.toLowerCase().includes(q);
  });

  const navGroups: ("Overview" | "Operations" | "Administration")[] = ["Overview", "Operations", "Administration"];

  return (
    <main data-erp-theme="workspace" className="min-h-screen bg-[#060911] font-sans text-[#f1f5f9]">
      <aside className={`erp-command-grid fixed inset-y-0 left-0 z-40 flex w-[260px] flex-col bg-[#070b14] text-slate-300 transition-transform lg:translate-x-0 ${sidebarOpen ? "translate-x-0" : "-translate-x-full"}`}>
        <div className="flex h-[78px] items-center gap-3 border-b border-white/[0.08] px-5">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] bg-gradient-to-br from-[#22d3ee] via-[#4f46e5] to-[#0f766e] text-[17px] font-black text-white shadow-[0_8px_24px_rgba(34,211,238,0.28)] ring-1 ring-white/20">H</span>
          <div className="min-w-0">
            <div className="truncate text-[14px] font-bold leading-tight text-white">Hope, Inc. ERP</div>
            <div className="mt-1 font-mono text-[9px] font-semibold uppercase tracking-[0.2em] text-cyan-300/80">Command Center</div>
          </div>
        </div>
        <nav className="flex-1 space-y-5 overflow-y-auto px-3.5 py-5" aria-label="Workspace navigation">
          {navGroups.map((group) => {
            const groupItems = visibleItems.filter((item) => item.group === group);
            if (!groupItems.length) return null;
            return (
              <div key={group}>
                <div className="mb-2 px-3 font-mono text-[9px] font-bold uppercase tracking-[0.18em] text-slate-500">{group}</div>
                <div className="space-y-1">
                  {groupItems.map((item) => {
                    const isActive = activeModule === item.label;
                    return (
                      <button
                        key={item.label}
                        type="button"
                        onClick={() => selectModule(item.label)}
                        className={`group flex h-10 w-full items-center gap-3 rounded-[10px] px-3 text-left text-[13px] font-medium transition-all ${
                          isActive
                            ? "bg-gradient-to-r from-cyan-500/20 via-indigo-500/15 to-transparent font-semibold text-white ring-1 ring-cyan-400/35 shadow-[0_6px_20px_rgba(6,182,212,0.16)]"
                            : "text-slate-400 hover:bg-white/[0.05] hover:text-slate-100"
                        }`}
                      >
                        <span className={isActive ? "text-cyan-300" : "text-slate-500 group-hover:text-cyan-300"}>
                          <Icon name={item.icon} size={17} />
                        </span>
                        <span className="flex-1 truncate">{item.displayLabel}</span>
                        {isActive && <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-cyan-300 shadow-[0_0_10px_#22d3ee]" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </nav>
        <div className="border-t border-white/[0.08] p-4">
          <div className="rounded-[12px] border border-cyan-400/20 bg-white/[0.03] px-3.5 py-3">
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-emerald-300">
                <span className="h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_8px_#34d399]" />
                System Live
              </span>
              <span className="rounded bg-white/[0.06] px-1.5 py-0.5 font-mono text-[9px] text-slate-400">{role}</span>
            </div>
            <p className="mt-1.5 text-[11px] text-slate-400">Hope Technologies ERP</p>
          </div>
        </div>
      </aside>
      {sidebarOpen && <button aria-label="Close navigation" className="fixed inset-0 z-30 bg-black/65 backdrop-blur-[2px] lg:hidden" onClick={() => setSidebarOpen(false)} />}
      <section className="min-h-screen lg:ml-[260px]">
        <header className="flex h-[74px] items-center justify-between gap-3 border-b border-white/10 bg-[#080c16]/85 px-5 backdrop-blur-xl md:px-8">
          <div className="flex items-center gap-3">
            <button type="button" aria-label="Open navigation" className="flex h-10 w-10 items-center justify-center rounded-[10px] border border-white/15 bg-white/[0.05] text-slate-200 lg:hidden" onClick={() => setSidebarOpen(true)}><Icon name="grid" size={16}/></button>
            <div>
              <div className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-cyan-400">Command Center</div>
              <div className="mt-0.5 text-[15px] font-bold text-white">{activeNavMeta.displayLabel}</div>
            </div>
          </div>
          <div className="flex items-center gap-2.5 sm:gap-3">
            <button
              type="button"
              aria-label="Open command palette"
              onClick={() => { setCommandQuery(""); setCommandIndex(0); setCommandOpen(true); }}
              className="flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-white/[0.04] text-slate-300 transition hover:border-cyan-400/40 hover:bg-white/[0.08] md:hidden"
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></svg>
            </button>
            <button
              type="button"
              onClick={() => { setCommandQuery(""); setCommandIndex(0); setCommandOpen(true); }}
              className="hidden h-10 items-center gap-3 rounded-[10px] border border-white/15 bg-white/[0.04] px-3.5 text-[12px] text-slate-400 transition hover:border-cyan-400/40 hover:bg-white/[0.07] hover:text-slate-200 md:inline-flex"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></svg>
              <span>Quick jump…</span>
              <kbd className="rounded border border-white/15 bg-white/[0.06] px-1.5 py-0.5 font-mono text-[10px] text-slate-300">Ctrl K</kbd>
            </button>
            {allowedModules.includes("Sales") && canRight("add_sale") && (
              <button
                type="button"
                onClick={() => {
                  selectModule("Sales");
                  startSaleDraft();
                }}
                className="hidden h-10 items-center gap-1.5 rounded-[10px] bg-[#2563eb] px-3.5 text-[12px] font-bold text-white sm:inline-flex"
              >
                <Icon name="cart" size={14} />
                New Sale
              </button>
            )}
            <div className="relative">
              <button type="button" aria-label="Notifications" aria-expanded={notificationsOpen} aria-controls="notifications-panel" className="relative flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-white/[0.04] text-slate-300 transition hover:border-cyan-400/40 hover:bg-white/[0.08] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400" onClick={() => setNotificationsOpen((open) => !open)} onKeyDown={(event) => { if (event.key === "Escape") setNotificationsOpen(false); }}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>
                {shopAlerts.length > 0 && <span aria-hidden="true" className="absolute right-2 top-2 h-2 w-2 rounded-full bg-cyan-400 shadow-[0_0_8px_#22d3ee]" />}
              </button>
              <div id="notifications-panel" role="status" aria-live="polite" hidden={!notificationsOpen} className="absolute right-0 top-full z-20 mt-2 w-80 rounded-[14px] border border-white/15 bg-[#0d1322] p-4 shadow-2xl">
                <p className="text-[12px] font-bold text-white">Notifications</p>
                {shopAlerts.length > 0 ? (
                  <ul className="mt-2.5 space-y-2">
                    {shopAlerts.map((alert) => (
                      <li key={alert} className="rounded-[9px] border border-cyan-400/20 bg-cyan-500/10 px-3 py-2 text-[11px] leading-4 text-cyan-100">{alert}</li>
                    ))}
                  </ul>
                ) : (
                  <>
                    <p className="mt-2 text-[12px] font-semibold text-slate-200">You&apos;re all caught up</p>
                    <p className="mt-1 text-[11px] leading-4 text-slate-400">All active products are priced and balances are up to date.</p>
                  </>
                )}
              </div>
            </div>
            <div className="hidden text-right sm:block"><p className="text-[12px] font-semibold text-white">{currentUser.name}</p><p className="font-mono text-[10px] font-medium text-slate-400">{role}</p></div>
            <button type="button" title="Sign out" aria-label={`Sign out ${currentUser.name}`} onClick={async () => { const supabase = createSupabaseBrowserClient(); await supabase.auth.signOut(); router.replace("/login"); router.refresh(); }} className="flex h-10 w-10 items-center justify-center rounded-full bg-cyan-500/15 text-[12px] font-bold text-cyan-300 ring-1 ring-cyan-400/40 transition hover:bg-cyan-500/25">{getCustomerInitials(currentUser.name)}</button>
          </div>
        </header>
        {activeModule === "Dashboard" ? renderDashboard() : activeModule === "Customers" ? renderCustomers() : activeModule === "Products" ? renderProducts() : activeModule === "Sales" ? renderSales() : activeModule === "Payments" ? renderPayments() : renderSimpleModule()}
      </section>

      {commandOpen && (
        <div
          className="fixed inset-0 z-[80] flex items-start justify-center bg-black/70 px-4 pt-[12vh] backdrop-blur-sm"
          onMouseDown={(event) => { if (event.target === event.currentTarget) { setCommandOpen(false); setCommandQuery(""); } }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-label="Command palette"
            className="w-full max-w-[540px] overflow-hidden rounded-[18px] border border-cyan-400/25 bg-[#0d1322] shadow-[0_32px_90px_rgba(0,0,0,0.8)]"
          >
            <div className="flex items-center gap-3 border-b border-white/10 px-4 py-3">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="shrink-0 text-cyan-400" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></svg>
              <input
                autoFocus
                aria-label="Search modules and actions"
                value={commandQuery}
                onChange={(event) => { setCommandQuery(event.target.value); setCommandIndex(0); }}
                onKeyDown={(event) => {
                  if (!commandEntries.length) return;
                  if (event.key === "ArrowDown") {
                    event.preventDefault();
                    setCommandIndex((idx) => (idx + 1) % commandEntries.length);
                  } else if (event.key === "ArrowUp") {
                    event.preventDefault();
                    setCommandIndex((idx) => (idx - 1 + commandEntries.length) % commandEntries.length);
                  } else if (event.key === "Enter") {
                    event.preventDefault();
                    const chosen = commandEntries[Math.min(commandIndex, commandEntries.length - 1)];
                    if (chosen) {
                      chosen.run();
                      setCommandOpen(false);
                      setCommandQuery("");
                      setCommandIndex(0);
                    }
                  }
                }}
                placeholder="Jump to module or run action…"
                className="h-10 w-full border-0 bg-transparent text-[14px] text-white outline-none placeholder:text-slate-500"
              />
              <button
                type="button"
                onClick={() => { setCommandOpen(false); setCommandQuery(""); setCommandIndex(0); }}
                className="rounded border border-white/15 px-2 py-1 font-mono text-[10px] text-slate-400 hover:text-white"
              >
                ESC
              </button>
            </div>
            <div className="max-h-[340px] overflow-y-auto p-2">
              {commandEntries.length > 0 ? (
                <div className="space-y-1">
                  {commandEntries.map((entry, idx) => {
                    const isSelected = idx === Math.min(commandIndex, commandEntries.length - 1);
                    return (
                      <button
                        key={entry.id}
                        type="button"
                        onMouseEnter={() => setCommandIndex(idx)}
                        onClick={() => {
                          entry.run();
                          setCommandOpen(false);
                          setCommandQuery("");
                          setCommandIndex(0);
                        }}
                        className={`flex w-full items-center gap-3 rounded-[10px] px-3 py-2.5 text-left transition ${isSelected ? "bg-cyan-500/18 ring-1 ring-cyan-400/35" : "hover:bg-cyan-500/10"}`}
                      >
                        <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] ${isSelected ? "bg-cyan-500/20 text-cyan-200" : "bg-white/[0.06] text-cyan-300"}`}>
                          <Icon name={entry.icon} size={15} />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-[13px] font-semibold text-white">{entry.label}</span>
                          <span className="block truncate text-[11px] text-slate-400">{entry.hint}</span>
                        </span>
                        <span className="font-mono text-[10px] uppercase tracking-wider text-slate-500">{entry.group}</span>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <p className="px-4 py-8 text-center text-[12px] text-slate-400">No matching modules or commands.</p>
              )}
            </div>
            <div className="flex items-center justify-between border-t border-white/10 bg-white/[0.02] px-4 py-2 font-mono text-[10px] text-slate-500">
              <span>↑↓ Navigate · Enter Select</span>
              <span>ESC Close</span>
            </div>
          </section>
        </div>
      )}
    </main>
  );
}
