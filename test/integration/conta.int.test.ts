import { afterEach, describe, expect, it, vi } from "vitest";
import { APIError } from "better-auth/api";
import { auth } from "@/lib/auth";
import { emailService, type EmailMessage } from "@/lib/email";
import prisma from "@/lib/prisma";
import { createUser } from "./users";
import {
  alterarEmail,
  atualizarUsuario,
  cadastrarUsuario,
  chamarAuthGet,
  entrarComEmail,
  excluirConta,
  excluirContaHttp,
  extrairUrlDoTexto,
  iniciarLoginGoogle,
  redefinirSenha,
  solicitarResetSenha,
} from "./ops/conta";
import { seedTorneio } from "./ops/torneios";

function capturarEmails() {
  const enviados: EmailMessage[] = [];
  vi.spyOn(emailService, "send").mockImplementation(async (message) => {
    enviados.push(message);
  });
  return enviados;
}

afterEach(() => {
  vi.restoreAllMocks();
});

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

describe("verificação de e-mail", () => {
  it("bloqueia login antes da verificação e libera após abrir o link enviado", async () => {
    const enviados = capturarEmails();

    const cadastro = await cadastrarUsuario({
      name: "Ana",
      email: "ana@teste.local",
      password: "senha-de-teste-123",
    });
    expect(cadastro.ok).toBe(true);
    expect(enviados).toHaveLength(1);
    expect(enviados[0]?.to).toBe("ana@teste.local");

    const antes = await prisma.user.findUnique({ where: { email: "ana@teste.local" } });
    expect(antes?.emailVerified).toBe(false);

    const loginBloqueado = await entrarComEmail("ana@teste.local", "senha-de-teste-123");
    expect(loginBloqueado.status).toBe(403);
    expect(loginBloqueado.json?.code).toBe("EMAIL_NOT_VERIFIED");

    const verifyUrl = extrairUrlDoTexto(enviados[0]!.text);
    const verificacao = await chamarAuthGet(verifyUrl);
    expect(verificacao.status).toBeGreaterThanOrEqual(200);
    expect(verificacao.status).toBeLessThan(400);

    const depois = await prisma.user.findUnique({ where: { email: "ana@teste.local" } });
    expect(depois?.emailVerified).toBe(true);

    const loginLiberado = await entrarComEmail("ana@teste.local", "senha-de-teste-123");
    expect(loginLiberado.status).toBe(200);
  });
});

describe("troca de e-mail", () => {
  it("exige a senha atual", async () => {
    const jogador = await createUser();

    const semSenha = await alterarEmail(jogador, "novo@teste.local");
    expect(semSenha.ok).toBe(false);
    expect(semSenha.status).toBe(400);

    const senhaErrada = await alterarEmail(jogador, "novo@teste.local", "senha-errada");
    expect(senhaErrada.ok).toBe(false);
    expect(senhaErrada.status).toBe(400);

    const user = await prisma.user.findUnique({ where: { id: jogador.id } });
    expect(user?.email).toBe(jogador.email);
  });

  it("recusa e-mail já em uso por outra conta", async () => {
    const jogador = await createUser();
    const outro = await createUser();

    const duplicado = await alterarEmail(jogador, outro.email.toUpperCase(), jogador.password);
    expect(duplicado.ok).toBe(false);
    expect(duplicado.status).toBe(400);

    const user = await prisma.user.findUnique({ where: { id: jogador.id } });
    expect(user?.email).toBe(jogador.email);
  });

  it("envia link de confirmação para o novo e-mail e só atualiza após verificar", async () => {
    const jogador = await createUser();
    const enviados = capturarEmails();

    const resultado = await alterarEmail(jogador, "novo@teste.local", jogador.password);
    expect(resultado.ok).toBe(true);
    expect(enviados).toHaveLength(1);
    expect(enviados[0]?.to).toBe("novo@teste.local");

    const antes = await prisma.user.findUnique({ where: { id: jogador.id } });
    expect(antes?.email).toBe(jogador.email);

    const verifyUrl = extrairUrlDoTexto(enviados[0]!.text);
    const confirmacao = await chamarAuthGet(verifyUrl, { cookie: jogador.cookie });
    expect(confirmacao.status).toBeGreaterThanOrEqual(200);
    expect(confirmacao.status).toBeLessThan(400);

    const depois = await prisma.user.findUnique({ where: { id: jogador.id } });
    expect(depois?.email).toBe("novo@teste.local");
  });
});

