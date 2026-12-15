import { z } from "zod";
import { dataNoPassado, parseDataTorneio } from "./domain/data";
import { MODOS } from "./domain/modos";

export const acceptConviteSchema = z.object({
  torneioId: z.uuid("ID do torneio inválido"),
});

export const updateTorneioSchema = z.object({
  torneioId: z.uuid("ID do torneio inválido"),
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

export type UpdateTorneioInput = Omit<z.infer<typeof updateTorneioSchema>, "torneioId">;
