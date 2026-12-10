/* eslint-disable @typescript-eslint/no-explicit-any -- Nested PostgREST relation payloads are dynamic JSON. */
import { NextResponse } from "next/server";
import { hasAnyRight, requireAppUser } from "@/lib/auth/require-app-user";

// Live HOPE table payment(orno, paydate, amount, transno). method and
// reference are added by supabase/migrations/20261209140000; select("*") reads
// them when present.

export async function GET() {
  const auth = await requireAppUser(); if ("response" in auth) return auth.response;
  if (!await hasAnyRight(auth, ["view_sale_detail", "edit_sale", "add_sale"])) return NextResponse.json({ error: "You do not have payment access." }, { status: 403 });
  const { data, error } = await auth.admin.from("payment").select("*,sales(custno,customer(custname))").eq("is_deleted", false).order("paydate", { ascending: false }).limit(500);
  if (error) return NextResponse.json({ error: "Could not load payments." }, { status: 500 });
  const payments = (data ?? []).map((p: any) => ({
    payment_no: p.orno,
    sale_no: p.transno,
    payment_date: p.paydate,
    method: p.method ?? null,
    reference: p.reference ?? null,
    amount: Number(p.amount),
    sale: { cust_no: p.sales?.custno ?? null, customer: { cust_name: p.sales?.customer?.custname ?? null } },
  }));
  return NextResponse.json({ payments });
}

export async function POST(request: Request) {
  const auth = await requireAppUser(); if ("response" in auth) return auth.response;
  if (!await hasAnyRight(auth, ["edit_sale"])) return NextResponse.json({ error: "You do not have permission to record payments." }, { status: 403 });
  const body = await request.json().catch(() => null);
  const amount = Number(body?.amount);
  if (typeof body?.sale_no !== "string" || typeof body?.payment_date !== "string" || !Number.isFinite(amount) || amount <= 0 || Math.round(amount * 100) !== amount * 100 || !["Cash", "Bank transfer", "Card", "Check"].includes(body?.method)) return NextResponse.json({ error: "Enter a sale, date, payment method, and positive amount with up to two decimals." }, { status: 400 });
  // record_sale_payment continues the OR000001 series (migration 20261209140000).
  const { data, error } = await auth.admin.rpc("record_sale_payment", { p_actor: auth.user.id, p_sale_no: body.sale_no, p_date: body.payment_date, p_method: body.method, p_reference: String(body.reference ?? "").slice(0, 100), p_amount: amount });
  if (error) return NextResponse.json({ error: error.message.includes("outstanding") ? "Payment cannot exceed the remaining sale balance." : "Could not record payment." }, { status: 400 });
  return NextResponse.json({ payment: data?.[0] }, { status: 201 });
}
