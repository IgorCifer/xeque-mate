export type TorneioEmAndamentoDTO = {
  id: string;
  nome: string;
};

export type ExclusaoContaDTO = {
  temSenha: boolean;
  torneiosEmAndamento: TorneioEmAndamentoDTO[];
};

export type ConfirmacaoExclusaoDTO = {
  linkValido: boolean;
  torneiosEmAndamento: TorneioEmAndamentoDTO[];
};
