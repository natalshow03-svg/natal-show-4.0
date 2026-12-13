import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    let readable = error.message || 'Ocorreu um erro inesperado.';
    try {
      const parsed = JSON.parse(readable);
      if (parsed?.error) {
        readable = `Erro de sincronização (${parsed.operationType || 'acesso'}): ${parsed.error}`;
      }
    } catch {
      // keep raw message
    }
    return { hasError: true, message: readable };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('App ErrorBoundary:', error, info);
  }

  render(): React.ReactNode {
    if (this.state.hasError) {
      return (
        <main className="min-h-screen stage-backdrop flex items-center justify-center p-6">
          <section className="surface-card rounded-2xl max-w-lg w-full p-8 text-center">
            <p className="text-xs uppercase tracking-[0.22em] text-[#d8b45a] font-bold mb-2">
              Natal Show 2026
            </p>
            <h1 className="font-display text-3xl text-[#f7f2e6] mb-3">
              Falha temporária na tela
            </h1>
            <p className="text-sm text-[#b6c4be] leading-relaxed mb-6">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-5 py-3 rounded-xl bg-[#d8b45a] text-[#051613] font-bold text-sm hover:bg-[#f0d58b] transition-colors cursor-pointer"
            >
              Recarregar página
            </button>
          </section>
        </main>
      );
    }
    return this.props.children;
  }
}
