import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";

// sec-01: allowlist de campos editáveis — evita mass-assignment (ex.: userId).
const updateRecurringSchema = z.object({
  accountId: z.string().optional(),
  type: z.enum(["INCOME", "EXPENSE"]).optional(),
  amount: z.number().positive().optional(),
  description: z.string().min(1).optional(),
  category: z.string().min(1).optional(),
  frequency: z.enum(["WEEKLY", "MONTHLY", "YEARLY"]).optional(),
  dayOfMonth: z.number().int().min(1).max(31).optional(),
  isActive: z.boolean().optional(),
  nextRunDate: z.string().datetime().optional(),
});

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const session = await auth.api.getSession({ headers: request.headers });
    if (!session?.user) {
      return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
    }

    const { id } = await params;
    const body = await request.json();
    const validatedData = updateRecurringSchema.parse(body);

    const existing = await prisma.recurringTransaction.findFirst({
      where: { id, userId: session.user.id },
    });

    if (!existing) {
      return NextResponse.json(
        { error: "Recorrência não encontrada" },
        { status: 404 },
      );
    }

    // Se troca de conta, a nova tem que ser do usuário (mesmo cuidado do transaction PATCH).
    if (validatedData.accountId && validatedData.accountId !== existing.accountId) {
      const dest = await prisma.financeAccount.findFirst({
        where: { id: validatedData.accountId, userId: session.user.id },
        select: { id: true },
      });
      if (!dest) {
        return NextResponse.json(
          { error: "Conta não encontrada" },
          { status: 404 },
        );
      }
    }

    const updated = await prisma.recurringTransaction.update({
      where: { id },
      data: {
        ...validatedData,
        ...(validatedData.nextRunDate && {
          nextRunDate: new Date(validatedData.nextRunDate),
        }),
      },
    });

    return NextResponse.json(updated);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Dados inválidos", details: error.issues },
        { status: 400 },
      );
    }

    console.error("Erro ao atualizar recorrência:", error);
    return NextResponse.json(
      { error: "Erro ao atualizar recorrência" },
      { status: 500 },
    );
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const session = await auth.api.getSession({ headers: request.headers });
    if (!session?.user) {
      return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
    }

    const { id } = await params;

    const existing = await prisma.recurringTransaction.findFirst({
      where: { id, userId: session.user.id },
    });

    if (!existing) {
      return NextResponse.json(
        { error: "Recorrência não encontrada" },
        { status: 404 },
      );
    }

    await prisma.recurringTransaction.delete({ where: { id } });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Erro ao excluir recorrência:", error);
    return NextResponse.json(
      { error: "Erro ao excluir recorrência" },
      { status: 500 },
    );
  }
}
