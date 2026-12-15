import { betterAuth } from "better-auth";
import { APIError, createAuthMiddleware, getSessionFromCtx } from "better-auth/api";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { userNameSchema } from "@/features/conta/schemas";
import { sendEmail } from "./email";
import prisma from "./prisma";

const PATHS_WITH_PASSWORD = ["/change-email", "/delete-user"];

const googleClientId = process.env.GOOGLE_CLIENT_ID;
const googleClientSecret = process.env.GOOGLE_CLIENT_SECRET;

export const isGoogleAuthEnabled = Boolean(googleClientId && googleClientSecret);

export const auth = betterAuth({
  database: prismaAdapter(prisma, {
    provider: "postgresql",
  }),
  socialProviders: isGoogleAuthEnabled
    ? {
        google: {
          clientId: googleClientId as string,
          clientSecret: googleClientSecret as string,
        },
      }
    : undefined,
  emailAndPassword: {
    enabled: true,
    requireEmailVerification: true,
    revokeSessionsOnPasswordReset: true,
    onExistingUserSignUp: async ({ user }) => {
      void sendEmail({
        to: user.email,
        subject: "Tentativa de cadastro no Xeque-Mate",
        text: "Alguém tentou criar uma conta usando o seu e-mail. Se foi você, tente fazer login ou redefinir sua senha. Caso contrário, ignore esta mensagem.",
      }).catch((error) => {
        console.error("Erro ao enviar e-mail de aviso:", error);
      });
    },
    sendResetPassword: async ({ user, url }) => {
      await sendEmail({
        to: user.email,
        subject: "Redefinição de senha - Xeque-Mate",
        text: `Clique no link abaixo para redefinir sua senha no Xeque-Mate:\n\n${url}`,
      });
    },
  },
  emailVerification: {
    sendOnSignUp: true,
    sendOnSignIn: true,
    autoSignInAfterVerification: true,
    sendVerificationEmail: async ({ user, url }) => {
      await sendEmail({
        to: user.email,
        subject: "Verifique seu e-mail - Xeque-Mate",
        text: `Clique no link abaixo para confirmar seu e-mail no Xeque-Mate:\n\n${url}`,
      });
    },
  },
  user: {
    changeEmail: { enabled: true },
    deleteUser: { enabled: true },
  },
  advanced: {
    disableOriginCheck: false,
  },
  onAPIError: {
    errorURL: "/login",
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
      "/request-password-reset": { window: 60, max: 3 },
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
        const newEmail = String(ctx.body?.newEmail ?? "").trim().toLowerCase();
        if (newEmail && (await ctx.context.internalAdapter.findUserByEmail(newEmail))) {
          throw new APIError("BAD_REQUEST", { message: "Este e-mail já está em uso." });
        }
      }
    }),
  },
});
