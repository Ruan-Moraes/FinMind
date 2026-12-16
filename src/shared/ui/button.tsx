import * as React from 'react';
import { Loader2 } from 'lucide-react';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'destructive' | 'ghost';
  size?: 'sm' | 'md' | 'lg' | 'icon';
  isLoading?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className = '',
      variant = 'primary',
      size = 'md',
      isLoading = false,
      disabled,
      children,
      type = 'button',
      ...props
    },
    ref
  ) => {
    const baseClasses =
      'inline-flex items-center justify-center gap-2 rounded-xl font-semibold max-w-full text-center whitespace-normal leading-snug sm:leading-tight transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 select-none shrink-0 touch-manipulation';

    const variantClasses: Record<NonNullable<ButtonProps['variant']>, string> = {
      primary:
        'bg-indigo-600 text-white hover:bg-indigo-700 active:scale-[0.99] dark:bg-indigo-600 dark:text-white dark:hover:bg-indigo-500 shadow-sm shadow-indigo-950/15',
      secondary:
        'border border-slate-200 bg-white text-slate-900 hover:bg-slate-100 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:bg-zinc-800',
      destructive:
        'bg-rose-600 text-white hover:bg-rose-700 active:scale-[0.99] shadow-sm',
      ghost:
        'bg-transparent text-slate-700 hover:bg-slate-100 dark:text-zinc-300 dark:hover:bg-zinc-800/80',
    };

    const sizeClasses: Record<NonNullable<ButtonProps['size']>, string> = {
      sm: 'min-h-10 sm:min-h-9 h-auto sm:h-9 py-1.5 sm:py-0 px-3 text-xs',
      md: 'min-h-11 sm:min-h-10 h-auto sm:h-10 py-2 sm:py-0 px-4 text-sm',
      lg: 'min-h-12 h-auto sm:h-12 py-2.5 sm:py-0 px-5 text-sm sm:text-base',
      icon: 'h-10 w-10 p-0 whitespace-nowrap leading-none',
    };

    return (
      <button
        ref={ref}
        type={type}
        disabled={disabled || isLoading}
        className={`${baseClasses} ${variantClasses[variant]} ${sizeClasses[size]} ${className}`}
        {...props}
      >
        {isLoading && <Loader2 className="h-4 w-4 animate-spin shrink-0" />}
        {children}
      </button>
    );
  }
);

Button.displayName = 'Button';
