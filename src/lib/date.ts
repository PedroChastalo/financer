/**
 * Helpers de data (auditoria: overflow de mês nas parcelas).
 *
 * `setMonth` estoura: 31/jan + 1 mês vira 02/mar (pula fevereiro). Aqui, quando
 * o dia-alvo não existe no mês de destino, recuamos para o último dia desse mês.
 */
export function addMonths(date: Date, months: number): Date {
  const d = new Date(date);
  const targetDay = d.getDate();
  d.setMonth(d.getMonth() + months);
  // Se o dia mudou, houve overflow (ex.: 31 → mês sem dia 31) → último dia do mês alvo.
  if (d.getDate() !== targetDay) {
    d.setDate(0);
  }
  return d;
}