describe("reset de senha", () => {
  it("redefine a senha com token de uso único e revoga sessões antigas", async () => {
    const jogador = await createUser();
    const enviados = capturarEmails();

    const pedido = await solicitarResetSenha(jogador.email);
    expect(pedido.status).toBe(200);
    expect(enviados).toHaveLength(1);
    expect(enviados[0]?.to).toBe(jogador.email);

    const tokens = await prisma.verification.findMany({
      where: { identifier: { startsWith: "reset-password:" } },
    });
    expect(tokens).toHaveLength(1);

    const resetLink = new URL(extrairUrlDoTexto(enviados[0]!.text));
    const token = resetLink.pathname.split("/").pop() ?? "";
    expect(token.length).toBeGreaterThan(0);

    const novaSenha = "nova-senha-segura-456";
    const redefinicao = await redefinirSenha(token, novaSenha);
    expect(redefinicao.status).toBe(200);

    const tokensRestantes = await prisma.verification.findMany({
      where: { identifier: { startsWith: "reset-password:" } },
    });
    expect(tokensRestantes).toHaveLength(0);

    const sessaoAntiga = await chamarAuthGet("/get-session", { cookie: jogador.cookie });
    expect(sessaoAntiga.json).toBeNull();

    const reuso = await redefinirSenha(token, "outra-senha-789");
    expect(reuso.ok).toBe(false);

    expect((await entrarComEmail(jogador.email, jogador.password)).status).toBe(401);
    expect((await entrarComEmail(jogador.email, novaSenha)).status).toBe(200);
  });

  it("responde sucesso para e-mail inexistente sem enviar e-mail", async () => {
    const enviados = capturarEmails();

    const pedido = await solicitarResetSenha("nao-existe@teste.local");
    expect(pedido.status).toBe(200);
    expect(enviados).toHaveLength(0);
  });

  it("recusa redirectTo apontando para domínio externo", async () => {
    const jogador = await createUser();
    const enviados = capturarEmails();

    const pedido = await solicitarResetSenha(jogador.email, "https://google.com");
    expect(pedido.status).toBe(403);
    expect(enviados).toHaveLength(0);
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
    capturarEmails();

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

describe("erros do login com Google", () => {
  it("no popup, o cancelamento volta para a página que fecha o popup", async () => {
    const inicio = await iniciarLoginGoogle("/login/google");
    expect(inicio.status).toBe(200);
    expect(inicio.url.hostname).toBe("accounts.google.com");

    const cancelado = await chamarAuthGet(
      `/callback/google?error=access_denied&state=${encodeURIComponent(inicio.state)}`,
      { cookie: inicio.cookie },
    );
    expect(cancelado.status).toBe(302);
    expect(cancelado.headers.get("location")).toBe("/login/google?error=access_denied");
  });

  it("sem popup, o cancelamento volta para a tela de origem", async () => {
    const inicio = await iniciarLoginGoogle("/registrar?next=%2Fprofile");
    expect(inicio.status).toBe(200);
    expect(inicio.url.hostname).toBe("accounts.google.com");
    expect(inicio.state).not.toBe("");

    const cancelado = await chamarAuthGet(
      `/callback/google?error=access_denied&state=${encodeURIComponent(inicio.state)}`,
      { cookie: inicio.cookie },
    );
    expect(cancelado.status).toBe(302);
    expect(cancelado.headers.get("location")).toBe("/registrar?next=%2Fprofile&error=access_denied");
  });

  it("manda para o /login quando o state já foi usado", async () => {
    const inicio = await iniciarLoginGoogle("/login");
    const callback = `/callback/google?error=access_denied&state=${encodeURIComponent(inicio.state)}`;
    await chamarAuthGet(callback, { cookie: inicio.cookie });

    const reuso = await chamarAuthGet(callback, { cookie: inicio.cookie });
    expect(reuso.status).toBe(302);
    expect(reuso.headers.get("location")).toBe("/login?error=state_mismatch");
  });
});
