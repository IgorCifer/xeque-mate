import { z } from "zod";
import { dataNoPassado, parseDataTorneio } from "./domain/data";
import { FORMATOS } from "./domain/formatos";
import { MODOS } from "./domain/modos";

export const acceptConviteSchema = z.object({
  torneioId: z.uuid("ID do torneio inválido"),
});

const torneioSchema = z.object({
  nome: z.string("Informe o nome do torneio").trim().min(1, "Informe o nome do torneio"),
  data: z
    .iso.date("Informe uma data válida")
    .transform(parseDataTorneio)
    .refine((data) => !dataNoPassado(data), "A data não pode estar no passado"),
  modo: z.enum(MODOS, "Escolha um modo"),
  descricao: z
    .string()
    .optional()
    .transform((descricao) => descricao?.trim() || null),
});

export const createTorneioSchema = torneioSchema.extend({
  formato: z.enum(FORMATOS, "Escolha um formato"),
});

export const updateTorneioSchema = torneioSchema.extend({
  torneioId: z.uuid("ID do torneio inválido"),
});

export type TorneioInput = z.infer<typeof torneioSchema>;

export type NovoTorneioInput = z.infer<typeof createTorneioSchema>;

export const deleteTorneioSchema = z.object({
  torneioId: z.uuid("ID do torneio inválido"),
});

export const generateRodadaSchema = z.object({
  torneioId: z.uuid("ID do torneio inválido"),
});

export const deleteRodadasSchema = z.object({
  torneioId: z.uuid("ID do torneio inválido"),
});

export const updateResultadoSchema = z.object({
  torneioId: z.uuid("ID do torneio inválido"),
  partidaId: z.uuid("Partida não encontrada"),
  resultado: z.enum(["WHITE_WIN", "BLACK_WIN", "DRAW"], "Resultado inválido"),
  vencedorDesempateId: z.uuid("Participante não encontrado").nullable().default(null),
});

export const removeParticipanteSchema = z.object({
  torneioId: z.uuid("ID do torneio inválido"),
  participanteId: z.uuid("Participante não encontrado"),
});

export const finalizeTorneioSchema = z.object({
  torneioId: z.uuid("ID do torneio inválido"),
});
