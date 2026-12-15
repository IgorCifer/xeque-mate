import { UserAvatar } from "@/features/perfil/components/user-avatar";
import { cn } from "@/lib/utils";
import type { ParticipanteDTO } from "../types";

type JogadorProps = {
  participante: Pick<ParticipanteDTO, "nome" | "image">;
  className?: string;
};

export function Jogador({ participante, className }: JogadorProps) {
  return (
    <span className={cn("inline-flex min-w-0 items-center gap-2", className)}>
      <UserAvatar image={participante.image} name={participante.nome} className="size-8" />
      <span className="min-w-0 truncate">{participante.nome}</span>
    </span>
  );
}
