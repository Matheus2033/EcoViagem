import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion } from 'framer-motion';
import { AnimatePresence } from '../lib/motion';
import { api, Viagem, Destino, TipoTransporte } from '../api';
import { useAuth } from '../context/auth';
import { PageTitle, Loader, ErroBox, StatusBadge, Page } from '../components';
import { Icon } from '../components/icons';
import { fadeUp, stagger } from '../lib/motion';
import { buscarSugestoesOSM, rotaRodoviariaKm, haversineKm } from '../lib/maps';
import { hoteisDoDestino } from '../lib/hoteis';

interface TrechoForm { id_tipo_transporte: number; origem: string; destino: string; km: number; }

export default function Viagens() {
  const { usuario } = useAuth();
  const [viagens, setViagens] = useState<Viagem[]>([]);
  const [destinos, setDestinos] = useState<Destino[]>([]);
  const [tipos, setTipos] = useState<TipoTransporte[]>([]);
  const [loading, setLoading] = useState(true);
  const [erro, setErro] = useState('');
  const [abrirForm, setAbrirForm] = useState(false);

  function carregar() {
    api.viagensDoUsuario(usuario!.id_usuario)
      .then(setViagens)
      .catch((e) => setErro(e.message))
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    carregar();
    api.destinos().then(setDestinos);
    api.tiposTransporte().then(setTipos);
    /* eslint-disable-next-line */
  }, []);

  // Com o modal aberto: trava a rolagem do fundo e permite fechar com Esc.
  useEffect(() => {
    if (!abrirForm) return;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setAbrirForm(false); };
    window.addEventListener('keydown', onKey);
    return () => { document.body.style.overflow = ''; window.removeEventListener('keydown', onKey); };
  }, [abrirForm]);

  return (
    <Page>
      <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center mb-6 gap-3 [&>div]:mb-0">
        <PageTitle title="Minhas Viagens" subtitle="Acompanhe suas viagens e a pegada de carbono de cada uma" />
        <motion.button
          whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.96 }}
          onClick={() => setAbrirForm(true)}
          className="self-stretch sm:self-auto justify-center inline-flex items-center gap-2 bg-pine hover:bg-pine-600 text-white px-4 py-2 rounded-xl text-sm font-medium whitespace-nowrap shadow-glow transition"
        >
          <Icon name="plus" size={16} className="text-sprout" /> Nova viagem
        </motion.button>
      </div>

      {/* Modal de nova viagem — via portal no body para não ficar preso a
          contêineres com transform (o motion.div do Page), que quebram o fixed. */}
      {createPortal(
        <AnimatePresence>
          {abrirForm && (
            <motion.div
              key="overlay"
              className="fixed inset-0 z-[60] flex items-start justify-center overflow-y-auto bg-black/40 backdrop-blur-sm p-4 sm:p-6"
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              onMouseDown={() => setAbrirForm(false)}
              role="dialog" aria-modal="true"
            >
              <motion.div
                className="w-full max-w-2xl my-4"
                initial={{ opacity: 0, y: 24, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 24, scale: 0.98 }}
                transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
                onMouseDown={(e) => e.stopPropagation()}
              >
                <NovaViagem
                  destinos={destinos}
                  tipos={tipos}
                  onFechar={() => setAbrirForm(false)}
                  onCriada={() => { setAbrirForm(false); carregar(); }}
                />
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>,
        document.body,
      )}

      {erro && <ErroBox msg={erro} />}
      {loading ? <Loader linhas={3} /> : (
        <motion.div variants={stagger} initial="hidden" animate="show" className="space-y-3">
          {viagens.map((v) => (
            <motion.div key={v.id_viagem} variants={fadeUp} whileHover={{ x: 3 }}
              className="bg-white/90 backdrop-blur rounded-2xl border border-ink/[0.07] shadow-soft p-4 sm:p-5 flex flex-col sm:flex-row sm:flex-wrap sm:justify-between sm:items-center gap-3">
              <div className="flex items-start sm:items-center gap-3 sm:gap-4 min-w-0">
                <span className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-leaf/10 text-forest flex items-center justify-center shrink-0">
                  <Icon name="map-pin" size={20} />
                </span>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="font-display font-semibold text-ink">{v.destino} · {v.estado}</h3>
                    <StatusBadge status={v.status} />
                  </div>
                  <p className="text-sm text-pine/55">
                    {fmt(v.data_inicio)} → {fmt(v.data_fim)} · {v.num_pessoas} pessoa(s)
                    {v.hospedagem && ` · ${v.hospedagem}`}
                    {v.valor_total != null && ` (R$ ${Number(v.valor_total).toLocaleString('pt-BR')})`}
                  </p>
                </div>
              </div>
              <div className="pl-[52px] sm:pl-0 sm:text-right">
                <p className="font-display text-lg font-bold text-ink tabular-nums">
                  {Number(v.emissao_total_kg ?? 0).toLocaleString('pt-BR')} <span className="text-sm font-normal text-pine/40">kg CO₂</span>
                </p>
                <p className="text-xs text-pine/40">{Number(v.emissao_por_pessoa_kg ?? 0).toFixed(1)} kg/pessoa</p>
              </div>
            </motion.div>
          ))}
          {viagens.length === 0 && <p className="text-gray-400">Você ainda não tem viagens. Crie a primeira!</p>}
        </motion.div>
      )}
    </Page>
  );
}

