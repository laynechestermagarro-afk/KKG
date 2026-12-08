/* eslint-disable @typescript-eslint/no-explicit-any -- Nested PostgREST relation payloads are dynamic JSON. */
import { NextResponse } from "next/server";
import { hasAnyRight, requireAppUser } from "@/lib/auth/require-app-user";

const SALE_READ = ["add_sale", "edit_sale", "delete_sale", "view_sale_detail", "add_sale_detail", "edit_sale_detail", "delete_sale_detail"];
export async function GET(request: Request) {
  const auth = await requireAppUser(); if ("response" in auth) return auth.response;
  if (!await hasAnyRight(auth, SALE_READ)) return NextResponse.json({ error: "You do not have sales access." }, { status: 403 });
  const q = (new URL(request.url).searchParams.get("q") ?? "").trim().slice(0,100);
  let query = auth.admin.from("sale").select("sale_no,cust_no,employee_code,sale_date,total,is_deleted,stamp,customer(cust_name),employee(full_name),sale_detail(id,prod_code,quantity,unit_price,line_total,product(description,unit)),payment(payment_no,payment_date,method,reference,amount)").order("sale_date",{ascending:false}).limit(500);
  if (!await hasAnyRight(auth,["edit_sale","delete_sale"])) query = query.eq("is_deleted",false);
  const {data,error}=await query;
  if(error) return NextResponse.json({error:"Could not load sales."},{status:500});
  const canViewDetails=await hasAnyRight(auth,["view_sale_detail","edit_sale_detail","delete_sale_detail"]);
  const sales=(data??[]).filter((s:any)=>!q||`${s.sale_no} ${s.cust_no} ${s.customer?.cust_name??""} ${s.employee?.full_name??""}`.toLowerCase().includes(q.toLowerCase())).map((s:any)=>canViewDetails?s:{...s,sale_detail:[]});
  const {data:customers}=await auth.admin.from("customer").select("cust_no,cust_name,address,pay_terms,is_deleted,stamp").eq("is_deleted",false).order("cust_name");
  const {data:employees}=await auth.admin.from("employee").select("employee_code,full_name,separation_date,is_deleted").eq("is_deleted",false).is("separation_date",null).order("full_name");
  return NextResponse.json({sales,customers:customers??[],employees:employees??[]});
}

export async function POST(request: Request) {
  const auth=await requireAppUser(); if("response" in auth)return auth.response;
  if(!await hasAnyRight(auth,["add_sale"]))return NextResponse.json({error:"You do not have permission to add sales."},{status:403});
  const body=await request.json().catch(()=>null);
  if(!body||typeof body.cust_no!=="string"||typeof body.employee_code!=="string"||typeof body.sale_date!=="string"||!Array.isArray(body.lines))return NextResponse.json({error:"Provide a customer, salesperson, date, and line items."},{status:400});
  if(!body.lines.length||body.lines.some((line:any)=>typeof line.prod_code!=="string"||!Number.isInteger(line.quantity)||line.quantity<1))return NextResponse.json({error:"Every line needs an active product and a whole quantity above zero."},{status:400});
  const {data,error}=await auth.admin.rpc("create_sale_with_details",{p_actor:auth.user.id,p_cust_no:body.cust_no,p_employee_code:body.employee_code,p_sale_date:body.sale_date,p_lines:body.lines});
  if(error)return NextResponse.json({error:error.message.includes("effective price")?"A selected product has no price effective on the sales date.":"Could not save this sale. Check the customer, salesperson, products, and quantities."},{status:400});
  return NextResponse.json({sale:data?.[0]}, {status:201});
}
