import type { ReactNode } from 'react';

export function PageHeading({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-3">
      <h1 className="text-[1.375rem] min-[360px]:text-2xl sm:text-3xl tracking-tight font-semibold">{title}</h1>
      {children}
    </div>
  );
}
