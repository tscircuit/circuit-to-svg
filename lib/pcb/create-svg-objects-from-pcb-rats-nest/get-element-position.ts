import type { AnyCircuitElement } from "circuit-json"
import { cju } from "@tscircuit/circuit-json-util"

interface Position {
  x: number
  y: number
}

export const getElementPosition = (
  id: string,
  circuitJson: AnyCircuitElement[],
): Position | null => {
  const db = cju(circuitJson)

  const pcbSmtpad = db.pcb_smtpad.get(id)
  if (pcbSmtpad) {
    if ("x" in pcbSmtpad && "y" in pcbSmtpad) {
      return { x: pcbSmtpad.x, y: pcbSmtpad.y }
    }
    if ("points" in pcbSmtpad && pcbSmtpad.points.length > 0) {
      const xs = pcbSmtpad.points.map((pt) => pt.x)
      const ys = pcbSmtpad.points.map((pt) => pt.y)
      return {
        x: (Math.min(...xs) + Math.max(...xs)) / 2,
        y: (Math.min(...ys) + Math.max(...ys)) / 2,
      }
    }
  }

  const pcbPlatedHole = db.pcb_plated_hole.get(id)
  if (pcbPlatedHole && "x" in pcbPlatedHole && "y" in pcbPlatedHole) {
    return { x: pcbPlatedHole.x, y: pcbPlatedHole.y }
  }

  const pcbPort = db.pcb_port.get(id)
  if (pcbPort) {
    return { x: pcbPort.x, y: pcbPort.y }
  }

  const pcbVia = db.pcb_via.get(id)
  if (pcbVia) {
    return { x: pcbVia.x, y: pcbVia.y }
  }

  return null
}
