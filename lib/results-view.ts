export type ResultsView = "list" | "map";

export function parseResultsView(raw: unknown): ResultsView {
  return raw === "map" ? "map" : "list";
}
