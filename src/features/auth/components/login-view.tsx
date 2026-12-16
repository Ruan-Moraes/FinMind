'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Eye, EyeOff, Lock } from 'lucide-react';
import { Brand } from '@/shared/ui/brand';
import { Button } from '@/shared/ui/button';
import { FormField, Input, type InputProps } from '@/shared/ui/input';
import { loginAction, registerOwnerAction } from '@/features/auth/actions/credentials.actions';

function PasswordInput({ id, ...props }: InputProps) {
  const [visible, setVisible] = useState(false);
  const Icon = visible ? EyeOff : Eye;
  const field = props.name === 'password_confirmation' ? 'confirmação da senha' : 'senha';
  const label = (visible ? 'Ocultar ' : 'Mostrar ') + field;

  return (
    <div className="relative">
      <Input
        {...props}
        id={id}
        type={visible ? 'text' : 'password'}
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        className="!pr-12"
      />
      <button
        type="button"
        aria-label={label}
        aria-controls={id}
        title={label}
        className="absolute inset-y-0 right-0 grid w-11 place-items-center rounded-xl text-slate-500 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 dark:text-zinc-400 dark:hover:text-white"
        onMouseDown={event => event.preventDefault()}
        onClick={() => setVisible(value => !value)}
      >
        <Icon aria-hidden="true" className="h-5 w-5" />
      </button>
    </div>
  );
}

interface LoginViewProps {
  defaultEmail: string;
  registrationOpen?: boolean;
  registering?: boolean;
}

export function LoginView({ defaultEmail, registrationOpen, registering }: LoginViewProps) {
  const router = useRouter();
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (loading) return;
    const form = new FormData(event.currentTarget);
    setError('');
    setLoading(true);
    try {
      const result = await (registering ? registerOwnerAction : loginAction)(form);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      if (registering) router.replace('/');
      router.refresh();
    } catch {
      setError('Não foi possível concluir. Tente novamente.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="fm-access grid min-h-dvh place-items-center bg-slate-50 px-4 py-6 pt-[max(1.5rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))] dark:bg-zinc-950">
      <div className="w-full max-w-md space-y-6 sm:rounded-3xl sm:border border-slate-200 sm:bg-white p-2 sm:p-9 sm:shadow-xl shadow-indigo-950/10 dark:border-zinc-800 dark:sm:bg-zinc-900">
        <Brand />
        <div className="space-y-1.5">
          <h1 className="text-3xl font-semibold tracking-tight">
            {registering ? 'Crie seu acesso' : 'Acesse sua conta'}
          </h1>
          <p className="text-sm text-slate-600 dark:text-zinc-400">
            {registering ? 'Use o convite para cadastrar o primeiro acesso ao FinMind.' : 'Entre com o e-mail e a senha cadastrados.'}
          </p>
        </div>

        {error && (
          <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700 dark:border-rose-800 dark:bg-rose-950 dark:text-rose-200">
            {error}
          </p>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {registering && (
            <FormField label="Convite de cadastro" htmlFor="registration-invitation">
              <Input id="registration-invitation" name="invitation" type="password" autoComplete="off" maxLength={128} required />
            </FormField>
          )}
          <FormField label="E-mail" htmlFor="login-email">
            <Input id="login-email" name="email" type="email" defaultValue={defaultEmail} maxLength={254} autoComplete="username" required />
          </FormField>
          <FormField
            label="Senha"
            htmlFor="login-password"
            hint={registering ? 'Use pelo menos 16 caracteres.' : undefined}
          >
            <PasswordInput
              id="login-password"
              name="password"
              autoComplete={registering ? 'new-password' : 'current-password'}
              minLength={registering ? 16 : undefined}
              maxLength={72}
              required
            />
          </FormField>
          {registering && (
            <FormField label="Confirme a senha" htmlFor="registration-password-confirmation">
              <PasswordInput id="registration-password-confirmation" name="password_confirmation" autoComplete="new-password" minLength={16} maxLength={72} required />
            </FormField>
          )}
          <div aria-hidden="true" className="hidden">
            <input name="website" type="text" tabIndex={-1} autoComplete="off" />
          </div>
          <Button type="submit" variant="primary" size="lg" isLoading={loading} className="w-full">
            <Lock className="h-4 w-4" />
            {registering ? 'Cadastrar e entrar' : 'Entrar no Painel Financeiro'}
          </Button>
        </form>

        {(registering || registrationOpen) && (
          <Link className="inline-block text-sm font-medium text-indigo-700 underline-offset-4 hover:underline dark:text-indigo-300" href={registering ? '/' : '/?cadastro=1'}>
            {registering ? 'Voltar para o login' : 'Cadastrar com convite'}
          </Link>
        )}
      </div>
    </main>
  );
}
