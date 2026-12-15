import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { LIMITE_TORNEIOS_CRIADOS, LIMITE_TORNEIOS_PARTICIPANDO } from "../domain/limites";
import { imagemDoModo } from "../domain/modos";
import type { TorneioResumoDTO, TorneiosDTO } from "../types";
import { CriarTorneioButton } from "./criar-torneio-button";
import { ExcluirTorneioButton } from "./excluir-torneio-button";
import { SairTorneioButton } from "./sair-torneio-button";

function statusDoTorneio(torneio: TorneioResumoDTO) {
  if (torneio.finalizado) {
    return { label: "Finalizado", className: "border-success-200 bg-success-100 text-success-700" };
  }
  if (torneio.temConfrontos) {
    return { label: "Em disputa", className: "border-blue-400/50 bg-blue-500/20 text-blue-100" };
  }
  return { label: "Esperando confrontos", className: "border-gray-400/40 bg-gray-500/20 text-gray-100" };
}

function TorneioCard({ torneio, children }: { torneio: TorneioResumoDTO; children: ReactNode }) {
  const status = statusDoTorneio(torneio);
  return (
    <article className="flex flex-col gap-4 rounded-2xl border border-white/20 bg-white/10 p-5 backdrop-blur-md sm:flex-row sm:items-center sm:gap-5">
      <Image
        src={imagemDoModo(torneio.modo)}
        width={40}
        height={40}
        className="mx-auto size-10 sm:mx-0"
        alt={torneio.modo}
      />
      <div className="flex flex-1 flex-col items-center gap-1 text-center sm:items-start sm:text-left">
        <h3 className="text-lg leading-tight font-semibold wrap-break-word">{torneio.nome}</h3>
        <p className="text-sm opacity-80">
          Modo: <span className="font-semibold">{torneio.modo}</span>
        </p>
        <p className="text-xs opacity-60">{torneio.data.toLocaleDateString("pt-BR")}</p>
        <Badge className={cn("mt-1 text-[11px] font-normal", status.className)}>{status.label}</Badge>
      </div>
      <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row sm:items-center sm:justify-end">
        <Button
          asChild
          className="h-auto w-full rounded-lg border border-success-500 bg-success-400 px-4 py-2 text-sm font-semibold text-white hover:bg-success-500 sm:w-auto"
        >
          <Link href={`/torneios/${torneio.id}`}>Acessar</Link>
        </Button>
        {children}
      </div>
    </article>
  );
}

export function TorneiosLista({ torneios, userId }: { torneios: TorneiosDTO; userId: string }) {
  const criadosAtivos = torneios.criados.filter((t) => !t.finalizado).length;
  const participandoAtivos = torneios.participando.filter((t) => !t.finalizado && t.criadorId !== userId).length;

  return (
    <main className="flex flex-col gap-6 p-5 text-white">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="text-xl font-semibold">Torneios</h1>
        <div className="flex flex-wrap gap-2 text-xs sm:justify-end">
          <span className="rounded-full border border-white/20 bg-white/10 px-3 py-1 whitespace-nowrap">
            <strong>
              {criadosAtivos}/{LIMITE_TORNEIOS_CRIADOS}
            </strong>{" "}
            criados em andamento
          </span>
          <span className="rounded-full border border-white/20 bg-white/10 px-3 py-1 whitespace-nowrap">
            <strong>
              {participandoAtivos}/{LIMITE_TORNEIOS_PARTICIPANDO}
            </strong>{" "}
            em disputa
          </span>
        </div>
      </header>

      <section className="flex flex-col gap-4 rounded-2xl border border-white/20 bg-white/10 p-5 backdrop-blur-md sm:flex-row sm:items-center sm:gap-5">
        <div className="flex items-center gap-3">
          <Image src="/black-king.png" width={56} height={56} className="size-14" alt="imagem" />
          <div>
            <h2 className="text-lg font-semibold">Criação de Torneios</h2>
            <p className="text-sm opacity-80">Crie um torneio com suas configurações.</p>
          </div>
        </div>
        <div className="flex-1" />
        <CriarTorneioButton bloqueado={criadosAtivos >= LIMITE_TORNEIOS_CRIADOS} />
      </section>

      <div className="flex flex-col gap-4">
        <h2 className="mb-2 text-lg font-bold">Torneios Criados</h2>
        {torneios.criados.length === 0 ? (
          <p className="text-center opacity-60">Nenhum torneio criado ainda</p>
        ) : (
          torneios.criados.map((torneio) => (
            <TorneioCard key={torneio.id} torneio={torneio}>
              <Button
                asChild
                className="h-auto w-full rounded-lg border border-brand-500 bg-brand-400 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-500 sm:w-auto"
              >
                <Link href={`/torneios/${torneio.id}/editar`}>Editar</Link>
              </Button>
              <ExcluirTorneioButton torneio={torneio} />
            </TorneioCard>
          ))
        )}
      </div>

      <div className="mt-8 flex flex-col gap-4">
        <h2 className="mb-2 text-lg font-bold">Torneios em disputa</h2>
        {torneios.participando.length === 0 ? (
          <p className="text-center opacity-60">Você não está participando de nenhum torneio</p>
        ) : (
          torneios.participando.map((torneio) => (
            <TorneioCard key={torneio.id} torneio={torneio}>
              {torneio.criadorId !== userId && <SairTorneioButton torneio={torneio} />}
            </TorneioCard>
          ))
        )}
      </div>
    </main>
  );
}
