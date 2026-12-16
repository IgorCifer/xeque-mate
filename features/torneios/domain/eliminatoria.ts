import type { ResultadoPartida } from "@/app/generated/prisma2/enums";
import { embaralhar, type PartidaGerada } from "./pareamento";

export type PartidaDaChave = {
  rodada: number;
  mesa: number | null;
  whiteId: string;
  blackId: string | null;
  resultado: ResultadoPartida | null;
  vencedorDesempateId: string | null;
};

type PartidaDecidida = Pick<PartidaDaChave, "whiteId" | "blackId" | "resultado" | "vencedorDesempateId">;

export function rodadasDaEliminatoria(participantes: number): number {
  return participantes < 2 ? 0 : Math.ceil(Math.log2(participantes));
}

export function vencedorDaPartida(partida: PartidaDecidida): string | null {
  if (!partida.blackId) return partida.whiteId;
  switch (partida.resultado) {
    case "WHITE_WIN":
      return partida.whiteId;
    case "BLACK_WIN":
      return partida.blackId;
    case "DRAW":
      return partida.vencedorDesempateId;
    default:
      return null;
  }
}

export function gerarPrimeiraFase(
  participantes: readonly string[],
  aleatorio: () => number = Math.random,
): PartidaGerada[] {
  if (participantes.length < 2) return [];
  const mesas = 2 ** (rodadasDaEliminatoria(participantes.length) - 1);
  const byes = 2 * mesas - participantes.length;
  const indices = Array.from({ length: mesas }, (_, i) => i);
  const mesasComBye = new Set(
    [...indices.filter((i) => i % 2 === 0), ...indices.filter((i) => i % 2 === 1)].slice(0, byes),
  );

  const ordem = embaralhar(participantes, aleatorio);
  let proximo = 0;
  return indices.map((mesa) => {
    const whiteId = ordem[proximo++];
    const blackId = mesasComBye.has(mesa) ? null : ordem[proximo++];
    return { rodada: 1, whiteId, blackId };
  });
}

export function gerarProximaFase(partidas: readonly PartidaDaChave[]): PartidaGerada[] | null {
  const ultima = partidas.reduce((max, partida) => Math.max(max, partida.rodada), 0);
  const fase = partidas
    .filter((partida) => partida.rodada === ultima)
    .sort((a, b) => (a.mesa ?? 0) - (b.mesa ?? 0));
  if (fase.length < 2) return null;

  const brancas = new Map<string, number>();
  for (const partida of partidas) {
    if (partida.blackId) brancas.set(partida.whiteId, (brancas.get(partida.whiteId) ?? 0) + 1);
  }

  const proxima: PartidaGerada[] = [];
  for (let i = 0; i + 1 < fase.length; i += 2) {
    const a = vencedorDaPartida(fase[i]);
    const b = vencedorDaPartida(fase[i + 1]);
    if (!a || !b) return null;
    const bDeBrancas = (brancas.get(b) ?? 0) < (brancas.get(a) ?? 0);
    proxima.push({
      rodada: ultima + 1,
      whiteId: bDeBrancas ? b : a,
      blackId: bDeBrancas ? a : b,
    });
  }
  return proxima;
}

export function posicoesNaEliminatoria(
  participantes: readonly string[],
  partidas: readonly (PartidaDecidida & { rodada: number })[],
): Map<string, number> {
  const fases = Math.max(
    rodadasDaEliminatoria(participantes.length),
    ...partidas.map((partida) => partida.rodada),
  );
  const eliminadoNa = new Map<string, number>();
  for (const partida of partidas) {
    if (!partida.blackId) continue;
    const vencedor = vencedorDaPartida(partida);
    if (!vencedor) continue;
    eliminadoNa.set(vencedor === partida.whiteId ? partida.blackId : partida.whiteId, partida.rodada);
  }

  return new Map(
    participantes.map((id) => {
      const rodada = eliminadoNa.get(id);
      return [id, rodada === undefined ? 1 : 2 ** (fases - rodada) + 1];
    }),
  );
}
