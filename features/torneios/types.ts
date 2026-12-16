import type { ActionResult } from "@/lib/actions";
import type { ResultadoPartida } from "@/app/generated/prisma2/enums";
import type { UnlockedAchievement } from "@/features/conquistas/types";
import type { Formato } from "./domain/formatos";
import type { Modo } from "./domain/modos";

export type ConviteDTO = {
  id: string;
  nome: string;
  data: Date;
};

export type ConquistasState = (ActionResult & { achievements?: UnlockedAchievement[] }) | null;

export type AcceptConviteState = ConquistasState;

export type ParticipanteDTO = {
  id: string;
  userId: string;
  nome: string;
  image: string | null;
};

export type PartidaDTO = {
  id: string;
  resultado: ResultadoPartida | null;
  vencedorDesempateId: string | null;
  white: ParticipanteDTO;
  black: ParticipanteDTO | null;
};

export type RodadaDTO = {
  rodada: number;
  partidas: PartidaDTO[];
};

export type ClassificacaoDTO = ParticipanteDTO & {
  posicao: number;
  pontos: number;
  partidas: number;
  vitorias: number;
  derrotas: number;
  empates: number;
  buchholz: number;
  sonnebornBerger: number;
};

export type TorneioDTO = {
  id: string;
  nome: string;
  data: Date;
  modo: string;
  formato: Formato;
  descricao: string | null;
  finalizado: boolean;
  criadorId: string;
  participantes: ParticipanteDTO[];
  rodadas: RodadaDTO[];
  classificacao: ClassificacaoDTO[];
};

export type TorneioEdicaoDTO = {
  id: string;
  nome: string;
  data: string;
  modo: Modo | "";
  descricao: string;
};

export type TorneioResumoDTO = {
  id: string;
  nome: string;
  data: Date;
  modo: string;
  finalizado: boolean;
  criadorId: string;
  temConfrontos: boolean;
};

export type ParticipacaoDTO = TorneioResumoDTO & {
  participanteId: string;
};

export type TorneiosDTO = {
  criados: TorneioResumoDTO[];
  participando: ParticipacaoDTO[];
};
