import type { FormatoTorneio } from "@/app/generated/prisma2/enums";

export const FORMATOS = ["SUICO", "TODOS_CONTRA_TODOS", "ELIMINATORIA"] as const satisfies readonly FormatoTorneio[];

export type Formato = (typeof FORMATOS)[number];

export const NOMES_DOS_FORMATOS: Record<Formato, string> = {
  SUICO: "Suíço",
  TODOS_CONTRA_TODOS: "Todos contra todos",
  ELIMINATORIA: "Eliminatória",
};
