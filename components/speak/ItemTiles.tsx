"use client";
import { FIELDS } from "@/lib/fields";
import { show } from "@/lib/format";
import type { MessageKey } from "@/lib/i18n";
import { useAppCtx } from "../AppProvider";
import { Icon } from "../Icon";

/** "3 of 8" progress and the item tiles. Each tile turns into a green tick as soon as it is filled.
 * Tiles show the item's name and value in words (owner: icons alone are not understood by the users). */
export function ItemTiles() {
  const { t, values, filled, confirmKey, toCheck, target, pick } = useAppCtx();
  const total = FIELDS.length;
  return (
    <>
      <div style={{ display: "flex", alignItems: "center", gap: 10, margin: "0 0 16px" }}>
        <div className="progress"><div style={{ width: `${(filled / total) * 100}%` }} /></div>
        <span className="muted" style={{ fontSize: 15 }}>{t("progress", { n: filled, total })}</span>
      </div>
      <div className="ci-g">
        {FIELDS.map((f) => {
          const v = values[f.key];
          const hv = v !== undefined;
          // "?" on every answer still waiting for "Is this right?" (not only the one asked now)
          const ck = confirmKey === f.key || toCheck.includes(f.key);
          const sel = target === f.key;
          const cls = ck ? "chk" : hv ? "ok" : "miss";
          // show() already gives "Prefer not to say" for gender and "Not given" for other skipped items
          const text = hv || ck ? show(f.key, v, t) : sel ? t("waiting") : t("tapToAdd");
          return (
            <button key={f.key} className={`ci${hv ? " d" : ""}${sel ? " sel" : ""}${ck ? " c" : ""}`} onClick={() => pick(f.key)}>
              <span className={`dot2 ${cls}`}>
                {ck ? <b style={{ fontSize: 15 }}>?</b> : <Icon name={hv ? "check" : f.icon} size={16} />}
              </span>
              <span style={{ minWidth: 0, flex: 1 }}>
                <span className="cl1">{t(`f.${f.key}.label` as MessageKey)}</span>
                <span className="cv" style={hv || ck ? undefined : { color: "var(--saffron-ink)" }}>{text}</span>
              </span>
            </button>
          );
        })}
      </div>
      <div className="muted" style={{ fontSize: 13, margin: "8px 2px 0" }}>{t("tapItemHint")}</div>
    </>
  );
}
