"use client";

import { useActionState, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { showAchievement } from "@/components/achievement-toast";
import { createTorneioAction, updateTorneioAction } from "../actions";
import { FORMATOS, NOMES_DOS_FORMATOS } from "../domain/formatos";
import { MODOS, imagemDoModo } from "../domain/modos";
import type { ConquistasState, TorneioEdicaoDTO } from "../types";

const campo = "rounded-lg bg-white/90 text-gray-900";

function ErroDoCampo({ id, erros }: { id: string; erros: string[] | undefined }) {
  if (!erros) return null;
  return (
    <p id={id} className="text-xs text-red-300">
      {erros[0]}
    </p>
  );
}

type TorneioFormProps = {
  torneio?: TorneioEdicaoDTO;
  minData: string;
};

export function TorneioForm({ torneio, minData }: TorneioFormProps) {
  const router = useRouter();
  const editando = torneio !== undefined;
  const [nome, setNome] = useState(torneio?.nome ?? "");
  const [data, setData] = useState(torneio?.data ?? "");
  const [modo, setModo] = useState<string>(torneio?.modo ?? "");
  const [formato, setFormato] = useState<string>("");
  const [descricao, setDescricao] = useState(torneio?.descricao ?? "");
  const [state, formAction, pending] = useActionState(
    async (prev: ConquistasState, formData: FormData) => {
      const result: ConquistasState = editando
        ? await updateTorneioAction(prev, formData)
        : await createTorneioAction(prev, formData);
      if (result?.ok) {
        result.achievements?.forEach(showAchievement);
        toast.success(result.message ?? (editando ? "Torneio atualizado" : "Torneio criado"));
        router.push("/torneios");
      } else if (result) {
        const erroGeral = result.error ?? result.fieldErrors?.torneioId?.[0];
        if (erroGeral) toast.error(erroGeral);
      }
      return result;
    },
    null,
  );
  const erros = state?.ok === false ? state.fieldErrors : undefined;

  return (
    <section className="w-full max-w-4xl overflow-hidden rounded-2xl border border-white/15 bg-white/10 shadow-xl backdrop-blur-md">
      <div className="flex items-center gap-3 border-b border-white/10 bg-brand-800/80 px-6 py-5">
        <Image
          src={editando ? imagemDoModo(modo) : "/black-king.png"}
          alt={editando ? modo || "modo" : "Imagem"}
          width={48}
          height={48}
          className="size-12"
        />
        <div>
          <h1 className="text-2xl font-semibold">{editando ? "Editar Torneio" : "Criar Novo Torneio"}</h1>
          <p className="text-sm text-white/80">
            {editando ? "Atualize os dados do torneio." : "Defina nome, data, modo e formato para começar."}
          </p>
        </div>
      </div>

      <form action={formAction} className="flex flex-col gap-5 p-6">
        {editando && <input type="hidden" name="torneioId" value={torneio.id} />}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-1 sm:col-span-2">
            <Label htmlFor="nome" className="text-white/80">
              {editando ? "Nome" : "Nome do Torneio"}
            </Label>
            <Input
              id="nome"
              name="nome"
              required
              value={nome}
              onChange={(event) => setNome(event.target.value)}
              aria-invalid={erros?.nome ? true : undefined}
              aria-describedby={erros?.nome ? "nome-error" : undefined}
              className={cn(campo, "h-12")}
            />
            <ErroDoCampo id="nome-error" erros={erros?.nome} />
          </div>

          <div className="flex flex-col gap-1">
            <Label htmlFor="data" className="text-white/80">Data</Label>
            <Input
              id="data"
              name="data"
              type="date"
              required
              min={minData}
              value={data}
              onChange={(event) => setData(event.target.value)}
              aria-invalid={erros?.data ? true : undefined}
              aria-describedby={erros?.data ? "data-error" : undefined}
              className={cn(campo, "h-12")}
            />
            <ErroDoCampo id="data-error" erros={erros?.data} />
          </div>

          <div className="flex flex-col gap-1">
            <Label htmlFor="modo" className="text-white/80">Modo</Label>
            <Select name="modo" value={modo} onValueChange={setModo} required>
              <SelectTrigger
                id="modo"
                aria-invalid={erros?.modo ? true : undefined}
                aria-describedby={erros?.modo ? "modo-error" : undefined}
                className={cn(campo, "w-full data-[size=default]:h-12")}
              >
                <SelectValue placeholder={editando ? "Escolha um modo" : "Selecione"} />
              </SelectTrigger>
              <SelectContent>
                {MODOS.map((m) => (
                  <SelectItem key={m} value={m}>
                    {m}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <ErroDoCampo id="modo-error" erros={erros?.modo} />
          </div>

          {!editando && (
            <div className="flex flex-col gap-1 sm:col-span-2">
              <Label htmlFor="formato" className="text-white/80">Formato</Label>
              <Select name="formato" value={formato} onValueChange={setFormato} required>
                <SelectTrigger
                  id="formato"
                  aria-invalid={erros?.formato ? true : undefined}
                  aria-describedby={erros?.formato ? "formato-error" : undefined}
                  className={cn(campo, "w-full data-[size=default]:h-12")}
                >
                  <SelectValue placeholder="Selecione" />
                </SelectTrigger>
                <SelectContent>
                  {FORMATOS.map((f) => (
                    <SelectItem key={f} value={f}>
                      {NOMES_DOS_FORMATOS[f]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <ErroDoCampo id="formato-error" erros={erros?.formato} />
            </div>
          )}

          <div className="flex flex-col gap-1 sm:col-span-2">
            <Label htmlFor="descricao" className="text-white/80">Descrição (opcional)</Label>
            <textarea
              id="descricao"
              name="descricao"
              value={descricao}
              onChange={(event) => setDescricao(event.target.value)}
              placeholder="Detalhes do torneio, tempo de partida, regras, etc."
              className={cn(
                campo,
                "min-h-24 resize-none border border-input p-3 text-base outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 md:text-sm",
              )}
            />
          </div>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:justify-end">
          <Button
            asChild
            variant="outline"
            className="h-auto w-full rounded-lg border-white/20 bg-transparent px-4 py-3 font-semibold text-white hover:bg-white/10 hover:text-white sm:w-auto"
          >
            <Link href="/torneios">Cancelar</Link>
          </Button>
          <Button
            type="submit"
            disabled={pending}
            className="h-auto w-full rounded-lg border border-brand-500 bg-brand-400 px-4 py-3 font-semibold text-white hover:bg-brand-500 sm:w-auto"
          >
            {editando ? (pending ? "Salvando..." : "Salvar Alterações") : pending ? "Criando..." : "Criar Torneio"}
          </Button>
        </div>
      </form>
    </section>
  );
}
