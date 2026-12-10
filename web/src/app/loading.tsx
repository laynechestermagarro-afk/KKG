export default function Loading() {
  return (
    <main
      role="status"
      aria-live="polite"
      aria-busy="true"
      className="erp-command-grid flex min-h-screen flex-col items-center justify-center bg-[#060911] px-5 text-slate-100"
    >
      <div className="relative flex h-16 w-16 items-center justify-center">
        <span
          aria-hidden="true"
          className="absolute inset-0 animate-spin rounded-full border-2 border-white/10 border-t-cyan-400 border-r-indigo-500"
        />
        <span className="flex h-11 w-11 items-center justify-center rounded-[12px] border border-cyan-400/30 bg-[#0d1322] font-mono text-[12px] font-black tracking-tight text-cyan-300 shadow-[0_0_24px_rgba(34,211,238,0.2)]">
          KKG
        </span>
      </div>
      <p className="mt-5 font-mono text-[11px] font-bold uppercase tracking-[0.22em] text-cyan-400">
        KKG Command Center
      </p>
      <p className="mt-1.5 text-[12px] text-slate-400">Loading workspace…</p>
    </main>
  );
}
