import { el } from "./dom";
import type { BlockType, Node } from "./model";

const shapes: Record<BlockType | "folder" | "opened", string> = {
  OB: "M13.5 6A5.7 5.7 0 1 0 13 11 M13.5 2.5V6H10 M8 5v3l2 1.5",
  FC: "M2 12h1.2C6 12 4.5 3 8 3h1 M2.5 7H8 M9 9l4.5 4.5 M13.5 9 9 13.5",
  FB: "M4 2.5h8v11H4Z M1 5h3M1 8h3M1 11h3M12 5h3M12 11h3 M7 5.5h2",
  DB: "M2.5 4C2.5 1 13.5 1 13.5 4S2.5 7 2.5 4V12C2.5 15 13.5 15 13.5 12V4M2.5 8C2.5 11 13.5 11 13.5 8",
  UDT: "M2 2h4v4H2Z M4 6v6h4 M4 8h4 M9 6.5h5v3H9Z M9 11h5v3H9Z",
  TAGS: "M2 2.5h12v11H2Z M2 6h12M2 9.8h12M6 6v7.5",
  OTHER: "M3 1.75h6.5L13 5.25v9H3ZM9 2v4h4M6 9h4M6 11.5h3",
  folder: "M1.5 4V3h5l1.5 2h6.5v8H1.5ZM2 7h12",
  opened: "M1.5 12.5V3H6l2 2h5v2M1.5 13l2-6h11.25l-2 6Z",
};

export function blockIcon(n: Node, open = false) {
  const folder = n.kind === "group";
  const kind = folder ? (open ? "opened" : "folder") : n.blockType;
  const icon = el(
    "span",
    "node-icon " + kind.toLowerCase() + (n.safety ? " safety" : ""),
  );
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("viewBox", "0 0 16 16");
  svg.setAttribute("aria-hidden", "true");
  const path = document.createElementNS(ns, "path");
  path.setAttribute("d", shapes[kind] || shapes.OTHER);
  svg.append(path);
  icon.append(svg);
  if (folder) icon.setAttribute("aria-hidden", "true");
  else {
    const type = (n.safety ? "F-" : "") + (kind === "OTHER" ? "…" : kind);
    icon.dataset.label = type;
    icon.title = kind === "OTHER" ? "OTHER" : type;
    icon.setAttribute("role", "img");
    icon.setAttribute("aria-label", icon.title);
  }
  return icon;
}
