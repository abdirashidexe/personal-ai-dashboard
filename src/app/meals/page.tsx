"use client";

import { useState, useCallback } from "react";
import { Trash2, Pencil, Check, X, Plus } from "lucide-react";
import { useMeals } from "@/db/hooks";
import { addMeal, updateMeal, deleteMeal } from "@/db/repositories/meals";
import { PageHeader } from "@/components/PageHeader";
import { Section } from "@/components/Section";
import { EmptyState } from "@/components/EmptyState";
import {
  type Meal,
  type MealTime,
  MEAL_TIME_LABELS,
} from "@/lib/schemas";

// ---------------------------------------------------------------------------
// Ordered sections (Breakfast → Lunch → Dinner → Snacks)
// ---------------------------------------------------------------------------
const MEAL_TIMES: MealTime[] = ["breakfast", "lunch", "dinner", "snack"];

const SECTION_TONES: Record<MealTime, "mustard" | "teal" | "rust" | "olive"> = {
  breakfast: "mustard",
  lunch: "teal",
  dinner: "rust",
  snack: "olive",
};

// ---------------------------------------------------------------------------
// Time-toggle chip button
// ---------------------------------------------------------------------------
function TimeToggle({
  time,
  active,
  onToggle,
}: {
  time: MealTime;
  active: boolean;
  onToggle: () => void;
}) {
  const toneVar: Record<MealTime, string> = {
    breakfast: "var(--mustard)",
    lunch: "var(--teal)",
    dinner: "var(--rust)",
    snack: "var(--olive)",
  };

  return (
    <button
      type="button"
      onClick={onToggle}
      className={[
        "rounded-full border-2 px-3 py-1 text-[0.63rem] font-semibold uppercase tracking-[0.14em] transition-colors",
        active
          ? "border-outline bg-ink text-paper shadow-[2px_2px_0_0_var(--pop)]"
          : "border-transparent text-muted hover:bg-mustard/20 hover:text-ink",
      ].join(" ")}
      style={{ "--pop": toneVar[time] } as React.CSSProperties}
      aria-pressed={active}
    >
      {MEAL_TIME_LABELS[time]}
    </button>
  );
}

