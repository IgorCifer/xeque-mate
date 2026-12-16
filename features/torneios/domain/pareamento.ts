export type PartidaExistente = {
  rodada: number;
  whiteId: string;
  blackId: string | null;
};

export type PartidaGerada = {
  rodada: number;
  whiteId: string;
  blackId: string | null;
};

export function embaralhar<T>(itens: readonly T[], aleatorio: () => number = Math.random): T[] {
  const copia = [...itens];
  for (let i = copia.length - 1; i > 0; i -= 1) {
    const j = Math.floor(aleatorio() * (i + 1));
    [copia[i], copia[j]] = [copia[j], copia[i]];
  }
  return copia;
}

function chave(a: string, b: string) {
  return a < b ? `${a}|${b}` : `${b}|${a}`;
}

function parear(lista: readonly string[], jaJogaram: Set<string>): [string, string][] | null {
  if (lista.length === 0) return [];
  const [primeiro, ...resto] = lista;
  for (let i = 0; i < resto.length; i += 1) {
    const adversario = resto[i];
    if (jaJogaram.has(chave(primeiro, adversario))) continue;
    const demais = parear([...resto.slice(0, i), ...resto.slice(i + 1)], jaJogaram);
    if (demais) return [[primeiro, adversario], ...demais];
  }
  return null;
}

export function parearProximaRodada(
  classificacao: readonly string[],
  partidas: readonly PartidaExistente[],
  aleatorio: () => number = Math.random,
): PartidaGerada[] | null {
  const rodada = partidas.reduce((max, partida) => Math.max(max, partida.rodada), 0) + 1;
  const ordem = rodada === 1 ? embaralhar(classificacao, aleatorio) : [...classificacao];

  const jaJogaram = new Set<string>();
  const tiveramBye = new Set<string>();
  const brancas = new Map<string, number>();
  for (const partida of partidas) {
    if (!partida.blackId) {
      tiveramBye.add(partida.whiteId);
      continue;
    }
    jaJogaram.add(chave(partida.whiteId, partida.blackId));
    brancas.set(partida.whiteId, (brancas.get(partida.whiteId) ?? 0) + 1);
  }

  const comCores = (pares: [string, string][]): PartidaGerada[] =>
    pares.map(([melhor, pior]) => {
      const pretasPrimeiro = (brancas.get(melhor) ?? 0) > (brancas.get(pior) ?? 0);
      return pretasPrimeiro
        ? { rodada, whiteId: pior, blackId: melhor }
        : { rodada, whiteId: melhor, blackId: pior };
    });

  if (ordem.length < 2) return null;

  if (ordem.length % 2 === 0) {
    const pares = parear(ordem, jaJogaram);
    return pares ? comCores(pares) : null;
  }

  for (const candidato of [...ordem].reverse()) {
    if (tiveramBye.has(candidato)) continue;
    const pares = parear(
      ordem.filter((id) => id !== candidato),
      jaJogaram,
    );
    if (pares) return [...comCores(pares), { rodada, whiteId: candidato, blackId: null }];
  }
  return null;
}

export function gerarTodosContraTodos(
  participantes: readonly string[],
  aleatorio: () => number = Math.random,
): PartidaGerada[] {
  if (participantes.length < 2) return [];
  const jogadores = embaralhar(participantes, aleatorio);
  const impar = jogadores.length % 2 === 1;
  const n = impar ? jogadores.length + 1 : jogadores.length;
  const jogador = (numero: number) => jogadores[numero - 1];

  const partidas: PartidaGerada[] = [];
  for (let i = 1; i < n; i += 1) {
    for (let j = i + 1; j < n; j += 1) {
      const [brancas, pretas] = (i + j) % 2 === 1 ? [i, j] : [j, i];
      partidas.push({ rodada: ((i + j - 2) % (n - 1)) + 1, whiteId: jogador(brancas), blackId: jogador(pretas) });
    }
    const rodada = ((2 * i - 2) % (n - 1)) + 1;
    if (impar) {
      partidas.push({ rodada, whiteId: jogador(i), blackId: null });
    } else {
      const [brancas, pretas] = i <= n / 2 ? [i, n] : [n, i];
      partidas.push({ rodada, whiteId: jogador(brancas), blackId: jogador(pretas) });
    }
  }

  return partidas.sort(
    (a, b) => a.rodada - b.rodada || Number(a.blackId === null) - Number(b.blackId === null),
  );
}
