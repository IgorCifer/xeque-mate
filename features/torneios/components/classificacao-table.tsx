import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { Formato } from "../domain/formatos";
import type { ClassificacaoDTO } from "../types";
import { Jogador } from "./jogador";

export function ClassificacaoTable({
  classificacao,
  formato,
}: {
  classificacao: ClassificacaoDTO[];
  formato: Formato;
}) {
  const suico = formato === "SUICO";
  const eliminatoria = formato === "ELIMINATORIA";
  return (
    <Table className="text-white">
      <TableHeader>
        <TableRow className="border-white/10 hover:bg-transparent">
          <TableHead className="text-center text-white/80">#</TableHead>
          <TableHead className="text-white/80">Nome</TableHead>
          {!eliminatoria && <TableHead className="text-center text-white/80">Pontos</TableHead>}
          <TableHead className="text-center text-white/80">Partidas Jogadas</TableHead>
          <TableHead className="text-center text-white/80">Vitórias</TableHead>
          <TableHead className="text-center text-white/80">Derrotas</TableHead>
          <TableHead className="text-center text-white/80">Empates</TableHead>
          {suico && <TableHead className="text-center text-white/80">Buchholz</TableHead>}
          {!eliminatoria && <TableHead className="text-center text-white/80">SB</TableHead>}
        </TableRow>
      </TableHeader>
      <TableBody>
        {classificacao.map((p) => (
          <TableRow key={p.id} className="border-white/10 hover:bg-white/5">
            <TableCell className="text-center">{p.posicao}º</TableCell>
            <TableCell className="font-semibold">
              <Jogador participante={p} />
            </TableCell>
            {!eliminatoria && <TableCell className="text-center">{p.pontos}</TableCell>}
            <TableCell className="text-center">{p.partidas}</TableCell>
            <TableCell className="text-center">{p.vitorias}</TableCell>
            <TableCell className="text-center">{p.derrotas}</TableCell>
            <TableCell className="text-center">{p.empates}</TableCell>
            {suico && <TableCell className="text-center">{p.buchholz}</TableCell>}
            {!eliminatoria && <TableCell className="text-center">{p.sonnebornBerger}</TableCell>}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