// ---------------------------------------------------------------------------
// Meal card (view + inline edit)
// ---------------------------------------------------------------------------
function MealCard({ meal }: { meal: Meal }) {
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [draftName, setDraftName] = useState(meal.name);
  const [draftNotes, setDraftNotes] = useState(meal.notes ?? "");
  const [draftTimes, setDraftTimes] = useState<Set<MealTime>>(
    new Set(meal.times)
  );

  const toggleDraftTime = (t: MealTime) => {
    setDraftTimes((prev) => {
      const next = new Set(prev);
      if (next.has(t)) {
        // Don't remove the last one
        if (next.size === 1) return prev;
        next.delete(t);
      } else {
        next.add(t);
      }
      return next;
    });
  };

  const handleSave = useCallback(async () => {
    if (!draftName.trim()) return;
    await updateMeal(meal.id, {
      name: draftName.trim(),
      notes: draftNotes.trim() || undefined,
      times: MEAL_TIMES.filter((t) => draftTimes.has(t)),
    });
    setEditing(false);
  }, [meal.id, draftName, draftNotes, draftTimes]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === "Escape") {
        setDraftName(meal.name);
        setDraftNotes(meal.notes ?? "");
        setDraftTimes(new Set(meal.times));
        setEditing(false);
      }
    },
    [meal.name, meal.notes, meal.times]
  );

  const handleDelete = useCallback(async () => {
    await deleteMeal(meal.id);
  }, [meal.id]);

  return (
    <div className="group flex items-start gap-3 py-3.5">
      {editing ? (
        /* ---- Edit mode ---- */
        <div className="flex-1 space-y-3">
          <div>
            <label className="label">Meal name</label>
            <input
              autoFocus
              type="text"
              value={draftName}
              onChange={(e) => setDraftName(e.target.value)}
              onKeyDown={handleKeyDown}
              className="field"
              placeholder="e.g. Oats with banana"
            />
          </div>
          <div>
            <label className="label">Notes (optional)</label>
            <input
              type="text"
              value={draftNotes}
              onChange={(e) => setDraftNotes(e.target.value)}
              onKeyDown={handleKeyDown}
              className="field"
              placeholder="Ingredients, recipe link…"
            />
          </div>
          <div>
            <label className="label">Meal times</label>
            <div className="flex flex-wrap gap-1.5">
              {MEAL_TIMES.map((t) => (
                <TimeToggle
                  key={t}
                  time={t}
                  active={draftTimes.has(t)}
                  onToggle={() => toggleDraftTime(t)}
                />
              ))}
            </div>
          </div>
          <div className="flex items-center gap-2 pt-1">
            <button onClick={handleSave} className="btn btn-primary btn-sm">
              <Check size={13} strokeWidth={2.5} /> Save
            </button>
            <button
              onClick={() => {
                setDraftName(meal.name);
                setDraftNotes(meal.notes ?? "");
                setDraftTimes(new Set(meal.times));
                setEditing(false);
              }}
              className="btn btn-secondary btn-sm"
            >
              <X size={13} /> Cancel
            </button>
          </div>
        </div>
      ) : (
        /* ---- View mode ---- */
        <>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-semibold text-ink">{meal.name}</span>
              {/* Show time chips when this meal belongs to multiple times */}
              {meal.times.length > 1 &&
                meal.times.map((t) => (
                  <span
                    key={t}
                    className="chip"
                    style={
                      {
                        "--tone":
                          t === "breakfast"
                            ? "var(--mustard)"
                            : t === "lunch"
                              ? "var(--teal)"
                              : t === "dinner"
                                ? "var(--rust)"
                                : "var(--olive)",
                      } as React.CSSProperties
                    }
                  >
                    {MEAL_TIME_LABELS[t]}
                  </span>
                ))}
            </div>
            {meal.notes && (
              <p className="mt-0.5 text-xs text-muted">{meal.notes}</p>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-0.5 opacity-0 transition-opacity focus-within:opacity-100 group-hover:opacity-100 [@media(hover:none)]:opacity-100">
            <button
              onClick={() => setEditing(true)}
              className="icon-btn"
              title="Edit"
            >
              <Pencil size={13} />
            </button>
            {confirmDelete ? (
              <div className="flex items-center gap-1">
                <button onClick={handleDelete} className="btn btn-danger btn-sm">
                  Delete
                </button>
                <button
                  onClick={() => setConfirmDelete(false)}
                  className="btn btn-secondary btn-sm"
                >
                  No
                </button>
              </div>
            ) : (
              <button
                onClick={() => setConfirmDelete(true)}
                className="icon-btn icon-btn-danger"
                title="Delete"
              >
                <Trash2 size={13} />
              </button>
            )}
          </div>
        </>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Add meal form
// ---------------------------------------------------------------------------
function AddMealForm() {
  const [name, setName] = useState("");
  const [notes, setNotes] = useState("");
  const [times, setTimes] = useState<Set<MealTime>>(new Set(["breakfast"]));
  const [busy, setBusy] = useState(false);

  const toggleTime = (t: MealTime) => {
    setTimes((prev) => {
      const next = new Set(prev);
      if (next.has(t)) {
        if (next.size === 1) return prev; // keep at least one
        next.delete(t);
      } else {
        next.add(t);
      }
      return next;
    });
  };

  const canSubmit = name.trim().length > 0;

  const handleSubmit = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      if (!canSubmit) return;
      setBusy(true);
      try {
        await addMeal({
          name: name.trim(),
          notes: notes.trim() || undefined,
          times: MEAL_TIMES.filter((t) => times.has(t)),
        });
        setName("");
        setNotes("");
        setTimes(new Set(["breakfast"]));
      } finally {
        setBusy(false);
      }
    },
    [name, notes, times, canSubmit]
  );

  return (
    <form onSubmit={handleSubmit} className="card pop-mustard p-5 mb-10 space-y-3">
      <div>
        <label className="label">Meal name</label>
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="e.g. Oats with banana"
          className="field"
          required
        />
      </div>

      <div>
        <label className="label">Notes (optional)</label>
        <input
          type="text"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Ingredients, recipe link…"
          className="field"
        />
      </div>

      <div>
        <label className="label">Meal times</label>
        <p className="mb-2 text-[0.7rem] text-faint">
          Select all that apply — meals tagged for multiple times appear in each section.
        </p>
        <div className="flex flex-wrap gap-1.5">
          {MEAL_TIMES.map((t) => (
            <TimeToggle
              key={t}
              time={t}
              active={times.has(t)}
              onToggle={() => toggleTime(t)}
            />
          ))}
        </div>
      </div>

      <div className="pt-1">
        <button
          type="submit"
          disabled={!canSubmit || busy}
          className="btn btn-primary"
        >
          <Plus size={15} />
          Add meal
        </button>
      </div>
    </form>
  );
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------
export default function MealsPage() {
  const meals = useMeals();

  return (
    <div>
      <PageHeader
        title="Meals"
        eyebrow="Meal ideas"
        subtitle="Build your personal menu so you never spend time deciding what to eat."
      />

      <AddMealForm />

      {meals.length === 0 ? (
        <EmptyState message="No meal ideas yet — add one above." />
      ) : (
        <>
          {MEAL_TIMES.map((time) => {
            const section = meals.filter((m) => m.times.includes(time));
            if (section.length === 0) return null;
            return (
              <Section
                key={time}
                title={MEAL_TIME_LABELS[time]}
                tone={SECTION_TONES[time]}
              >
                <div className="rows px-0 py-1">
                  {section.map((meal) => (
                    <MealCard key={`${time}-${meal.id}`} meal={meal} />
                  ))}
                </div>
              </Section>
            );
          })}
        </>
      )}
    </div>
  );
}
