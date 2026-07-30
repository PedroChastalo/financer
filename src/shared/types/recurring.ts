export type RecurrenceFrequency = "WEEKLY" | "MONTHLY" | "YEARLY";

export interface RecurringTransaction {
  id: string;
  userId: string;
  accountId: string;
  type: "INCOME" | "EXPENSE";
  amount: number;
  description: string;
  category: string;
  frequency: RecurrenceFrequency;
  dayOfMonth?: number;
  isActive: boolean;
  nextRunDate: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateRecurringInput {
  accountId: string;
  type: "INCOME" | "EXPENSE";
  amount: number;
  description: string;
  category: string;
  frequency: RecurrenceFrequency;
  dayOfMonth?: number;
  nextRunDate: string;
}
