import { requireActor } from "@/lib/session";
import { formatDataInput } from "@/features/torneios/domain/data";
import { TorneioForm } from "@/features/torneios/components/torneio-form";

export default async function NovoTorneioPage() {
  await requireActor();
  return (
    <main className="flex flex-col items-center px-4 py-6 text-white">
      <TorneioForm minData={formatDataInput(new Date())} />
    </main>
  );
}
