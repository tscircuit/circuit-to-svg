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
    const matches = matchSchPortsToSymbolPorts({
      schComponent,
      schPorts,
      symbol: candidate,
    })
    if (
      matches.length < 2 ||
      matches.length !== schPorts.length ||
      matches.length !== candidate.ports.length
    ) {
      continue
    }
    const symbolToSchematicTransform = pointPairsToMatrix(
      matches[1]!.symbolPort,
      matches[1]!.schPort.center,
      matches[0]!.symbolPort,
      matches[0]!.schPort.center,
    )
    const allTerminalsMatch = matches.every(({ schPort, symbolPort }) => {
      if (
        schPort.pin_number !== undefined &&
        !symbolPort.labels.includes(String(schPort.pin_number))
      ) {
        return false
      }
      const terminal = applyToPoint(symbolToSchematicTransform, symbolPort)
      return (
        Math.hypot(
          terminal.x - schPort.center.x,
          terminal.y - schPort.center.y,
        ) <= 1e-6
      )
    })
    if (allTerminalsMatch) return candidate
  }

  return symbol
}
