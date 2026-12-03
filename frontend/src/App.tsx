import { useState, useEffect, useRef, useCallback, lazy, Suspense, Component, type ComponentType, type ReactNode } from 'react';
import { animacoesReduzidas } from './lib/motion';
import { Routes, Route, NavLink, Navigate, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { api } from './api';
import type { RegistroAcao, Resgate, Viagem } from './types';
import { AuthProvider, useAuth } from './context/auth';
import Login from './pages/Login';
import { Logo } from './components/Logo';
import { Icon, type IconName } from './components/icons';

/**
 * Carrega uma tela sob demanda tentando de novo se o download falhar (rede do
 * celular oscilando, ou um deploy novo trocou os arquivos). Se ainda assim não
 * vier, recarrega a página UMA vez — melhor que deixar a tela em branco.
 */
function lazyComRetry<T extends ComponentType<any>>(importar: () => Promise<{ default: T }>) {
  return lazy(async () => {
    for (let tentativa = 0; ; tentativa++) {
      try {
        const mod = await importar();
        try { sessionStorage.removeItem('ecoviagem_recarregou'); } catch { /* ignore */ }
        return mod;
      } catch (e) {
        if (tentativa < 2) { await new Promise((r) => setTimeout(r, 600 * (tentativa + 1))); continue; }
        let jaRecarregou = false;
        try { jaRecarregou = sessionStorage.getItem('ecoviagem_recarregou') === '1'; } catch { /* ignore */ }
        if (!jaRecarregou) {
          try { sessionStorage.setItem('ecoviagem_recarregou', '1'); } catch { /* ignore */ }
          window.location.reload();
          return new Promise<{ default: T }>(() => { /* aguarda o reload */ });
        }
        throw e;
      }
    }
  });
}

// Telas carregadas sob demanda (code-splitting): cada uma vira um "pedaço"
// separado, baixado só quando o usuário abre aquela rota. Deixa o primeiro
// carregamento bem mais leve — importante no celular.
const Inicio = lazyComRetry(() => import('./pages/Inicio'));
const Resultados = lazyComRetry(() => import('./pages/Resultados'));
const Impacto = lazyComRetry(() => import('./pages/Impacto'));
const EcoTokens = lazyComRetry(() => import('./pages/EcoTokens'));
const Destinos = lazyComRetry(() => import('./pages/Destinos'));
const DestinoDetalhe = lazyComRetry(() => import('./pages/DestinoDetalhe'));
const Viagens = lazyComRetry(() => import('./pages/Viagens'));
const Mobilidade = lazyComRetry(() => import('./pages/Mobilidade'));
const Rotas = lazyComRetry(() => import('./pages/Rotas'));

/**
 * Se uma tela quebrar ao renderizar (ex.: dado inesperado da API), mostra um
 * aviso com "Tentar de novo" no lugar da tela inteira em branco. O menu continua
 * funcionando e, ao trocar de tela, o erro é esquecido (key = rota).
 */
class LimiteDeErro extends Component<{ children: ReactNode }, { erro: boolean }> {
  state = { erro: false };
  static getDerivedStateFromError() { return { erro: true }; }
  componentDidCatch(e: unknown) { console.error('Erro ao exibir a tela:', e); }
  render() {
    if (!this.state.erro) return this.props.children;
    return (
      <div className="max-w-md mx-auto text-center py-16">
        <p className="font-display text-lg font-semibold text-ink">Não foi possível abrir esta tela</p>
        <p className="text-sm text-pine/60 mt-1">Verifique a internet e tente de novo.</p>
        <button
          onClick={() => window.location.reload()}
          className="mt-5 bg-pine hover:bg-pine-600 text-white px-5 py-2.5 rounded-xl text-sm font-medium shadow-glow transition"
        >
          Tentar de novo
        </button>
      </div>
    );
  }
}

const navItens: { to: string; label: string; icon: IconName }[] = [
  { to: '/', label: 'Recomendações', icon: 'sparkles' },
  { to: '/resultados', label: 'Resultados', icon: 'dashboard' },
  { to: '/impacto', label: 'Dados Reais', icon: 'globe' },
  { to: '/eco-tokens', label: 'EcoTokens', icon: 'coin' },
  { to: '/destinos', label: 'Destinos', icon: 'map-pin' },
  { to: '/rotas', label: 'Planejar Rota', icon: 'compass' },
  { to: '/mobilidade', label: 'Mobilidade Verde', icon: 'bike' },
  { to: '/viagens', label: 'Minhas Viagens', icon: 'send' },
];

function NavItem({ to, label, icon, onClick }: { to: string; label: string; icon: IconName; onClick?: () => void }) {
  return (
    <NavLink to={to} end={to === '/'} onClick={onClick}>
      {({ isActive }) => (
        <motion.div
          whileHover={{ x: isActive ? 0 : 3 }}
          className={`relative flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors ${
            isActive ? 'bg-leaf/12 text-pine' : 'text-pine/60 hover:bg-pine/[0.05] hover:text-pine'
          }`}
        >
          {isActive && (
            <motion.span layoutId="nav-ind" className="absolute left-0 top-2.5 bottom-2.5 w-1 rounded-full bg-gradient-to-b from-leaf to-forest" />
          )}
          <Icon name={icon} size={19} strokeWidth={isActive ? 1.9 : 1.7} />
          {label}
        </motion.div>
      )}
    </NavLink>
  );
}

function NavList({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <nav className="flex flex-col gap-1">
      {navItens.map((n) => <NavItem key={n.to} {...n} onClick={onNavigate} />)}
    </nav>
  );
}

function UserFooter() {
  const { usuario, sair } = useAuth();
  if (!usuario) return null;
  return (
    <div className="mt-auto pt-3">
      <div className="flex items-center gap-3 px-3 py-2.5 rounded-xl bg-white/60 border border-ink/[0.06]">
        <div className="w-9 h-9 rounded-full bg-gradient-to-br from-forest to-pine text-sprout font-display font-bold flex items-center justify-center shrink-0">
          {usuario.nome.charAt(0).toUpperCase()}
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-[11px] text-pine/50">Conectado como</p>
          <p className="text-sm font-semibold text-ink truncate">{usuario.nome}</p>
        </div>
        <button
          onClick={sair}
          aria-label="Sair"
          className="w-8 h-8 rounded-lg text-pine/50 hover:text-red-600 hover:bg-red-50 flex items-center justify-center transition-colors shrink-0"
        >
          <Icon name="logout" size={17} />
        </button>
      </div>
    </div>
  );
}

/** Uma notificação do app, montada a partir de um evento real do usuário. */
interface Notif {
  id: string;
  icon: IconName;
  titulo: string;
  texto: string;
  ts: number; // momento do evento (ms)
}

const STATUS_VIAGEM: Record<string, string> = {
  RESERVADA: 'reservada', CONFIRMADA: 'confirmada', CONCLUIDA: 'concluída', CANCELADA: 'cancelada',
};

/** Tempo relativo em português (passado ou futuro) a partir de um timestamp. */
function tempoRelativo(ts: number): string {
  const diff = ts - Date.now();
  const futuro = diff > 0;
  const min = Math.floor(Math.abs(diff) / 60000);
  if (min < 1) return 'agora há pouco';
  if (min < 60) return futuro ? `em ${min} min` : `há ${min} min`;
  const h = Math.floor(min / 60);
  if (h < 24) return futuro ? `em ${h} h` : `há ${h} h`;
  const d = Math.floor(h / 24);
  if (futuro) return d === 1 ? 'amanhã' : (d < 30 ? `em ${d} dias` : new Date(ts).toLocaleDateString('pt-BR'));
  if (d === 1) return 'ontem';
  if (d < 30) return `há ${d} dias`;
  return new Date(ts).toLocaleDateString('pt-BR');
}

/**
 * Menu de notificações do sino da topbar. As notificações são REAIS: montadas a
 * partir dos dados do próprio usuário (EcoTokens ganhos, recompensas resgatadas e
 * viagens), buscados ao abrir o menu para manter tudo atualizado. O indicador de
 * não-lidas usa um marcador de "lidas até" guardado no navegador.
 */
function NotificacoesMenu() {
  const { usuario } = useAuth();
  const [aberto, setAberto] = useState(false);
  const [itens, setItens] = useState<Notif[]>([]);
  const [carregando, setCarregando] = useState(false);
  const [lidos, setLidos] = useState<Set<string>>(() => {
    try { return new Set<string>(JSON.parse(localStorage.getItem('ecoviagem_notif_lidos') || '[]')); }
    catch { return new Set<string>(); }
  });
  const ref = useRef<HTMLDivElement>(null);

  // Monta as notificações a partir dos dados reais do usuário.
  const carregar = useCallback(async () => {
    if (!usuario) { setItens([]); return; }
    setCarregando(true);
    try {
      const [carteira, viagens] = await Promise.all([
        api.ecoCarteira(usuario.id_usuario).catch(() => null),
        api.viagensDoUsuario(usuario.id_usuario).catch(() => [] as Viagem[]),
      ]);
      const lista: Notif[] = [];
      const ms = (s?: string | null) => { const t = s ? Date.parse(s) : NaN; return isNaN(t) ? Date.now() : t; };

      (carteira?.registros ?? []).forEach((r: RegistroAcao) => lista.push({
        id: `reg-${r.id_registro}`, icon: 'coin',
        titulo: `+${r.tokens_ganhos} EcoTokens`,
        texto: `Você registrou "${r.acao}" e ganhou ${r.tokens_ganhos} EcoTokens.`,
        ts: ms(r.data_registro),
      }));
      (carteira?.resgates ?? []).forEach((r: Resgate) => lista.push({
        id: `res-${r.id_resgate}`, icon: 'check',
        titulo: `Voucher gerado: ${r.recompensa}`,
        texto: `Código ${r.codigo_voucher} · ${r.tokens_gastos} EcoTokens usados.`,
        ts: ms(r.data_resgate),
      }));
      viagens.forEach((v: Viagem) => lista.push({
        id: `via-${v.id_viagem}`, icon: 'send',
        titulo: `Viagem para ${v.destino}`,
        texto: `${v.destino}/${v.estado} · ${STATUS_VIAGEM[v.status] ?? v.status.toLowerCase()}.`,
        ts: ms(v.data_inicio),
      }));

      lista.sort((a, b) => b.ts - a.ts);
      setItens(lista.slice(0, 12));
    } finally {
      setCarregando(false);
    }
  }, [usuario]);

  // Carrega ao montar e sempre que o menu é aberto (mantém atualizado).
  useEffect(() => { carregar(); }, [carregar]);
  useEffect(() => { if (aberto) carregar(); }, [aberto, carregar]);

  // Fecha ao clicar fora do menu ou ao apertar Esc.
  useEffect(() => {
    if (!aberto) return;
    const onDoc = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setAberto(false);
    };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setAberto(false); };
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDoc);
      document.removeEventListener('keydown', onKey);
    };
  }, [aberto]);

  const naoLidas = itens.filter((n) => !lidos.has(n.id)).length;
  const marcarTodas = () => {
    const novo = new Set(lidos);
    itens.forEach((n) => novo.add(n.id));
    setLidos(novo);
    try { localStorage.setItem('ecoviagem_notif_lidos', JSON.stringify([...novo])); } catch { /* ignore */ }
  };

  return (
    <div className="relative" ref={ref}>
      <button
        aria-label="Notificações"
        aria-expanded={aberto}
        onClick={() => setAberto((o) => !o)}
        className="relative w-10 h-10 rounded-xl border border-ink/[0.07] bg-white/70 text-pine/60 hover:text-pine flex items-center justify-center transition-colors"
      >
        <Icon name="bell" size={18} />
        {naoLidas > 0 && (
          <span className="absolute top-2.5 right-2.5 w-1.5 h-1.5 rounded-full bg-clay ring-2 ring-sand" />
        )}
      </button>

      <AnimatePresence>
        {aberto && (
          <motion.div
            initial={{ opacity: 0, y: -6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.98 }}
            transition={{ duration: 0.14, ease: 'easeOut' }}
            role="menu"
            className="absolute right-0 mt-2 w-[min(92vw,22rem)] origin-top-right rounded-2xl border border-ink/[0.08] bg-white shadow-xl z-50 overflow-hidden"
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-ink/[0.06]">
              <p className="font-display font-semibold text-ink text-sm">
                Notificações {naoLidas > 0 && <span className="text-pine/50 font-normal">({naoLidas})</span>}
              </p>
              {naoLidas > 0 && (
                <button onClick={marcarTodas} className="text-xs text-forest hover:text-pine font-medium transition-colors">
                  Marcar todas como lidas
                </button>
              )}
            </div>

            <div className="max-h-[22rem] overflow-y-auto">
              {itens.length === 0 ? (
                <p className="px-4 py-10 text-center text-sm text-pine/50">
                  {carregando ? 'Carregando…' : 'Nenhuma notificação por aqui ainda. Registre práticas e planeje viagens para começar.'}
                </p>
              ) : (
                itens.map((n) => {
                  const lida = lidos.has(n.id);
                  return (
                    <div
                      key={n.id}
                      className={`flex gap-3 px-4 py-3 border-b border-ink/[0.04] last:border-0 ${lida ? '' : 'bg-leaf/[0.04]'}`}
                    >
                      <div className="w-9 h-9 rounded-xl bg-leaf/12 text-forest flex items-center justify-center shrink-0">
                        <Icon name={n.icon} size={17} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <p className="text-sm font-semibold text-ink truncate">{n.titulo}</p>
                          {!lida && <span className="w-1.5 h-1.5 rounded-full bg-clay shrink-0" />}
                        </div>
                        <p className="text-xs text-pine/60 mt-0.5 leading-snug">{n.texto}</p>
                        <p className="text-[11px] text-pine/40 mt-1">{tempoRelativo(n.ts)}</p>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function RotasApp({ loc }: { loc: ReturnType<typeof useLocation> }) {
  return (
    <LimiteDeErro key={loc.pathname}>
    <Routes location={loc}>
      <Route path="/" element={<Inicio />} />
      <Route path="/resultados" element={<Resultados />} />
      <Route path="/impacto" element={<Impacto />} />
      <Route path="/eco-tokens" element={<EcoTokens />} />
      <Route path="/destinos" element={<Destinos />} />
      <Route path="/destinos/:id" element={<DestinoDetalhe />} />
      <Route path="/rotas" element={<Rotas />} />
      <Route path="/mobilidade" element={<Mobilidade />} />
      <Route path="/viagens" element={<Viagens />} />
      <Route path="*" element={<Navigate to="/" />} />
    </Routes>
    </LimiteDeErro>
  );
}

/** Placeholder leve enquanto o "pedaço" da tela baixa. */
function RouteFallback() {
  return (
    <div className="w-full max-w-6xl mx-auto space-y-4">
      <div className="skeleton h-9 w-72 max-w-full rounded-lg" />
      <div className="skeleton h-40 w-full rounded-2xl" />
      <div className="skeleton h-40 w-full rounded-2xl" />
    </div>
  );
}

function Shell() {
  const { usuario } = useAuth();
  const loc = useLocation();
  const [aberto, setAberto] = useState(false);

  // Fecha o drawer ao trocar de página ou ao entrar/sair.
  useEffect(() => { setAberto(false); }, [loc.pathname, usuario]);

  // Com o menu aberto no celular, a página de trás não rola junto.
  useEffect(() => {
    if (!aberto) return;
    const anterior = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = anterior; };
  }, [aberto]);

  if (!usuario) return <Login />;

  const pageAtual = navItens.find((n) => (n.to === '/' ? loc.pathname === '/' : loc.pathname.startsWith(n.to)))?.label ?? 'EcoViagem';

  return (
    <div className="min-h-screen">
      {/* Sidebar fixa (desktop) */}
      <aside className="hidden lg:flex fixed inset-y-0 left-0 w-60 flex-col bg-white/95 border-r border-ink/[0.06] px-4 py-5 z-40">
        <div className="px-1.5 mb-6">
          <Logo size={34} variant="dark" animated={false} />
        </div>
        <p className="px-3 mb-2 text-[11px] font-semibold uppercase tracking-[0.09em] text-pine/40">Navegação</p>
        <NavList />
        <UserFooter />
      </aside>

      {/* Drawer (mobile) */}
      <AnimatePresence>
        {aberto && (
          <>
            <motion.div
              className="lg:hidden fixed inset-0 z-40 bg-pine/20 backdrop-blur-sm"
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              onClick={() => setAberto(false)}
            />
            <motion.aside
              initial={{ x: -280 }} animate={{ x: 0 }} exit={{ x: -280 }}
              transition={{ type: 'spring', stiffness: 320, damping: 32 }}
              className="lg:hidden fixed inset-y-0 left-0 w-[264px] max-w-[85vw] z-50 flex flex-col bg-sand/95 backdrop-blur-xl border-r border-ink/[0.08] px-4 py-5 pt-[max(1.25rem,env(safe-area-inset-top))] pb-[max(1.25rem,env(safe-area-inset-bottom))] pl-[max(1rem,env(safe-area-inset-left))] shadow-2xl overflow-y-auto overscroll-contain"
            >
              <div className="flex items-center justify-between mb-6 px-1.5">
                <Logo size={32} variant="dark" animated={false} />
                <button onClick={() => setAberto(false)} aria-label="Fechar menu"
                  className="w-9 h-9 rounded-lg text-pine/50 hover:bg-pine/[0.06] flex items-center justify-center">
                  <Icon name="close" size={18} />
                </button>
              </div>
              <NavList onNavigate={() => setAberto(false)} />
              <UserFooter />
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      {/* Coluna de conteúdo */}
      <div className="lg:pl-60">
        {/* Topbar */}
        <header className="sticky top-0 z-30 bg-sand/95 border-b border-ink/[0.06] pt-[env(safe-area-inset-top)]">
          <div className="h-14 sm:h-16 flex items-center gap-2 sm:gap-3 px-3 sm:px-4 md:px-8">
            <button
              onClick={() => setAberto(true)}
              aria-label="Abrir menu"
              className="lg:hidden w-10 h-10 rounded-xl text-pine/70 hover:bg-pine/[0.06] flex items-center justify-center transition-colors"
            >
              <Icon name="menu" size={20} />
            </button>

            <div className="lg:hidden">
              <Logo size={30} variant="dark" animated={false} />
            </div>

            <h1 className="hidden lg:block font-display text-lg font-bold text-ink">{pageAtual}</h1>

            <div className="ml-auto flex items-center gap-2">
              <NotificacoesMenu />
              <div className="hidden sm:flex items-center gap-2.5 pl-1">
                <span className="text-sm text-pine/70 font-medium">{usuario.nome.split(' ')[0]}</span>
                <div className="w-9 h-9 rounded-full bg-gradient-to-br from-forest to-pine text-sprout font-display font-bold flex items-center justify-center">
                  {usuario.nome.charAt(0).toUpperCase()}
                </div>
              </div>
            </div>
          </div>
        </header>

        {/* Conteúdo */}
        <main className="p-4 pb-[calc(1.5rem+env(safe-area-inset-bottom))] md:p-8 lg:p-10 w-full max-w-6xl mx-auto">
          <Suspense fallback={<RouteFallback />}>
            {animacoesReduzidas ? (
              // Celular: troca de tela imediata. Com AnimatePresence mode="wait",
              // a tela nova só entra quando a saída da anterior "termina" — e no
              // Safari do iPhone isso às vezes nunca acontecia, deixando a tela
              // presa até recarregar.
              <RotasApp loc={loc} />
            ) : (
              <AnimatePresence mode="wait">
                <RotasApp loc={loc} key={loc.pathname} />
              </AnimatePresence>
            )}
          </Suspense>
        </main>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <Shell />
    </AuthProvider>
  );
}
