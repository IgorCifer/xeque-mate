import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { requireActor } from "@/lib/session";
import { getConfirmacaoExclusao } from "@/features/conta/dal";
import { exclusaoTokenSchema } from "@/features/conta/schemas";
import { ConfirmAccountDeletionButton } from "@/features/conta/components/confirm-account-deletion-button";
import {
  ExclusaoContaInfo,
  TorneiosEmAndamentoAviso,
} from "@/features/conta/components/exclusao-conta-info";

type ConfirmarExclusaoPageProps = {
  searchParams: Promise<{ token?: string | string[] }>;
};

export default async function ConfirmarExclusaoPage({ searchParams }: ConfirmarExclusaoPageProps) {
  const actor = await requireActor();
  const parsed = exclusaoTokenSchema.safeParse((await searchParams).token);
  const confirmacao = parsed.success
    ? await getConfirmacaoExclusao(actor, parsed.data)
    : { linkValido: false, torneiosEmAndamento: [] };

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
          <h1 className="text-2xl font-bold">Confirmar exclusão da conta</h1>
        </div>

        {!parsed.success || !confirmacao.linkValido ? (
          <div className="space-y-3 text-sm">
            <p className="text-white/80">
              Este link de exclusão é inválido, já foi usado, expirou ou é de outra conta.
            </p>
            <Link href="/userSettings/account-delete" className="underline underline-offset-2">
              Pedir um novo link
            </Link>
          </div>
        ) : (
          <>
            <ExclusaoContaInfo />
            <Card className="rounded-2xl border border-white/20 bg-white/5 backdrop-blur-md md:max-w-md">
              <CardContent className="px-4 py-5 text-white">
                {confirmacao.torneiosEmAndamento.length > 0 ? (
                  <TorneiosEmAndamentoAviso torneios={confirmacao.torneiosEmAndamento} />
                ) : (
                  <ConfirmAccountDeletionButton token={parsed.data} />
                )}
              </CardContent>
            </Card>
          </>
        )}
      </main>
    </div>
  );
}
