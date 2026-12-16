import Image from "next/image";
import Link from "next/link";
import { ChevronLeft, Crown } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { formatDataExtenso } from "../domain/data";
import { NOMES_DOS_FORMATOS } from "../domain/formatos";
import { estadoDaGeracao, nomeDaRodada, totalDeFases } from "../domain/rodadas";
import { imagemDoModo } from "../domain/modos";
import type { PartidaDTO, ParticipanteDTO, TorneioDTO } from "../types";
import { ClassificacaoTable } from "./classificacao-table";
import { CompartilharConviteDialog } from "./compartilhar-convite-dialog";
import { ExcluirConfrontosButton } from "./excluir-confrontos-button";
import { FinalizarTorneioButton } from "./finalizar-torneio-button";
import { GerarRodadaButton } from "./gerar-rodada-button";
import { Jogador } from "./jogador";
import { RemoverParticipanteButton } from "./remover-participante-button";
import { ResultadoSelect } from "./resultado-select";

type TorneioDetalhesProps = {
  torneio: TorneioDTO;
  userId: string;
};

function statusDoTorneio(torneio: TorneioDTO) {
  if (torneio.finalizado) {
    return { label: "Finalizado", className: "border-success-200 bg-success-100 text-success-700" };
  }
  if (torneio.rodadas.length > 0) {
    return { label: "Em disputa", className: "border-blue-400 bg-blue-600/20 text-blue-100" };
  }
  return { label: "Esperando confrontos", className: "border-gray-400 bg-gray-500/20 text-gray-100" };
}

function descricaoDoResultado(partida: PartidaDTO) {
  switch (partida.resultado) {
    case "WHITE_WIN":
      return `Vitória: ${partida.white.nome}`;
    case "BLACK_WIN":
      return `Vitória: ${partida.black?.nome ?? "Pretas"}`;
    case "DRAW": {
      const vencedor = [partida.white, partida.black].find((p) => p?.id === partida.vencedorDesempateId);
      return vencedor ? `Empate, avança ${vencedor.nome} no desempate` : "Empate";
    }
    default:
      return "Pendente";
  }
}

function VoceBadge() {
  return (
    <Badge className="border-white/20 bg-white/15 text-[11px] font-normal text-white">Você</Badge>
  );
}

function ParticipanteItem({
  torneio,
  participante,
  userId,
}: {
  torneio: TorneioDTO;
  participante: ParticipanteDTO;
  userId: string;
}) {
  return (
    <li className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-white/10 bg-white/5 p-3">
      <div className="flex min-w-0 items-center gap-2">
        <Jogador participante={participante} className="font-semibold" />
        {participante.userId === userId && <VoceBadge />}
      </div>
      {torneio.criadorId === userId && (
        <RemoverParticipanteButton
          torneioId={torneio.id}
          participante={participante}
          disabled={
            torneio.finalizado || (torneio.formato === "ELIMINATORIA" && torneio.rodadas.length > 0)
          }
        />
      )}
    </li>
  );
}

