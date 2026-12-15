import { requireActor, type Actor } from "@/lib/session";
import { DomainError } from "@/lib/errors";
import { getTorneioParaEdicao } from "@/features/torneios/dal";
import { formatDataInput } from "@/features/torneios/domain/data";
import { EditarTorneioForm } from "@/features/torneios/components/editar-torneio-form";
import { TorneioIndisponivel } from "@/features/torneios/components/torneio-indisponivel";
import type { TorneioEdicaoDTO } from "@/features/torneios/types";

type EditarTorneioPageProps = {
  params: Promise<{ id: string }>;
};

type EdicaoResult = { ok: true; torneio: TorneioEdicaoDTO } | { ok: false; motivo: string };

async function loadTorneio(actor: Actor, id: string): Promise<EdicaoResult> {
  try {
    return { ok: true, torneio: await getTorneioParaEdicao(actor, id) };
  } catch (error) {
    if (error instanceof DomainError) return { ok: false, motivo: error.message };
    throw error;
  }
}

export default async function EditarTorneioPage({ params }: EditarTorneioPageProps) {
  const { id } = await params;
  const actor = await requireActor();
  const result = await loadTorneio(actor, id);

  if (!result.ok) {
    return <TorneioIndisponivel titulo="Não foi possível editar o torneio" motivo={result.motivo} />;
  }
  return (
    <main className="flex flex-col items-center px-4 py-6 text-white">
      <EditarTorneioForm torneio={result.torneio} minData={formatDataInput(new Date())} />
    </main>
  );
}
