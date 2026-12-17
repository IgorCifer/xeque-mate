import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { requireActor } from "@/lib/session";
import { getExclusaoConta } from "@/features/conta/dal";
import { DeleteAccountForm } from "@/features/conta/components/delete-account-form";
import {
  ExclusaoContaInfo,
  TorneiosEmAndamentoAviso,
} from "@/features/conta/components/exclusao-conta-info";
import { RequestAccountDeletionButton } from "@/features/conta/components/request-account-deletion-button";

export default async function DeleteAccountPage() {
  const actor = await requireActor();
  const { temSenha, torneiosEmAndamento } = await getExclusaoConta(actor);

  return (
    <div className="text-white">
      <header className="px-5 pt-6 pb-3">
        <Link href="/userSettings" className="mb-4 flex items-center text-base">
          <ChevronLeft className="mr-1 size-5" />
          Voltar
        </Link>
      </header>

      <main className="flex-1 space-y-4 px-5 pb-6 md:max-w-xl">
        <div className="mt-1">
          <h1 className="text-2xl font-bold">Apagar Conta</h1>
          <p className="mt-2 text-base font-semibold text-warning">Informações Importantes</p>
        </div>

        <ExclusaoContaInfo />

        <Card className="rounded-2xl border border-white/20 bg-white/5 backdrop-blur-md md:max-w-md">
          <CardContent className="px-4 py-5 text-white">
            {torneiosEmAndamento.length > 0 ? (
              <TorneiosEmAndamentoAviso torneios={torneiosEmAndamento} />
            ) : temSenha ? (
              <DeleteAccountForm />
            ) : (
              <RequestAccountDeletionButton />
            )}
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
