import { el } from "./dom";
import type { BlockType, Node } from "./model";

const shapes: Partial<Record<BlockType | "folder" | "opened", string>> = {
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
  const shape = shapes[kind];
  if (shape) {
    const ns = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(ns, "svg");
    svg.setAttribute("viewBox", "0 0 16 16");
    svg.setAttribute("aria-hidden", "true");
    const path = document.createElementNS(ns, "path");
    path.setAttribute("d", shape);
    svg.append(path);
    icon.append(svg);
  } else icon.classList.add("plc-module");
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
