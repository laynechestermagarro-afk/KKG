"use client";

import { useMemo, useState, type FormEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { HROrganizationScreens } from "@/components/hr-organization-screens";
import { calculateSaleTotal, getPriceEntryAsOf } from "@/lib/sales-pricing";
import { calculateBalance, calculateDueDate, getBalanceStatus } from "@/lib/payment-balances";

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

type SaleDraft = {
  customerCode: string;
  saleDate: string;
  employeeName: string;
  lineItems: SaleDraftLine[];
};

type DeleteConfirmation =
  | { kind: "customer"; customer: Customer }
  | { kind: "product"; product: Product }
  | { kind: "price"; entry: PriceEntry; productName: string };


const navItems: { label: ModuleName; icon: string }[] = [
  { label: "Dashboard", icon: "grid" },
  { label: "Customers", icon: "users" },
  { label: "Products", icon: "box" },
  { label: "Human Resources", icon: "briefcase" },
  { label: "Sales", icon: "cart" },
  { label: "Payments", icon: "wallet" },
  { label: "Reports", icon: "chart" },
  { label: "User Management", icon: "shield" },
  { label: "System Settings", icon: "settings" },
];

const rightsCatalog = [
  { module: "Customer", icon: "users", rights: ["Add Customer", "Edit Customer", "Delete Customer"] },
  { module: "Product", icon: "box", rights: ["Add Product", "Edit Product", "Delete Product", "Add Price", "Edit Price", "Delete Price"] },
  { module: "Human Resources", icon: "briefcase", rights: ["Add Job", "Edit Job", "Delete Job", "Add Department", "Edit Department", "Delete Department", "Add Employee", "Edit Employee", "Delete Employee", "View Job History", "Add Job History", "Edit Job History", "Delete Job History"] },
  { module: "Sales", icon: "cart", rights: ["Add Sale", "Edit Sale", "Delete Sale", "View Sale Detail", "Add Sale Detail", "Edit Sale Detail", "Delete Sale Detail"] },
  { module: "Reports", icon: "chart", rights: ["Top Customers", "Product Master List", "Top Products", "Active Employees", "All Employees", "Employee Job History", "Top Sales"] },
];

function Icon({ name, size = 18 }: { name: string; size?: number }) {
  const paths: Record<string, ReactNode> = {
    grid: <><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></>,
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

export default function Home() {
  const router = useRouter();
  const [role, setRole] = useState<Role>("Superadmin");
  const [activeModule, setActiveModule] = useState<ModuleName>("Dashboard");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [customerQuery, setCustomerQuery] = useState("");
  const [customerTab, setCustomerTab] = useState<"Active" | "Inactive" | "All">("Active");
  const [customerModal, setCustomerModal] = useState<Customer | null>(null);
  const [customerDetails, setCustomerDetails] = useState<Customer | null>(null);
  const [customerNotice, setCustomerNotice] = useState("");
  const [customerFormError, setCustomerFormError] = useState("");
  const [isAddingCustomer, setIsAddingCustomer] = useState(false);
  const [productQuery, setProductQuery] = useState("");
  const [productTab, setProductTab] = useState<"Active" | "Inactive" | "All">("Active");
  const [productModal, setProductModal] = useState<Product | null>(null);
  const [isAddingProduct, setIsAddingProduct] = useState(false);
  const [priceHistoryProduct, setPriceHistoryProduct] = useState<Product | null>(null);
  const [priceForm, setPriceForm] = useState<{ productCode: string; entry: PriceEntry | null } | null>(null);
  const [priceFormError, setPriceFormError] = useState("");
  const [productFormError, setProductFormError] = useState("");
  const [productNotice, setProductNotice] = useState("");
  const [priceNotice, setPriceNotice] = useState("");
  const [deleteConfirmation, setDeleteConfirmation] = useState<DeleteConfirmation | null>(null);
  const [hrTab, setHrTab] = useState<"Employees" | "Jobs" | "Departments">("Departments");
  const [rightsModal, setRightsModal] = useState<string | null>(null);
  const [rightsModule, setRightsModule] = useState("Customer");
  const [rightsDraft, setRightsDraft] = useState<string[]>([]);
  const [userPermissions, setUserPermissions] = useState<Record<string, string[]>>({
    "alex@hope.local": ["Add Customer", "Edit Customer", "Add Product", "View Sale Detail", "Top Customers"],
    "lisa@hope.local": rightsCatalog.flatMap((group) => group.rights),
    "juan@hope.local": ["View Sale Detail", "Top Customers"],
    "maya@hope.local": [],
  });
  const [userFilter, setUserFilter] = useState<"All" | "Active" | "Pending" | "Blocked">("All");
  const [userQuery, setUserQuery] = useState("");
  const [userModal, setUserModal] = useState(false);
  const [managedUsers, setManagedUsers] = useState([
    { name: "Alex Rivera", email: "alex@hope.local", role: "User", status: "Active", pending: false },
    { name: "Lisa Park", email: "lisa@hope.local", role: "Admin", status: "Active", pending: false },
    { name: "Juan Reyes", email: "juan@hope.local", role: "User", status: "Blocked", pending: false },
    { name: "Maya Santos", email: "maya@hope.local", role: "User", status: "Active", pending: true },
  ]);
  const [customers, setCustomers] = useState<Customer[]>([
    { code: "C-001", name: "Acme Corporation", address: "123 Main St, Metro City", terms: "Net 30", status: "Active", stamp: "CREATED system 2026-10-01 9:00 AM" },
    { code: "C-002", name: "Globex Industries", address: "456 Oak Ave, Harbor Town", terms: "Net 45", status: "Active", stamp: "EDITED admin 2026-10-13 1:01 PM" },
    { code: "C-003", name: "Soylent LLC", address: "789 Pine Rd, Silicon Valley", terms: "COD", status: "Active", stamp: "CREATED system 2026-10-01 9:00 AM" },
    { code: "C-004", name: "Initech", address: "200 Park Avenue, New York", terms: "Prepaid", status: "Inactive", stamp: "DEACTIVATED user2 2026-10-13 1:01 PM" },
  ]);
  const [products, setProducts] = useState<Product[]>([
    { code: "P-001", description: "Industrial Widget A", unit: "pcs", status: "Active" },
    { code: "P-002", description: "Steel Bracket Heavy", unit: "pcs", status: "Active" },
    { code: "P-003", description: "Lubricant 01 SL", unit: "can", status: "Active" },
    { code: "P-004", description: "Copper Wire 2.5mm", unit: "meter", status: "Active" },
  ]);
  const [priceEntries, setPriceEntries] = useState<PriceEntry[]>([
    { id: "price-001", productCode: "P-001", amount: 12.5, effectiveDate: "2026-01-01" },
    { id: "price-002", productCode: "P-001", amount: 13.75, effectiveDate: "2026-09-01" },
    { id: "price-003", productCode: "P-002", amount: 45, effectiveDate: "2026-02-01" },
    { id: "price-004", productCode: "P-002", amount: 48.5, effectiveDate: "2026-10-01" },
    { id: "price-005", productCode: "P-003", amount: 28, effectiveDate: "2026-03-15" },
  ]);
  const [sales, setSales] = useState<SaleRecord[]>([
    { code: "T-001", customerCode: "C-001", customerName: "Acme Corporation", saleDate: "2026-10-01", employeeName: "Juan Reyes", lineItems: [], total: 234.5 },
    { code: "T-002", customerCode: "C-002", customerName: "Globex Industries", saleDate: "2026-10-02", employeeName: "Maria Santos", lineItems: [], total: 510 },
    { code: "T-003", customerCode: "C-003", customerName: "Soylent LLC", saleDate: "2026-10-03", employeeName: "Juan Reyes", lineItems: [], total: 140 },
  ]);
  const [payments, setPayments] = useState<PaymentRecord[]>([
    { code: "PAY-002", saleCode: "T-002", customerCode: "C-002", customerName: "Globex Industries", paymentDate: "2026-10-20", method: "Bank transfer", reference: "TRF-1020-04", amount: 510 },
    { code: "PAY-001", saleCode: "T-001", customerCode: "C-001", customerName: "Acme Corporation", paymentDate: "2026-10-12", method: "Cash", reference: "RCPT-1012", amount: 100 },
  ]);
  const [paymentTab, setPaymentTab] = useState<"Payments" | "Balances">("Payments");
  const [paymentDraft, setPaymentDraft] = useState<PaymentDraft | null>(null);
  const [paymentFormError, setPaymentFormError] = useState("");
  const [paymentNotice, setPaymentNotice] = useState("");
  const [paymentQuery, setPaymentQuery] = useState("");
  const [saleDraft, setSaleDraft] = useState<SaleDraft | null>(null);
  const [nextSaleLineId, setNextSaleLineId] = useState(2);
  const [saleFormError, setSaleFormError] = useState("");
  const [saleNotice, setSaleNotice] = useState("");

  const visibleItems = role === "Superadmin"
    ? navItems
    : role === "Admin"
      ? navItems.filter((item) => item.label !== "System Settings")
      : navItems.filter((item) => ["Dashboard", "Customers", "Products", "Human Resources", "Sales", "Payments", "Reports"].includes(item.label));

  const visibleCustomers = useMemo(() => customers.filter((customer) => {
    if (role === "User" && customer.status !== "Active") return false;
    if (customerTab !== "All" && role !== "User" && customer.status !== customerTab) return false;
    const haystack = `${customer.code} ${customer.name} ${customer.address} ${customer.terms}`.toLowerCase();
    return haystack.includes(customerQuery.toLowerCase());
  }), [customers, customerQuery, customerTab, role]);
  const visibleProducts = useMemo(() => products.filter((product) => {
    if (role === "User" && product.status !== "Active") return false;
    if (productTab !== "All" && role !== "User" && product.status !== productTab) return false;
    return `${product.code} ${product.description} ${product.unit}`.toLowerCase().includes(productQuery.trim().toLowerCase());
  }), [products, productQuery, productTab, role]);
  const activeRightsGroup = rightsCatalog.find((group) => group.module === rightsModule) ?? rightsCatalog[0];
  const activeUserRights = rightsModal ? rightsDraft : [];
  const visibleUsers = useMemo(
    () => managedUsers.filter((user) => role !== "Admin" || user.role !== "Superadmin"),
    [managedUsers, role],
  );
  const filteredUsers = useMemo(() => visibleUsers.filter((user) => {
    const status = user.pending ? "Pending" : user.status;
    if (userFilter !== "All" && status !== userFilter) return false;
    return `${user.name} ${user.email} ${user.role}`.toLowerCase().includes(userQuery.trim().toLowerCase());
  }), [userFilter, userQuery, visibleUsers]);

  function openRightsEditor(email: string) {
    setRightsDraft(userPermissions[email] ?? []);
    setRightsModule("Customer");
    setRightsModal(email);
  }

  function closeRightsEditor() {
    setRightsModal(null);
    setRightsDraft([]);
  }

  function saveRights() {
    if (!rightsModal) return;
    setUserPermissions((current) => ({ ...current, [rightsModal]: rightsDraft }));
    closeRightsEditor();
  }

  function togglePermission(right: string) {
    setRightsDraft((current) => current.includes(right)
      ? current.filter((item) => item !== right)
      : [...current, right]);
  }

  function toggleModulePermissions(module: string, selected: boolean) {
    const group = rightsCatalog.find((item) => item.module === module);
    if (!group) return;
    setRightsDraft((current) => {
      const next = new Set(current);
      group.rights.forEach((right) => selected ? next.add(right) : next.delete(right));
      return [...next];
    });
  }

  function selectModule(module: ModuleName) {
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
    if (role === "User") return;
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

  function savePayment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (role === "User" || !paymentDraft) return;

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

    const nextNumber = payments.reduce((highest, payment) => {
      const number = Number(payment.code.match(/\d+$/)?.[0] ?? 0);
      return Math.max(highest, number);
    }, 0) + 1;
    const record: PaymentRecord = {
      code: `PAY-${String(nextNumber).padStart(3, "0")}`,
      saleCode: sale.code,
      customerCode: sale.customerCode,
      customerName: sale.customerName,
      paymentDate: paymentDraft.paymentDate,
      method: paymentDraft.method,
      reference: paymentDraft.reference.trim(),
      amount: roundedAmount,
    };

    setPayments((current) => [record, ...current]);
    setPaymentDraft(null);
    setPaymentFormError("");
    setPaymentTab("Payments");
    setPaymentNotice(`${record.code} was recorded in this preview.`);
  }

  function startSaleDraft() {
    if (role === "User") return;
    setSaleDraft({
      customerCode: "",
      saleDate: getTodayDate(),
      employeeName: "Juan Reyes",
      lineItems: [{ id: 1, productCode: "", quantity: 1 }],
    });
    setNextSaleLineId(2);
    setSaleFormError("");
    setSaleNotice("");
  }

  function saveSale(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (role === "User" || !saleDraft) return;

    const customer = customers.find((item) => item.code === saleDraft.customerCode && item.status === "Active");
    if (!customer) {
      setSaleFormError("Choose an active customer before saving.");
      return;
    }
    if (!saleDraft.saleDate) {
      setSaleFormError("Choose a sales date before saving.");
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

    const nextNumber = sales.reduce((highest, sale) => {
      const number = Number(sale.code.match(/\d+$/)?.[0] ?? 0);
      return Math.max(highest, number);
    }, 0) + 1;
    const record: SaleRecord = {
      code: `T-${String(nextNumber).padStart(3, "0")}`,
      customerCode: customer.code,
      customerName: customer.name,
      saleDate: saleDraft.saleDate,
      employeeName: saleDraft.employeeName,
      lineItems,
      total: calculateSaleTotal(lineItems),
    };

    setSales((current) => [record, ...current]);
    setSaleDraft(null);
    setSaleFormError("");
    setSaleNotice(`${record.code} was added in this preview.`);
  }

  function saveCustomer(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const editingCustomer = customerModal;
    const editing = editingCustomer !== null;
    const name = String(form.get("name")).trim();
    if (!name) {
      setCustomerFormError("Enter a customer name before saving.");
      return;
    }
    const record: Customer = {
      code: String(form.get("code")),
      name,
      address: String(form.get("address")).trim(),
      terms: String(form.get("terms")),
      status: customerModal?.status ?? "Active",
      stamp: `${editing ? "EDITED" : "CREATED"} ${role === "Superadmin" ? "system" : "admin"} ${new Date().toLocaleString()}`,
    };
    if (editingCustomer) {
      setCustomers((current) => current.map((customer) => customer.code === editingCustomer.code ? record : customer));
    } else {
      setCustomers((current) => [record, ...current]);
    }
    setCustomerModal(null);
    setIsAddingCustomer(false);
    setCustomerFormError("");
    if (!editing) {
      setCustomerQuery("");
      setCustomerTab("Active");
    }
    setCustomerNotice(`${record.name} was ${editing ? "updated" : "added"}.`);
  }

  function toggleCustomer(customer: Customer) {
    const nextStatus = customer.status === "Active" ? "Inactive" : "Active";
    setCustomers((current) => current.map((item) => item.code === customer.code
      ? { ...item, status: nextStatus, stamp: `${nextStatus === "Inactive" ? "DEACTIVATED" : "RESTORED"} admin ${new Date().toLocaleString()}` }
      : item));
    setCustomerNotice(`${customer.name} was ${nextStatus === "Inactive" ? "deactivated" : "restored"}.`);
  }

  function saveProduct(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const editingProduct = productModal;
    const description = String(form.get("description")).trim();
    const unit = String(form.get("unit")).trim();
    if (!description || !unit) {
      setProductFormError(!description ? "Enter a product description before saving." : "Enter a unit of measure before saving.");
      return;
    }
    const nextNumber = products.reduce((highest, product) => {
      const number = Number(product.code.match(/\d+$/)?.[0] ?? 0);
      return Math.max(highest, number);
    }, 0) + 1;
    const record: Product = {
      code: editingProduct?.code ?? `P-${String(nextNumber).padStart(3, "0")}`,
      description,
      unit,
      status: editingProduct?.status ?? "Active",
    };
    setProducts((current) => editingProduct
      ? current.map((product) => product.code === editingProduct.code ? record : product)
      : [record, ...current]);
    setProductModal(null);
    setIsAddingProduct(false);
    setProductFormError("");
    if (!editingProduct) {
      setProductQuery("");
      setProductTab("Active");
    }
    setProductNotice(`${record.code} ${editingProduct ? "was updated" : "was added"}.`);
  }

  function toggleProduct(product: Product) {
    const nextStatus = product.status === "Active" ? "Inactive" : "Active";
    setProducts((current) => current.map((item) => item.code === product.code ? { ...item, status: nextStatus } : item));
    setProductNotice(`${product.description} was ${nextStatus === "Inactive" ? "deactivated" : "restored"}.`);
  }

  function savePrice(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!priceForm) return;
    const form = new FormData(event.currentTarget);
    const amount = Number(form.get("amount"));
    const effectiveDate = String(form.get("effectiveDate"));
    if (!Number.isFinite(amount) || amount <= 0 || !effectiveDate) {
      setPriceFormError("Enter a price greater than zero and an effective date.");
      return;
    }
    const duplicateDate = priceEntries.some((entry) =>
      entry.productCode === priceForm.productCode
      && entry.effectiveDate === effectiveDate
      && entry.id !== priceForm.entry?.id,
    );
    if (duplicateDate) {
      setPriceFormError("A price record already exists for that effective date.");
      return;
    }
    const record: PriceEntry = {
      id: priceForm.entry?.id ?? crypto.randomUUID(),
      productCode: priceForm.productCode,
      amount,
      effectiveDate,
    };
    setPriceEntries((current) => [...current.filter((entry) => entry.id !== record.id), record]);
    setPriceNotice(`Price effective ${effectiveDate} was ${priceForm.entry ? "updated" : "added"}.`);
    setPriceForm(null);
    setPriceFormError("");
  }

  function deletePrice(entry: PriceEntry) {
    setPriceEntries((current) => current.filter((item) => item.id !== entry.id));
    setPriceNotice(`Price effective ${entry.effectiveDate} was deleted.`);
  }

  function confirmPendingDelete() {
    if (!deleteConfirmation) return;
    if (deleteConfirmation.kind === "customer") toggleCustomer(deleteConfirmation.customer);
    if (deleteConfirmation.kind === "product") toggleProduct(deleteConfirmation.product);
    if (deleteConfirmation.kind === "price") deletePrice(deleteConfirmation.entry);
    setDeleteConfirmation(null);
  }

  function renderDeleteConfirmation() {
    if (!deleteConfirmation) return null;
    const isPrice = deleteConfirmation.kind === "price";
    const isCustomer = deleteConfirmation.kind === "customer";
    const subject = isCustomer
      ? deleteConfirmation.customer.name
      : deleteConfirmation.kind === "product"
        ? deleteConfirmation.product.description
        : `${deleteConfirmation.productName} · ${deleteConfirmation.entry.effectiveDate}`;
    const title = isPrice
      ? "Delete this price record?"
      : `Deactivate ${isCustomer ? "customer" : "product"}?`;

    return (
      <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-[2px]" onMouseDown={(event) => { if (event.target === event.currentTarget) setDeleteConfirmation(null); }} onKeyDown={(event) => { if (event.key === "Escape") { event.stopPropagation(); setDeleteConfirmation(null); } }}>
        <section role="alertdialog" aria-modal="true" aria-labelledby="delete-confirmation-title" aria-describedby="delete-confirmation-description" className="w-full max-w-[440px] overflow-hidden rounded-[15px] border border-white/70 bg-white shadow-[0_28px_90px_rgba(15,23,42,.32)]">
          <div className="p-5 sm:p-6">
            <span className={`flex h-10 w-10 items-center justify-center rounded-full ${isPrice ? "bg-rose-50 text-rose-600" : "bg-amber-50 text-amber-700"}`}><Icon name={isPrice ? "settings" : "shield"} size={17}/></span>
            <h2 id="delete-confirmation-title" className="mt-4 text-[15px] font-bold text-slate-900">{title}</h2>
            <p className="mt-2 text-[10px] leading-5 text-slate-600"><strong className="text-slate-800">{subject}</strong></p>
            <p id="delete-confirmation-description" className="mt-1 text-[9px] leading-5 text-slate-500">{isPrice
              ? "This permanently removes the price from the preview. If it is the current price, the previous effective price will become current."
              : "This removes the record from active lists. The record and its history are retained, and an administrator can restore it later."}</p>
          </div>
          <footer className="flex justify-end gap-2 border-t border-slate-100 bg-slate-50/60 px-5 py-3 sm:px-6">
            <button type="button" autoFocus onClick={() => setDeleteConfirmation(null)} className="h-9 rounded-[8px] border border-slate-200 bg-white px-3 text-[9px] font-bold text-slate-600 transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-200">Cancel</button>
            <button type="button" onClick={confirmPendingDelete} className={`h-9 rounded-[8px] px-4 text-[9px] font-bold text-white transition focus-visible:outline-none focus-visible:ring-4 ${isPrice ? "bg-rose-600 hover:bg-rose-700 focus-visible:ring-rose-200" : "bg-amber-600 hover:bg-amber-700 focus-visible:ring-amber-200"}`}>{isPrice ? "Delete price record" : "Confirm deactivation"}</button>
          </footer>
        </section>
      </div>
    );
  }

  const kpis = [
    { label: "Customers", value: "1,248", change: "+12.5%", icon: "users", color: "bg-blue-50 text-blue-600" },
    { label: "Products", value: "386", change: "+8.2%", icon: "box", color: "bg-violet-50 text-violet-600" },
    { label: "Open Orders", value: "94", change: "+5.4%", icon: "cart", color: "bg-amber-50 text-amber-600" },
    { label: "Revenue", value: "$84.2k", change: "+18.7%", icon: "chart", color: "bg-emerald-50 text-emerald-600" },
  ];

  const activity = [
    { ref: "T-1024", customer: "Acme Corporation", detail: "Industrial supplies", amount: "$8,450", status: "Completed", time: "10 min ago" },
    { ref: "T-1023", customer: "Globex Industries", detail: "Hardware components", amount: "$4,280", status: "Processing", time: "28 min ago" },
    { ref: "T-1022", customer: "Soylent Corporation", detail: "Office equipment", amount: "$2,145", status: "Completed", time: "1 hr ago" },
    { ref: "T-1021", customer: "Initech", detail: "Safety products", amount: "$980", status: "Pending", time: "2 hrs ago" },
  ];

  function renderDashboard() {
    return (
      <div className="mx-auto max-w-[1500px] space-y-6 p-5 md:p-8">
        <section className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="mb-2 inline-flex items-center gap-2 text-[9px] font-bold uppercase tracking-[0.16em] text-[#0f766e]"><span className="h-1.5 w-1.5 rounded-full bg-[#14b8a6]"/>Business snapshot</div>
            <h1 className="text-[25px] font-bold tracking-tight text-slate-900 md:text-[28px]">Good morning, Alex</h1>
            <p className="mt-1.5 text-[11px] text-slate-500">A clear view of your operations, activity, and performance.</p>
          </div>
          <div className="flex gap-2">
            <button onClick={() => selectModule("Sales")} className="inline-flex h-9 items-center gap-2 rounded-[9px] border border-slate-200 bg-white px-3 text-[10px] font-bold text-slate-600 shadow-[0_1px_2px_rgba(15,23,42,.03)] transition hover:border-blue-200 hover:bg-blue-50/50 hover:text-blue-700"><Icon name="cart" size={14}/>View orders</button>
            <button onClick={() => selectModule("Reports")} className="inline-flex h-9 items-center gap-2 rounded-[9px] bg-[#2563eb] px-3.5 text-[10px] font-bold text-white shadow-[0_5px_13px_rgba(37,99,235,.16)] transition hover:bg-[#1d4ed8]"><Icon name="chart" size={14}/>View reports</button>
          </div>
        </section>

        <section aria-labelledby="dashboard-kpi-heading">
          <div className="mb-3 flex items-center justify-between gap-3"><h2 id="dashboard-kpi-heading" className="text-[11px] font-bold text-slate-700">Key indicators</h2><span className="text-[9px] text-slate-400">Compared with last month</span></div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {kpis.map((item) => (
            <article key={item.label} className="flex items-start justify-between rounded-[12px] border border-[#e7eaf0] bg-white p-4 shadow-[0_3px_12px_rgba(15,23,42,.025)] transition hover:border-slate-300 md:p-5">
              <div><div className="text-[9px] font-bold uppercase tracking-[0.12em] text-slate-400">{item.label}</div><div className="mt-1.5 text-[23px] font-bold tracking-tight text-slate-900">{item.value}</div><div className="mt-1.5 inline-flex items-center gap-1 text-[9px] font-semibold text-emerald-700"><span aria-hidden="true">↗</span>{item.change}<span className="font-normal text-slate-400">vs last month</span></div></div>
              <div className={`flex h-9 w-9 items-center justify-center rounded-[10px] ${item.color}`}><Icon name={item.icon} size={17}/></div>
            </article>
          ))}
          </div>
        </section>

        <section className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_270px]">
          <article className="overflow-hidden rounded-[13px] border border-[#e7eaf0] bg-white shadow-[0_3px_12px_rgba(15,23,42,.025)]">
            <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
              <div><h2 className="text-[12px] font-bold text-slate-800">Recent orders</h2><p className="mt-0.5 text-[9px] text-slate-400">The latest transactions across your workspace.</p></div>
              <button onClick={() => selectModule("Sales")} className="inline-flex h-8 items-center gap-1 rounded-[8px] px-2 text-[9px] font-bold text-[#2563eb] transition hover:bg-blue-50">All orders <span aria-hidden="true">→</span></button>
            </div>
            <div className="overflow-x-auto"><table className="w-full min-w-[680px] text-left"><thead><tr className="h-9 bg-[#f8fafc] text-[8px] font-bold uppercase tracking-[0.1em] text-slate-400"><th className="px-5">Order</th><th className="px-3">Customer</th><th className="px-3">Description</th><th className="px-3">Amount</th><th className="px-3">Status</th><th className="px-5">Updated</th></tr></thead><tbody>{activity.map((row) => <tr key={row.ref} className="h-[54px] border-t border-slate-100 text-[10px] transition hover:bg-slate-50/70"><td className="px-5 font-bold text-[#2563eb]">{row.ref}</td><td className="px-3 font-semibold text-slate-700">{row.customer}</td><td className="px-3 text-slate-500">{row.detail}</td><td className="px-3 font-bold text-slate-800">{row.amount}</td><td className="px-3"><span className={`inline-flex rounded-full px-2 py-1 text-[8px] font-bold ${row.status === "Completed" ? "bg-emerald-50 text-emerald-700" : row.status === "Processing" ? "bg-blue-50 text-blue-700" : "bg-amber-50 text-amber-700"}`}>{row.status}</span></td><td className="px-5 text-slate-400">{row.time}</td></tr>)}</tbody></table></div>
          </article>
          <aside className="rounded-[13px] border border-[#e7eaf0] bg-white p-4 shadow-[0_3px_12px_rgba(15,23,42,.025)]">
            <div><h2 className="text-[12px] font-bold text-slate-800">Quick actions</h2><p className="mt-0.5 text-[9px] text-slate-400">Go straight to a workspace tool.</p></div>
            <div className="mt-3 space-y-1.5">{[["users","Add customer","Customers"],["box","Add product","Products"],["cart","Create sale","Sales"],["chart","Generate report","Reports"]].map(([icon,label,module]) => <button key={label} onClick={() => selectModule(module as ModuleName)} className="group flex h-10 w-full items-center gap-2.5 rounded-[9px] px-2.5 text-left text-[10px] font-semibold text-slate-600 transition hover:bg-blue-50/70 hover:text-[#1d4ed8]"><span className="flex h-7 w-7 items-center justify-center rounded-[8px] bg-slate-50 text-slate-500 transition group-hover:bg-white group-hover:text-[#2563eb]"><Icon name={icon} size={14}/></span><span className="flex-1">{label}</span><span aria-hidden="true" className="text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-blue-500">→</span></button>)}</div>
          </aside>
        </section>
      </div>
    );
  }

  function renderCustomers() {
    const activeCount = customers.filter((customer) => customer.status === "Active").length;
    const inactiveCount = customers.length - activeCount;
    const counts = {
      Active: activeCount,
      Inactive: inactiveCount,
      All: customers.length,
    };
    const summaryCards = role === "User"
      ? [{ label: "Available customers", value: activeCount, detail: "Active records visible to your role" }]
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
            <p className="text-[9px] font-bold uppercase tracking-[.16em] text-[#0f766e]">Relationships / directory</p>
            <h1 className="mt-1 text-[24px] font-bold tracking-[-.04em] text-slate-900">Customers</h1>
            <p className="mt-1 text-[12px] text-slate-500">Keep customer records and payment terms clear and up to date.</p>
          </div>
          {role !== "User" && <button type="button" onClick={() => { setCustomerFormError(""); setCustomerModal(null); setIsAddingCustomer(true); }} className="inline-flex h-10 items-center justify-center gap-2 rounded-[9px] bg-[#2563eb] px-4 text-[11px] font-bold text-white shadow-[0_6px_16px_rgba(37,99,235,.18)] transition hover:bg-[#1d4ed8] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-200">
            <span aria-hidden="true" className="text-[16px] leading-none">+</span> Add customer
          </button>}
        </section>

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
            <label className="relative block w-full lg:max-w-[320px]">
              <span className="sr-only">Search customers</span>
              <svg aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></svg>
              <input aria-label="Search customers" value={customerQuery} onChange={(event) => setCustomerQuery(event.target.value)} placeholder="Search customers..." className="h-10 w-full rounded-[9px] border border-slate-200 bg-white pl-9 pr-3 text-[12px] text-slate-800 outline-none transition placeholder:text-slate-400 hover:border-slate-300 focus:border-blue-500 focus:ring-4 focus:ring-blue-100/70"/>
            </label>
          </div>

          <div className="flex flex-col gap-3 border-b border-slate-100 px-5 py-3 sm:flex-row sm:items-center sm:justify-between">
            {role !== "User" ? <div role="group" aria-label="Filter customers by status" className="flex w-fit rounded-[9px] border border-slate-200 p-1">
              {(["Active", "Inactive", "All"] as const).map((tab) => <button key={tab} type="button" aria-pressed={customerTab === tab} onClick={() => setCustomerTab(tab)} className={`h-8 rounded-[6px] px-3 text-[10px] font-bold transition ${customerTab === tab ? "bg-blue-50 text-[#1d4ed8]" : "text-slate-500 hover:bg-slate-50 hover:text-slate-800"}`}>
                {tab}<span className="ml-1.5 rounded-full bg-white/80 px-1.5 py-0.5 text-[9px]">{counts[tab]}</span>
              </button>)}
            </div> : <p className="text-[10px] font-semibold text-slate-500">Showing active customer records</p>}
            <p className="text-[10px] text-slate-400">Showing <strong className="text-slate-700">{visibleCustomers.length}</strong> of {role === "User" ? activeCount : customerTab === "All" ? customers.length : counts[customerTab]}</p>
          </div>

          <div className="overflow-x-auto">
            {visibleCustomers.length > 0 ? (
            <table className="w-full min-w-[900px] text-left">
              <thead><tr className="h-10 bg-[#f8fafc] text-[8px] font-bold uppercase tracking-[.1em] text-slate-400">
                <th scope="col" className="px-5">Customer</th>
                <th scope="col" className="px-3">Business address</th>
                <th scope="col" className="px-3">Payment terms</th>
                {role !== "User" && <><th scope="col" className="px-3">Status</th><th scope="col" className="px-3">Last activity</th></>}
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
                  {role !== "User" && <><td className="px-3"><StatusBadge status={customer.status}/></td><td className="max-w-[200px] px-3 text-[9px] leading-4 text-slate-400">{customer.stamp}</td></>}
                  <td className="px-5">
                    <div className="flex items-center justify-end gap-1">
                      <button type="button" aria-label={`View ${customer.name}`} onClick={() => setCustomerDetails(customer)} className="rounded-[7px] px-2.5 py-1.5 text-[9px] font-bold text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400">View</button>
                      {role !== "User" && <>
                        <button type="button" aria-label={`Edit ${customer.name}`} onClick={() => { setCustomerFormError(""); setCustomerModal(customer); }} className="rounded-[7px] px-2.5 py-1.5 text-[9px] font-bold text-[#1d4ed8] transition hover:bg-blue-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400">Edit</button>
                        <button type="button" aria-label={`${customer.status === "Active" ? "Deactivate" : "Restore"} ${customer.name}`} onClick={() => customer.status === "Active" ? setDeleteConfirmation({ kind: "customer", customer }) : toggleCustomer(customer)} className={`rounded-[7px] px-2.5 py-1.5 text-[9px] font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 ${customer.status === "Active" ? "text-rose-600 hover:bg-rose-50" : "text-emerald-700 hover:bg-emerald-50"}`}>{customer.status === "Active" ? "Deactivate" : "Restore"}</button>
                      </>}
                    </div>
                  </td>
                </tr>)}
              </tbody>
            </table>
            ) : (
              <div className="px-5 py-12 text-center">
                <span className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-slate-100 text-slate-400"><Icon name="users" size={17}/></span>
                <p className="mt-3 text-[11px] font-semibold text-slate-800">{customers.length === 0 ? "No customer records yet" : role === "User" && activeCount === 0 ? "No active customers available" : customerQuery.trim() ? "No customers match your search" : `No ${customerTab.toLowerCase()} customers`}</p>
                <p className="mt-1 text-[9px] text-slate-500">{customers.length === 0 ? "Add a customer to start your directory." : role === "User" && activeCount === 0 ? "There are no active customer records available in this preview." : customerQuery.trim() ? "Try another name, number, address, or payment term." : "Adjust the status filter to see other customer records."}</p>
                <div className="mt-4 flex flex-wrap justify-center gap-2">
                  {customers.length === 0 && role !== "User" ? <button type="button" onClick={() => { setCustomerFormError(""); setIsAddingCustomer(true); }} className="h-8 rounded-[8px] bg-[#2563eb] px-3 text-[9px] font-bold text-white hover:bg-[#1d4ed8]">Add first customer</button> : customerQuery.trim() || (role !== "User" && customerTab !== "All") ? <button type="button" onClick={() => { setCustomerQuery(""); setCustomerTab("All"); }} className="h-8 rounded-[8px] border border-slate-200 bg-white px-3 text-[9px] font-bold text-slate-600 hover:bg-slate-50">Clear search and filters</button> : null}
                </div>
              </div>
            )}
          </div>
        </section>

        {(customerModal || isAddingCustomer) && <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-[2px]" onMouseDown={(event) => { if (event.target === event.currentTarget) closeCustomerDialogs(); }} onKeyDown={(event) => { if (event.key === "Escape") closeCustomerDialogs(); }}>
          <form key={customerModal?.code ?? "new-customer"} role="dialog" aria-modal="true" aria-labelledby="customer-form-title" onSubmit={saveCustomer} className="max-h-[92vh] w-full max-w-[560px] overflow-y-auto rounded-[16px] border border-white/70 bg-white shadow-[0_28px_90px_rgba(15,23,42,.3)]">
            <header className="flex items-start justify-between border-b border-slate-100 px-5 py-4 sm:px-6">
              <div><p className="text-[8px] font-bold uppercase tracking-[.14em] text-[#0f766e]">{customerModal ? "Update customer record" : "New customer record"}</p><h2 id="customer-form-title" className="mt-1 text-[17px] font-bold tracking-tight text-slate-900">{customerModal ? "Edit customer" : "Add customer"}</h2><p className="mt-1 text-[10px] text-slate-500">Maintain the core account and payment information.</p></div>
              <button type="button" aria-label="Close customer form" onClick={closeCustomerDialogs} className="flex h-8 w-8 items-center justify-center rounded-full text-slate-400 transition hover:bg-slate-100 hover:text-slate-700">×</button>
            </header>
            <div className="space-y-4 px-5 py-5 sm:px-6">
              {customerFormError && <p role="alert" className="rounded-[8px] border border-rose-100 bg-rose-50 px-3 py-2 text-[9px] font-medium text-rose-700">{customerFormError}</p>}
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="text-[11px] font-semibold text-slate-700">Customer number
                  <input name="code" readOnly value={customerModal?.code ?? `C-${String(customers.length + 1).padStart(3, "0")}`} className="mt-1.5 h-10 w-full rounded-[8px] border border-slate-200 bg-slate-50 px-3 text-[12px] text-slate-600 outline-none"/>
                  <span className="mt-1 block text-[9px] font-normal text-slate-400">Assigned automatically and cannot be changed.</span>
                </label>
                <label className="text-[11px] font-semibold text-slate-700">Payment terms
                  <select name="terms" defaultValue={customerModal?.terms ?? "Net 30"} className="mt-1.5 h-10 w-full rounded-[8px] border border-slate-200 bg-white px-3 text-[12px] text-slate-800 outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-100/70"><option>Net 30</option><option>Net 45</option><option>COD</option><option>Prepaid</option></select>
                </label>
                <label className="text-[11px] font-semibold text-slate-700 sm:col-span-2">Customer name
                  <input name="name" required autoFocus defaultValue={customerModal?.name ?? ""} onChange={() => setCustomerFormError("")} placeholder="Enter registered customer name" className="mt-1.5 h-10 w-full rounded-[8px] border border-slate-200 px-3 text-[12px] text-slate-800 outline-none placeholder:text-slate-400 focus:border-blue-500 focus:ring-4 focus:ring-blue-100/70"/>
                </label>
                <label className="text-[11px] font-semibold text-slate-700 sm:col-span-2">Business address <span className="font-normal text-slate-400">(optional)</span>
                  <textarea name="address" rows={3} defaultValue={customerModal?.address ?? ""} placeholder="Street, city, region" className="mt-1.5 w-full resize-y rounded-[8px] border border-slate-200 px-3 py-2.5 text-[12px] leading-5 text-slate-800 outline-none placeholder:text-slate-400 focus:border-blue-500 focus:ring-4 focus:ring-blue-100/70"/>
                </label>
              </div>
            </div>
            <footer className="flex items-center justify-between gap-3 border-t border-slate-100 bg-slate-50/60 px-5 py-3 sm:px-6">
              <p className="text-[9px] text-slate-400">Changes are stored in this preview only.</p>
              <div className="flex gap-2">
                <button type="button" onClick={closeCustomerDialogs} className="h-9 rounded-[8px] border border-slate-200 bg-white px-3 text-[10px] font-bold text-slate-600 transition hover:bg-slate-50">Cancel</button>
                <button type="submit" className="h-9 rounded-[8px] bg-[#2563eb] px-4 text-[10px] font-bold text-white transition hover:bg-[#1d4ed8] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-200">{customerModal ? "Save changes" : "Create customer"}</button>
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
              <section className="rounded-[10px] border border-slate-200 p-4">
                <h3 className="text-[10px] font-bold uppercase tracking-wide text-slate-400">Record activity</h3>
                <p className="mt-2 text-[11px] leading-5 text-slate-600">{customerDetails.stamp}</p>
              </section>
            </div>
            <footer className="flex justify-end gap-2 border-t border-slate-100 bg-slate-50/60 px-5 py-3 sm:px-6">
              <button type="button" onClick={closeCustomerDialogs} className="h-9 rounded-[8px] border border-slate-200 bg-white px-3 text-[10px] font-bold text-slate-600 transition hover:bg-slate-50">Close</button>
              {role !== "User" && <button type="button" onClick={() => { setCustomerFormError(""); setCustomerModal(customerDetails); setCustomerDetails(null); }} className="h-9 rounded-[8px] bg-[#2563eb] px-4 text-[10px] font-bold text-white transition hover:bg-[#1d4ed8]">Edit customer</button>}
            </footer>
          </section>
        </div>}
        {renderDeleteConfirmation()}
      </div>
    );
  }

  function renderProducts() {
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
            <p className="text-[9px] font-bold uppercase tracking-[.16em] text-[#0f766e]">Catalog / product pricing</p>
            <h1 className="mt-2 text-[24px] font-bold tracking-tight text-slate-900">Products</h1>
            <p className="mt-1 text-[11px] text-slate-500">Manage product details and review prices by effective date.</p>
          </div>
          {role !== "User" && <button type="button" onClick={() => { setProductFormError(""); setProductModal(null); setIsAddingProduct(true); }} className="inline-flex h-10 items-center justify-center gap-2 rounded-[10px] bg-[#2563eb] px-4 text-[10px] font-bold text-white shadow-[0_6px_15px_rgba(37,99,235,.18)] transition hover:bg-[#1d4ed8]">
            <span aria-hidden="true" className="text-base leading-none">+</span>Add product
          </button>}
        </section>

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
            {role !== "User" ? <div role="group" aria-label="Filter products by status" className="flex w-fit rounded-[9px] border border-slate-200 p-1">
              {(["Active", "Inactive", "All"] as const).map((tab) => <button key={tab} type="button" aria-pressed={productTab === tab} onClick={() => setProductTab(tab)} className={`h-8 rounded-[6px] px-3 text-[9px] font-bold transition ${productTab === tab ? "bg-blue-50 text-[#1d4ed8]" : "text-slate-500 hover:bg-slate-50 hover:text-slate-800"}`}>{tab}<span className="ml-1.5 opacity-70">{counts[tab]}</span></button>)}
            </div> : <p className="text-[9px] font-semibold text-slate-500">Active product records</p>}
            <p className="text-[9px] text-slate-400">Showing <strong className="text-slate-700">{visibleProducts.length}</strong> of {role === "User" ? activeCount : productTab === "All" ? products.length : counts[productTab]}</p>
          </div>

          <div className="overflow-x-auto">
            {visibleProducts.length > 0 ? (
            <table className="w-full min-w-[760px] text-left">
              <thead><tr className="h-10 bg-[#f8fafc] text-[8px] font-bold uppercase tracking-[.1em] text-slate-400"><th className="pl-5">Product</th><th className="px-3">Unit</th><th className="px-3">Current price</th>{role !== "User" && <th className="px-3">Status</th>}<th className="px-5 text-right">Actions</th></tr></thead>
              <tbody>{visibleProducts.map((product) => {
                const currentPrice = getCurrentPrice(product.code);
                return <tr key={product.code} className={`h-[68px] border-t border-slate-100 text-[10px] transition hover:bg-slate-50/60 ${product.status === "Inactive" ? "bg-slate-50/60" : ""}`}>
                  <td className="pl-5"><div className="flex items-center gap-3"><span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-violet-50 text-violet-700"><Icon name="box" size={16}/></span><span><span className="block font-bold text-slate-800">{product.description}</span><span className="mt-0.5 block text-[9px] text-slate-400">{product.code}</span></span></div></td>
                  <td className="px-3"><span className="inline-flex rounded-full bg-slate-100 px-2.5 py-1 text-[9px] font-semibold text-slate-600">{product.unit}</span></td>
                  <td className="px-3"><span className={`block font-bold ${currentPrice ? "text-slate-800" : "text-amber-700"}`}>{currentPrice ? formatPrice(currentPrice.amount) : "No price"}</span><span className="mt-0.5 block text-[8px] text-slate-400">{currentPrice ? `Since ${dateLabel(currentPrice.effectiveDate)}` : "Add an effective price"}</span></td>
                  {role !== "User" && <td className="px-3"><StatusBadge status={product.status}/></td>}
                  <td className="px-5"><div className="flex items-center justify-end gap-1">
                    <button type="button" aria-label={`Price history for ${product.description}`} onClick={() => { setPriceNotice(""); setPriceHistoryProduct(product); }} className="rounded-[7px] px-2.5 py-1.5 text-[9px] font-bold text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400">Price history</button>
                    {role !== "User" && <>
                      <button type="button" aria-label={`Edit ${product.description}`} onClick={() => { setProductFormError(""); setProductModal(product); }} className="rounded-[7px] px-2.5 py-1.5 text-[9px] font-bold text-[#1d4ed8] transition hover:bg-blue-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400">Edit</button>
                      <button type="button" aria-label={`${product.status === "Active" ? "Deactivate" : "Restore"} ${product.description}`} onClick={() => product.status === "Active" ? setDeleteConfirmation({ kind: "product", product }) : toggleProduct(product)} className={`rounded-[7px] px-2.5 py-1.5 text-[9px] font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 ${product.status === "Active" ? "text-rose-600 hover:bg-rose-50" : "text-emerald-700 hover:bg-emerald-50"}`}>{product.status === "Active" ? "Deactivate" : "Restore"}</button>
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
                  {products.length === 0 && role !== "User" ? <button type="button" onClick={() => { setProductFormError(""); setIsAddingProduct(true); }} className="h-8 rounded-[8px] bg-[#2563eb] px-3 text-[9px] font-bold text-white hover:bg-[#1d4ed8]">Add first product</button> : productQuery.trim() || (role !== "User" && productTab !== "All") ? <button type="button" onClick={() => { setProductQuery(""); setProductTab("All"); }} className="h-8 rounded-[8px] border border-slate-200 bg-white px-3 text-[9px] font-bold text-slate-600 hover:bg-slate-50">Clear search and filters</button> : null}
                </div>
              </div>
            )}
          </div>
          <div className="border-t border-slate-100 px-5 py-3 text-[8px] text-slate-400">Product and price changes are saved in this preview only and reset on refresh.</div>
        </section>

        {(productModal || isAddingProduct) && <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-[2px]" onMouseDown={(event) => { if (event.target === event.currentTarget) { setProductModal(null); setIsAddingProduct(false); } }} onKeyDown={(event) => { if (event.key === "Escape") { setProductModal(null); setIsAddingProduct(false); } }}>
          <form key={productModal?.code ?? "new-product"} role="dialog" aria-modal="true" aria-labelledby="product-form-title" onSubmit={saveProduct} className="max-h-[92vh] w-full max-w-[520px] overflow-y-auto rounded-[16px] border border-white/70 bg-white shadow-[0_28px_90px_rgba(15,23,42,.3)]">
            <header className="flex items-start justify-between border-b border-slate-100 px-5 py-4 sm:px-6"><div><p className="text-[8px] font-bold uppercase tracking-[.14em] text-[#0f766e]">{productModal ? "Update catalog record" : "New catalog record"}</p><h2 id="product-form-title" className="mt-1 text-[16px] font-bold tracking-tight text-slate-900">{productModal ? "Edit product" : "Add product"}</h2><p className="mt-1 text-[9px] text-slate-500">Keep product descriptions and units consistent across the catalog.</p></div><button type="button" aria-label="Close product form" onClick={() => { setProductModal(null); setIsAddingProduct(false); setProductFormError(""); }} className="flex h-8 w-8 items-center justify-center rounded-full text-slate-400 transition hover:bg-slate-100 hover:text-slate-700">×</button></header>
            <div className="grid gap-4 px-5 py-5 sm:px-6">
              {productFormError && <p role="alert" className="rounded-[8px] border border-rose-100 bg-rose-50 px-3 py-2 text-[9px] font-medium text-rose-700">{productFormError}</p>}
              <label className="text-[10px] font-semibold text-slate-700">Product code
                <input readOnly value={productModal?.code ?? `P-${String(products.reduce((highest, product) => Math.max(highest, Number(product.code.match(/\d+$/)?.[0] ?? 0)), 0) + 1).padStart(3, "0")}`} className="mt-1.5 h-10 w-full rounded-[8px] border border-slate-200 bg-slate-50 px-3 text-[11px] text-slate-600 outline-none"/>
                <span className="mt-1 block text-[8px] font-normal text-slate-400">Assigned automatically and cannot be changed.</span>
              </label>
              <label className="text-[10px] font-semibold text-slate-700">Product description
                <input name="description" required autoFocus defaultValue={productModal?.description ?? ""} onChange={() => setProductFormError("")} placeholder="Enter product description" className="mt-1.5 h-10 w-full rounded-[8px] border border-slate-200 px-3 text-[11px] text-slate-800 outline-none placeholder:text-slate-400 focus:border-blue-500 focus:ring-4 focus:ring-blue-100/70"/>
              </label>
              <label className="text-[10px] font-semibold text-slate-700">Unit of measure
                <input name="unit" required defaultValue={productModal?.unit ?? ""} onChange={() => setProductFormError("")} placeholder="e.g. pcs, kg, meter" className="mt-1.5 h-10 w-full rounded-[8px] border border-slate-200 px-3 text-[11px] text-slate-800 outline-none placeholder:text-slate-400 focus:border-blue-500 focus:ring-4 focus:ring-blue-100/70"/>
              </label>
            </div>
            <footer className="flex items-center justify-between gap-3 border-t border-slate-100 bg-slate-50/60 px-5 py-3 sm:px-6"><p className="text-[8px] text-slate-400">Current price is managed in Price history.</p><div className="flex gap-2"><button type="button" onClick={() => { setProductModal(null); setIsAddingProduct(false); setProductFormError(""); }} className="h-9 rounded-[8px] border border-slate-200 bg-white px-3 text-[9px] font-bold text-slate-600 transition hover:bg-slate-50">Cancel</button><button type="submit" className="h-9 rounded-[8px] bg-[#2563eb] px-4 text-[9px] font-bold text-white transition hover:bg-[#1d4ed8]">{productModal ? "Save changes" : "Create product"}</button></div></footer>
          </form>
        </div>}

        {selectedProduct && <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-3 backdrop-blur-[2px]" onMouseDown={(event) => { if (event.target === event.currentTarget) setPriceHistoryProduct(null); }} onKeyDown={(event) => { if (event.key === "Escape" && !priceForm) setPriceHistoryProduct(null); }}>
          <section role="dialog" aria-modal="true" aria-labelledby="price-history-title" className="max-h-[92vh] w-full max-w-[850px] overflow-hidden rounded-[16px] border border-white/70 bg-white shadow-[0_28px_90px_rgba(15,23,42,.3)]">
            <header className="flex flex-col gap-3 border-b border-slate-100 px-5 py-4 sm:flex-row sm:items-start sm:justify-between sm:px-6">
              <div><p className="text-[8px] font-bold uppercase tracking-[.14em] text-[#0f766e]">Product pricing / {selectedProduct.code}</p><h2 id="price-history-title" className="mt-1 text-[16px] font-bold tracking-tight text-slate-900">Price history</h2><p className="mt-1 text-[10px] text-slate-500">{selectedProduct.description} <span className="mx-1 text-slate-300">·</span> Unit: {selectedProduct.unit}</p></div>
              <div className="flex items-center gap-2">{role !== "User" && <button type="button" aria-label="Add price" onClick={() => { setPriceNotice(""); setPriceFormError(""); setPriceForm({ productCode: selectedProduct.code, entry: null }); }} className="inline-flex h-9 items-center gap-1.5 rounded-[9px] bg-[#2563eb] px-3 text-[9px] font-bold text-white transition hover:bg-[#1d4ed8]"><span aria-hidden="true" className="text-base leading-none">+</span>Add price</button>}<button type="button" aria-label="Close price history" onClick={() => setPriceHistoryProduct(null)} className="flex h-8 w-8 items-center justify-center rounded-full text-slate-400 transition hover:bg-slate-100 hover:text-slate-700">×</button></div>
            </header>
            <div className="max-h-[calc(92vh-150px)] overflow-y-auto p-5 sm:p-6">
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
                        <td className="px-4"><div className="flex justify-end gap-1"><button type="button" aria-label={`Edit price effective ${entry.effectiveDate}`} disabled={role === "User"} onClick={() => { setPriceFormError(""); setPriceForm({ productCode: entry.productCode, entry }); }} className="rounded-[7px] px-2.5 py-1.5 text-[8px] font-bold text-[#1d4ed8] transition hover:bg-blue-50 disabled:hidden">Edit</button><button type="button" aria-label={`Delete price effective ${entry.effectiveDate}`} disabled={role === "User"} onClick={() => setDeleteConfirmation({ kind: "price", entry, productName: selectedProduct.description })} className="rounded-[7px] px-2.5 py-1.5 text-[8px] font-bold text-rose-600 transition hover:bg-rose-50 disabled:hidden">Delete</button></div></td>
                      </tr>;
                    })}</tbody>
                  </table>
                  {selectedPriceEntries.length === 0 && <div className="px-4 py-10 text-center"><p className="text-[10px] font-semibold text-slate-700">No price history yet</p><p className="mt-1 text-[9px] text-slate-400">{role === "User" ? "No prices have been added to this product." : "Add a price with its effective date to establish the current price."}</p>{role !== "User" && <button type="button" onClick={() => { setPriceNotice(""); setPriceFormError(""); setPriceForm({ productCode: selectedProduct.code, entry: null }); }} className="mt-3 h-8 rounded-[8px] bg-[#2563eb] px-3 text-[9px] font-bold text-white hover:bg-[#1d4ed8]">Add first price</button>}</div>}
                </div>
              </div>
              <p className="mt-3 text-[8px] leading-4 text-slate-400">Price records are preview-only. Deleting a record requires confirmation, and removing the current price may promote the previous effective price.</p>
            </div>
          </section>
        </div>}

        {priceForm && <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-[2px]" onMouseDown={(event) => { if (event.target === event.currentTarget) { setPriceForm(null); setPriceFormError(""); } }} onKeyDown={(event) => { if (event.key === "Escape") { setPriceForm(null); setPriceFormError(""); } }}>
          <form key={priceForm.entry?.id ?? `${priceForm.productCode}-new-price`} role="dialog" aria-modal="true" aria-labelledby="price-form-title" onSubmit={savePrice} className="w-full max-w-[430px] overflow-hidden rounded-[15px] border border-white/70 bg-white shadow-[0_28px_90px_rgba(15,23,42,.32)]">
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
    const employees = ["Juan Reyes", "Maria Santos", "Lea Cruz"];
    const formatCurrency = (amount: number) => new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
    }).format(amount);
    const formatDate = (date: string) => new Date(`${date}T12:00:00`).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
    const salesValue = calculateSaleTotal(sales.map((sale) => ({ quantity: 1, unitPrice: sale.total })));
    const averageSale = sales.length ? salesValue / sales.length : 0;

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
        <div className="mx-auto max-w-[1500px] space-y-5 p-5 md:p-8">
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
                      <select aria-label="Sales employee" value={saleDraft.employeeName} onChange={(event) => updateDraft({ employeeName: event.target.value })} className="mt-1.5 h-10 w-full rounded-[8px] border border-slate-200 bg-white px-3 text-[11px] text-slate-800 outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-100/70">
                        {employees.map((employee) => <option key={employee}>{employee}</option>)}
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
      <div className="mx-auto max-w-[1500px] space-y-5 p-5 md:p-8">
        <section className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-[9px] font-bold uppercase tracking-[.16em] text-[#0f766e]">Transactions / sales</p>
            <h1 className="mt-2 text-[24px] font-bold tracking-tight text-slate-900">Sales</h1>
            <p className="mt-1 text-[11px] text-slate-500">Review transactions and create sales with itemized product lines.</p>
          </div>
          {role !== "User" && <button type="button" onClick={startSaleDraft} className="inline-flex h-10 items-center justify-center gap-2 rounded-[10px] bg-[#2563eb] px-4 text-[10px] font-bold text-white shadow-[0_6px_15px_rgba(37,99,235,.18)] transition hover:bg-[#1d4ed8] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-200">
            <span aria-hidden="true" className="text-base leading-none">+</span>New sale
          </button>}
        </section>

        {saleNotice && <div role="status" aria-live="polite" className="flex items-center justify-between gap-3 rounded-[10px] border border-emerald-100 bg-emerald-50 px-4 py-3 text-[10px] text-emerald-800">
          <span>{saleNotice}</span>
          <button type="button" aria-label="Dismiss sale update" onClick={() => setSaleNotice("")} className="flex h-7 w-7 items-center justify-center rounded-full text-emerald-700 hover:bg-emerald-100">×</button>
        </div>}

        <section aria-label="Sales summary" className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {[
            { label: "Transactions", value: sales.length, helper: "Sales recorded in this preview", icon: "cart" },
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
            <p className="mt-1 text-[9px] text-slate-400">New sales and line items are saved to this page preview only.</p>
          </header>
          {sales.length ? <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left">
              <thead><tr className="h-10 bg-slate-50 text-[8px] font-bold uppercase tracking-[.1em] text-slate-400">
                <th className="px-5">Transaction</th><th className="px-3">Customer</th><th className="px-3">Sales date</th><th className="px-3">Employee</th><th className="px-3 text-center">Line items</th><th className="px-5 text-right">Total (USD)</th>
              </tr></thead>
              <tbody>
                {sales.map((sale) => <tr key={sale.code} className="h-[58px] border-t border-slate-100 text-[10px] transition hover:bg-slate-50/70">
                  <td className="px-5 font-bold text-slate-700">{sale.code}</td>
                  <td className="px-3 font-semibold text-slate-700">{sale.customerName}</td>
                  <td className="px-3 text-slate-500">{formatDate(sale.saleDate)}</td>
                  <td className="px-3 text-slate-500">{sale.employeeName}</td>
                  <td className="px-3 text-center text-slate-500">{sale.lineItems.length || "—"}</td>
                  <td className="px-5 text-right font-bold text-slate-800">{formatCurrency(sale.total)}</td>
                </tr>)}
              </tbody>
            </table>
          </div> : <div className="px-5 py-12 text-center">
            <p className="text-[11px] font-semibold text-slate-700">No sales recorded</p>
            <p className="mt-1 text-[9px] text-slate-400">Create a sale to see its transaction summary here.</p>
            {role !== "User" && <button type="button" onClick={startSaleDraft} className="mt-3 h-8 rounded-[8px] bg-[#2563eb] px-3 text-[9px] font-bold text-white hover:bg-[#1d4ed8]">Create first sale</button>}
          </div>}
          <footer className="border-t border-slate-100 bg-slate-50/60 px-5 py-3 text-[8px] leading-4 text-slate-500 sm:px-6">Preview only. Transaction data resets when the page is refreshed.</footer>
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
    const balanceRows = sales.map((sale) => {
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
        <div className="mx-auto max-w-[1500px] space-y-5 p-5 md:p-8">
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
                <p className="mt-3 text-[8px] leading-4 text-slate-400">Preview only. This records a sample payment; it does not move funds.</p>
              </aside>
            </div>
          </form>
        </div>
      );
    }

    const tabButtonClass = (tab: "Payments" | "Balances") => `border-b-2 px-4 py-3 text-[10px] font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-400 ${paymentTab === tab ? "border-blue-600 text-blue-700" : "border-transparent text-slate-500 hover:text-slate-800"}`;

    return (
      <div className="mx-auto max-w-[1500px] space-y-5 p-5 md:p-8">
        <section className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-[9px] font-bold uppercase tracking-[.16em] text-[#0f766e]">Finance / accounts receivable</p>
            <h1 className="mt-2 text-[24px] font-bold tracking-tight text-slate-900">Payments &amp; balances</h1>
            <p className="mt-1 text-[11px] text-slate-500">Review payment history and customer balances from recorded sales.</p>
          </div>
          {role !== "User" && <div className="flex flex-col items-start gap-1 sm:items-end">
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
                { label: "Payments recorded", value: payments.length, helper: "Preview payment entries", icon: "wallet" },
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
                <p className="mt-1 text-[9px] text-slate-400">{openBalanceRows.length ? "Try another customer or sale number." : "There are no outstanding customer balances in this preview."}</p>
                {paymentQuery && <button type="button" onClick={() => setPaymentQuery("")} className="mt-3 h-8 rounded-[8px] border border-slate-200 px-3 text-[9px] font-bold text-slate-600 hover:bg-slate-50">Clear search</button>}
              </div>}
            </section>
          </section>}
          <footer className="border-t border-slate-100 bg-slate-50/60 px-5 py-3 text-[8px] leading-4 text-slate-500 sm:px-6">Preview only. Payment entries and balances are held in page state and reset on refresh; no funds are processed.</footer>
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
        canViewJobHistory={role !== "User" || (userPermissions["alex@hope.local"] ?? []).includes("View Job History")}
      />;
    }
    const content: Record<Exclude<ModuleName, "Dashboard" | "Customers" | "Products" | "Human Resources" | "Sales" | "Payments">, { title: string; columns: string[]; rows: string[][] }> = {
      "Reports": { title: "Reports", columns: ["Report","Description","Action"], rows: [["Top Customers","Who buys the most?","Print  Save PDF"],["Product Master List","Products and current prices","Print  Save PDF"],["Top Products","Top products by sales amount","Print  Save PDF"],["Active Employees","Employees currently working","Print  Save PDF"]] },
      "User Management": { title: "User Management", columns: ["Name","Email","Role","Status","Actions"], rows: [["Alex Rivera","alex@hope.local","User","Active","Block  Rights  Edit"],["Lisa Park","lisa@hope.local","Admin","Active","—"],["Juan Reyes","juan@hope.local","User","Blocked","Unblock  Rights  Edit"]] },
      "System Settings": { title: "System Settings", columns: ["Setting","Value","Action"], rows: [["Organization","Hope, Inc.","Edit"],["Currency","USD","Edit"],["Audit Logging","Enabled","Edit"]] },
    };
    const page = content[activeModule as Exclude<ModuleName, "Dashboard" | "Customers" | "Products" | "Human Resources" | "Sales" | "Payments">];

    if (activeModule === "User Management") {
      const selectedUser = managedUsers.find((user) => user.email === rightsModal);
      const totalRights = rightsCatalog.reduce((total, group) => total + group.rights.length, 0);
      return (
        <div className="mx-auto max-w-[1500px] space-y-5 p-5 md:p-8">
          <section className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-[9px] font-bold uppercase tracking-[.16em] text-[#0f766e]">Administration / access control</p>
              <h1 className="mt-2 text-[24px] font-bold tracking-tight text-slate-900">Users &amp; access</h1>
              <p className="mt-1 text-[11px] text-slate-500">Manage account status, roles, approvals, and module permissions.</p>
            </div>
            {(role === "Superadmin" || role === "Admin") && <button onClick={() => setUserModal(true)} className="inline-flex h-10 items-center justify-center gap-2 rounded-[10px] bg-[#2563eb] px-4 text-[10px] font-bold text-white shadow-[0_6px_15px_rgba(37,99,235,.18)] transition hover:bg-[#1d4ed8]"><span className="text-base leading-none">+</span>Add user</button>}
          </section>

          <section aria-label="Account summary" className="grid grid-cols-2 gap-3 xl:grid-cols-4">
            {[
              { label: "Total accounts", value: visibleUsers.length, helper: "All visible accounts", color: "text-slate-900", icon: "users" },
              { label: "Active", value: visibleUsers.filter((user) => !user.pending && user.status === "Active").length, helper: "Approved and enabled", color: "text-emerald-700", icon: "shield" },
              { label: "Pending review", value: visibleUsers.filter((user) => user.pending).length, helper: "Awaiting approval", color: "text-amber-700", icon: "settings" },
              { label: "Blocked", value: visibleUsers.filter((user) => user.status === "Blocked").length, helper: "Sign-in disabled", color: "text-rose-700", icon: "briefcase" },
            ].map((stat) => <article key={stat.label} className="rounded-[12px] border border-[#e7eaf0] bg-white p-4 shadow-[0_3px_12px_rgba(15,23,42,.025)]"><div className="flex items-center justify-between"><span className="text-[9px] font-semibold text-slate-500">{stat.label}</span><span className="flex h-8 w-8 items-center justify-center rounded-[9px] bg-slate-50 text-slate-500"><Icon name={stat.icon} size={15}/></span></div><div className={`mt-2 text-[22px] font-bold tracking-tight ${stat.color}`}>{stat.value}</div><p className="mt-0.5 text-[8px] text-slate-400">{stat.helper}</p></article>)}
          </section>

          <section className="overflow-hidden rounded-[14px] border border-[#e7eaf0] bg-white shadow-[0_3px_12px_rgba(15,23,42,.025)]">
            <div className="flex flex-col gap-3 border-b border-slate-100 px-5 py-4 lg:flex-row lg:items-center lg:justify-between">
              <div><h2 className="text-[12px] font-bold text-slate-900">Directory</h2><p className="mt-0.5 text-[9px] text-slate-400">Find a person to review or update their access.</p></div>
              <label className="relative block w-full lg:max-w-[270px]">
                <span className="sr-only">Search users by name, email, or role</span>
                <svg aria-hidden="true" className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></svg>
                <input value={userQuery} onChange={(event) => setUserQuery(event.target.value)} placeholder="Search name, email, role" className="h-9 w-full rounded-[9px] border border-slate-200 pl-9 pr-3 text-[10px] outline-none transition placeholder:text-slate-400 focus:border-blue-400 focus:ring-2 focus:ring-blue-100"/>
              </label>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-2.5">
              <div className="flex gap-1 overflow-x-auto" role="group" aria-label="Filter users by status">
                {(["All", "Active", "Pending", "Blocked"] as const).map((filter) => {
                  const count = visibleUsers.filter((user) => filter === "All" || (filter === "Pending" ? user.pending : !user.pending && user.status === filter)).length;
                  return <button key={filter} aria-pressed={userFilter === filter} onClick={() => setUserFilter(filter)} className={`inline-flex h-8 shrink-0 items-center gap-2 rounded-[8px] px-3 text-[9px] font-bold transition ${userFilter === filter ? "bg-blue-50 text-[#1d4ed8]" : "text-slate-500 hover:bg-slate-50"}`}>{filter}<span className={`rounded-full px-1.5 py-0.5 text-[8px] ${userFilter === filter ? "bg-white text-[#1d4ed8]" : "bg-slate-100 text-slate-500"}`}>{count}</span></button>;
                })}
              </div>
              <span className="text-[9px] text-slate-400">Showing <strong className="text-slate-600">{filteredUsers.length}</strong> of {visibleUsers.length}</span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[780px] text-left">
                <thead><tr className="h-9 bg-[#f8fafc] text-[8px] font-bold uppercase tracking-[.1em] text-slate-400"><th className="pl-5">Account</th><th className="px-3">Role</th><th className="px-3">Status</th><th className="px-3">Recent activity</th><th className="px-5 text-right">Actions</th></tr></thead>
                <tbody>{filteredUsers.map((user, index) => (
                  <tr key={user.email} className="h-[66px] border-t border-slate-100 text-[10px] transition hover:bg-slate-50/60">
                    <td className="pl-5"><div className="flex items-center gap-3"><span className={`flex h-9 w-9 items-center justify-center rounded-full text-[9px] font-bold ${["bg-blue-50 text-blue-700", "bg-teal-50 text-teal-700", "bg-violet-50 text-violet-700", "bg-amber-50 text-amber-700"][index % 4]}`}>{user.name.split(" ").map((part) => part[0]).join("")}</span><span><span className="block font-bold text-slate-800">{user.name}</span><span className="mt-0.5 block text-[9px] text-slate-400">{user.email}</span></span></div></td>
                    <td className="px-3"><span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[8px] font-bold ${user.role === "Admin" ? "bg-indigo-50 text-indigo-700" : "bg-slate-100 text-slate-600"}`}><span className="h-1.5 w-1.5 rounded-full bg-current"/>{user.role}</span></td>
                    <td className="px-3"><span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[8px] font-bold ${user.pending ? "bg-amber-50 text-amber-700" : user.status === "Blocked" ? "bg-rose-50 text-rose-700" : "bg-emerald-50 text-emerald-700"}`}><span className="h-1.5 w-1.5 rounded-full bg-current"/>{user.pending ? "Pending" : user.status}</span></td>
                    <td className="px-3 text-[9px] text-slate-500">{user.pending ? <span className="text-amber-700">Awaiting approval</span> : user.status === "Blocked" ? "Access disabled" : ["8 min ago", "Yesterday", "3 days ago"][index % 3]}</td>
                    <td className="px-5"><div className="flex items-center justify-end gap-2">
                      {user.pending ? <button onClick={() => setManagedUsers((current) => current.map((item) => item.email === user.email ? { ...item, pending: false, status: "Active" } : item))} className="h-7 rounded-[7px] bg-emerald-50 px-2.5 text-[9px] font-bold text-emerald-700 transition hover:bg-emerald-100">Approve</button> : <button onClick={() => setManagedUsers((current) => current.map((item) => item.email === user.email ? { ...item, status: item.status === "Active" ? "Blocked" : "Active" } : item))} className="h-7 rounded-[7px] border border-slate-200 px-2.5 text-[9px] font-bold text-slate-600 transition hover:bg-slate-50">{user.status === "Active" ? "Block" : "Unblock"}</button>}
                      {(role === "Superadmin" || (role === "Admin" && user.role === "User")) && <button onClick={() => openRightsEditor(user.email)} className="h-7 rounded-[7px] bg-blue-50 px-2.5 text-[9px] font-bold text-[#1d4ed8] transition hover:bg-blue-100">Manage rights</button>}
                    </div></td>
                  </tr>
                ))}</tbody>
              </table>
              {filteredUsers.length === 0 && <div className="px-5 py-12 text-center"><div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-slate-100 text-slate-400"><Icon name="users" size={17}/></div><p className="mt-3 text-[10px] font-semibold text-slate-700">No accounts match your filters</p><p className="mt-1 text-[9px] text-slate-400">Try another status or search term.</p></div>}
            </div>
            <div className="border-t border-slate-100 px-5 py-3 text-[8px] text-slate-400">Account changes are managed by administrators. In this prototype, updates are kept in page state.</div>
          </section>

          {userModal && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#101828]/55 p-3 backdrop-blur-[3px]" onMouseDown={(event) => { if (event.target === event.currentTarget) setUserModal(false); }}>
              <form onSubmit={(event) => {
                event.preventDefault();
                const form = new FormData(event.currentTarget);
                setManagedUsers((current) => [...current, { name: String(form.get("name")), email: String(form.get("email")), role: String(form.get("role")) as "User" | "Admin", status: "Active", pending: false }]);
                setUserModal(false);
              }} role="dialog" aria-modal="true" aria-labelledby="add-user-title" className="w-full max-w-[430px] overflow-hidden rounded-[16px] border border-white/70 bg-white shadow-[0_28px_90px_rgba(15,23,42,.28)]">
                <div className="flex items-start justify-between border-b border-slate-100 px-5 py-4"><div><p className="text-[8px] font-bold uppercase tracking-[.15em] text-[#0f766e]">Account administration</p><h2 id="add-user-title" className="mt-1 text-[14px] font-bold text-slate-900">Add a user</h2><p className="mt-1 text-[9px] text-slate-500">Create a workspace account and assign its initial role.</p></div><button type="button" aria-label="Close add user dialog" onClick={() => setUserModal(false)} className="flex h-7 w-7 items-center justify-center rounded-[7px] text-slate-400 hover:bg-slate-100">×</button></div>
                <div className="grid gap-4 p-5">
                  <label className="text-[9px] font-semibold text-slate-600">Full name<input name="name" required autoComplete="name" placeholder="e.g. Taylor Morgan" className="mt-1.5 h-10 w-full rounded-[9px] border border-slate-200 px-3 text-[10px] outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100"/></label>
                  <label className="text-[9px] font-semibold text-slate-600">Work email<input name="email" type="email" required autoComplete="email" placeholder="name@company.com" className="mt-1.5 h-10 w-full rounded-[9px] border border-slate-200 px-3 text-[10px] outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100"/></label>
                  <label className="text-[9px] font-semibold text-slate-600">Role<select name="role" className="mt-1.5 h-10 w-full rounded-[9px] border border-slate-200 bg-white px-3 text-[10px] outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100"><option>User</option>{role === "Superadmin" && <option>Admin</option>}</select><span className="mt-1 block text-[8px] font-normal text-slate-400">You can adjust module rights after creating the account.</span></label>
                </div>
                <div className="flex justify-end gap-2 border-t border-slate-100 px-5 py-3"><button type="button" onClick={() => setUserModal(false)} className="h-8 rounded-[8px] border border-slate-200 px-3 text-[9px] font-bold text-slate-600 hover:bg-slate-50">Cancel</button><button type="submit" className="h-8 rounded-[8px] bg-[#2563eb] px-3.5 text-[9px] font-bold text-white hover:bg-[#1d4ed8]">Add user</button></div>
              </form>
            </div>
          )}

          {rightsModal && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#101828]/60 p-3 backdrop-blur-[3px]" onMouseDown={(event) => { if (event.target === event.currentTarget) closeRightsEditor(); }}>
              <section role="dialog" aria-modal="true" aria-labelledby="rights-title" className="flex max-h-[94vh] w-full max-w-[960px] flex-col overflow-hidden rounded-[17px] border border-white/70 bg-white shadow-[0_32px_100px_rgba(15,23,42,.35)]">
                <header className="flex items-start justify-between border-b border-slate-100 px-5 py-4 md:px-6">
                  <div className="flex items-start gap-3"><span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-blue-50 text-[#1d4ed8]"><Icon name="shield" size={17}/></span><div><div className="flex flex-wrap items-center gap-2"><h2 id="rights-title" className="text-[14px] font-bold text-slate-900">Access rights</h2><span className="rounded-full bg-blue-50 px-2 py-0.5 text-[7px] font-bold uppercase tracking-[.12em] text-[#1d4ed8]">Granular permissions</span></div><p className="mt-1 text-[9px] text-slate-500">Choose what this account can view and manage.</p></div></div>
                  <button type="button" aria-label="Close rights dialog" onClick={closeRightsEditor} className="flex h-7 w-7 items-center justify-center rounded-[7px] text-slate-400 transition hover:bg-slate-100 hover:text-slate-700">×</button>
                </header>

                <div className="grid grid-cols-1 min-h-0 min-w-0 flex-1 md:grid-cols-[225px_minmax(0,1fr)]">
                  <aside className="min-w-0 border-b border-slate-100 bg-[#f8fafc] p-3.5 md:border-b-0 md:border-r">
                    <div className="rounded-[10px] border border-slate-200 bg-white p-3">
                      <div className="flex items-center gap-2.5"><span className="flex h-8 w-8 items-center justify-center rounded-full bg-teal-50 text-[9px] font-bold text-teal-800">{(selectedUser?.name ?? rightsModal).split(" ").map((part) => part[0]?.toUpperCase()).join("").slice(0, 2)}</span><span className="min-w-0"><span className="block truncate text-[9px] font-bold text-slate-800">{selectedUser?.name ?? rightsModal}</span><span className="block truncate text-[8px] text-slate-400">{rightsModal}</span></span></div>
                      <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2"><span className="text-[8px] text-slate-500">Granted rights</span><span className="rounded-full bg-blue-50 px-2 py-0.5 text-[8px] font-bold text-[#1d4ed8]">{activeUserRights.length} / {totalRights}</span></div>
                    </div>
                    <div className="mb-1.5 mt-4 px-1.5 text-[7px] font-bold uppercase tracking-[.14em] text-slate-400">Permission modules</div>
                    <nav aria-label="Permission modules" className="flex gap-1 overflow-x-auto md:flex-col md:overflow-visible">
                      {rightsCatalog.map((group) => {
                        const granted = group.rights.filter((right) => activeUserRights.includes(right)).length;
                        const selected = rightsModule === group.module;
                        return <button type="button" key={group.module} aria-current={selected ? "page" : undefined} onClick={() => setRightsModule(group.module)} className={`flex shrink-0 items-center gap-2 rounded-[8px] px-2 py-2 text-left transition md:w-full ${selected ? "bg-blue-50 text-[#1d4ed8]" : "text-slate-600 hover:bg-white hover:text-slate-900"}`}><Icon name={group.icon} size={13}/><span className="min-w-0 flex-1 truncate text-[8px] font-semibold">{group.module}</span><span className={`rounded-full px-1.5 py-0.5 text-[7px] font-bold ${selected ? "bg-white text-[#1d4ed8]" : "bg-slate-200/70 text-slate-500"}`}>{granted}/{group.rights.length}</span></button>;
                      })}
                    </nav>
                    <div className="mt-4 hidden rounded-[9px] border border-teal-100 bg-teal-50/70 p-2.5 md:block"><p className="text-[8px] font-bold text-teal-900">Least privilege</p><p className="mt-1 text-[7px] leading-4 text-teal-800/75">Grant only the access needed for this person&apos;s role.</p></div>
                  </aside>

                  <div className="min-h-0 min-w-0 overflow-y-auto p-4 md:p-6">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                      <div><p className="text-[8px] font-bold uppercase tracking-[.13em] text-slate-400">Configure module</p><h3 className="mt-1 text-[15px] font-bold text-slate-900">{activeRightsGroup.module}</h3><p className="mt-1 text-[9px] text-slate-500">Select the individual actions available in this module.</p></div>
                      <div className="flex gap-1.5"><button type="button" onClick={() => toggleModulePermissions(activeRightsGroup.module, true)} className="h-7 rounded-[7px] border border-slate-200 px-2.5 text-[8px] font-bold text-slate-600 transition hover:border-blue-200 hover:bg-blue-50 hover:text-blue-700">Select all</button><button type="button" onClick={() => toggleModulePermissions(activeRightsGroup.module, false)} className="h-7 rounded-[7px] border border-slate-200 px-2.5 text-[8px] font-bold text-slate-600 transition hover:bg-slate-50">Clear</button></div>
                    </div>

                    <div className="mt-4 overflow-hidden rounded-[10px] border border-slate-200">
                      {(() => {
                        const selectedCount = activeRightsGroup.rights.filter((right) => activeUserRights.includes(right)).length;
                        const allSelected = selectedCount === activeRightsGroup.rights.length;
                        return <div className="flex items-center justify-between border-b border-slate-100 bg-[#f8fafc] px-3.5 py-2.5">
                          <label className="flex items-center gap-2 text-[9px] font-bold text-slate-800"><input type="checkbox" aria-label={`Select all ${activeRightsGroup.module} rights`} aria-checked={selectedCount === 0 ? false : allSelected ? true : "mixed"} checked={allSelected} onChange={(event) => toggleModulePermissions(activeRightsGroup.module, event.target.checked)} className="h-3.5 w-3.5 rounded accent-blue-600"/>{activeRightsGroup.module} access</label>
                          <span className="text-[8px] text-slate-400">{selectedCount} of {activeRightsGroup.rights.length} selected</span>
                        </div>;
                      })()}
                      <div className="grid gap-px bg-slate-100 sm:grid-cols-2">
                        {activeRightsGroup.rights.map((right, index) => {
                          const detail = right.startsWith("View") ? "Read-only access to records and detail views." : right.startsWith("Delete") ? "Remove or deactivate existing records." : right.startsWith("Edit") ? "Update existing records and fields." : right.startsWith("Add") ? "Create new records in this module." : `Open the ${right.toLowerCase()} report.`;
                          return <label key={right} className={`flex cursor-pointer items-start gap-2.5 bg-white px-3.5 py-3 transition hover:bg-blue-50/40 ${index % 2 === 0 ? "sm:border-r sm:border-slate-100" : ""}`}>
                            <input type="checkbox" checked={activeUserRights.includes(right)} onChange={() => togglePermission(right)} className="mt-0.5 h-3.5 w-3.5 shrink-0 rounded accent-blue-600"/>
                            <span><span className="block text-[9px] font-semibold text-slate-800">{right}</span><span className="mt-0.5 block text-[7px] leading-4 text-slate-400">{detail}</span></span>
                          </label>;
                        })}
                      </div>
                    </div>
                    <p className="mt-3 flex items-start gap-2 text-[8px] leading-4 text-slate-400"><Icon name="shield" size={11}/><span>Changes are staged until saved. The prototype keeps permission updates in page state only.</span></p>
                  </div>
                </div>

                <footer className="flex flex-col-reverse gap-2 border-t border-slate-100 bg-white px-5 py-3 sm:flex-row sm:items-center sm:justify-between md:px-6">
                  <p className="text-[8px] text-slate-400"><strong className="text-slate-600">{activeUserRights.length} rights</strong> currently granted</p>
                  <div className="flex justify-end gap-2"><button type="button" onClick={closeRightsEditor} className="h-8 rounded-[8px] border border-slate-200 px-3 text-[9px] font-bold text-slate-600 transition hover:bg-slate-50">Cancel</button><button type="button" onClick={saveRights} className="h-8 rounded-[8px] bg-[#2563eb] px-3.5 text-[9px] font-bold text-white shadow-[0_5px_12px_rgba(37,99,235,.15)] transition hover:bg-[#1d4ed8]">Save rights</button></div>
                </footer>
              </section>
            </div>
          )}
        </div>
      );
    }
    return <div className="p-4 md:p-7 max-w-[1500px] mx-auto"><div className="bg-white border border-slate-200 rounded-lg overflow-hidden"><div className="h-16 px-5 flex items-center justify-between border-b border-slate-100"><h1 className="text-[14px] font-bold text-slate-800">{page.title}</h1>{activeModule !== "Reports" && activeModule !== "System Settings" && <button className="h-9 px-3 rounded-md bg-[#2f73df] text-white text-[11px] font-bold">+ {activeModule === "Sales" ? "New Sale" : "Add Item"}</button>}</div><div className="overflow-x-auto"><table className="w-full min-w-[680px] text-left"><thead><tr className="h-10 bg-slate-50 text-[9px] uppercase tracking-[0.08em] text-slate-400">{page.columns.map((column) => <th key={column} className="px-5">{column}</th>)}</tr></thead><tbody>{page.rows.map((row) => <tr key={row[0]} className="h-[58px] border-t border-slate-100 text-[11px]">{row.map((cell,index) => <td key={`${row[0]}-${index}`} className={`px-5 ${index === 0 ? "font-bold text-slate-700" : "text-slate-500"}`}>{cell}</td>)}</tr>)}</tbody></table></div></div></div>;
  }

  return (
    <main className="min-h-screen bg-[#f5f6fa] font-sans text-[#1e293b]">
      <aside className={`fixed inset-y-0 left-0 z-40 w-[236px] bg-[#151a2d] text-slate-300 transition-transform lg:translate-x-0 ${sidebarOpen ? "translate-x-0" : "-translate-x-full"}`}>
        <div className="h-[76px] flex items-center px-6 border-b border-white/[0.06]"><div className="w-10 h-10 rounded-[12px] bg-gradient-to-br from-[#2563eb] to-[#0f766e] text-white flex items-center justify-center font-black mr-3 shadow-[0_8px_24px_rgba(37,99,235,.28)]">H</div><div><div className="text-[14px] font-bold text-white leading-tight">Hope, Inc. ERP</div><div className="text-[9px] uppercase tracking-[0.2em] text-[#9ba3b8] mt-1.5">Business system</div></div></div>
        <nav className="py-5 px-4 space-y-1.5">{visibleItems.map((item) => <button key={item.label} onClick={() => selectModule(item.label)} className={`w-full h-11 px-3.5 rounded-[10px] flex items-center gap-3 text-[12.5px] text-left transition-all ${activeModule === item.label ? "bg-[#2563eb] text-white shadow-[0_8px_20px_rgba(37,99,235,.18)]" : "text-[#aab1c3] hover:bg-white/[0.055] hover:text-white"}`}><Icon name={item.icon} size={17}/><span>{item.label}</span></button>)}</nav>
      </aside>
      {sidebarOpen && <button aria-label="Close navigation" className="fixed inset-0 z-30 bg-slate-950/30 lg:hidden" onClick={() => setSidebarOpen(false)} />}
      <section className="lg:ml-[236px] min-h-screen">
        <header className="flex h-[76px] items-center justify-between border-b border-[#eceef3] bg-white/95 px-5 backdrop-blur md:px-8">
          <div className="flex items-center gap-3">
            <button type="button" aria-label="Open navigation" className="flex h-9 w-9 items-center justify-center rounded-[9px] border border-slate-200 lg:hidden" onClick={() => setSidebarOpen(true)}><Icon name="grid" size={16}/></button>
            <div><div className="text-[9px] font-bold uppercase tracking-[0.18em] text-slate-400">Workspace</div><div className="mt-0.5 text-[14px] font-bold text-slate-800">{activeModule}</div></div>
          </div>
          <div className="flex items-center gap-3">
            <div className="relative">
              <button type="button" aria-label="Notifications" aria-expanded={notificationsOpen} aria-controls="notifications-panel" className="flex h-9 w-9 items-center justify-center rounded-full border border-[#eceef3] text-slate-500 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400" onClick={() => setNotificationsOpen((open) => !open)} onKeyDown={(event) => { if (event.key === "Escape") setNotificationsOpen(false); }}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>
              </button>
              <div id="notifications-panel" role="status" aria-live="polite" hidden={!notificationsOpen} className="absolute right-0 top-full z-20 mt-2 w-72 rounded-[12px] border border-slate-200 bg-white p-4 shadow-xl"><p className="text-[12px] font-bold text-slate-800">Notifications</p><p className="mt-2 text-[11px] font-semibold text-slate-700">You&apos;re all caught up</p><p className="mt-1 text-[10px] leading-4 text-slate-500">There are no new notifications in this preview.</p></div>
            </div>
            <select aria-label="Preview role" value={role} onChange={(event) => { const nextRole = event.target.value as Role; setRole(nextRole); if (nextRole === "User") { setSaleDraft(null); setSaleFormError(""); setPaymentDraft(null); setPaymentFormError(""); if (activeModule === "System Settings") setActiveModule("Dashboard"); } }} className="hidden h-9 rounded-[9px] border border-[#e8eaf0] bg-white px-2.5 text-[11px] font-semibold text-slate-600 outline-none sm:block"><option>Superadmin</option><option>Admin</option><option>User</option></select>
            <button type="button" title="Sign out" aria-label="Sign out" onClick={() => { localStorage.removeItem("hope_session"); router.push("/login"); }} className="flex h-10 w-10 items-center justify-center rounded-full bg-[#dbeafe] text-[11px] font-bold text-[#1d4ed8] ring-4 ring-[#f6f8fb]">AR</button>
          </div>
        </header>
        {activeModule === "Dashboard" ? renderDashboard() : activeModule === "Customers" ? renderCustomers() : activeModule === "Products" ? renderProducts() : activeModule === "Sales" ? renderSales() : activeModule === "Payments" ? renderPayments() : renderSimpleModule()}
      </section>
    </main>
  );
}
