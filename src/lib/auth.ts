import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
// arch-01: usar o singleton do Prisma (não criar um novo PrismaClient aqui).
import { prisma } from "@/lib/prisma";

// Falha no boot em produção sem segredo de sessão (evita assinatura instável).
if (process.env.NODE_ENV === "production" && !process.env.BETTER_AUTH_SECRET) {
  throw new Error("BETTER_AUTH_SECRET é obrigatório em produção");
}

export const auth = betterAuth({
  // Segredo de assinatura de sessão por ambiente (não deixar indefinido em prod).
  secret: process.env.BETTER_AUTH_SECRET,
  database: prismaAdapter(prisma, {
    provider: "postgresql",
  }),
  emailAndPassword: {
    enabled: true,
  },
  session: {
    expiresIn: 60 * 60 * 24 * 7,
    updateAge: 60 * 60 * 24,
  },
});
