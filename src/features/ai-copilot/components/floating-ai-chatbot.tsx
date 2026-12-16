'use client';

import { createPortal } from 'react-dom';
import * as React from 'react';
import { MessageSquare, X, ChartPie, ArrowLeftRight, Target, FileText } from 'lucide-react';
import { useWorkbench } from '@/features/dashboard/context/workbench-context';
import { useFloatingChatbot } from '@/features/ai-copilot/hooks/use-floating-chatbot';
import { FloatingChatHeader } from '@/features/ai-copilot/components/floating-chat-header';
import { FloatingChatMessage } from '@/features/ai-copilot/components/floating-chat-message';
import { FloatingChatHistoryDrawer } from '@/features/ai-copilot/components/floating-chat-history-drawer';
import { FloatingChatComposer } from '@/features/ai-copilot/components/floating-chat-composer';
import { AgentTurnMessage } from '@/features/ai-agent/components/agent-turn-message';

const SUGGESTED_PROMPTS = [
  [ChartPie, 'Mostre meus gastos por categoria.'],
  [ArrowLeftRight, 'Compare meus gastos dos últimos meses.'],
  [Target, 'Como cadastro uma meta?'],
  [FileText, 'Gere um relatório deste mês.'],
] as const;

export function FloatingAiChatbot({ chatSlot }: { chatSlot: HTMLElement | null }) {
  const { wb } = useWorkbench();
  const { hideValues } = wb;
  const inline = wb.activeTab === 'ai';

  const {
    isOpen, setIsOpen, isExpanded, setIsExpanded, showHistory, setShowHistory,
    sessions, isLoadingSessions, activeSessionId, input, setInput, isLoading,
    messages, scrollRef, handleOpenSession, handleStartNewSession,
    handleDeleteSession, handleDeleteSessionsBatch, sendQuestion, handleConfirmMutation,
    handleCancelMutation, handleRollbackMutation, captureForMessage, runtime,
  } = useFloatingChatbot(inline);
  React.useEffect(() => {
    if (inline) setIsOpen(false);
  }, [inline, setIsOpen]);

  return (
    <>
      {(inline || isOpen) && (
        <aside
          data-agent-chat-panel="true"
          data-agent-capture-ignore="true"
          aria-label="Assistente Financeiro Inteligente"
          className={inline
            ? 'fm-panel flex flex-col overflow-hidden min-h-[18rem] h-[calc(100dvh-17rem-env(safe-area-inset-top)-env(safe-area-inset-bottom))] sm:h-[calc(100dvh-18rem)] lg:h-[calc(100dvh-14rem)] xl:h-[calc(100dvh-12rem)]'
            : `fixed z-50 inset-x-2.5 top-[max(0.75rem,env(safe-area-inset-top))] bottom-[calc(4.75rem+env(safe-area-inset-bottom))] sm:inset-auto sm:right-6 sm:bottom-6 flex flex-col rounded-2xl border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-900 shadow-2xl overflow-hidden transition-all duration-200 ${
            isExpanded
              ? 'sm:w-[min(680px,calc(100vw-2rem))] sm:h-[min(780px,calc(100dvh-7rem))]'
              : 'sm:w-[min(450px,calc(100vw-2rem))] sm:h-[min(650px,calc(100dvh-7rem))]'
          }`}
        >
          <FloatingChatHeader
            inline={inline}
            showHistory={showHistory}
            isExpanded={isExpanded}
            onToggleHistory={() => setShowHistory((v) => !v)}
            onNewSession={handleStartNewSession}
            onToggleExpand={() => setIsExpanded((v) => !v)}
            onClose={() => setIsOpen(false)}
          />

          {showHistory ? (
            <FloatingChatHistoryDrawer
              sessions={sessions}
              activeSessionId={activeSessionId}
              isLoadingSessions={isLoadingSessions}
              onSelectSession={(id) => void handleOpenSession(id)}
              onStartNewSession={handleStartNewSession}
              onDeleteSession={(id) => void handleDeleteSession(id)}
              onDeleteSessionsBatch={(ids) => void handleDeleteSessionsBatch(ids)}
            />
          ) : (
            <div ref={scrollRef} className="flex-1 overflow-y-auto overscroll-contain p-4 space-y-3">
              {messages.length === 0 ? (
                <div className={inline ? 'max-w-2xl mx-auto space-y-5 sm:pt-[min(8vh,5rem)]' : 'space-y-4 py-3'}>
                  <div className="space-y-2">
                    <p className={inline ? 'text-xl sm:text-2xl font-semibold tracking-tight' : 'font-semibold'}>
                      O que você quer entender sobre suas finanças?
                    </p>
                    <p className="fm-muted">Escolha uma sugestão ou escreva sua pergunta.</p>
                  </div>
                  <div className={inline ? 'grid sm:grid-cols-2 gap-2.5' : 'space-y-2'}>
                    {SUGGESTED_PROMPTS.map(([Icon, prompt]) => (
                      <button
                        key={prompt}
                        type="button"
                        disabled={isLoading}
                        onClick={() => void sendQuestion(prompt)}
                        className="flex items-center gap-3 w-full text-left text-sm px-3 py-3 rounded-xl border border-slate-200 dark:border-zinc-700 hover:bg-indigo-50 dark:hover:bg-indigo-500/10 hover:border-indigo-400 dark:hover:border-indigo-400 transition-colors"
                      >
                        <Icon aria-hidden className="size-4 shrink-0 text-indigo-600 dark:text-indigo-300" />{prompt}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                messages.map((msg) => {
                  if (msg.role === 'user') {
                    return (
                      <div key={msg.id} className="flex justify-end">
                        <div className="max-w-[85%] rounded-2xl rounded-tr-sm bg-indigo-600 text-white px-3.5 py-2.5 text-xs sm:text-[13px] leading-relaxed shadow-sm break-words [overflow-wrap:anywhere] whitespace-pre-wrap">
                          {msg.text}
                        </div>
                      </div>
                    );
                  }
                  if (msg.role === 'error') {
                    return (
                      <div
                        key={msg.id}
                        className="rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/60 px-3 py-2 text-xs text-rose-700 dark:text-rose-300 break-words [overflow-wrap:anywhere]"
                      >
                        {msg.text}
                      </div>
                    );
                  }
                  if (msg.agentPayload) {
                    const p = msg.agentPayload;
                    return (
                      <AgentTurnMessage
                        key={msg.id}
                        payload={p}
                        hideValues={hideValues}
                        capturedImage={msg.capturedImage}
                        mutationState={msg.mutationState}
                        onConfirmMutation={
                          p.pendingMutation
                            ? () => void handleConfirmMutation(msg.id, p.pendingMutation!)
                            : undefined
                        }
                        onCancelMutation={
                          p.pendingMutation
                            ? () => void handleCancelMutation(msg.id, p.pendingMutation!)
                            : undefined
                        }
                        onRollbackMutation={
                          p.pendingMutation
                            ? () => void handleRollbackMutation(msg.id, p.pendingMutation!)
                            : undefined
                        }
                        onReplayVisual={
                          p.visualSteps.length > 0
                            ? () => void runtime.runVisualSequence(p.visualSteps)
                            : undefined
                        }
                        onRecaptureScreen={
                          p.screenshotDirective ? () => void captureForMessage(msg.id, p) : undefined
                        }
                      />
                    );
                  }
                  return msg.response ? (
                    <FloatingChatMessage key={msg.id} response={msg.response} hideValues={hideValues} />
                  ) : null;
                })
              )}

              {isLoading && (
                <div className="rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 px-3.5 py-2.5 text-xs text-slate-500 dark:text-zinc-400 animate-pulse">
                  Consultando seus dados…
                </div>
              )}
            </div>
          )}

          <FloatingChatComposer
            input={input}
            setInput={setInput}
            isLoading={isLoading}
            onSubmit={() => void sendQuestion()}
          />
        </aside>
      )}

      {chatSlot && createPortal(
        <button type="button" data-agent-id="agent.btn.toggleChat" data-agent-capture-ignore="true"
          className="flex items-center justify-center size-9 sm:size-10 2xl:w-auto 2xl:px-3 gap-2 text-sm font-medium rounded-xl bg-indigo-50 text-indigo-700 dark:bg-indigo-400/15 dark:text-indigo-200 hover:bg-indigo-100 dark:hover:bg-indigo-400/25"
          aria-label={inline ? 'Ir para a mensagem' : isOpen ? 'Fechar Assistente IA' : 'Abrir Assistente IA'}
          aria-expanded={inline || isOpen} title="Assistente IA"
          onClick={() => {
            if (!inline) return setIsOpen(v => !v);
            setShowHistory(false);
            requestAnimationFrame(() => document.querySelector<HTMLTextAreaElement>('[data-agent-chat-panel] textarea')?.focus());
          }}>
          {isOpen ? <X className="size-4" /> : <MessageSquare className="size-4" />}
          <span className="hidden 2xl:inline">Assistente IA</span>
        </button>, chatSlot)}
    </>
  );
}
