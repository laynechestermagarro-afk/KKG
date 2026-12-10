import Link from "next/link";

export default function NotFound() {
  return (
    <main className="erp-command-grid relative flex min-h-screen items-center justify-center overflow-hidden bg-[#060911] px-5 py-12 text-slate-100">
      <div aria-hidden="true" className="pointer-events-none absolute -left-24 top-0 h-80 w-80 rounded-full bg-cyan-500/15 blur-3xl" />
      <div aria-hidden="true" className="pointer-events-none absolute -right-24 bottom-0 h-80 w-80 rounded-full bg-indigo-500/20 blur-3xl" />

      <section className="relative w-full max-w-[460px] rounded-[24px] border border-white/12 bg-[#0d1322]/90 p-8 text-center shadow-[0_32px_90px_rgba(0,0,0,0.65)] backdrop-blur-xl">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-[16px] border border-cyan-400/35 bg-[#070b14] shadow-[0_10px_28px_rgba(34,211,238,0.22)]">
          <span className="bg-gradient-to-r from-cyan-300 via-sky-300 to-indigo-400 bg-clip-text font-mono text-[15px] font-black tracking-tight text-transparent">
            KKG
          </span>
        </div>

        <p className="mt-5 font-mono text-[11px] font-bold uppercase tracking-[0.22em] text-cyan-400">
          Error 404 · Route Not Found
        </p>
        <h1 className="mt-2 text-[28px] font-bold tracking-tight text-white">
          Page not found
        </h1>
        <p className="mt-2.5 text-[13px] leading-6 text-slate-400">
          The KKG workspace route you requested does not exist or may have moved.
        </p>

        <div className="mt-7 flex flex-col gap-2.5 sm:flex-row sm:justify-center">
          <Link
            href="/"
            className="inline-flex h-11 items-center justify-center rounded-[11px] bg-gradient-to-r from-cyan-500 to-indigo-600 px-5 text-[13px] font-bold text-white shadow-[0_8px_22px_rgba(6,182,212,0.28)] transition hover:from-cyan-400 hover:to-indigo-500"
          >
            Return to Workspace
          </Link>
          <Link
            href="/login"
            className="inline-flex h-11 items-center justify-center rounded-[11px] border border-white/15 bg-white/[0.05] px-5 text-[13px] font-semibold text-slate-200 transition hover:border-cyan-400/40 hover:bg-white/[0.1]"
          >
            Sign in
          </Link>
        </div>

        <p className="mt-7 border-t border-white/10 pt-4 font-mono text-[10px] tracking-[0.14em] text-slate-500">
          KKG ERP · COMMAND CENTER
        </p>
      </section>
    </main>
  );
}
