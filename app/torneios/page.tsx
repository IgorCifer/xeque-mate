import { requireActor } from "@/lib/session";
import { listTorneios } from "@/features/torneios/dal";
import { TorneiosLista } from "@/features/torneios/components/torneios-lista";

export default async function TorneiosPage() {
  const actor = await requireActor();
  const torneios = await listTorneios(actor);
  return <TorneiosLista torneios={torneios} userId={actor.userId} />;
}
