import type {
  DatasheetBlockPinout,
  DatasheetBlockPlot,
  DatasheetBlockPlotSeries,
} from "circuit-json"

export function escape(value: string | number) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;")
}

export type PinRow = [number, string, string, string]
type Pinout = DatasheetBlockPinout & { pins: PinRow[] }
type PinDiagram = Pinout & { left: Pinout["pins"]; right: Pinout["pins"] }
export function pinDiagram(pinout: Pinout) {
  const pins = [...pinout.pins].sort(([a], [b]) => a - b)
  const split = Math.ceil(pins.length / 2)
  const left = pins.slice(0, split)
  const right = pins.slice(split).reverse()
  const data: PinDiagram =
    pinout.view === "top"
      ? { ...pinout, left, right }
      : { ...pinout, left: right, right: left }
  const rows = Math.max(data.left.length, data.right.length)
  const attributes = `role="img" aria-label="${escape(data.caption)}" xmlns="http://www.w3.org/2000/svg"`
  if (data.outline === "small_outline") {
    const height = 32 * rows + 7
    const halfWidth = Math.max(
      96,
      ...[...data.left, ...data.right].map((pin) => 58 + 10 * pin[1].length),
    )
    const side = (pins: PinDiagram["left"], right: boolean) =>
      pins
        .map((pin, i) => {
          const y = 19 + 32 * i
          return `<rect x="${right ? 31 : -52.5}" y="${y - 8.5}" width="21.5" height="17" fill="#b2b2b2" stroke="#333" stroke-width=".35"/><text x="${right ? 57 : -57}" y="${y + 4.8}" text-anchor="${right ? "start" : "end"}">${escape(pin[1])}</text>`
        })
        .join("")
    const pinOneX = data.view === "top" ? -20 : 20
    return `<svg ${attributes} viewBox="${-halfWidth} -3 ${2 * halfWidth} ${height + 6}"><g font-family="Arial,sans-serif" font-size="13.5">${side(data.left, false)}${side(data.right, true)}<rect x="-31" width="62" height="${height}"/><circle cx="${pinOneX}" cy="9.3" r="4.6" fill="#515151"/><circle cx="${pinOneX}" cy="9.3" r="2.25" fill="#818181"/></g></svg>`
  }

  const labels = [
    ...(data.package_labels ?? []),
    `(${data.view.toUpperCase()} VIEW)`,
  ]
  const top = labels.length * 9.5 + 8
  const bodyHeight = 12.2 * rows + 11
  const height = top + bodyHeight + 2
  const halfWidth = Math.max(
    44,
    ...labels.map((line) => line.length * 2.7),
    ...[...data.left, ...data.right].map((pin) => 30 + 7 * pin[1].length),
  )
  const legend = labels
    .map((line, i) => `<text x="0" y="${7 + i * 9.5}">${escape(line)}</text>`)
    .join("")
  const side = (pins: PinDiagram["left"], right: boolean) =>
    pins
      .map((pin, i) => {
        const y = top + 11.7 + i * 12.2
        // Conventional dual-letter supply rails use a subscript in package diagrams.
        const rail = /^V(CC|DD|SS|EE)$/.exec(pin[1])
        const name = rail
          ? `V<tspan dy="2.2" font-size="4.5">${rail[1]}</tspan>`
          : escape(pin[1])
        return `<rect x="${right ? 21.5 : -25.5}" y="${y - 4.5}" width="4" height="9" fill="none" stroke="currentColor" stroke-width=".85"/><text x="${right ? 17.5 : -17.5}" y="${y + 2.6}" text-anchor="${right ? "end" : "start"}" font-size="8">${pin[0]}</text><text x="${right ? 28.6 : -27}" y="${y + 2.6}" text-anchor="${right ? "start" : "end"}">${name}</text>`
      })
      .join("")
  return `<svg ${attributes} class="dip" width="${2 * halfWidth}pt" height="${height}pt" viewBox="${-halfWidth} 0 ${2 * halfWidth} ${height}"><g fill="#231f20" color="#231f20" font-family="Arial,sans-serif"><g text-anchor="middle" font-size="8" font-weight="bold">${legend}</g><rect x="-21.5" y="${top}" width="43" height="${bodyHeight}" stroke="currentColor" stroke-width="1.4" fill="none"/><path d="M-5 ${top}v4a5 5 0 0 0 10 0v-4" stroke="currentColor" stroke-width="1" fill="none"/><g font-size="9">${side(data.left, false)}${side(data.right, true)}</g></g></svg>`
}

