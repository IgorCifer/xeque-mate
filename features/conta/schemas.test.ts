import { describe, expect, it } from "vitest";
import { z } from "zod";
import {
  changeEmailSchema,
  changePasswordSchema,
  deleteAccountSchema,
  exclusaoTokenSchema,
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
} from "./schemas";

function fieldErrors(schema: z.ZodType, input: unknown) {
  const result = schema.safeParse(input);
  if (result.success) return {};
  return z.flattenError(result.error).fieldErrors;
}

describe("loginSchema", () => {
  it("aceita e-mail e senha válidos", () => {
    expect(loginSchema.safeParse({ email: "ana@teste.com", password: "12345678" }).success).toBe(
      true,
    );
  });

  it("recusa e-mail inválido e senha curta, com a mensagem de cada campo", () => {
    expect(fieldErrors(loginSchema, { email: "ana", password: "123" })).toEqual({
      email: ["Digite um e-mail válido."],
      password: ["A senha deve ter pelo menos 8 caracteres."],
    });
  });
});

describe("registerSchema", () => {
  const valido = {
    name: "Ana",
    email: "ana@teste.com",
    password: "12345678",
    repeatPassword: "12345678",
  };

  it("aceita um cadastro válido", () => {
    expect(registerSchema.safeParse(valido).success).toBe(true);
  });

  it("remove espaços das pontas do nome", () => {
    expect(registerSchema.parse({ ...valido, name: "  Ana  " }).name).toBe("Ana");
  });

  it("recusa nome curto ou só com espaços", () => {
    expect(fieldErrors(registerSchema, { ...valido, name: "A" })).toEqual({
      name: ["Digite ao menos 2 letras."],
    });
    expect(fieldErrors(registerSchema, { ...valido, name: "   " })).toEqual({
      name: ["Digite ao menos 2 letras."],
    });
  });

  it("recusa nome acima de 50 caracteres", () => {
    expect(fieldErrors(registerSchema, { ...valido, name: "a".repeat(51) })).toEqual({
      name: ["O nome deve ter no máximo 50 caracteres."],
    });
  });

  it("recusa senhas diferentes no campo de repetir", () => {
    expect(fieldErrors(registerSchema, { ...valido, repeatPassword: "87654321" })).toEqual({
      repeatPassword: ["Senhas diferentes."],
    });
  });
});

describe("changePasswordSchema", () => {
  it("aceita quando a confirmação bate com a nova senha", () => {
    expect(
      changePasswordSchema.safeParse({
        currentPassword: "senha-atual",
        newPassword: "senha-nova",
        confirmPassword: "senha-nova",
      }).success,
    ).toBe(true);
  });

  it("recusa confirmação diferente", () => {
    expect(
      fieldErrors(changePasswordSchema, {
        currentPassword: "senha-atual",
        newPassword: "senha-nova",
        confirmPassword: "senha-outra",
      }),
    ).toEqual({ confirmPassword: ["As senhas não coincidem."] });
  });
});

describe("changeEmailSchema", () => {
  it("aceita quando os dois e-mails batem", () => {
    expect(
      changeEmailSchema.safeParse({
        newEmail: "novo@teste.com",
        confirmEmail: "novo@teste.com",
        password: "12345678",
      }).success,
    ).toBe(true);
  });

  it("recusa e-mails diferentes e senha vazia, com os dois erros de uma vez", () => {
    expect(
      fieldErrors(changeEmailSchema, {
        newEmail: "novo@teste.com",
        confirmEmail: "outro@teste.com",
        password: "",
      }),
    ).toEqual({
      confirmEmail: ["Os e-mails não coincidem."],
      password: ["Digite sua senha."],
    });
  });
});

describe("forgotPasswordSchema", () => {
  it("aceita e-mail válido e recusa inválido", () => {
    expect(forgotPasswordSchema.safeParse({ email: "ana@teste.com" }).success).toBe(true);
    expect(fieldErrors(forgotPasswordSchema, { email: "invalido" })).toEqual({
      email: ["Digite um e-mail válido."],
    });
  });
});

describe("resetPasswordSchema", () => {
  it("aceita quando as novas senhas coincidem", () => {
    expect(
      resetPasswordSchema.safeParse({
        newPassword: "nova-senha-123",
        confirmPassword: "nova-senha-123",
      }).success,
    ).toBe(true);
  });

  it("recusa confirmação diferente e senha curta", () => {
    expect(
      fieldErrors(resetPasswordSchema, {
        newPassword: "123",
        confirmPassword: "outra-senha-123",
      }),
    ).toEqual({
      newPassword: ["A nova senha deve ter pelo menos 8 caracteres."],
      confirmPassword: ["As senhas não coincidem."],
    });
  });
});

describe("deleteAccountSchema", () => {
  it("aceita qualquer senha preenchida e recusa vazia ou ausente", () => {
    expect(deleteAccountSchema.safeParse({ password: "x" }).success).toBe(true);
    expect(fieldErrors(deleteAccountSchema, { password: "" })).toEqual({
      password: ["Digite sua senha."],
    });
    expect(deleteAccountSchema.safeParse({ password: null }).success).toBe(false);
  });
});

describe("exclusaoTokenSchema", () => {
  it("recusa token vazio, ausente, repetido na URL ou longo demais", () => {
    expect(exclusaoTokenSchema.safeParse("abc").success).toBe(true);
    expect(exclusaoTokenSchema.safeParse("").success).toBe(false);
    expect(exclusaoTokenSchema.safeParse(undefined).success).toBe(false);
    expect(exclusaoTokenSchema.safeParse(["a", "b"]).success).toBe(false);
    expect(exclusaoTokenSchema.safeParse("a".repeat(201)).success).toBe(false);
  });
});
