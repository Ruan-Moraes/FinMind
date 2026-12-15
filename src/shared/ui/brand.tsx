export function Brand({ compact = false }: { compact?: boolean }) {
  return <span className="inline-flex items-center gap-2.5 font-semibold tracking-tight text-slate-950 dark:text-white">
    <svg aria-hidden="true" viewBox="0 0 40 40" className={compact ? 'size-9 sm:size-10' : 'size-11'}>
      <rect width="40" height="40" rx="13" fill="#5145e5" />
      <path d="M9 29V14a4 4 0 0 1 4-4h17l-4 6H15v13z" fill="white" />
      <path d="M18 19h10l-4 6h-6z" fill="#81f5d4" />
    </svg>
    <span className={compact ? 'text-lg sm:text-xl' : 'text-2xl'}>FinMind</span>
  </span>;
}
