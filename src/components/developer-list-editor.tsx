import { Pencil, Plus, RotateCcw, ShieldCheck, X } from "lucide-react";
import { useDeveloperPin } from "@/lib/admin";

export function parseConfigArray<T>(raw: unknown): T[] | null {
  const val =
    typeof raw === "string"
      ? (() => {
          try {
            return JSON.parse(raw);
          } catch {
            return null;
          }
        })()
      : raw;
  return Array.isArray(val) && val.length > 0 ? (val as T[]) : null;
}

export function moveArrayItem<T>(list: T[], index: number, delta: -1 | 1): T[] {
  const nextIndex = index + delta;
  if (nextIndex < 0 || nextIndex >= list.length) return list;
  const copy = [...list];
  const [picked] = copy.splice(index, 1);
  if (picked === undefined) return list;
  copy.splice(nextIndex, 0, picked);
  return copy;
}

export function DeveloperToolbar({
  label,
  editMode,
  onToggleEdit,
  onAdd,
  hasSaved,
  onReset,
  busy,
  errorMsg,
}: {
  label: string;
  editMode: boolean;
  onToggleEdit: (next: boolean) => void;
  onAdd?: () => void;
  hasSaved: boolean;
  onReset: () => void;
  busy?: boolean;
  errorMsg?: string;
}) {
  const { adminPin, clearAdminPin } = useDeveloperPin();

  if (!adminPin) return null;

  return (
    <section className="mt-6">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-surface/60 px-4 py-3 shadow-[0_0_0_1px_var(--color-line)]">
        <span className="flex items-center gap-2 text-xs text-muted">
          <ShieldCheck className="size-4 text-good" />
          <span>डेवलपर मोड सक्रिय ({label} एडिट व रीअरेंज)</span>
        </span>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onToggleEdit(!editMode)}
            className={`inline-flex min-h-9 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium ${
              editMode ? "bg-accent text-accent-fg shadow-sm" : "bg-surface-2 text-fg"
            }`}
          >
            {editMode ? <X className="size-3.5" /> : <Pencil className="size-3.5" />}
            <span>{editMode ? "बंद करें" : "एडिट / रीअरेंज"}</span>
          </button>
          {onAdd ? (
            <button
              type="button"
              disabled={busy}
              onClick={onAdd}
              className="inline-flex min-h-9 items-center gap-1 rounded-full bg-surface-2 px-3 py-1.5 text-xs font-medium text-accent hover:bg-line"
            >
              <Plus className="size-3.5" />
              <span>नया जोड़ें</span>
            </button>
          ) : null}
          {hasSaved ? (
            <button
              type="button"
              disabled={busy}
              onClick={onReset}
              className="inline-flex min-h-9 items-center gap-1 rounded-full bg-surface-2 px-3 py-1.5 text-xs font-medium text-muted hover:text-fg"
            >
              <RotateCcw className="size-3.5" />
              <span>मूल पर लौटें</span>
            </button>
          ) : null}
          <button
            type="button"
            onClick={() => {
              clearAdminPin();
              onToggleEdit(false);
            }}
            className="min-h-9 rounded-full bg-surface-2 px-3 py-1.5 text-xs text-muted hover:text-fg"
          >
            लॉक करें
          </button>
        </div>
      </div>
      {errorMsg ? <p className="mt-2 text-xs text-bad">{errorMsg}</p> : null}
    </section>
  );
}
