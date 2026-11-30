// Hotéis/pousadas REAIS de cada destino, oferecidos apenas como opções de
// exemplo no planejamento da viagem. Os preços são valores de REFERÊNCIA
// (exemplo por diária), não cotações oficiais: a reserva e o pagamento são
// feitos diretamente com o hotel, pelos canais oficiais dele.

export interface HotelExemplo {
  nome: string;
  tipo: string;
  /** Preço de referência por diária (R$), apenas exemplo. */
  precoDiaria: number;
  /** Destaque sustentável, quando houver. */
  eco?: string;
}

/** Normaliza o nome do destino para casar com as chaves (sem acento, minúsculo). */
function chave(nome: string): string {
  return nome
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim();
}

const HOTEIS: Record<string, HotelExemplo[]> = {
  'fernando de noronha': [
    { nome: 'Teju-Açu Eco Pousada', tipo: 'Eco pousada', precoDiaria: 1500, eco: 'Energia solar e reúso de água' },
    { nome: 'Pousada Maravilha', tipo: 'Pousada boutique', precoDiaria: 2300 },
    { nome: 'Pousada Zé Maria', tipo: 'Pousada', precoDiaria: 1800 },
  ],
  'chapada dos veadeiros': [
    { nome: 'Pousada Casa Rosa', tipo: 'Pousada', precoDiaria: 420, eco: 'Arquitetura bioclimática' },
    { nome: 'Pousada Fulô do Cerrado', tipo: 'Pousada', precoDiaria: 380 },
    { nome: 'Villa Ventura', tipo: 'Pousada', precoDiaria: 520 },
  ],
  'chapada diamantina': [
    { nome: 'Hotel Canto das Águas', tipo: 'Hotel', precoDiaria: 560, eco: 'Às margens do rio, manejo ambiental' },
    { nome: 'Vila Serrano', tipo: 'Pousada', precoDiaria: 390 },
    { nome: 'Pousada Villa Lençóis', tipo: 'Pousada', precoDiaria: 470 },
  ],
  'ilha grande': [
    { nome: 'Pousada Naturalia', tipo: 'Eco pousada', precoDiaria: 640, eco: 'Dentro da Mata Atlântica' },
    { nome: 'Sagu Mini Resort', tipo: 'Resort', precoDiaria: 890 },
    { nome: 'Pousada Sankay', tipo: 'Pousada', precoDiaria: 520 },
  ],
  'lencois maranhenses': [
    { nome: 'Pousada Encantes do Nordeste', tipo: 'Pousada', precoDiaria: 480, eco: 'Em Atins, baixo impacto' },
    { nome: 'Rancho do Buna', tipo: 'Pousada', precoDiaria: 430 },
    { nome: 'Pousada Porto Preguiças', tipo: 'Pousada', precoDiaria: 520 },
  ],
  'serra da mantiqueira': [
    { nome: 'Hotel Toriba', tipo: 'Hotel', precoDiaria: 950, eco: 'Reserva de mata nativa' },
    { nome: 'Pousada Vista do Vale', tipo: 'Pousada', precoDiaria: 560 },
    { nome: 'Hotel Frontenac', tipo: 'Hotel', precoDiaria: 780 },
  ],
  'ilha do mel': [
    { nome: 'Pousada Grajagan', tipo: 'Pousada', precoDiaria: 620, eco: 'Energia e resíduos geridos na ilha' },
    { nome: 'Pousada Enseada', tipo: 'Pousada', precoDiaria: 410 },
    { nome: 'Pousada Astrus', tipo: 'Pousada', precoDiaria: 450 },
  ],
  'bonito': [
    { nome: 'Zagaia Eco Resort', tipo: 'Eco resort', precoDiaria: 720, eco: 'Programa de sustentabilidade próprio' },
    { nome: "Pousada Olho D'Água", tipo: 'Pousada', precoDiaria: 480 },
    { nome: 'Hotel Marruá', tipo: 'Hotel', precoDiaria: 540 },
  ],
  'jalapao': [
    { nome: 'Pousada Korubo', tipo: 'Eco pousada', precoDiaria: 680, eco: 'Base de ecoturismo no Jalapão' },
    { nome: 'Pousada Dona Dió', tipo: 'Pousada', precoDiaria: 320 },
    { nome: 'Pousada Jalapão', tipo: 'Pousada', precoDiaria: 360 },
  ],
  'serra do cipo': [
    { nome: 'Cipó Veraneio Hotel', tipo: 'Hotel', precoDiaria: 520, eco: 'Próximo ao Parque Nacional' },
    { nome: 'Pousada Pouso do Elefante', tipo: 'Pousada', precoDiaria: 410 },
    { nome: 'Pousada Vale do Sol', tipo: 'Pousada', precoDiaria: 380 },
  ],
  'alter do chao': [
    { nome: 'Pousada Tupaiulândia', tipo: 'Pousada', precoDiaria: 350, eco: 'Às margens do Tapajós' },
    { nome: 'Mingotes Belo Alter', tipo: 'Pousada', precoDiaria: 400 },
    { nome: 'Pousada do Tapajós', tipo: 'Pousada', precoDiaria: 330 },
  ],
  'praia do rosa': [
    { nome: 'Pousada Vida Sol e Mar', tipo: 'Pousada', precoDiaria: 690, eco: 'Pioneira em turismo sustentável' },
    { nome: 'Pousada Caminho dos Anjos', tipo: 'Pousada', precoDiaria: 520 },
    { nome: 'Pousada Solar Mirador', tipo: 'Pousada', precoDiaria: 760 },
  ],
};

/**
 * Retorna os hotéis de exemplo do destino. Lista vazia quando não há exemplos
 * cadastrados para aquele destino (a UI mostra uma orientação nesse caso).
 */
export function hoteisDoDestino(nomeDestino: string): HotelExemplo[] {
  return HOTEIS[chave(nomeDestino)] ?? [];
}
