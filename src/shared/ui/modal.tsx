'use client';

import * as React from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { useScrollLock } from './use-scroll-lock';
import { Button } from '@/shared/ui/button';

export interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  description?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  maxWidth?: 'sm' | 'md' | 'lg' | 'xl' | '2xl';
}

const openModalStack: string[] = [];

/**
 * Modal Padronizado segundo DESIGN_SYSTEM.md (Seção 5):
 * - Renderizado via React Portal direto no document.body para nunca ser recortado por containers com backdrop-filter (como o Header)
 * - Suporta empilhamento seguro: Escape fecha apenas o modal mais ao topo
 * - Desktop: Diálogo amplo centralizado com backdrop-blur e anel sutil de borda
 * - Mobile (< 640px): Drawer / Bottom Sheet ancorado na base da tela com barra puxadora
 */
export function Modal({
  isOpen,
  onClose,
  title,
  subtitle,
  description,
  children,
  footer,
  maxWidth = 'xl',
}: ModalProps) {
  const effectiveSubtitle = subtitle || description;
  const modalId = React.useId();
  const titleId = `${modalId}-title`;
  const [mounted, setMounted] = React.useState(false);
  useScrollLock(isOpen && mounted);
  const [stackDepth, setStackDepth] = React.useState(0);
  const onCloseRef = React.useRef(onClose);
  onCloseRef.current = onClose;

  React.useEffect(() => {
    setMounted(true);
  }, []);

  React.useEffect(() => {
    if (!isOpen || !mounted) return;
    if (!openModalStack.includes(modalId)) {
      openModalStack.push(modalId);
    }
    setStackDepth(Math.max(0, openModalStack.indexOf(modalId)));
    const previousFocus = document.activeElement;
    const page = document.querySelector<HTMLElement>('[data-agent-capture-root]');
    if (page) page.inert = true;

    const dialog = document.getElementById(titleId)?.closest<HTMLElement>('[role="dialog"]');
    const underneath = Array.from(document.querySelectorAll<HTMLElement>('[role="dialog"]'))
      .filter(el => el !== dialog && !el.inert && el.parentElement === document.body);
    underneath.forEach(el => { el.inert = true; });
    if (dialog && !dialog.contains(document.activeElement)) dialog.focus({ preventScroll: true });
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && openModalStack[openModalStack.length - 1] === modalId) {
        e.preventDefault();
        onCloseRef.current();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      const idx = openModalStack.indexOf(modalId);
      if (idx >= 0) openModalStack.splice(idx, 1);
      if (!openModalStack.length && page) page.inert = false;
      underneath.forEach(el => { el.inert = false; });
      if (previousFocus instanceof HTMLElement && previousFocus.isConnected) {
        previousFocus.focus({ preventScroll: true });
      }
    };
  }, [isOpen, modalId, titleId, mounted]);

  if (!isOpen || !mounted) return null;

  const widthMap = {
    sm: 'sm:max-w-md',
    md: 'sm:max-w-xl',
    lg: 'sm:max-w-2xl',
    xl: 'sm:max-w-[680px]',
    '2xl': 'sm:max-w-[780px]',
  };

  const modalNode = (
    <div
      style={{ zIndex: 100 + stackDepth * 2 }}
      className="fixed inset-0 outline-none overscroll-none flex items-end sm:items-center justify-center bg-slate-950/55 dark:bg-black/70 backdrop-blur-sm p-0 sm:p-6 animate-in fade-in duration-150"
      onClick={onClose}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
    >
      <div
        className={`w-full ${widthMap[maxWidth]} rounded-t-3xl sm:rounded-2xl border-t sm:border border-slate-200/90 dark:border-zinc-800/90 bg-white dark:bg-zinc-900 text-slate-900 dark:text-zinc-50 shadow-2xl ring-1 ring-black/5 dark:ring-white/10 overflow-hidden flex flex-col max-h-[calc(100dvh-env(safe-area-inset-top)-0.5rem)] sm:max-h-[min(90dvh,calc(100dvh-3rem))]`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex sm:hidden justify-center pt-3 pb-1 shrink-0 touch-none">
          <div className="w-12 h-1.5 rounded-full bg-slate-300 dark:bg-zinc-700" />
        </div>

        <div className="flex items-center justify-between gap-3 sm:gap-4 px-4 sm:px-6 py-3 sm:py-4 border-b border-slate-200/80 dark:border-zinc-800/80 bg-white dark:bg-zinc-900 shrink-0">
          <div className="space-y-1 min-w-0 break-words">
            <h2
              id={titleId}
              className="text-lg sm:text-xl font-semibold tracking-tight text-slate-900 dark:text-zinc-50 break-words"
            >
              {title}
            </h2>
            {effectiveSubtitle && (
              <p className="text-sm text-slate-600 dark:text-zinc-400 leading-snug break-words">
                {effectiveSubtitle}
              </p>
            )}
          </div>
          <Button
            variant="ghost"
            size="icon"
            onClick={onClose}
            aria-label="Fechar modal"
            className="h-10 w-10 sm:h-9 sm:w-9 rounded-xl text-slate-600 hover:text-slate-700 dark:text-zinc-300 dark:hover:text-zinc-100 -mr-1 shrink-0"
          >
            <X className="h-4 w-4" />
          </Button>
        </div>

        <div data-agent-modal-body="true" className="px-4 sm:px-6 py-4 sm:py-4 min-h-0 overflow-y-auto scroll-py-4 overscroll-contain space-y-4 flex-auto min-w-0">{children}</div>

        {footer && (
          <div className="flex flex-wrap items-center justify-end gap-2 sm:gap-3 px-4 sm:px-6 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:py-4 border-t border-slate-200/80 dark:border-zinc-800/80 bg-slate-50/70 dark:bg-zinc-950/60 shrink-0">
            {footer}
          </div>
        )}
      </div>
    </div>
  );

  return createPortal(modalNode, document.body);
}
