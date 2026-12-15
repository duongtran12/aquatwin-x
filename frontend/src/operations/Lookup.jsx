import React, { useId, useState } from "react";
import { Search, X } from "lucide-react";

export function Lookup({
  items,
  value = "",
  onPick,
  onType,
  label,
  hint,
  locked = false,
  required = false,
  t,
}) {
  const id = useId();
  const [query, setQuery] = useState(null);
  const [active, highlight] = useState(0);
  const text = query ?? value;
  const clean = text.trim().toLowerCase();
  const matches = clean
    ? items
        .filter((item) => item.id.toLowerCase().startsWith(clean))
        .sort((a, b) => a.id.length - b.id.length)
        .slice(0, 6)
    : [];
  const index = Math.min(active, matches.length - 1);
  const expanded = query !== null && !!clean && !(matches.length === 1 && matches[0].id === text);
  function pick(item) {
    if (!item) return;
    onPick(item.id);
    setQuery(null);
    highlight(0);
  }
  return (
    <div className="lookup">
      <Search aria-hidden="true" />
      <input
        id={id}
        role="combobox"
        aria-label={label}
        aria-expanded={expanded}
        aria-controls={id + "-list"}
        aria-autocomplete="list"
        aria-activedescendant={expanded && index >= 0 ? id + "-" + index : undefined}
        name={id}
        required={required}
        disabled={locked}
        spellCheck={false}
        autoComplete="off"
        value={text}
        placeholder={hint}
        onChange={(e) => {
          const input = e.target.value.trim();
          setQuery(input);
          highlight(0);
          onType?.(input);
        }}
        onFocus={(e) => e.target.select()}
        onBlur={() => setQuery(null)}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            setQuery(null);
            e.preventDefault();
          }
          if (e.key === "Enter" && query !== null) {
            e.preventDefault();
            pick(matches[index]);
          }
          if (["ArrowDown", "ArrowUp"].includes(e.key) && matches.length) {
            e.preventDefault();
            setQuery(text);
            highlight((index + (e.key === "ArrowDown" ? 1 : -1) + matches.length) % matches.length);
          }
        }}
      />
      {text && !locked && (
        <button
          type="button"
          aria-label={t("Xóa tìm kiếm", "Clear search") + " · " + label}
          onClick={() => {
            setQuery("");
            onType?.("");
            document.getElementById(id).focus();
          }}
        >
          <X />
        </button>
      )}
      <div
        role="listbox"
        aria-label={t("Gợi ý", "Suggestions") + " · " + label}
        hidden={!expanded}
        id={id + "-list"}
      >
        {matches.map((item, i) => (
          <div
            id={id + "-" + i}
            key={item.id}
            role="option"
            aria-selected={index === i}
            onPointerDown={(e) => e.preventDefault()}
            onClick={() => pick(item)}
          >
            <b>{item.id}</b>
            {item.source && (
              <span>
                {item.source} ↔ {item.target}
              </span>
            )}
          </div>
        ))}
        {!matches.length && <div role="status">{t("Không tìm thấy mã này", "No matching ID")}</div>}
      </div>
    </div>
  );
}
