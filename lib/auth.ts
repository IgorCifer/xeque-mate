import { betterAuth } from "better-auth";
import { APIError, createAuthMiddleware, getSessionFromCtx } from "better-auth/api";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { userNameSchema } from "@/features/conta/schemas";
import prisma from "./prisma";

const PATHS_WITH_PASSWORD = ["/change-email", "/delete-user"];

export const auth = betterAuth({
  database: prismaAdapter(prisma, {
    provider: "postgresql",
  }),
  emailAndPassword: {
    enabled: true,
    requireEmailVerification: false,
  },
  user: {
    changeEmail: { enabled: true, updateEmailWithoutVerification: true },
    deleteUser: { enabled: true },
  },
  rateLimit: {
    enabled: true,
    storage: "database",
    window: 60,
    max: 100,
    customRules: {
      "/sign-in/email": { window: 60, max: 5 },
      "/sign-up/email": { window: 60, max: 5 },
      "/change-password": { window: 60, max: 5 },
      "/change-email": { window: 60, max: 5 },
      "/delete-user": { window: 60, max: 5 },
    },
  },
  hooks: {
    before: createAuthMiddleware(async (ctx) => {
      if (ctx.path === "/update-user") {
        throw new APIError("FORBIDDEN", {
          message: "Atualize o perfil pela tela de configurações.",
        });
      }

      if (ctx.path === "/sign-up/email") {
        const rawName = typeof ctx.body?.name === "string" ? ctx.body.name : "";
        const parsed = userNameSchema.safeParse(rawName);
        if (!parsed.success) {
          throw new APIError("BAD_REQUEST", {
            message: parsed.error.issues[0]?.message ?? "Nome inválido.",
          });
        }
        return {
          context: {
            body: { ...ctx.body, name: parsed.data },
          },
        };
      }

      if (!PATHS_WITH_PASSWORD.includes(ctx.path)) return;

      const password = ctx.body?.password;
      if (typeof password !== "string" || !password) {
        throw new APIError("BAD_REQUEST", { message: "Informe sua senha." });
      }

      const session = await getSessionFromCtx(ctx);
      if (!session) {
        throw new APIError("UNAUTHORIZED", { message: "Não autenticado." });
      }

      const account = await ctx.context.internalAdapter.findCredentialAccount(session.user.id);
      const valid =
        !!account?.password &&
        (await ctx.context.password.verify({ hash: account.password, password }));
      if (!valid) {
        throw new APIError("BAD_REQUEST", { message: "Senha incorreta." });
      }

      if (ctx.path === "/change-email") {
        const newEmail = String(ctx.body?.newEmail ?? "").toLowerCase();
        if (newEmail && (await ctx.context.internalAdapter.findUserByEmail(newEmail))) {
          throw new APIError("BAD_REQUEST", { message: "Este e-mail já está em uso." });
        }
      }
    }),
  },
});