export function TorneioDetalhes({ torneio, userId }: TorneioDetalhesProps) {
  const isCriador = userId === torneio.criadorId;
  const temConfrontos = torneio.rodadas.length > 0;
  const eliminatoria = torneio.formato === "ELIMINATORIA";
  const rodadaAtual = torneio.rodadas.at(-1)?.rodada ?? 0;
  const fases = totalDeFases(torneio.participantes.length, rodadaAtual);
  const geracao = estadoDaGeracao({
    formato: torneio.formato,
    finalizado: torneio.finalizado,
    rodadaAtual,
    resultadosPendentes: torneio.rodadas.some((r) =>
      r.partidas.some((p) => !p.resultado || (eliminatoria && p.resultado === "DRAW" && !p.vencedorDesempateId)),
    ),
    totalFases: fases,
  });
  const status = statusDoTorneio(torneio);
  const lider = torneio.participantes.find((p) => p.userId === torneio.criadorId);
  const demais = torneio.participantes.filter((p) => p.userId !== torneio.criadorId);

  return (
    <main className="flex flex-col gap-6 p-5 text-white">
      <header className="flex items-center justify-between">
        <Link href="/torneios" className="flex items-center gap-2 rounded-lg p-2 transition hover:bg-white/10">
          <ChevronLeft className="size-6" />
          <span className="hidden sm:inline">Voltar</span>
        </Link>
        <CompartilharConviteDialog torneioId={torneio.id} />
      </header>

      <section className="rounded-2xl border border-white/20 bg-white/10 p-6 backdrop-blur-md">
        <div className="flex flex-1 flex-col items-center gap-4 text-center sm:flex-row sm:items-start sm:text-left">
          <Image
            src={imagemDoModo(torneio.modo)}
            width={64}
            height={64}
            className="size-16 shrink-0"
            alt={torneio.modo}
          />
          <div className="flex flex-1 flex-col items-center gap-2 sm:items-start">
            <div className="flex flex-col items-center gap-2 sm:flex-row sm:gap-3">
              <h1 className="text-3xl leading-tight font-bold">{torneio.nome}</h1>
              <Badge className={cn("px-3 py-1 font-semibold", status.className)}>{status.label}</Badge>
            </div>
            <div className="flex flex-col gap-2 text-sm opacity-80">
              <p>
                <span className="font-semibold">Modo:</span> {torneio.modo}
              </p>
              <p>
                <span className="font-semibold">Formato:</span> {NOMES_DOS_FORMATOS[torneio.formato]}
              </p>
              <p>
                <span className="font-semibold">Data:</span> {formatDataExtenso(torneio.data)}
              </p>
              {torneio.descricao && (
                <p className="text-xs opacity-90">
                  <span className="font-semibold">Descrição:</span> {torneio.descricao}
                </p>
              )}
            </div>
          </div>
        </div>
      </section>

      <section className="flex flex-col gap-3 sm:flex-row">
        {isCriador && (
          <GerarRodadaButton torneioId={torneio.id} {...geracao} />
        )}
        <Dialog>
          <DialogTrigger asChild>
            <Button
              className={cn(
                "h-auto rounded-lg border border-brand-500 bg-brand-400 px-6 py-3 font-semibold text-white hover:bg-brand-500",
                isCriador ? "flex-1" : "w-full",
              )}
            >
              Ver Tabela
            </Button>
          </DialogTrigger>
          <DialogContent className="border-white/10 bg-slate-900 text-white sm:max-w-3xl">
            <DialogHeader>
              <DialogTitle>Tabela de Pontuação</DialogTitle>
              <DialogDescription className="sr-only">
                Classificação do torneio com os critérios de desempate
              </DialogDescription>
            </DialogHeader>
            <ClassificacaoTable classificacao={torneio.classificacao} formato={torneio.formato} />
          </DialogContent>
        </Dialog>
      </section>

      {isCriador && (
        <section className="flex flex-col gap-3 sm:flex-row">
          <ExcluirConfrontosButton torneioId={torneio.id} disabled={torneio.finalizado || !temConfrontos} />
          <FinalizarTorneioButton
            torneioId={torneio.id}
            finalizado={torneio.finalizado}
            temConfrontos={temConfrontos}
          />
        </section>
      )}

      {temConfrontos && (
        <section className="flex flex-col gap-4 rounded-2xl border border-white/20 bg-white/10 p-6 backdrop-blur-md">
          <h2 className="text-xl font-bold">Confrontos</h2>
          {torneio.rodadas.map((rodada) => (
            <div key={rodada.rodada} className="flex flex-col gap-3 rounded-xl border border-white/10 p-4">
              <span className="font-semibold">{nomeDaRodada(torneio.formato, rodada.rodada, fases).nome}</span>
              <div className="flex flex-col gap-2">
                {rodada.partidas.map((partida) => (
                  <div
                    key={partida.id}
                    className="flex flex-col gap-2 rounded-lg border border-white/10 bg-white/5 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="flex min-w-0 flex-col gap-1">
                      <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 font-semibold">
                        <Jogador participante={partida.white} />
                        {partida.black ? (
                          <>
                            <span className="text-sm font-normal text-white/70">vs</span>
                            <Jogador participante={partida.black} />
                          </>
                        ) : (
                          <span className="text-sm font-normal text-white/70">(bye)</span>
                        )}
                      </div>
                      <span className="text-xs text-gray-300">{descricaoDoResultado(partida)}</span>
                    </div>
                    {partida.black && isCriador && (
                      <ResultadoSelect
                        torneioId={torneio.id}
                        partida={partida}
                        eliminatoria={eliminatoria}
                        disabled={torneio.finalizado || (eliminatoria && rodada.rodada < rodadaAtual)}
                      />
                    )}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </section>
      )}

      <section className="rounded-2xl border border-white/20 bg-white/10 p-6 backdrop-blur-md">
        <h2 className="mb-4 text-xl font-bold">Participantes</h2>
        {torneio.participantes.length === 0 ? (
          <p className="py-8 text-center text-sm opacity-60">Nenhum participante ainda</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {lider && (
              <li className="flex items-center gap-3 rounded-lg border border-yellow-400/70 bg-yellow-400/15 p-3 shadow-inner">
                <Crown aria-hidden className="size-5 text-yellow-400" />
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-bold tracking-wide text-yellow-200 uppercase">Líder</span>
                  <Jogador participante={lider} className="font-semibold text-white" />
                  {lider.userId === userId && <VoceBadge />}
                </div>
              </li>
            )}
            {demais.map((participante) => (
              <ParticipanteItem key={participante.id} torneio={torneio} participante={participante} userId={userId} />
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
