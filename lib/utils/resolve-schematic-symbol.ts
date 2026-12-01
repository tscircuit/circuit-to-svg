import type { SchematicComponent, SchematicPort } from "circuit-json"
import { symbols, type SchSymbol } from "schematic-symbols"
import { applyToPoint } from "transformation-matrix"
import { matchSchPortsToSymbolPorts } from "./match-sch-ports-with-symbol-ports"
import { pointPairsToMatrix } from "./point-pairs-to-matrix"

/**
 * Match symbol-local terminals to saved schematic-world points (mm, +X right,
 * +Y up). Use older artwork only when every terminal fits without moving wires.
 */
export function resolveSchematicSymbol({
  schComponent,
  schPorts,
}: {
  schComponent: SchematicComponent
  schPorts: SchematicPort[]
}): SchSymbol | undefined {
  const symbol = (symbols as Record<string, SchSymbol | undefined>)[
    schComponent.symbol_name ?? ""
  ]
  if (!symbol?.legacyVariants?.length) return symbol

  for (const candidate of [symbol, ...symbol.legacyVariants]) {
    if (candidate.ports.length !== schPorts.length) continue
    const matches = matchSchPortsToSymbolPorts({
      schComponent,
      schPorts,
      symbol: candidate,
    })
    const [first, second] = matches
    if (!first || !second || matches.length !== schPorts.length) continue

    const symbolToSchematicTransform = pointPairsToMatrix(
      second.symbolPort,
      second.schPort.center,
      first.symbolPort,
      first.schPort.center,
    )
    const allTerminalsMatch = matches.every(({ schPort, symbolPort }) => {
      const { x, y } = applyToPoint(symbolToSchematicTransform, symbolPort)
      const pinMatches =
        schPort.pin_number === undefined ||
        symbolPort.labels.includes(String(schPort.pin_number))
      return (
        pinMatches &&
        Math.hypot(x - schPort.center.x, y - schPort.center.y) <= 1e-6
      )
    })
    if (allTerminalsMatch) return candidate
  }

  return symbol
}
