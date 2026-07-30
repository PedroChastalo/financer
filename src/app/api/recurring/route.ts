import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";

const createRecurringSchema = z.object({
  accountId: z.string(),
  type: z.enum(["INCOME", "EXPENSE"]),
  amount: z.number().positive(),
  description: z.string().min(1),
  category: z.string().min(1),
  frequency: z.enum(["WEEKLY", "MONTHLY", "YEARLY"]),
  dayOfMonth: z.number().min(1).max(31).optional(),
  nextRunDate: z.string().datetime(),
});

export async function GET(request: NextRequest) {
  try {
    const session = await auth.api.getSession({ headers: request.headers });
    if (!session?.user) {
      return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
    }

    const recurring = await prisma.recurringTransaction.findMany({
      where: { userId: session.user.id },
      orderBy: { nextRunDate: "asc" },
    });

    return NextResponse.json(recurring);
  } catch (error) {
    console.error("Erro ao buscar recorrências:", error);
    return NextResponse.json(
      { error: "Erro ao buscar recorrências" },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await auth.api.getSession({ headers: request.headers });
    if (!session?.user) {
      return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
    }

    const body = await request.json();
    const validatedData = createRecurringSchema.parse(body);

    // sec-01 (IDOR): a conta tem que ser do usuário.
    const account = await prisma.financeAccount.findFirst({
      where: { id: validatedData.accountId, userId: session.user.id },
    });
    if (!account) {
      return NextResponse.json(
        { error: "Conta não encontrada" },
        { status: 404 },
      );
    }

    const recurring = await prisma.recurringTransaction.create({
      data: {
        ...validatedData,
        nextRunDate: new Date(validatedData.nextRunDate),
        userId: session.user.id,
      },
    });

    return NextResponse.json(recurring, { status: 201 });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Dados inválidos", details: error.issues },
        { status: 400 },
      );
    }

    console.error("Erro ao criar recorrência:", error);
    return NextResponse.json(
      { error: "Erro ao criar recorrência" },
      { status: 500 },
    );
  }
}
