// Variantes de animação reutilizáveis (Framer Motion) e hook de contagem animada.
import { createElement, Fragment, useEffect, useState, type ComponentProps } from 'react';
import { animate, AnimatePresence as FramerPresence, type Variants } from 'framer-motion';

/**
 * No celular, o que mais pesa NÃO é o blur (já desligado no mobile), e sim o
 * excesso de animação: cada tela monta dezenas de cards com entrada em cascata
 * + contadores animados (re-render a cada frame) + animação dos gráficos. Numa
 * CPU/GPU de celular isso engasga.
 *
 * Detectamos "aparelho mais simples" por largura de tela (<=768px) ou pela
 * preferência do sistema por menos movimento. Nesse caso, entregamos variantes
 * INSTANTÂNEAS: o conteúdo aparece de imediato, sem loop de animação por frame.
 * No desktop (onde o teste mostrou 60fps tranquilo) nada muda.
 */
export const animacoesReduzidas =
  typeof window !== 'undefined' &&
  typeof window.matchMedia === 'function' &&
  (window.matchMedia('(max-width: 768px)').matches ||
    window.matchMedia('(prefers-reduced-motion: reduce)').matches);

/**
 * Substitui o AnimatePresence do Framer Motion em todo o app.
 *
 * O AnimatePresence só remove um elemento da tela DEPOIS que a animação de
 * saída termina. No Safari do iPhone essa animação às vezes nunca "termina":
 * o fundo escuro do menu lateral (ou de um modal) ficava invisível mas ainda
 * cobrindo a tela inteira, e nenhum toque funcionava até recarregar a página.
 *
 * No celular, então, não esperamos a saída: o que fecha some na hora (a
 * animação de ENTRADA continua). No desktop, comportamento original.
 */
export function AnimatePresence(props: ComponentProps<typeof FramerPresence>) {
  if (animacoesReduzidas) return createElement(Fragment, null, props.children);
  return createElement(FramerPresence, props);
}

/** Entrada suave de baixo para cima (desktop); instantânea no mobile. */
export const fadeUp: Variants = animacoesReduzidas
  ? { hidden: { opacity: 1 }, show: { opacity: 1, transition: { duration: 0 } } }
  : {
      hidden: { opacity: 0, y: 10 },
      show: { opacity: 1, y: 0, transition: { duration: 0.28, ease: [0.22, 1, 0.36, 1] } },
    };

/** Container que revela os filhos em cascata (desktop); sem cascata no mobile. */
export const stagger: Variants = animacoesReduzidas
  ? { hidden: {}, show: { transition: { staggerChildren: 0, delayChildren: 0 } } }
  : { hidden: {}, show: { transition: { staggerChildren: 0.035, delayChildren: 0.02 } } };

/**
 * Transição de página leve (desktop): cascata curta e saída rápida. No mobile,
 * a troca de tela é instantânea — sem cascata nem deslocamento — para a
 * navegação não engasgar em celulares mais simples.
 */
export const pageTransition: Variants = animacoesReduzidas
  ? {
      hidden: { opacity: 1 },
      show: { opacity: 1, transition: { duration: 0, staggerChildren: 0, delayChildren: 0 } },
      exit: { opacity: 1, transition: { duration: 0 } },
    }
  : {
      hidden: { opacity: 0, y: 8 },
      show: {
        opacity: 1,
        y: 0,
        transition: { duration: 0.26, ease: 'easeOut', staggerChildren: 0.035, delayChildren: 0.02 },
      },
      exit: { opacity: 0, transition: { duration: 0.12 } },
    };

/** Pop de hover/tap para cards e botões (sem efeito no toque do celular). */
export const hoverPop = {
  whileHover: { y: -4, transition: { type: 'spring' as const, stiffness: 300, damping: 20 } },
  whileTap: { scale: 0.98 },
};

/**
 * true em telas de celular (< 640px). Acompanha a rotação do aparelho.
 * Útil para ajustar gráficos (recharts), que não leem classes do Tailwind.
 */
export function useTelaEstreita(max = 639) {
  const consulta = `(max-width: ${max}px)`;
  const ler = () => typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia(consulta).matches;
  const [estreita, setEstreita] = useState(ler);
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia(consulta);
    const onChange = () => setEstreita(mq.matches);
    onChange();
    // Safari < 14 só tem addListener.
    if (mq.addEventListener) mq.addEventListener('change', onChange);
    else mq.addListener(onChange);
    return () => {
      if (mq.removeEventListener) mq.removeEventListener('change', onChange);
      else mq.removeListener(onChange);
    };
  }, [consulta]);
  return estreita;
}

/**
 * Anima um número de 0 até `target` (desktop). No mobile mostra o valor final
 * direto, evitando o re-render a cada frame (que, com vários contadores na
 * mesma tela, é um dos maiores custos de travamento no celular).
 */
export function useCountUp(target: number, opts?: { duration?: number; decimals?: number }) {
  const { duration = 1.1, decimals = 0 } = opts || {};
  const [valor, setValor] = useState(animacoesReduzidas ? target : 0);

  useEffect(() => {
    if (animacoesReduzidas) {
      setValor(target);
      return;
    }
    const controls = animate(0, target, {
      duration,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (v) => setValor(v),
    });
    return () => controls.stop();
  }, [target, duration]);

  return valor.toLocaleString('pt-BR', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}
