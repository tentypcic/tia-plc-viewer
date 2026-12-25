import { el } from "./dom";
import type { BlockType, Node } from "./model";

const shapes: Partial<Record<BlockType, string>> = {
  OTHER: "M3 1.75h6.5L13 5.25v9H3ZM9 2v4h4M6 9h4M6 11.5h3",
};

export function blockIcon(n: Node, open = false) {
  const folder = n.kind === "group";
  const kind = folder ? (open ? "opened" : "folder") : n.blockType;
  const icon = el(
    "span",
    "node-icon " + kind.toLowerCase() + (n.safety ? " safety" : ""),
  );
  if (folder) {
    const category =
      n.blockType === "TAGS" || n.name === "PLC tags"
        ? "variables"
        : n.blockType === "UDT" || n.name === "PLC data types"
          ? "types"
          : n.name === "Program blocks"
            ? "program"
            : "group";
    icon.classList.add("tree-symbol", "folder-" + category);
    icon.setAttribute("aria-hidden", "true");
    return icon;
  }
  const shape = shapes[n.blockType];
  if (shape) {
    const ns = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(ns, "svg");
    svg.setAttribute("viewBox", "0 0 16 16");
    svg.setAttribute("aria-hidden", "true");
    const path = document.createElementNS(ns, "path");
    path.setAttribute("d", shape);
    svg.append(path);
    icon.append(svg);
  } else
    icon.classList.add(
      kind === "UDT" || kind === "TAGS" ? "tree-symbol" : "plc-module",
    );
  const type = (n.safety ? "F-" : "") + (kind === "OTHER" ? "…" : kind);
  icon.dataset.label = type;
  icon.title = kind === "OTHER" ? "OTHER" : type;
  icon.setAttribute("role", "img");
  icon.setAttribute("aria-label", icon.title);
  return icon;
}
