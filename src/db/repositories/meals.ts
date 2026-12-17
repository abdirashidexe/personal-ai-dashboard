import { db } from "@/db/database";
import type { Meal, MealTime } from "@/lib/schemas";
import { nanoid } from "nanoid";

export async function addMeal(
  data: Omit<Meal, "id" | "createdAt">
): Promise<Meal> {
  const meal: Meal = {
    id: nanoid(),
    createdAt: new Date().toISOString(),
    ...data,
  };
  await db.meals.add(meal);
  return meal;
}

export async function updateMeal(
  id: string,
  patch: Partial<Omit<Meal, "id" | "createdAt">>
): Promise<void> {
  await db.meals.update(id, patch);
}

export async function deleteMeal(id: string): Promise<void> {
  await db.meals.delete(id);
}

/** Return all meals that include the given meal time. */
export async function getMealsByTime(time: MealTime): Promise<Meal[]> {
  return db.meals.where("times").equals(time).toArray();
}
