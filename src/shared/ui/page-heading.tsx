'use client';
import { ArrowDown } from 'lucide-react';

export function PageHeading({ title, links = [], children }: {
  title: string; links?: [string, string][]; children?: React.ReactNode;
}) {
  return <div className="flex flex-wrap items-center justify-between gap-3">
    <h1 className="text-2xl sm:text-3xl tracking-tight font-semibold">{title}</h1>
    {children}
    {links.length > 0 && <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
      {links.map(([id, name]) => <button type="button" key={id}
        className="inline-flex items-center gap-1 min-h-10 rounded-md hover:underline underline-offset-4 text-sm font-medium text-indigo-700 dark:text-indigo-300"
        onClick={() => {
          const section = document.getElementById(id);
          if (!section) return;
          section.tabIndex = -1;
          section.focus({ preventScroll: true });
          const headerHeight = Array.from(document.querySelectorAll('header, .fm-navigation'))
            .filter(el => getComputedStyle(el).position === 'sticky')
            .reduce((height, el) => height + el.getBoundingClientRect().height, 0);
          window.scrollBy(0, section.getBoundingClientRect().top - headerHeight - 16);
        }}>{name}<ArrowDown aria-hidden className="size-3.5 text-indigo-500 dark:text-indigo-300" /></button>)}
    </div>}
  </div>;
}
