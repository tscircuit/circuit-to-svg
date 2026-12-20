import { escape } from "./draw"
import type { DatasheetBlockTextRun } from "circuit-json"
type TextFields<T> = T extends DatasheetBlockTextRun
  ? Omit<
      T,
      | "type"
      | "datasheet_block_text_run_id"
      | "datasheet_document_id"
      | "parent_datasheet_block_id"
      | "order"
    >
  : never
export type DatasheetInline = TextFields<DatasheetBlockTextRun>

export function assetHref(src: string) {
  const trimmed = src.trim()
  if (/[\u0000-\u001f\u007f]/.test(trimmed)) {
    throw new Error("Unsupported datasheet image URL")
  }
  if (
    /^(?:https?:|data:image\/(?:png|jpeg|webp|gif|svg\+xml)[;,])/i.test(
      trimmed,
    ) ||
    !/^[a-z][\w+.-]*:/i.test(trimmed)
  )
    return escape(trimmed)
  throw new Error("Unsupported datasheet image URL")
}

export function webHref(url: string) {
  const trimmed = url.trim()
  if (/[\u0000-\u001f\u007f]/.test(trimmed)) return "#"
  return escape(/^https?:\/\//i.test(trimmed) ? trimmed : "#")
}

export function anchor(id: string) {
  return (
    "ds-" + Array.from(id, (ch) => ch.codePointAt(0)!.toString(16)).join("-")
  )
}

// Approximate common print-font advances. Wrap at word boundaries and break
// long tokens (part numbers and URLs) so narrow columns retain their bounds.
function advance(text: string, size: number, mono: boolean) {
  if (mono) return text.length * size * 0.62
  let width = 0
  for (const char of text) {
    if (" ilI.,:;!'|".includes(char)) width += 0.29
    else if ("W@%Mm".includes(char)) width += 0.9
    else if (/[A-Z0-9]/.test(char)) width += 0.66
    else width += 0.55
  }
  return size * width
}

export function wrapRuns(runs: DatasheetInline[], width: number, size: number) {
  const lines: DatasheetInline[][] = [[]]
  let used = 0
  const newline = () => {
    lines.push([])
    used = 0
  }
  function append(run: DatasheetInline, text: string) {
    lines[lines.length - 1]!.push({ ...run, text })
    used += advance(text, size, run.format === "code")
  }
  for (const run of runs) {
    for (const token of run.text
      .split(/(\n|[^\S\n]+|[^\s]+)/u)
      .filter(Boolean)) {
      if (token === "\n") {
        newline()
        continue
      }
      const whitespace = !token.trim()
      if (!used && whitespace && run.format !== "code") continue
      const length = advance(token, size, run.format === "code")
      if (used && used + length > width) {
        newline()
        if (whitespace && run.format !== "code") continue
      }
      if (length <= width) append(run, token)
      else
        for (const char of token) {
          if (used && used + advance(char, size, run.format === "code") > width)
            newline()
          append(run, char)
        }
    }
  }
  return lines
}
export function plain(
  text: string,
  format: "plain" | "strong" | "code" = "plain",
): DatasheetInline[] {
  return [{ format, text }]
}
export function textLine(
  runs: DatasheetInline[],
  x: number,
  y: number,
  size: number,
  hrefFor: (target: string) => string,
) {
  const parts = runs.map((run) => {
    const value = escape(run.text)
    switch (run.format) {
      case "ref":
        return `<a href="${escape(hrefFor(run.target_datasheet_block_id))}" fill="#244b70">${value}</a>`
      case "link":
        return `<a href="${webHref(run.href)}" fill="#244b70" text-decoration="underline">${value}</a>`
      case "strong":
        return `<tspan font-weight="bold">${value}</tspan>`
      case "em":
        return `<tspan font-style="italic">${value}</tspan>`
      case "code":
        return `<tspan font-family="monospace">${value}</tspan>`
      case "sub":
      case "sup":
        return `<tspan baseline-shift="${run.format === "sub" ? "sub" : "super"}" font-size="75%">${value}</tspan>`
      default:
        return value
    }
  })
  return `<text x="${x}" y="${y}" font-size="${size}" xml:space="preserve">${parts.join("")}</text>`
}
