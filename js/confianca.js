// Regras de validade e confiabilidade. Funções puras, sem DOM nem rede.
// Os prazos são espelhados em supabase/migrations/0001_inicial.sql (prazo_minutos).

const MIN = 60_000;

/** Validade de cada informação, em minutos. Vaga na rua some muito mais rápido que pátio. */
export function prazoMinutos(tipoVaga, situacao) {
  const naVia = tipoVaga === 'rua' || tipoVaga === 'zona_azul';
  if (situacao === 'ocupada') return 60;
  if (situacao === 'saindo') return 10;
  return naVia ? 15 : 60;
}

/** Reputação de 0 a 1. Começa em 0,5 e precisa de vários acertos para subir. */
export const reputacao = (acertos, erros) => (acertos + 2) / (acertos + erros + 4);

/** Peso do voto de quem confirma ou contesta (1 para um usuário novo). */
export const pesoVoto = (rep) => 0.5 + rep;

/** Probabilidade de a informação ser verdadeira, sem considerar a idade. */
export function credibilidade({ autor_rep, peso_confirma, peso_contesta }) {
  const r = Math.min(0.98, Math.max(0.02, autor_rep));
  const x = Math.log(r / (1 - r)) + 1.1 * (peso_confirma - peso_contesta);
  return 1 / (1 + Math.exp(-x));
}

/** 1 quando recém-publicada ou reconfirmada; cai devagar e depois rápido até 0 no vencimento. */
export function frescor(info, agora) {
  const inicio = Math.max(Date.parse(info.renovado_em), Date.parse(info.disponivel_em));
  const fim = Date.parse(info.expira_em);
  if (agora >= fim) return 0;
  if (agora <= inicio) return 1;
  return 1 - ((agora - inicio) / (fim - inicio)) ** 2;
}

export const LIMIAR_VERDE = 0.6;
export const LIMIAR_DESCARTE = 0.2;
export const ALERTAS_PARA_OCULTAR = 3;

/**
 * Estado exibido no mapa.
 * @returns {{cor:'verde'|'amarelo'|'vermelho'|'cinza', rotulo:string, confianca:number}}
 */
export function avaliar(vaga, agora = Date.now()) {
  if (vaga.alertas >= ALERTAS_PARA_OCULTAR) {
    return { cor: 'cinza', rotulo: 'Local denunciado pela comunidade', confianca: 0 };
  }
  const info = vaga.info;
  if (!info) return { cor: 'cinza', rotulo: 'Sem informação recente', confianca: 0 };
  if (agora >= Date.parse(info.expira_em)) return { cor: 'cinza', rotulo: 'Informação expirada', confianca: 0 };

  const cred = credibilidade(info);
  const confianca = cred * frescor(info, agora);
  if (cred < LIMIAR_DESCARTE) return { cor: 'cinza', rotulo: 'Informação contestada', confianca };

  if (info.situacao === 'ocupada') {
    return cred < 0.4
      ? { cor: 'amarelo', rotulo: 'Talvez ocupada, precisa de confirmação', confianca }
      : { cor: 'vermelho', rotulo: 'Informada como ocupada', confianca };
  }
  const falta = Date.parse(info.disponivel_em) - agora;
  if (falta > 0) {
    return { cor: 'amarelo', rotulo: `Deve vagar em ${Math.ceil(falta / MIN)} min`, confianca };
  }
  if (confianca >= LIMIAR_VERDE && !vaga.alertas) {
    return { cor: 'verde', rotulo: 'Livre, informação recente', confianca };
  }
  return { cor: 'amarelo', rotulo: 'Talvez livre, precisa de confirmação', confianca };
}

export function tempoRelativo(iso, agora = Date.now()) {
  const m = Math.floor((agora - Date.parse(iso)) / MIN);
  if (m < 1) return 'agora mesmo';
  if (m < 60) return `há ${m} min`;
  const h = Math.floor(m / 60);
  if (h < 24) return `há ${h} h`;
  const d = Math.floor(h / 24);
  return d === 1 ? 'há 1 dia' : `há ${d} dias`;
}
