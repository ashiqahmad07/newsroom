import type { FieldDefinition } from "../lib/types";

interface Props {
  fields: FieldDefinition[];
  values: Record<string, unknown>;
  onChange: (next: Record<string, unknown>) => void;
}

export function CustomFieldsForm({ fields, values, onChange }: Props) {
  if (fields.length === 0) {
    return <p className="text-sm text-zinc-500">No custom fields for this content type.</p>;
  }

  return (
    <div className="space-y-4">
      {fields.map((field) => (
        <FieldInput
          key={field.name}
          field={field}
          value={values[field.name]}
          onChange={(v) => onChange({ ...values, [field.name]: v })}
        />
      ))}
    </div>
  );
}

function FieldInput({
  field,
  value,
  onChange,
}: {
  field: FieldDefinition;
  value: unknown;
  onChange: (v: unknown) => void;
}) {
  const label = (
    <label className="mb-1 block text-sm font-medium text-zinc-700">
      {field.label}
      {field.required ? " *" : ""}
    </label>
  );

  switch (field.type) {
    case "text":
    case "url":
      return (
        <div>
          {label}
          <input
            className="w-full rounded border border-zinc-300 px-3 py-2 text-sm"
            value={typeof value === "string" ? value : ""}
            onChange={(e) => onChange(e.target.value)}
          />
        </div>
      );
    case "number": {
      const min = typeof field.options?.min === "number" ? field.options.min : undefined;
      const max = typeof field.options?.max === "number" ? field.options.max : undefined;
      const step = typeof field.options?.step === "number" ? field.options.step : 1;
      return (
        <div>
          {label}
          <input
            type="number"
            className="w-full rounded border border-zinc-300 px-3 py-2 text-sm"
            min={min}
            max={max}
            step={step}
            value={typeof value === "number" ? value : ""}
            onChange={(e) => onChange(e.target.value === "" ? undefined : Number(e.target.value))}
          />
        </div>
      );
    }
    case "boolean":
      return (
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={Boolean(value)}
            onChange={(e) => onChange(e.target.checked)}
          />
          {field.label}
        </label>
      );
    case "date":
    case "datetime":
      return (
        <div>
          {label}
          <input
            type={field.type === "date" ? "date" : "datetime-local"}
            className="w-full rounded border border-zinc-300 px-3 py-2 text-sm"
            value={typeof value === "string" ? value : ""}
            onChange={(e) => onChange(e.target.value)}
          />
        </div>
      );
    case "select": {
      const options = Array.isArray(field.options?.options)
        ? (field.options.options as Array<{ value: string; label: string }>)
        : [];
      return (
        <div>
          {label}
          <select
            className="w-full rounded border border-zinc-300 px-3 py-2 text-sm"
            value={typeof value === "string" ? value : ""}
            onChange={(e) => onChange(e.target.value)}
          >
            <option value="">Select…</option>
            {options.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </div>
      );
    }
    case "multi_select": {
      const options = Array.isArray(field.options?.options)
        ? (field.options.options as Array<{ value: string; label: string }>)
        : [];
      const selected = Array.isArray(value) ? (value as string[]) : [];
      return (
        <div>
          {label}
          <div className="space-y-1 rounded border border-zinc-300 p-2">
            {options.map((o) => (
              <label key={o.value} className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={selected.includes(o.value)}
                  onChange={(e) => {
                    if (e.target.checked) onChange([...selected, o.value]);
                    else onChange(selected.filter((v) => v !== o.value));
                  }}
                />
                {o.label}
              </label>
            ))}
          </div>
        </div>
      );
    }
    default:
      return (
        <div>
          {label}
          <textarea
            className="w-full rounded border border-zinc-300 px-3 py-2 font-mono text-xs"
            rows={3}
            value={value ? JSON.stringify(value, null, 2) : ""}
            onChange={(e) => {
              try {
                onChange(JSON.parse(e.target.value));
              } catch {
                /* ignore invalid JSON while typing */
              }
            }}
          />
          <p className="mt-1 text-xs text-zinc-500">Advanced field ({field.type}) — JSON editor</p>
        </div>
      );
  }
}
