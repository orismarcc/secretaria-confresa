// Dados técnicos do cadastro de veículos e máquinas (todos opcionais).

export interface DadosTecnicos {
  placa: string;
  renavam: string;
  marca: string;
  modelo: string;
  ano_fabricacao: string;
  ano_modelo: string;
  numero_serie: string;
  capacidade_tanque: string;
  hodometro_atual: string;
  horimetro_atual: string;
}

export const TECNICO_VAZIO: DadosTecnicos = {
  placa: '', renavam: '', marca: '', modelo: '', ano_fabricacao: '', ano_modelo: '',
  numero_serie: '', capacidade_tanque: '', hodometro_atual: '', horimetro_atual: '',
};

type Valor = string | number | null | undefined;

const txt = (v: Valor) => (v == null ? '' : String(v));

/** Preenche o formulário a partir do registro salvo. */
export function tecnicoDoItem(item: Partial<Record<keyof DadosTecnicos, Valor>>): DadosTecnicos {
  return {
    placa: txt(item.placa),
    renavam: txt(item.renavam),
    marca: txt(item.marca),
    modelo: txt(item.modelo),
    ano_fabricacao: txt(item.ano_fabricacao),
    ano_modelo: txt(item.ano_modelo),
    numero_serie: txt(item.numero_serie),
    capacidade_tanque: txt(item.capacidade_tanque).replace('.', ','),
    hodometro_atual: txt(item.hodometro_atual).replace('.', ','),
    horimetro_atual: txt(item.horimetro_atual).replace('.', ','),
  };
}

/** "1.234,5" / "1234,5" / "1234.5" → número; vazio ou inválido → null. */
export function numeroOuNulo(v: string): number | null {
  const t = String(v ?? '').trim();
  if (t === '') return null;
  // "15.000" sem vírgula: ponto como separador de milhar (hodômetro digitado à brasileira)
  const soMilhar = /^\d{1,3}(\.\d{3})+$/.test(t);
  const n = Number(t.includes(',') || soMilhar ? t.replace(/\./g, '').replace(',', '.') : t);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

function inteiroOuNulo(v: string): number | null {
  const n = numeroOuNulo(v);
  return n == null ? null : Math.trunc(n);
}

const textoOuNulo = (v: string) => (v.trim() === '' ? null : v.trim());

/** Valores prontos para gravar no banco. */
export function tecnicoParaGravar(d: DadosTecnicos) {
  return {
    placa: d.placa.trim() === '' ? null : d.placa.trim().toUpperCase(),
    renavam: textoOuNulo(d.renavam.replace(/\D/g, '')),
    marca: textoOuNulo(d.marca),
    modelo: textoOuNulo(d.modelo),
    ano_fabricacao: inteiroOuNulo(d.ano_fabricacao),
    ano_modelo: inteiroOuNulo(d.ano_modelo),
    numero_serie: textoOuNulo(d.numero_serie),
    capacidade_tanque: numeroOuNulo(d.capacidade_tanque) || null,
    hodometro_atual: numeroOuNulo(d.hodometro_atual),
    horimetro_atual: numeroOuNulo(d.horimetro_atual),
  };
}

/** Mensagem de erro de validação, ou null se estiver tudo certo. */
export function validarTecnico(d: DadosTecnicos): string | null {
  const anoAtual = new Date().getFullYear();
  const fab = inteiroOuNulo(d.ano_fabricacao);
  const mod = inteiroOuNulo(d.ano_modelo);
  if (d.ano_fabricacao.trim() && (fab == null || fab < 1950 || fab > anoAtual + 1)) return 'Ano de fabricação inválido.';
  if (d.ano_modelo.trim() && (mod == null || mod < 1950 || mod > anoAtual + 2)) return 'Ano do modelo inválido.';
  if (fab != null && mod != null && mod < fab) return 'O ano do modelo não pode ser anterior ao de fabricação.';
  for (const [campo, rotulo] of [['capacidade_tanque', 'Capacidade do tanque'], ['hodometro_atual', 'Hodômetro'], ['horimetro_atual', 'Horímetro']] as const) {
    if (d[campo].trim() && numeroOuNulo(d[campo]) == null) return `${rotulo}: informe um número válido.`;
  }
  return null;
}
