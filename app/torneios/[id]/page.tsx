import { requireActor, type Actor } from "@/lib/session";
import { DomainError } from "@/lib/errors";
import { getTorneio } from "@/features/torneios/dal";
import { TorneioDetalhes } from "@/features/torneios/components/torneio-detalhes";
import { TorneioIndisponivel } from "@/features/torneios/components/torneio-indisponivel";
import type { TorneioDTO } from "@/features/torneios/types";

type TorneioPageProps = {
  params: Promise<{ id: string }>;
};

type TorneioResult = { ok: true; torneio: TorneioDTO } | { ok: false; motivo: string };

async function loadTorneio(actor: Actor, id: string): Promise<TorneioResult> {
  try {
    return { ok: true, torneio: await getTorneio(actor, id) };
  } catch (error) {
    if (error instanceof DomainError) return { ok: false, motivo: error.message };
    throw error;
  }
}

export default async function TorneioPage({ params }: TorneioPageProps) {
  const { id } = await params;
  const actor = await requireActor();
  const result = await loadTorneio(actor, id);

  if (!result.ok) {
    return <TorneioIndisponivel titulo="Não foi possível abrir o torneio" motivo={result.motivo} />;
  }
  return <TorneioDetalhes torneio={result.torneio} userId={actor.userId} />;
}
