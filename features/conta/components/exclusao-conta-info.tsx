import Link from "next/link";
import type { TorneioEmAndamentoDTO } from "../types";

export const EXCLUSAO_CONFIRM = {
  title: "Excluir sua conta?",
  description:
    "Seus dados pessoais, pontos, conquistas e histórico serão apagados, e você não conseguirá mais entrar. Essa ação não pode ser desfeita.",
  confirmLabel: "Excluir conta",
  destructive: true,
};

export const excluirButtonClassName =
  "h-auto w-full rounded-sm border-b-4 border-danger-800 bg-danger-300 py-3 text-sm font-bold text-white hover:bg-danger-700";

export function ExclusaoContaInfo() {
  return (
    <section className="space-y-3 text-sm leading-relaxed">
      <div>
        <p className="font-semibold">1. O que acontece ao excluir sua conta?</p>
        <p className="mt-1 text-white/80">
          Seu nome, seu e-mail e sua foto são removidos, e você não consegue mais entrar. Seus
          pontos, conquistas, puzzles resolvidos e sequência de dias são apagados, e você sai dos
          rankings.
        </p>
      </div>

      <div>
        <p className="mt-3 font-semibold">2. E os torneios?</p>
        <p className="mt-1 text-white/80">
          As partidas que você jogou continuam nos torneios com o nome &quot;Jogador removido&quot;,
          para não mudar a classificação dos outros jogadores. Você sai dos torneios de outras
          pessoas que ainda não têm confrontos gerados. Os torneios que você criou precisam estar
          finalizados ou excluídos.
        </p>
      </div>

      <div>
        <p className="mt-3 font-semibold">3. Não dá para desfazer</p>
        <p className="mt-1 text-white/80">
          A exclusão é definitiva. Para voltar a usar o Clube Xeque Mate, será preciso criar uma
          nova conta e começar do zero.
        </p>
      </div>
    </section>
  );
}

export function TorneiosEmAndamentoAviso({ torneios }: { torneios: TorneioEmAndamentoDTO[] }) {
  return (
    <div role="alert" className="space-y-2 text-sm">
      <p className="font-semibold text-warning">
        Finalize ou exclua os torneios que você criou antes de excluir a conta:
      </p>
      <ul className="list-disc space-y-1 pl-5">
        {torneios.map((torneio) => (
          <li key={torneio.id}>
            <Link href={`/torneios/${torneio.id}`} className="underline underline-offset-2">
              {torneio.nome}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
