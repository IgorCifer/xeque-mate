import { describe, expect, it } from "vitest";
import { APIError } from "better-auth/api";
import { auth } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { createUser } from "./users";
import {
  atualizarUsuario,
  cadastrarUsuario,
  entrarComEmail,
  excluirConta,
  excluirContaHttp,
} from "./ops/conta";
import { seedTorneio } from "./ops/torneios";

describe("exclusão de conta", () => {
  it("exige a senha correta", async () => {
    const jogador = await createUser();

    expect((await excluirConta(jogador)).ok).toBe(false);
    expect((await excluirConta(jogador, "senha-errada")).ok).toBe(false);

    expect(await prisma.user.count({ where: { id: jogador.id } })).toBe(1);
  });

  it("com a senha, apaga a conta e o que ela criou", async () => {
    const { criador, torneioId } = await seedTorneio(2);

    expect((await excluirConta(criador, criador.password)).ok).toBe(true);

    expect(await prisma.user.count({ where: { id: criador.id } })).toBe(0);
    expect(await prisma.torneio.count({ where: { id: torneioId } })).toBe(0);
  });
});

describe("validação de nome no cadastro", () => {
  it("recusa nome vazio, só espaços, curto ou acima do limite", async () => {
    const nomesInvalidos = ["", "   ", "A", "a".repeat(51)];

    for (const [index, name] of nomesInvalidos.entries()) {
      const res = await cadastrarUsuario({
        name,
        email: `invalido-${index}@teste.local`,
        password: "senha-de-teste-123",
      });
      expect(res.ok).toBe(false);
      expect(res.status).toBe(400);
    }

    expect(await prisma.user.count()).toBe(0);
  });

  it("remove espaços das pontas ao cadastrar", async () => {
    const res = await cadastrarUsuario({
      name: "  Ana Souza  ",
      email: "ana@teste.local",
      password: "senha-de-teste-123",
    });
    expect(res.ok).toBe(true);

    const user = await prisma.user.findUnique({ where: { email: "ana@teste.local" } });
    expect(user?.name).toBe("Ana Souza");
  });
});

describe("bloqueio de /update-user", () => {
  it("impede alterações diretas no usuário e mantém o registro intacto", async () => {
    const jogador = await createUser("Ana");

    const httpResult = await atualizarUsuario(jogador, {
      name: "",
      image: "https://evil.example/a.png",
    });
    expect(httpResult.ok).toBe(false);
    expect(httpResult.status).toBe(403);

    await expect(
      auth.api.updateUser({
        body: { name: "Outro Nome" },
        headers: new Headers({ cookie: jogador.cookie }),
      }),
    ).rejects.toBeInstanceOf(APIError);

    const user = await prisma.user.findUnique({ where: { id: jogador.id } });
    expect(user?.name).toBe("Ana");
    expect(user?.image).toBeNull();
  });
});

describe("rate limit", () => {
  it("bloqueia /sign-in/email com 429 após exceder o limite e persiste no banco", async () => {
    const jogador = await createUser();
    const ip = "203.0.113.10";

    for (let i = 0; i < 5; i += 1) {
      const res = await entrarComEmail(jogador.email, "senha-errada", ip);
      expect(res.status).toBe(401);
    }

    const bloqueada = await entrarComEmail(jogador.email, jogador.password, ip);
    expect(bloqueada.status).toBe(429);
    expect(Number(bloqueada.headers.get("x-retry-after"))).toBeGreaterThan(0);

    const registro = await prisma.rateLimit.findUnique({
      where: { key: `${ip}|/sign-in/email` },
    });
    expect(registro?.count).toBe(5);
  });

  it("bloqueia /delete-user com 429 após exceder o limite", async () => {
    const jogador = await createUser();
    const ip = "203.0.113.11";

    for (let i = 0; i < 5; i += 1) {
      const res = await excluirContaHttp(jogador, "senha-errada", ip);
      expect(res.status).toBe(400);
    }

    const bloqueada = await excluirContaHttp(jogador, jogador.password, ip);
    expect(bloqueada.status).toBe(429);
    expect(await prisma.user.count({ where: { id: jogador.id } })).toBe(1);
  });

  it("isola o limite entre IPs diferentes", async () => {
    const jogador = await createUser();

    for (let i = 0; i < 5; i += 1) {
      await entrarComEmail(jogador.email, "senha-errada", "203.0.113.20");
    }
    expect((await entrarComEmail(jogador.email, "senha-errada", "203.0.113.20")).status).toBe(429);

    const outroIp = await entrarComEmail(jogador.email, jogador.password, "203.0.113.21");
    expect(outroIp.status).toBe(200);
  });
});
