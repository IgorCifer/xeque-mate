export const MODOS = ["Classic", "Bullet", "Blitz", "Rapid"] as const;

export type Modo = (typeof MODOS)[number];

const MODOS_ANTIGOS: Record<string, Modo> = {
  Clássico: "Classic",
  Rápido: "Rapid",
};

const IMAGENS: Record<Modo, string> = {
  Classic: "/black-pawn.png",
  Bullet: "/black-knight.png",
  Blitz: "/black-bishop.png",
  Rapid: "/black-rook.png",
};

export function normalizarModo(modo: string): Modo | null {
  if ((MODOS as readonly string[]).includes(modo)) return modo as Modo;
  return MODOS_ANTIGOS[modo] ?? null;
}

export function imagemDoModo(modo: string): string {
  const normalizado = normalizarModo(modo);
  return normalizado ? IMAGENS[normalizado] : "/chess.png";
}
