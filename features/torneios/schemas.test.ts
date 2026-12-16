import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  acceptConviteSchema,
  createTorneioSchema,
  generateRodadaSchema,
  removeParticipanteSchema,
  updateResultadoSchema,
  updateTorneioSchema,
} from "./schemas";

const torneioId = "5b0f8c9e-2f7e-4c55-9a4f-1b2c3d4e5f60";

describe("acceptConviteSchema", () => {
  it("aceita o id de um torneio", () => {
    expect(acceptConviteSchema.parse({ torneioId })).toEqual({ torneioId });
  });

  it.each([
    ["que não é UUID", "nao-e-uuid"],
    ["vazio", ""],
    ["ausente", undefined],
  ])("recusa id %s", (_caso, torneioId) => {
    const result = acceptConviteSchema.safeParse({ torneioId });
    expect(result.success).toBe(false);
    if (result.success) return;
    expect(result.error.issues[0].message).toBe("ID do torneio inválido");
  });
});

describe("updateTorneioSchema", () => {
  const valido = { torneioId, nome: "Torneio de teste", data: "2026-06-20", modo: "Blitz", descricao: "" };

  function erros(entrada: Record<string, unknown>) {
    const result = updateTorneioSchema.safeParse(entrada);
    expect(result.success).toBe(false);
    if (result.success) return {};
    return Object.fromEntries(result.error.issues.map((issue) => [issue.path[0], issue.message]));
  }

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 5, 15, 14, 0));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("lê a data no fuso do servidor e tira os espaços do nome", () => {
    expect(updateTorneioSchema.parse({ ...valido, nome: "  Torneio de teste  " })).toEqual({
      torneioId,
      nome: "Torneio de teste",
      data: new Date(2026, 5, 20),
      modo: "Blitz",
      descricao: null,
    });
  });

  it("guarda a descrição sem os espaços das pontas", () => {
    expect(updateTorneioSchema.parse({ ...valido, descricao: "  Rodadas às 19h  " }).descricao).toBe(
      "Rodadas às 19h",
    );
  });

  it("aceita a data de hoje", () => {
    expect(updateTorneioSchema.safeParse({ ...valido, data: "2026-06-15" }).success).toBe(true);
  });

  it("recusa nome vazio", () => {
    expect(erros({ ...valido, nome: "   " })).toEqual({ nome: "Informe o nome do torneio" });
  });

  it("recusa data no passado ou inválida", () => {
    expect(erros({ ...valido, data: "2026-06-14" })).toEqual({ data: "A data não pode estar no passado" });
    expect(erros({ ...valido, data: "20/06/2026" })).toEqual({ data: "Informe uma data válida" });
  });

  it("recusa modo fora da lista", () => {
    expect(erros({ ...valido, modo: "Clássico" })).toEqual({ modo: "Escolha um modo" });
  });

  it("recusa id que não é UUID", () => {
    expect(erros({ ...valido, torneioId: "nao-e-uuid" })).toEqual({ torneioId: "ID do torneio inválido" });
  });
});

describe("createTorneioSchema", () => {
  const valido = { nome: "Torneio de teste", data: "2099-06-20", modo: "Blitz", descricao: "" };

  it.each(["SUICO", "TODOS_CONTRA_TODOS", "ELIMINATORIA"])("aceita o formato %s", (formato) => {
    expect(createTorneioSchema.parse({ ...valido, formato }).formato).toBe(formato);
  });

  it.each([undefined, "", "MATA_MATA"])("recusa o formato %s", (formato) => {
    const result = createTorneioSchema.safeParse({ ...valido, formato });
    expect(result.success).toBe(false);
    if (result.success) return;
    expect(result.error.issues.map((issue) => [issue.path[0], issue.message])).toEqual([
      ["formato", "Escolha um formato"],
    ]);
  });

  it("o formato não muda na edição", () => {
    expect(updateTorneioSchema.parse({ ...valido, torneioId, formato: "TODOS_CONTRA_TODOS" })).not.toHaveProperty(
      "formato",
    );
  });
});

describe("generateRodadaSchema", () => {
  it("recusa id de torneio que não é UUID", () => {
    const result = generateRodadaSchema.safeParse({ torneioId: "x" });
    expect(result.success).toBe(false);
    if (result.success) return;
    expect(result.error.issues[0].message).toBe("ID do torneio inválido");
  });
});

describe("updateResultadoSchema", () => {
  const partidaId = "6c1f9d0a-3e8f-4d66-8b5e-2c3d4e5f6071";

  it.each(["WHITE_WIN", "BLACK_WIN", "DRAW"])("aceita %s", (resultado) => {
    expect(updateResultadoSchema.safeParse({ torneioId, partidaId, resultado }).success).toBe(true);
  });

  it("recusa resultado fora da lista", () => {
    const result = updateResultadoSchema.safeParse({ torneioId, partidaId, resultado: "" });
    expect(result.success).toBe(false);
    if (result.success) return;
    expect(result.error.issues[0].message).toBe("Resultado inválido");
  });
});

describe("updateResultadoSchema com desempate", () => {
  const partidaId = "6c1f9d0a-3e8f-4d66-8b5e-2c3d4e5f6071";
  const participanteId = "7d2fae1b-4f90-4e77-9c6f-3d4e5f607182";

  it("o desempate é opcional e vira null quando falta", () => {
    expect(updateResultadoSchema.parse({ torneioId, partidaId, resultado: "DRAW" }).vencedorDesempateId).toBeNull();
    expect(
      updateResultadoSchema.parse({ torneioId, partidaId, resultado: "DRAW", vencedorDesempateId: participanteId })
        .vencedorDesempateId,
    ).toBe(participanteId);
  });

  it("recusa desempate que não é UUID", () => {
    const result = updateResultadoSchema.safeParse({ torneioId, partidaId, resultado: "DRAW", vencedorDesempateId: "x" });
    expect(result.success).toBe(false);
  });
});

describe("removeParticipanteSchema", () => {
  it("recusa id de participante que não é UUID", () => {
    const result = removeParticipanteSchema.safeParse({ torneioId, participanteId: "x" });
    expect(result.success).toBe(false);
    if (result.success) return;
    expect(result.error.issues[0].message).toBe("Participante não encontrado");
  });
});
