import { button, el, modal, download } from "./dom";
import {
  tiaReferences,
  parseTia,
  resolveTiaCall,
  type TiaReference,
} from "./tia";
import type { Project } from "./model";

export function inspect(
  p: Project,
  pl: boolean,
  jump: (ref: TiaReference) => void,
  open: (id: string) => void,
) {
  const tr = (a: string, b: string) => (pl ? a : b);
  const body = el("div", "dialog-body inspection");
  const dialog = modal(tr("Analiza projektu", "Project analysis"), body);
  const { references, skipped } = tiaReferences(p);
  const docs = p.documents.filter(
    (d) => d.text && /\.(xml|scl)$/i.test(d.name),
  );
  const names = new Map(p.nodes.map((n) => [n.id, n.name]));
  const calls = references.filter((r) => r.usage === "CALL");
  const writers = new Map<string, TiaReference[]>();
  const tags: string[][] = [];
  const sections = el("div", "inspection-sections");
  const group = (title: string) => {
    const item = el("details");
    item.append(el("summary", "", title));
    sections.append(item);
    return item;
  };
  const issues = group(
    tr("Źródła wymagające sprawdzenia", "Sources to review"),
  );
  const tree = group(tr("Wywołania bloków", "Block calls"));
  const writes = group(tr("Wiele miejsc zapisu", "Multiple write locations"));
  const unknown = group(tr("Nierozpoznany dostęp", "Unknown access"));
  const row = (r: TiaReference) =>
    button(
      r.block + " · " + (r.line ? "L" : "NW ") + r.network + " → " + r.symbol,
      () => {
        dialog.close();
        jump(r);
      },
      "inspect-row",
    );
  for (const d of docs) {
    if (p.nodes.find((n) => n.id === d.nodeId)?.blockType === "OTHER") {
      issues.append(
        button(
          d.name,
          () => {
            dialog.close();
            open(d.id);
          },
          "inspect-row",
        ),
      );
      continue;
    }
    if (!/\.xml$/i.test(d.name)) continue;
    try {
      const { root } = parseTia(d.text!);
      for (const tag of root.getElementsByTagNameNS("*", "SW.Tags.PlcTag")) {
        const get = (key: string) =>
          tag.getElementsByTagNameNS("*", key)[0]?.textContent || "";
        tags.push([
          get("Name"),
          get("LogicalAddress"),
          get("DataTypeName"),
          d.name,
        ]);
      }
      for (const [i, src] of Array.from(
        root.getElementsByTagNameNS("*", "NetworkSource"),
      ).entries()) {
        if (
          src.children.length &&
          !["FlgNet", "StructuredText"].includes(
            src.firstElementChild!.localName,
          )
        )
          issues.append(
            button(
              d.name +
                " · NW " +
                (i + 1) +
                " · " +
                src.firstElementChild!.localName,
              () => {
                dialog.close();
                open(d.id);
              },
              "inspect-row",
            ),
          );
      }
    } catch {
      issues.append(
        button(
          d.name,
          () => {
            dialog.close();
            open(d.id);
          },
          "inspect-row",
        ),
      );
    }
  }
  for (const r of references) {
    if (r.usage.includes("?")) {
      if (unknown.childElementCount <= 100) unknown.append(row(r));
      continue;
    }
    if (!r.usage.includes("W")) continue;
    const key =
      (r.symbol.startsWith("#") ? r.nodeId + ":" : "") + r.symbol.toLowerCase();
    const list = writers.get(key) || [];
    list.push(r);
    writers.set(key, list);
  }
  for (const list of writers.values())
    if (list.length > 1) {
      const box = el("details");
      box.append(el("summary", "", list[0].symbol + " (" + list.length + ")"));
      for (const r of list) box.append(row(r));
      writes.append(box);
    }
  const outgoing = new Map<string, TiaReference[]>();
  for (const c of calls) {
    const list = outgoing.get(c.docId) || [];
    list.push(c);
    outgoing.set(c.docId, list);
  }
  const branch = (id: string, path: Set<string>) => {
    const box = el("details");
    box.append(
      el(
        "summary",
        "",
        names.get(p.documents.find((d) => d.id === id)!.nodeId) || "",
      ),
    );
    if (path.has(id)) {
      box.append(el("p", "muted", tr("Powtórne wywołanie", "Repeated call")));
      return box;
    }
    box.ontoggle = () => {
      if (!box.open || box.childElementCount > 1) return;
      for (const c of outgoing.get(id) || []) {
        const line = el("div", "inspect-call");
        line.append(row(c));
        const targets = ["FB", "FC"]
          .map((k) => resolveTiaCall(p, c.symbol, k))
          .filter(Boolean);
        if (targets.length === 1) {
          const target = targets[0]!;
          line.append(
            button(
              tr("Otwórz", "Open"),
              () => {
                dialog.close();
                open(target.id);
              },
              "button small",
            ),
          );
          box.append(line);
          if (outgoing.has(target.id))
            box.append(branch(target.id, new Set(path).add(id)));
        } else {
          line.append(
            el(
              "span",
              "muted",
              tr("Brak jednoznacznego celu", "Unresolved target"),
            ),
          );
          box.append(line);
        }
      }
    };
    return box;
  };
  for (const id of outgoing.keys()) tree.append(branch(id, new Set()));
  for (const item of [issues, tree, writes, unknown]) {
    item.firstElementChild!.append(
      " · " +
        (item.childElementCount - 1) +
        (item === unknown && item.childElementCount > 100 ? " (max)" : ""),
    );
  }
  issues.open = issues.childElementCount > 1;
  tree.open = true;
  body.append(
    el(
      "b",
      "",
      docs.length +
        " XML/SCL · " +
        calls.length +
        " CALL · " +
        references.length +
        tr(" odwołań", " references"),
    ),
    el(
      "p",
      "muted",
      tr(
        "Analiza statyczna dostępnych źródeł. SCL jest analizowany częściowo. Wyniki nie obejmują zapisów z HMI ani wszystkich dostępów pośrednich.",
        "Static analysis of available sources. Partial SCL support. HMI writes and indirect access may be missing.",
      ) +
        " " +
        tr("Pominięte XML", "Skipped XML") +
        " · " +
        skipped,
    ),
  );
  if (tags.length)
    body.append(
      button(
        tr("Eksport zmiennych PLC", "Export PLC tags") +
          " · CSV (" +
          tags.length +
          ")",
        () => {
          const csv = [["Name", "Address", "Type", "Source"], ...tags]
            .map((a) =>
              a
                .map(
                  (v) =>
                    '"' +
                    (/^[=+@\-\t\r]/.test(v) ? "'" : "") +
                    v.replaceAll('"', '""') +
                    '"',
                )
                .join(";"),
            )
            .join("\r\n");
          download("PLC-tags.csv", "\uFEFF" + csv, "text/csv;charset=utf-8");
        },
      ),
    );
  body.append(sections);
}
