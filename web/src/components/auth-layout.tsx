"use client";

import Link from "next/link";
import dynamic from "next/dynamic";
import type { ReactNode } from "react";

const LoginHeroScene = dynamic(() => import("./login-hero-scene"), {
  ssr: false,
  loading: () => <div className="login-3d-scene" aria-hidden="true"><div className="login-3d-glow" /></div>,
});

type AuthFrameProps = {
  eyebrow: string;
  title: string;
  description: string;
  children: ReactNode;
  footer?: ReactNode;
  variant?: "default" | "landing";
  heroTitle?: [string, string];
};

const fieldIcons = {
  name: <><circle cx="12" cy="8" r="4"/><path d="M5 21a7 7 0 0 1 14 0"/></>,
  email: <><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></>,
  password: <><rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/><path d="M12 14v3"/></>,
};

export function AuthFrame({ eyebrow, title, description, children, footer, variant = "default", heroTitle }: AuthFrameProps) {
  if (variant === "landing") {
    return (
      <main data-erp-theme="auth-hero" className="login-hero min-h-screen overflow-hidden">
        <div className="login-aurora login-aurora-one" aria-hidden="true" />
        <div className="login-aurora login-aurora-two" aria-hidden="true" />
        <header className="login-nav">
          <Link href="/login" className="login-brand" aria-label="Hope Technologies home">
            <span className="login-brand-mark" aria-hidden="true">H</span>
            <span><strong>Hope Technologies</strong><small>Technology workspace</small></span>
          </Link>
          <div className="login-nav-caption">Technology · Operations · Finance</div>
          <nav aria-label="Account navigation" className="login-nav-actions">
            <a className="login-nav-signin" href="#sign-in-form">Sign in <span aria-hidden="true">↗</span></a>
          </nav>
        </header>

        <section className="login-landing-hero" aria-labelledby="login-hero-title">
          <LoginHeroScene />
          <div className="login-hero-content">
            <div className="login-hero-copy">
              <div className="login-hero-eyebrow"><span aria-hidden="true" />{eyebrow}</div>
              <h1 id="login-hero-title">{heroTitle ? <>{heroTitle[0]}<br /><span>{heroTitle[1]}</span></> : title}</h1>
              <p>{description}</p>
            </div>
            <div className="login-hero-actions">
              <a className="login-primary-action" href="#sign-in-form">Sign in to your workspace <span aria-hidden="true">›</span></a>
            </div>
            <div className="login-proof-row" aria-label="Workspace capabilities">
              <span>Operations</span><i aria-hidden="true" /><span>Finance</span><i aria-hidden="true" /><span>People</span><i aria-hidden="true" /><span>Reporting</span>
            </div>
          </div>
          <div className="login-hero-bottom-glow" aria-hidden="true" />
        </section>

        <section id="sign-in-form" tabIndex={-1} className="login-form-section" aria-labelledby="login-panel-title">
          <div className="login-form-intro">
            <div className="login-form-kicker">Secure workspace access</div>
            <h2 id="login-panel-title">Welcome back.</h2>
            <p>Sign in with your approved Hope Technologies account to continue to your workspace.</p>
            <div className="login-form-security"><span aria-hidden="true">✓</span> Role-based access for your team</div>
          </div>
          <div className="login-panel">
            <div className="login-panel-heading">
              <div><p>Account sign in</p><h2>Sign in to your workspace</h2></div>
              <span aria-hidden="true" className="login-panel-mark">H</span>
            </div>
            {children}
            {footer && <div className="login-panel-footer">{footer}</div>}
          </div>
        </section>
        <footer className="login-site-footer"><span>HOPE TECHNOLOGIES</span><span>Technology workspace</span></footer>
      </main>
    );
  }

  return (
    <main data-erp-theme="auth" className="relative min-h-screen overflow-hidden bg-[#050810] px-4 py-4 text-slate-100 sm:px-7 sm:py-7 lg:p-10">
      <div aria-hidden="true" className="pointer-events-none absolute -left-32 top-[-11rem] h-[30rem] w-[30rem] rounded-full bg-cyan-500/15 blur-3xl"/>
      <div aria-hidden="true" className="pointer-events-none absolute -bottom-48 right-[-8rem] h-[34rem] w-[34rem] rounded-full bg-indigo-500/20 blur-3xl"/>
      <section className="auth-card relative mx-auto flex min-h-[calc(100vh-2rem)] max-w-[1280px] overflow-hidden rounded-[24px] border border-white/10 bg-[#0b101d]/95 sm:min-h-[calc(100vh-3.5rem)] sm:rounded-[30px] lg:min-h-[min(860px,calc(100vh-5rem))]">
        <aside className="auth-visual erp-command-grid relative hidden w-[47%] shrink-0 flex-col overflow-hidden bg-[#070b14] px-11 py-10 text-white lg:flex xl:px-14">
          <div aria-hidden="true" className="pointer-events-none absolute -right-36 top-[16%] h-[28rem] w-[28rem] rounded-full border border-cyan-400/10"/>
          <div aria-hidden="true" className="pointer-events-none absolute -right-20 top-[24%] h-[20rem] w-[20rem] rounded-full border border-indigo-400/15"/>
          <div aria-hidden="true" className="pointer-events-none absolute bottom-[-12rem] left-[-8rem] h-[30rem] w-[30rem] rounded-full bg-cyan-500/15 blur-3xl"/>

          <div className="relative flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-[13px] bg-gradient-to-br from-[#22d3ee] via-[#4f46e5] to-[#0f766e] text-[19px] font-black text-white shadow-[0_10px_28px_rgba(34,211,238,0.28)] ring-1 ring-white/20">H</span>
              <span>
                <span className="block text-[14px] font-bold tracking-tight text-white">Hope Technologies ERP</span>
                <span className="mt-0.5 block text-[9px] font-semibold uppercase tracking-[.2em] text-cyan-300/80">Command Center</span>
              </span>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/25 bg-emerald-500/10 px-2.5 py-1 font-mono text-[9px] font-semibold uppercase tracking-[.14em] text-emerald-300">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_8px_#34d399]" />
              Online
            </span>
          </div>

          <div className="relative my-auto max-w-[440px] py-10">
            <div className="inline-flex items-center gap-2 rounded-full border border-cyan-400/25 bg-cyan-400/10 px-3.5 py-1.5 text-[10px] font-bold uppercase tracking-[.16em] text-cyan-200">
              <span className="h-1.5 w-1.5 rounded-full bg-cyan-300 shadow-[0_0_10px_#22d3ee]"/>
              People · Process · Performance
            </div>
            <h2 className="mt-6 text-[clamp(2.35rem,3.6vw,3.9rem)] font-bold leading-[1.06] tracking-[-.045em] text-white">
              Command your<br/>
              <span className="bg-gradient-to-r from-cyan-300 via-sky-300 to-indigo-300 bg-clip-text text-transparent">entire operation.</span>
            </h2>
            <p className="mt-4 max-w-[380px] text-[13.5px] leading-6 text-slate-300/80">
              High-contrast visibility across customers, catalog pricing, sales, receivables, HR, and audit intelligence.
            </p>

            <div className="mt-9 space-y-3">
              {[
                ["01", "Unified Command Workspace", "Customers, products, sales, payments, and HR in one hub."],
                ["02", "Zero-Trust Role Controls", "Granular module permissions with live audit trails."],
                ["03", "Instant Operational Clarity", "Real-time KPIs, Cmd/Ctrl+K navigation, and PDF reports."],
              ].map(([number, heading, detail]) => (
                <div key={number} className="flex items-center gap-3.5 rounded-[14px] border border-white/[0.08] bg-white/[0.03] p-3.5 backdrop-blur-md transition hover:border-cyan-400/25 hover:bg-white/[0.05]">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-gradient-to-br from-cyan-500/20 to-indigo-500/20 font-mono text-[11px] font-bold text-cyan-300 ring-1 ring-cyan-400/25">
                    {number}
                  </span>
                  <span>
                    <span className="block text-[12px] font-semibold text-white">{heading}</span>
                    <span className="mt-0.5 block text-[11px] leading-4 text-slate-400">{detail}</span>
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="relative flex items-center justify-between border-t border-white/[0.08] pt-4 font-mono text-[10px] tracking-[.12em] text-slate-500">
            <span>HOPE TECHNOLOGIES · SECURE PORTAL</span>
            <span>DARK COMMAND UI</span>
          </div>
        </aside>

        <section className="flex min-w-0 flex-1 flex-col items-center px-5 py-6 sm:px-10 sm:py-9 lg:px-12 lg:py-10 xl:px-16">
          <div className="flex w-full max-w-[430px] items-center justify-between gap-2.5 lg:hidden">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-[11px] bg-gradient-to-br from-[#22d3ee] via-[#4f46e5] to-[#0f766e] text-[15px] font-black text-white shadow-[0_6px_16px_rgba(34,211,238,0.28)]">H</span>
              <span>
                <span className="block text-[12px] font-bold text-white">Hope Technologies ERP</span>
                <span className="block text-[8px] font-semibold uppercase tracking-[.16em] text-cyan-300/80">Command Center</span>
              </span>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/25 bg-emerald-500/10 px-2 py-0.5 font-mono text-[9px] font-semibold text-emerald-300">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
              Live
            </span>
          </div>

          <div className="my-auto w-full max-w-[430px] py-8 sm:py-10">
            <div className="mb-7">
              <div className="mb-2.5 inline-flex items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-[.16em] text-cyan-400"><span className="h-px w-5 bg-cyan-400/60"/>{eyebrow}</div>
              <h1 className="text-[28px] font-bold tracking-[-.04em] text-white sm:text-[31px]">{title}</h1>
              <p className="mt-2 max-w-[390px] text-[13px] leading-5 text-slate-400">{description}</p>
            </div>
            {children}
            {footer && <div className="mt-6 border-t border-white/10 pt-5">{footer}</div>}
          </div>

          <div className="w-full max-w-[430px] text-center font-mono text-[10px] text-slate-500">
            Hope Technologies ERP <span className="mx-1.5 text-slate-700">·</span> Internal access portal
          </div>
        </section>
      </section>
    </main>
  );
}

type AuthFieldProps = {
  name: string;
  label: string;
  type: "text" | "email" | "password";
  autoComplete: string;
  placeholder: string;
  minLength?: number;
  hint?: string;
  trailing?: ReactNode;
};

export function AuthField({ name, label, type, autoComplete, placeholder, minLength, hint, trailing }: AuthFieldProps) {
  return (
    <div>
      <label htmlFor={name} className="mb-1.5 block text-[12px] font-semibold text-slate-200">{label}</label>
      <div className="relative">
        <svg aria-hidden="true" className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">{fieldIcons[type === "email" ? "email" : type === "password" ? "password" : "name"]}</svg>
        <input id={name} name={name} type={type} autoComplete={autoComplete} placeholder={placeholder} minLength={minLength} required aria-describedby={hint ? `${name}-hint` : undefined} className={`h-12 w-full rounded-[11px] border border-white/15 bg-[#070b14] pl-10 pr-12 text-base text-slate-100 outline-none transition placeholder:text-slate-500 hover:border-slate-500/50 focus:border-cyan-400 focus:ring-4 focus:ring-cyan-400/15 sm:text-sm ${hint ? "mb-1" : ""}`}/>
        {trailing && <span className="absolute right-2 top-1/2 -translate-y-1/2">{trailing}</span>}
      </div>
      {hint && <p id={`${name}-hint`} className="mt-1.5 text-[11px] text-slate-500">{hint}</p>}
    </div>
  );
}

export function PasswordToggle({ visible, onToggle }: { visible: boolean; onToggle: () => void }) {
  return (
    <button type="button" onClick={onToggle} aria-label={visible ? "Hide password" : "Show password"} className="flex h-10 w-10 items-center justify-center rounded-[7px] text-slate-400 transition hover:bg-white/10 hover:text-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400">
      <svg aria-hidden="true" className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">{visible ? <><path d="M3 3l18 18"/><path d="M10.6 10.6a2 2 0 0 0 2.8 2.8"/><path d="M9.9 5.2A10.7 10.7 0 0 1 12 5c5.5 0 9 7 9 7a14.5 14.5 0 0 1-3.1 3.8"/><path d="M6.2 6.2C3.9 7.8 3 12 3 12s3.5 7 9 7a9.9 9.9 0 0 0 3-.5"/></> : <><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></>}</svg>
    </button>
  );
}