type Plot = DatasheetBlockPlot & { series: DatasheetBlockPlotSeries[] }
export function plot(data: Plot, id: string) {
  if (data.legend === "top_left" || data.legend === "top_right")
    return insetPlot(data, id)
  const left = 58,
    right = 384,
    top = 16,
    bottom = 168
  const project = (
    value: number,
    [lo, hi]: [number, number],
    a: number,
    b: number,
  ) => a + ((value - lo) / (hi - lo)) * (b - a)
  const x = (v: number) => project(v, data.x_domain, left, right)
  const y = (v: number) => project(v, data.y_domain, bottom, top)
  const colors = ["#194d78", "#a13828", "#23705a", "#76528c"]
  const label = (n: number) => String(Number(n.toPrecision(6)))
  const legend = data.series
    .map(
      (s, i) =>
        `<g transform="translate(60 ${222 + i * 15})"><path d="M0 0h20" stroke="${colors[i % colors.length]}" stroke-width="2"/><text x="26" y="3">${escape(s.name)}</text></g>`,
    )
    .join("")
  return `<svg role="img" aria-label="${escape(data.caption)}" viewBox="0 0 408 ${230 + data.series.length * 15}" xmlns="http://www.w3.org/2000/svg"><defs><clipPath id="${escape(id)}-plot"><rect x="${left}" y="${top}" width="${right - left}" height="${bottom - top}"/></clipPath></defs><g font-family="sans-serif" font-size="10" fill="#26313a">
${data.x_ticks.map((n) => `<path d="M${x(n)} ${top}V${bottom}" stroke="#d9dee1"/><text x="${x(n)}" y="${bottom + 15}" text-anchor="middle">${label(n)}</text>`).join("")}
${data.y_ticks.map((n) => `<path d="M${left} ${y(n)}H${right}" stroke="#d9dee1"/><text x="${left - 7}" y="${y(n) + 3}" text-anchor="end">${label(n)}</text>`).join("")}
<path d="M${left} ${top}V${bottom}H${right}" fill="none" stroke="#26313a"/>
${data.series.map((s, i) => `<polyline clip-path="url(#${escape(id)}-plot)" points="${s.x_values.map((v, index) => `${x(v).toFixed(3)},${y(s.y_values[index]!).toFixed(3)}`).join(" ")}" fill="none" stroke="${colors[i % colors.length]}" stroke-width="2"/>`).join("")}
<text x="221" y="204" text-anchor="middle">${escape(data.x_label)}</text><text transform="translate(14 93) rotate(-90)" text-anchor="middle">${escape(data.y_label)}</text>${legend}</g></svg>`
}

/** A chart with its legend inside the axes fits groups of two or more plots per row. */
function insetPlot(data: Plot, id: string) {
  const left = 40,
    right = 226,
    top = 7,
    bottom = 149
  const project = (
    v: number,
    [lo, hi]: [number, number],
    a: number,
    b: number,
  ) => a + ((v - lo) / (hi - lo)) * (b - a)
  const x = (v: number) => project(v, data.x_domain, left, right)
  const y = (v: number) => project(v, data.y_domain, bottom, top)
  const colors = ["#111111", "#c21b23", "#175766", "#00a8b7", "#825e99"]
  const clip = escape(id) + "-axes"
  const ticks = (n: number) => String(Number(n.toPrecision(5)))
  const strokes = data.series
    .map(
      (s, i) =>
        `<polyline clip-path="url(#${clip})" points="${s.x_values.map((v, index) => x(v).toFixed(2) + "," + y(s.y_values[index]!).toFixed(2)).join(" ")}" fill="none" stroke="${colors[i % colors.length]}" stroke-width="1"/>`,
    )
    .join("")
  const legendWidth = Math.max(
    37,
    ...data.series.map((s) => s.name.length * 4 + 23),
  )
  const legendLeft =
    data.legend === "top_right" ? right - legendWidth - 2 : left + 3
  const legend = data.series
    .map(
      (s, i) =>
        `<path d="M${legendLeft + 2} ${14 + i * 9}h13" stroke="${colors[i % colors.length]}"/><text x="${legendLeft + 18}" y="${16 + i * 9}" font-size="6.8">${escape(s.name)}</text>`,
    )
    .join("")
  return `<svg role="img" aria-label="${escape(data.caption)}" viewBox="0 0 235 179" xmlns="http://www.w3.org/2000/svg"><defs><clipPath id="${clip}"><rect x="${left}" y="${top}" width="${right - left}" height="${bottom - top}"/></clipPath></defs><g font-family="Arial,sans-serif" font-size="8" fill="#111">
    ${data.x_ticks.map((t) => `<path d="M${x(t)} ${top}V${bottom}" stroke="#666" stroke-width=".45"/><text x="${x(t)}" y="${bottom + 10}" text-anchor="middle">${ticks(t)}</text>`).join("")}
    ${data.y_ticks.map((t) => `<path d="M${left} ${y(t)}H${right}" stroke="#666" stroke-width=".45"/><text x="${left - 4}" y="${y(t) + 2.5}" text-anchor="end">${ticks(t)}</text>`).join("")}
    <rect x="${left}" y="${top}" width="${right - left}" height="${bottom - top}" fill="none" stroke="#222" stroke-width=".75"/>${strokes}
    <rect x="${legendLeft}" y="8" width="${legendWidth}" height="${data.series.length * 9 + 3}" fill="#fff" fill-opacity=".91"/>${legend}
    <text x="133" y="173" text-anchor="middle">${escape(data.x_label)}</text><text transform="translate(9 80) rotate(-90)" text-anchor="middle">${escape(data.y_label)}</text></g></svg>`
}