function NovaViagem({ destinos, tipos, onCriada, onFechar }: { destinos: Destino[]; tipos: TipoTransporte[]; onCriada: () => void; onFechar: () => void }) {
  const { usuario } = useAuth();
  const [form, setForm] = useState({ id_destino: '', data_inicio: '', data_fim: '', num_pessoas: 1 });
  const [trechos, setTrechos] = useState<TrechoForm[]>([]);
  const [erro, setErro] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [calcKm, setCalcKm] = useState<number | null>(null); // índice do trecho em cálculo

  // Hospedagem + desconto com EcoTokens
  const [nomeHotel, setNomeHotel] = useState<string | null>(null);
  const [saldoTokens, setSaldoTokens] = useState(0);
  const [tokensUsar, setTokensUsar] = useState(0);

  // Saldo de EcoTokens do usuário, para oferecer desconto na hospedagem.
  useEffect(() => {
    if (!usuario) return;
    api.ecoCarteira(usuario.id_usuario)
      .then((c) => setSaldoTokens(Math.max(0, Math.floor(Number(c.saldo.saldo) || 0))))
      .catch(() => setSaldoTokens(0));
  }, [usuario]);

  const fator = (id: number) => Number(tipos.find((t) => t.id_tipo_transporte === id)?.fator_emissao_co2_km ?? 0);

  // Derivados da hospedagem escolhida.
  const destinoSel = destinos.find((d) => String(d.id_destino) === form.id_destino);
  const hoteis = destinoSel ? hoteisDoDestino(destinoSel.nome) : [];
  const hotelSel = hoteis.find((h) => h.nome === nomeHotel) || null;
  const noites = calcularNoites(form.data_inicio, form.data_fim);
  const subtotalHosp = hotelSel ? hotelSel.precoDiaria * noites : 0;
  // Desconto: 1 EcoToken = R$ 1, limitado ao saldo e a 50% da hospedagem.
  const maxDesconto = Math.min(saldoTokens, Math.floor(subtotalHosp * 0.5));
  const tokensAplicados = Math.min(Math.max(0, tokensUsar), maxDesconto);
  const totalHosp = subtotalHosp - tokensAplicados;

  // Calcula a distância REAL do trecho (OpenStreetMap + OSRM) a partir dos textos
  // de origem/destino — grátis, sem precisar de chave do Google Maps.
  async function calcularKm(i: number) {
    const t = trechos[i];
    if (!t.origem.trim() || !t.destino.trim()) { setErro('Preencha origem e destino do trecho para calcular a distância.'); return; }
    setErro(''); setCalcKm(i);
    try {
      const [o] = await buscarSugestoesOSM(t.origem);
      const [d] = await buscarSugestoesOSM(t.destino);
      if (!o || !d) { setErro('Não localizei origem e/ou destino. Tente nomes mais específicos (cidade, estado).'); return; }
      const rodo = await rotaRodoviariaKm({ lat: o.lat, lng: o.lng }, { lat: d.lat, lng: d.lng });
      const km = rodo ?? haversineKm({ lat: o.lat, lng: o.lng }, { lat: d.lat, lng: d.lng });
      setTrecho(i, 'km', Math.round(km * 10) / 10);
    } catch (e: any) {
      setErro(e.message);
    } finally {
      setCalcKm(null);
    }
  }

  // Estimativa de CO2 no cliente (a trigger do banco é a fonte oficial)
  const estimativa = trechos.reduce(
    (acc, t) => acc + t.km * form.num_pessoas * fator(t.id_tipo_transporte), 0);

  function addTrecho() {
    setTrechos([...trechos, { id_tipo_transporte: tipos[0]?.id_tipo_transporte ?? 1, origem: '', destino: '', km: 0 }]);
  }
  function setTrecho(i: number, campo: keyof TrechoForm, valor: any) {
    const novos = [...trechos];
    (novos[i] as any)[campo] = campo === 'km' || campo === 'id_tipo_transporte' ? Number(valor) : valor;
    setTrechos(novos);
  }

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    if (!form.id_destino) { setErro('Escolha um destino para a viagem.'); return; }
    setErro(''); setEnviando(true);
    try {
      await api.criarViagem({
        id_usuario: usuario!.id_usuario,
        id_destino: Number(form.id_destino),
        data_inicio: form.data_inicio,
        data_fim: form.data_fim,
        num_pessoas: Number(form.num_pessoas),
        trechos,
      });
      onCriada();
    } catch (err: any) {
      setErro(err.message);
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div className="bg-white rounded-2xl border border-leaf/30 shadow-2xl p-5">
      <div className="flex items-start justify-between mb-4">
        <div>
          <h3 className="font-display font-semibold text-ink text-lg">Planejar nova viagem</h3>
          <p className="text-xs text-pine/50">Escolha o destino e os detalhes da sua viagem</p>
        </div>
        <button type="button" onClick={onFechar} aria-label="Fechar"
          className="shrink-0 w-8 h-8 rounded-full text-gray-400 hover:text-gray-700 hover:bg-gray-100 flex items-center justify-center text-xl leading-none transition">×</button>
      </div>
      {erro && <ErroBox msg={erro} />}
      <form onSubmit={enviar} className="space-y-4">
        {/* Escolha do destino (cards) */}
        <div>
          <span className="text-sm text-gray-600">Para onde você vai? <span className="text-red-500">*</span></span>
          <div className="mt-2 grid grid-cols-1 min-[400px]:grid-cols-2 sm:grid-cols-3 gap-2">
            {destinos.map((d) => {
              const sel = String(d.id_destino) === form.id_destino;
              return (
                <button type="button" key={d.id_destino}
                  onClick={() => { setForm({ ...form, id_destino: String(d.id_destino) }); setNomeHotel(null); setTokensUsar(0); }}
                  className={`text-left rounded-xl border p-3 transition ${sel ? 'border-forest bg-leaf/[0.08] ring-1 ring-forest' : 'border-ink/[0.08] hover:border-leaf/50 hover:bg-leaf/[0.04]'}`}
                >
                  <div className="text-sm font-semibold text-ink flex items-center gap-1.5">
                    <Icon name={sel ? 'check' : 'leaf'} size={15} className={sel ? 'text-forest' : 'text-leaf'} />
                    <span className="line-clamp-1">{d.nome}</span>
                  </div>
                  <div className="text-xs text-pine/50 line-clamp-1">{d.cidade}/{d.estado}</div>
                  {d.categoria && <div className="text-[11px] text-forest mt-0.5 line-clamp-1">{d.categoria}</div>}
                </button>
              );
            })}
          </div>
          {destinos.length === 0 && <p className="text-xs text-gray-400 mt-2">Carregando destinos…</p>}
        </div>

        {/* Datas e pessoas */}
        <div className="grid sm:grid-cols-3 gap-3">
          <label className="text-sm">
            <span className="text-gray-600">Início</span>
            <input type="date" required value={form.data_inicio} onChange={(e) => setForm({ ...form, data_inicio: e.target.value })}
              className="mt-1 w-full border border-gray-300 rounded-lg px-2 py-2" />
          </label>
          <label className="text-sm">
            <span className="text-gray-600">Fim</span>
            <input type="date" required value={form.data_fim} onChange={(e) => setForm({ ...form, data_fim: e.target.value })}
              className="mt-1 w-full border border-gray-300 rounded-lg px-2 py-2" />
          </label>
          <label className="text-sm">
            <span className="text-gray-600">Pessoas</span>
            <input type="number" min={1} value={form.num_pessoas} onChange={(e) => setForm({ ...form, num_pessoas: Number(e.target.value) })}
              className="mt-1 w-full border border-gray-300 rounded-lg px-2 py-2" />
          </label>
        </div>

        {/* Hospedagem + desconto com EcoTokens */}
        <div>
          <span className="text-sm text-gray-600 flex items-center gap-1.5">
            <Icon name="bed" size={16} className="text-forest" /> Hospedagem <span className="text-pine/40 font-normal">(opcional)</span>
          </span>

          {!destinoSel ? (
            <p className="text-xs text-gray-400 mt-2">Escolha um destino acima para ver os hotéis.</p>
          ) : hoteis.length === 0 ? (
            <p className="text-xs text-gray-400 mt-2">Sem hotéis de exemplo para este destino — reserve direto com as pousadas locais.</p>
          ) : (
            <div className="mt-2 space-y-2">
              {hoteis.map((h) => {
                const sel = h.nome === nomeHotel;
                return (
                  <button
                    type="button"
                    key={h.nome}
                    onClick={() => { setNomeHotel(sel ? null : h.nome); setTokensUsar(0); }}
                    className={`w-full text-left rounded-xl border p-3 transition flex items-center justify-between gap-3 ${sel ? 'border-forest bg-leaf/[0.08] ring-1 ring-forest' : 'border-ink/[0.08] hover:border-leaf/50 hover:bg-leaf/[0.04]'}`}
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-ink flex items-center gap-1.5">
                        <Icon name={sel ? 'check' : 'bed'} size={14} className={sel ? 'text-forest' : 'text-pine/40'} />
                        <span className="truncate">{h.nome}</span>
                      </div>
                      <div className="text-xs text-pine/50 flex flex-wrap gap-x-2 gap-y-0.5 items-center mt-0.5">
                        <span>{h.tipo}</span>
                        {h.eco && <span className="text-forest inline-flex items-center gap-1"><Icon name="leaf" size={11} /> {h.eco}</span>}
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <span className="text-forest font-semibold font-display text-sm">R$ {h.precoDiaria.toLocaleString('pt-BR')}</span>
                      <div className="text-[11px] text-pine/40">/ diária</div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {hotelSel && (
            <div className="mt-3 bg-sand/70 rounded-xl p-4 border border-ink/[0.05] space-y-3">
              {noites === 0 ? (
                <p className="text-xs text-amber-700">Preencha as datas de início e fim para calcular o valor da hospedagem.</p>
              ) : (
                <>
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-ink/70">{hotelSel.nome} · {noites} diária(s)</span>
                    <span className="text-ink/80 tabular-nums">R$ {subtotalHosp.toLocaleString('pt-BR')}</span>
                  </div>

                  <div>
                    <div className="flex items-center justify-between text-sm mb-1">
                      <span className="text-ink/70 flex items-center gap-1.5"><Icon name="coin" size={15} className="text-forest" /> Usar EcoTokens no desconto</span>
                      <span className="text-xs text-pine/50">saldo: {saldoTokens.toLocaleString('pt-BR')}</span>
                    </div>
                    {maxDesconto > 0 ? (
                      <>
                        <input
                          type="range" min={0} max={maxDesconto} value={tokensAplicados}
                          onChange={(e) => setTokensUsar(Number(e.target.value))}
                          className="w-full accent-forest"
                        />
                        <div className="flex items-center justify-between text-xs text-pine/50">
                          <span>{tokensAplicados} EcoToken(s) = R$ {tokensAplicados.toLocaleString('pt-BR')} de desconto</span>
                          <button type="button" onClick={() => setTokensUsar(maxDesconto)} className="text-forest font-medium hover:underline">usar máx.</button>
                        </div>
                        <p className="text-[11px] text-pine/40 mt-1">1 EcoToken = R$ 1 de desconto (até 50% da hospedagem).</p>
                      </>
                    ) : (
                      <p className="text-xs text-pine/50">
                        {saldoTokens === 0
                          ? 'Você ainda não tem EcoTokens — registre práticas sustentáveis para ganhar e usar como desconto.'
                          : 'Sem desconto disponível para este valor.'}
                      </p>
                    )}
                  </div>

                  <div className="border-t border-ink/[0.08] pt-2 flex items-center justify-between">
                    <span className="text-sm font-medium text-ink">Total da hospedagem</span>
                    <div className="text-right">
                      {tokensAplicados > 0 && <span className="text-xs text-pine/40 line-through mr-2">R$ {subtotalHosp.toLocaleString('pt-BR')}</span>}
                      <span className="font-display font-bold text-forest tabular-nums">R$ {totalHosp.toLocaleString('pt-BR')}</span>
                    </div>
                  </div>
                </>
              )}

              {/* Aviso de pagamento */}
              <div className="flex gap-2 bg-leaf/[0.06] border border-leaf/30 rounded-lg p-3">
                <Icon name="coin" size={15} className="text-forest shrink-0 mt-0.5" />
                <p className="text-xs text-ink/70 leading-snug">
                  A reserva e o <strong>pagamento são feitos diretamente com o hotel</strong>, pelos canais
                  oficiais dele. O EcoViagem ajuda a planejar e a aplicar o desconto em EcoTokens — os valores
                  exibidos são exemplos de referência.
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Calculadora de pegada */}
        <div className="bg-sand/70 rounded-xl p-4 border border-ink/[0.05]">
          <div className="flex justify-between items-center mb-2">
            <span className="text-sm font-medium text-ink/80 flex items-center gap-1.5"><Icon name="calc" size={16} className="text-forest" /> Trechos de transporte</span>
            <button type="button" onClick={addTrecho} className="text-forest text-sm font-medium hover:underline">+ adicionar trecho</button>
          </div>
          <AnimatePresence initial={false}>
            {trechos.map((t, i) => (
              <motion.div key={i} layout
                initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, height: 0 }}
                className="grid grid-cols-2 lg:grid-cols-4 gap-2 mb-2">
                <select value={t.id_tipo_transporte} onChange={(e) => setTrecho(i, 'id_tipo_transporte', e.target.value)}
                  className="border border-gray-300 rounded-lg px-2 py-1.5 text-sm bg-white">
                  {tipos.map((tp) => <option key={tp.id_tipo_transporte} value={tp.id_tipo_transporte}>{tp.nome}</option>)}
                </select>
                <input placeholder="Origem (cidade ou endereço)" value={t.origem} onChange={(e) => setTrecho(i, 'origem', e.target.value)}
                  className="border border-gray-300 rounded-lg px-2 py-1.5 text-sm" />
                <input placeholder="Destino (cidade ou endereço)" value={t.destino} onChange={(e) => setTrecho(i, 'destino', e.target.value)}
                  className="border border-gray-300 rounded-lg px-2 py-1.5 text-sm" />
                <div className="flex gap-1">
                  <input type="number" placeholder="km" value={t.km || ''} onChange={(e) => setTrecho(i, 'km', e.target.value)}
                    className="border border-gray-300 rounded-lg px-2 py-1.5 text-sm w-full min-w-0" />
                  <button type="button" onClick={() => calcularKm(i)} disabled={calcKm === i}
                    title="Calcular a distância real por estrada (OpenStreetMap/OSRM)"
                    className="shrink-0 inline-flex items-center gap-1 px-2.5 rounded-lg border border-forest/40 text-forest text-xs hover:bg-leaf/[0.08] disabled:opacity-60">
                    {calcKm === i ? '…' : <><Icon name="compass" size={13} /> km</>}
                  </button>
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
          {trechos.length === 0 && <p className="text-xs text-gray-400">Adicione trechos para estimar a pegada de carbono.</p>}
          {trechos.length > 0 && <p className="text-xs text-pine/50 mb-1">Dica: preencha origem e destino e clique em <strong>km</strong> para calcular a distância real por estrada.</p>}
          {trechos.length > 0 && (
            <motion.p layout className="text-sm mt-2 text-ink/80">
              Estimativa de emissão:{' '}
              <motion.span key={estimativa.toFixed(1)} initial={{ scale: 1.15, color: '#6FAE2F' }} animate={{ scale: 1, color: '#15754E' }}
                className="font-bold font-display inline-block tabular-nums">{estimativa.toFixed(1)} kg CO₂</motion.span>
              <span className="text-xs text-pine/40"> (cálculo oficial feito por trigger no banco)</span>
            </motion.p>
          )}
        </div>

        <div className="flex justify-end gap-2 pt-1">
          <button type="button" onClick={onFechar}
            className="px-5 py-2 rounded-xl text-sm font-medium text-gray-600 hover:bg-gray-100 transition">
            Cancelar
          </button>
          <motion.button disabled={enviando} whileHover={{ scale: enviando ? 1 : 1.03 }} whileTap={{ scale: 0.96 }}
            className="bg-pine hover:bg-pine-600 text-white px-5 py-2 rounded-xl text-sm font-medium disabled:opacity-60 transition shadow-glow">
            {enviando ? 'Salvando...' : 'Registrar viagem'}
          </motion.button>
        </div>
      </form>
    </div>
  );
}

const fmt = (iso: string) => new Date(iso).toLocaleDateString('pt-BR', { timeZone: 'UTC' });

/** Número de diárias entre duas datas (ISO). 0 quando faltam datas ou são inválidas. */
function calcularNoites(ini: string, fim: string): number {
  if (!ini || !fim) return 0;
  const dias = Math.round((new Date(fim).getTime() - new Date(ini).getTime()) / 86400000);
  return dias > 0 ? dias : 0;
}
