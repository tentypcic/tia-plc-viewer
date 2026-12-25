import { blockIcon } from "./block-icons";
import { append, button, el, field, modal, selectField } from "./dom";
import { translator, type Lang } from "./i18n";
import {
  newNode,
  TYPES,
  type BlockType,
  type Node,
  type Project,
} from "./model";

export function blockDialog(
  project: Project,
  node: Node | undefined,
  selected: string | null,
  paths: { value: string; label: string }[],
  lang: Lang,
  save: (entry: Node, open: boolean) => Promise<void>,
) {
  const t = translator(lang);
  const tr = (pl: string, en: string) => (lang === "pl" ? pl : en);
  const title: Record<BlockType, string> = {
    OB: tr("Blok organizacyjny", "Organization block"),
    FB: tr("Blok funkcyjny", "Function block"),
    FC: tr("Funkcja", "Function"),
    DB: tr("Blok danych", "Data block"),
    UDT: tr("Typ danych", "Data type"),
    TAGS: tr("Tabela zmiennych", "Tag table"),
    OTHER: tr("Inny", "Other"),
  };
  const help: Record<BlockType, string> = {
    OB: tr(
      "Sterownik wywołuje blok cyklicznie lub w odpowiedzi na zdarzenie.",
      "The controller calls this block cyclically or in response to an event.",
    ),
    FB: tr(
      "Przechowuje stan między wywołaniami w danych instancji.",
      "Retains its state between calls in instance data.",
    ),
    FC: tr(
      "Wykonuje operacje bez własnej pamięci statycznej.",
      "Performs operations without its own static memory.",
    ),
    DB: tr(
      "Przechowuje dane globalne lub dane instancji bloku FB.",
      "Stores global data or the instance data of an FB.",
    ),
    UDT: tr(
      "Definiuje strukturę danych wielokrotnego użytku.",
      "Defines a reusable data structure.",
    ),
    TAGS: tr(
      "Grupuje zmienne PLC i ich adresy.",
      "Groups PLC tags and addresses.",
    ),
    OTHER: tr(
      "Pozwala dołączyć pozostałe dokumenty projektu.",
      "Holds other project documents.",
    ),
  };
  const active = project.nodes.find((n) => n.id === selected);
  const parentId = active?.kind === "group" ? active.id : active?.parentId;
  const folder = (type: BlockType) =>
    project.nodes.find(
      (n) =>
        n.kind === "group" &&
        n.parentId === null &&
        n.name ===
          (type === "UDT"
            ? "PLC data types"
            : type === "TAGS"
              ? "PLC tags"
              : "Program blocks"),
    )?.id;
  let kind: BlockType =
    node?.blockType ??
    (active?.kind === "group" && ["UDT", "TAGS"].includes(active.blockType)
      ? active.blockType
      : "FB");
  const name = field(t("name"), "text", node?.name);
  name.input.required = true;
  name.input.placeholder = tr("np. SterowanieNapędem", "e.g. DriveControl");
  const description = field(t("description"), "textarea", node?.description);
  const location = selectField(
    t("parent"),
    paths,
    node ? node.parentId || "" : parentId || folder(kind) || "",
  );
  const defaultFolders = [folder("FB"), folder("UDT"), folder("TAGS")];
  let keepLocation =
    !!node || (!!parentId && !defaultFolders.includes(parentId));
  location.input.onchange = () => {
    keepLocation = true;
  };
  const safety = field(t("safety"), "checkbox");
  const f = safety.input as HTMLInputElement;
  f.checked = !!node?.safety;
  const language = selectField(tr("Język", "Language"), [], "");
  const nr = field(tr("Numer", "Number"), "number");
  const num = nr.input as HTMLInputElement;
  num.required = true;
  num.min = "1";
  num.max = "65535";
  num.step = "1";
  const modes = el("div", "number-modes");
  function mode(label: string, checked: boolean) {
    const item = el("label");
    const input = el("input");
    input.type = "radio";
    input.name = "number-mode";
    input.checked = checked;
    item.append(input, label);
    modes.append(item);
    return input;
  }
  const automatic = mode(tr("Automatycznie", "Automatic"), !node?.blockNumber);
  const manual = mode(tr("Ręcznie", "Manual"), !!node?.blockNumber);
  const numberBox = append(el("div", "number-box"), nr.wrap, modes);
  const form = el("form", "block-form");
  const types = el("div", "block-choices");
  types.setAttribute("role", "radiogroup");
  types.setAttribute("aria-label", t("type"));
  const panel = el("div", "block-settings");
  const hint = el("p", "block-help");
  const summary = el("strong", "block-summary");
  summary.setAttribute("aria-live", "polite");
  const error = el("div", "dialog-error");
  error.setAttribute("role", "alert");
  error.hidden = true;
  const info = append(el("div", "block-info"), summary, hint);
  const row = append(el("div", "block-params"), language.wrap, numberBox);
  append(panel, info, location.wrap, row, safety.wrap, description.wrap);
  const layout = append(el("div", "block-layout"), types, panel);
  const more = el("details", "block-more");
  more.append(
    el("summary", "", tr("Więcej informacji", "More information")),
    el(
      "p",
      "muted",
      tr(
        "Ustawienia dotyczą dokumentacji w PLC Viewer. Zapis nie tworzy kodu ani pliku XML w TIA Portal.",
        "These settings describe the block in PLC Viewer. Saving does not generate code or a TIA Portal XML file.",
      ),
    ),
  );
  const extras = {
    notes: field(t("notes"), "textarea", node?.notes),
    alarmCode: field(t("alarm"), "text", node?.alarmCode),
    remedy: field(t("remedy"), "textarea", node?.remedy),
    sequence: field(t("sequence"), "textarea", node?.sequence),
  };
  if (node) for (const item of Object.values(extras)) more.append(item.wrap);
  const open = field(tr("Dodaj i otwórz", "Add and open"), "checkbox");
  const openInput = open.input as HTMLInputElement;
  openInput.checked = true;
  const ok = el("button", "button primary", t("save"));
  ok.type = "submit";
  const actions = append(
    el("div", "dialog-actions"),
    node ? null : open.wrap,
    button(t("cancel"), () => dialog.close()),
    ok,
  );
  name.wrap.classList.add("block-name");
  append(form, name.wrap, layout, more, error, actions);
  const dialog = modal(node ? t("edit") : t("addBlock"), form);
  dialog.classList.add("block-dialog");
  const used = new Map<string, string>();
  for (const n of project.nodes) {
    if (n.kind !== "block" || n.id === node?.id) continue;
    const suffix = n.name.match(/\[(OB|FB|FC|DB)\s*(\d+)\]\s*$/i);
    const number = n.blockNumber ?? (suffix ? Number(suffix[2]) : null);
    if (number)
      used.set((suffix?.[1].toUpperCase() ?? n.blockType) + number, n.name);
  }
  const numbered = () => ["OB", "FB", "FC", "DB"].includes(kind);
  const languages = () =>
    kind === "DB" || !numbered()
      ? []
      : f.checked
        ? ["F-LAD", "F-FBD"]
        : ["LAD", "FBD", "SCL", "STL", ...(kind === "FB" ? ["GRAPH"] : [])];
  const manualNumbers = new Map<BlockType, string>();
  if (node?.blockNumber) manualNumbers.set(kind, String(node.blockNumber));
  function update() {
    const label = name.input.value.trim();
    const id = kind + (num.value ? String(Number(num.value)) : "");
    const conflict = numbered() && used.get(id);
    const warning = conflict
      ? tr(
          id + " jest już zajęty przez blok " + conflict + ".",
          id + " is already assigned to " + conflict + ".",
        )
      : "";
    num.setCustomValidity(warning);
    num.setAttribute("aria-invalid", String(!!warning));
    error.hidden = !warning;
    error.textContent = warning;
    summary.textContent =
      (label || title[kind]) + (numbered() && num.value ? " [" + id + "]" : "");
    name.input.setCustomValidity(
      name.input.value && !label
        ? tr("Wpisz nazwę bloku.", "Enter a block name.")
        : numbered() && /\[(?:OB|FB|FC|DB)\s*\d+\]$/i.test(label)
          ? tr(
              "Podaj samą nazwę. Numer jest dodawany automatycznie.",
              "Enter only the name. The block number is appended automatically.",
            )
          : "",
    );
  }
  function numberMode() {
    let free = 1;
    while (used.has(kind + free)) free++;
    num.disabled = automatic.checked || !numbered();
    num.value = automatic.checked
      ? String(free)
      : (manualNumbers.get(kind) ?? String(free));
    update();
  }
  let previousLanguage = node?.blockLanguage ?? "LAD";
  language.input.onchange = () => {
    previousLanguage = language.input.value;
  };
  function refreshLanguage() {
    const choices = languages();
    const old = previousLanguage.replace(/^F-/, "");
    language.input.replaceChildren(...choices.map((x) => new Option(x, x)));
    language.input.value =
      choices.find((x) => x.replace(/^F-/, "") === old) ?? choices[0] ?? "";
    language.wrap.hidden = !choices.length;
    language.input.disabled = !choices.length;
  }
  function select(type: BlockType) {
    kind = type;
    if (!keepLocation) location.input.value = folder(type) || parentId || "";
    safety.wrap.hidden = !numbered();
    numberBox.hidden = !numbered();
    row.hidden = !numbered();
    hint.textContent = help[kind];
    refreshLanguage();
    numberMode();
  }
  for (const type of TYPES) {
    const item = el("label", "type-tile");
    const input = el("input");
    input.type = "radio";
    input.name = "block-kind";
    input.value = type;
    input.checked = kind === type;
    input.setAttribute("aria-label", type);
    input.onchange = () => select(type);
    const icon = blockIcon(newNode(type, null, "block", type));
    icon.setAttribute("aria-hidden", "true");
    const caption = append(
      el("span", "type-caption"),
      el("b", "", type),
      el("span", "", title[type]),
    );
    item.append(input, icon, caption);
    types.append(item);
  }
  automatic.onchange = manual.onchange = numberMode;
  num.oninput = () => {
    manualNumbers.set(kind, num.value);
    update();
  };
  name.input.oninput = update;
  f.onchange = refreshLanguage;
  select(kind);

  form.onsubmit = async (e) => {
    e.preventDefault();
    if (ok.disabled) return;
    update();
    if (!form.reportValidity()) return;
    const entry = node ? { ...node } : newNode("", null, "block", kind);
    entry.name = name.input.value.trim();
    entry.description = description.input.value;
    entry.parentId = location.input.value || null;
    entry.blockType = kind;
    entry.safety = numbered() && f.checked;
    if (numbered()) entry.blockNumber = Number(num.value);
    else delete entry.blockNumber;
    if (!language.input.disabled) entry.blockLanguage = language.input.value;
    else delete entry.blockLanguage;
    if (node)
      for (const key of Object.keys(extras) as (keyof typeof extras)[])
        entry[key] = extras[key].input.value;
    ok.disabled = true;
    try {
      await save(entry, openInput.checked);
      dialog.close();
    } catch (err) {
      error.textContent =
        (err as Error).message === "CONFLICT" ? t("conflict") : String(err);
      error.hidden = false;
      ok.disabled = false;
    }
  };
}
