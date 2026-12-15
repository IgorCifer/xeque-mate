"use client";

import Link from "next/link";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { LIMITE_TORNEIOS_CRIADOS } from "../domain/limites";

const classe =
  "h-auto w-full rounded-lg border border-brand-500 bg-brand-400 px-4 py-3 font-medium text-white hover:bg-brand-500 sm:w-auto";

export function CriarTorneioButton({ bloqueado }: { bloqueado: boolean }) {
  if (bloqueado) {
    return (
      <Button
        className={classe}
        onClick={() =>
          toast.error(
            `Limite de ${LIMITE_TORNEIOS_CRIADOS} torneios em andamento atingido. Finalize ou exclua um para criar outro.`,
          )
        }
      >
        Criar Torneio
      </Button>
    );
  }
  return (
    <Button asChild className={classe}>
      <Link href="/torneios/novo">Criar Torneio</Link>
    </Button>
  );
}
