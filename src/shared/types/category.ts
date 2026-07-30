export interface Category {
  id: string;
  userId: string;
  name: string;
  type: "INCOME" | "EXPENSE";
  icon?: string;
  color?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateCategoryInput {
  name: string;
  type: "INCOME" | "EXPENSE";
  icon?: string;
  color?: string;
}
