import { z } from "zod";
import { dataNoPassado, parseDataTorneio } from "./domain/data";
import { MODOS } from "./domain/modos";

export const acceptConviteSchema = z.object({
  torneioId: z.uuid("ID do torneio inválido"),
});

export const createTorneioSchema = z.object({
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

export const updateTorneioSchema = createTorneioSchema.extend({
  torneioId: z.uuid("ID do torneio inválido"),
});

export type TorneioInput = z.infer<typeof createTorneioSchema>;

export const deleteTorneioSchema = z.object({
  torneioId: z.uuid("ID do torneio inválido"),
});

export const generateRodadasSchema = z.object({
  torneioId: z.uuid("ID do torneio inválido"),
  rodadas: z.coerce
    .number("Número de rodadas inválido")
    .refine((rodadas) => Number.isFinite(rodadas) && rodadas >= 1, "Número de rodadas inválido"),
});

export const deleteRodadasSchema = z.object({
  torneioId: z.uuid("ID do torneio inválido"),
});

export const updateResultadoSchema = z.object({
  torneioId: z.uuid("ID do torneio inválido"),
  partidaId: z.uuid("Partida não encontrada"),
  resultado: z.enum(["WHITE_WIN", "BLACK_WIN", "DRAW"], "Resultado inválido"),
});

export const removeParticipanteSchema = z.object({
  torneioId: z.uuid("ID do torneio inválido"),
  participanteId: z.uuid("Participante não encontrado"),
});

export const finalizeTorneioSchema = z.object({
  torneioId: z.uuid("ID do torneio inválido"),
});
