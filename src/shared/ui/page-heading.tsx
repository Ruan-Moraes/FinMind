'use client';
import { ArrowDown } from 'lucide-react';

export function PageHeading({ title, links = [], children }: {
  title: string; links?: [string, string][]; children?: React.ReactNode;
}) {
  return <div className="flex flex-wrap items-center justify-between gap-3">
    <h1 className="text-2xl sm:text-3xl tracking-tight font-semibold">{title}</h1>
    {children}
    {links.length > 0 && <div className="flex flex-wrap items-center gap-2">
      {links.map(([id, name]) => <button type="button" key={id}
        className="inline-flex items-center gap-1 min-h-10 px-2.5 sm:px-3 rounded-full bg-white border border-slate-200 hover:border-indigo-400 text-xs sm:text-sm font-medium text-slate-700 dark:bg-zinc-900 dark:border-zinc-700 dark:text-zinc-200"
        onClick={() => {
          const section = document.getElementById(id);
          if (!section) return;
          section.tabIndex = -1;
          section.focus({ preventScroll: true });
          const headerHeight = document.querySelector('header')?.getBoundingClientRect().height ?? 0;
          window.scrollBy(0, section.getBoundingClientRect().top - headerHeight - 16);
        }}>{name}<ArrowDown aria-hidden className="size-3.5 text-indigo-500 dark:text-indigo-300" /></button>)}
    </div>}
  </div>;
}
