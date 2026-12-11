/**
 * dbErrors.ts — traduz erros comuns do Supabase/Postgres/rede em mensagens
 * claras em português. Ajuda o usuário (e o diagnóstico) a entender o que
 * aconteceu — especialmente em celular, onde a mensagem crua é confusa.
 */
export function friendlyDbError(error: unknown): string {
  const err = error as any;
  const msg = (err?.message || String(err) || '').toString();
  const code = err?.code as string | undefined;

  // Bloqueios de Coordenador (gatilhos do banco) — mensagem já é clara.
  if (/Coordenadores não podem/i.test(msg)) {
    return msg;
  }

  // Rede (Safari/iOS usa "Load failed"; Chrome "Failed to fetch")
  if (/failed to fetch|load failed|networkerror|network request failed/i.test(msg)) {
    return 'Falha de conexão. Verifique sua internet e tente novamente.';
  }

  // Ofícios: número repetido no ano / ano diferente da data
  if (/oficios_ano_numero_key/i.test(msg)) {
    return 'Já existe um ofício com este número neste ano. Use o próximo número livre.';
  }
  if (/oficio_arquivos_versao_key/i.test(msg)) {
    return 'O arquivo foi atualizado por outra pessoa ao mesmo tempo. Recarregue e tente de novo.';
  }

  // Associações: CNPJ repetido
  if (/associacoes_cnpj_key/i.test(msg)) {
    return 'Já existe uma associação cadastrada com este CNPJ.';
  }

  // Frota: placa / RENAVAM repetidos; operador com dois cadastros de condutor
  if (/machinery_placa_unica/i.test(msg)) {
    return 'Já existe um veículo com esta placa.';
  }
  if (/machinery_renavam_unico/i.test(msg)) {
    return 'Já existe um veículo com este RENAVAM.';
  }
  if (/condutores_operator_unico/i.test(msg)) {
    return 'Este operador já tem um cadastro de condutor.';
  }

  // Frota/Trânsito: exclusão bloqueada para preservar o histórico
  if (/update or delete on table "machinery" violates foreign key/i.test(msg)) {
    return 'Este item tem histórico (abastecimentos, manutenções, documentos, viagens ou multas) e não pode ser excluído. Para tirá-lo de uso, inative-o.';
  }
  if (/update or delete on table "condutores" violates foreign key/i.test(msg)) {
    return 'Este condutor tem histórico (termos, viagens ou multas) e não pode ser excluído. Para tirá-lo de uso, inative-o.';
  }
  if (/update or delete on table "termos_responsabilidade" violates foreign key/i.test(msg)) {
    return 'Este termo tem viagens ou multas vinculadas e não pode ser excluído.';
  }
  if (/update or delete on table "viagens" violates foreign key/i.test(msg)) {
    return 'Esta viagem tem multas vinculadas e não pode ser excluída.';
  }

  // CPF/CNPJ duplicado
  if (code === '23505' || /duplicate key|producers_cpf_key/i.test(msg)) {
    return 'Já existe um cadastro com este CPF/CNPJ. Use a busca para localizá-lo.';
  }

  // Remoção bloqueada por vínculo (ex.: propriedade com atendimentos)
  if (/update or delete on table .* violates foreign key constraint/i.test(msg)) {
    return 'Não é possível remover: há registros vinculados (ex.: atendimentos). Altere-os antes de remover.';
  }

  // Permissão / RLS / sessão expirada
  if (
    code === '42501' ||
    /row-level security|violates row-level security|permission denied/i.test(msg)
  ) {
    return 'Sem permissão para esta ação, ou sua sessão expirou. Saia e entre novamente.';
  }

  // Autenticação / token
  if (/jwt|not authenticated|invalid token|401|refresh token/i.test(msg)) {
    return 'Sessão expirada. Saia e entre novamente para continuar.';
  }

  // UUID inválido (campo relacional vazio enviado como '')
  if (/invalid input syntax for type uuid/i.test(msg)) {
    return 'Há um campo de seleção inválido. Recarregue a página e tente novamente.';
  }

  return msg || 'Ocorreu um erro inesperado.';
}
