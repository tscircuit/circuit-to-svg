import type { SimulationPcbTraceCrossSection } from "circuit-json"
import { formatMeasurement } from "./format-measurement"

/** One label and its formatted reading in the property table. */
export type CrossSectionPropertyRow = [label: string, reading: string]

/** Millimetres per metre, for Circuit JSON lengths shown in SI units. */
const MM_PER_METER = 1000

/** Rows for the span's own conductor: geometry, dielectrics and the first recorded per-metre matrices. */
export function createCrossSectionPropertyRows({
  crossSection,
}: {
  crossSection: SimulationPcbTraceCrossSection
}): CrossSectionPropertyRow[] {
  const conductorIndex = crossSection.conductors.findIndex(
    (conductor) => conductor.pcb_trace_id === crossSection.pcb_trace_id,
  )
  const conductor = crossSection.conductors[conductorIndex]!
  const lengthMm = Math.hypot(
    crossSection.end.x - crossSection.start.x,
    crossSection.end.y - crossSection.start.y,
  )
  const rows: CrossSectionPropertyRow[] = [
    ["Layer", crossSection.layer],
    [
      "Length",
      formatMeasurement({ value: lengthMm / MM_PER_METER, unit: "m" }),
    ],
    [
      "Width",
      formatMeasurement({ value: conductor.width / MM_PER_METER, unit: "m" }),
    ],
    [
      "Copper",
      formatMeasurement({
        value: conductor.thickness / MM_PER_METER,
        unit: "m",
      }),
    ],
  ]
  for (const [index, layer] of crossSection.dielectric_layers.entries()) {
    let label = "Dielectric"
    if (crossSection.dielectric_layers.length > 1)
      label = `Dielectric ${index + 1}`
    const thickness = formatMeasurement({
      value: layer.thickness / MM_PER_METER,
      unit: "m",
    })
    rows.push([label, `${thickness} · εr ${layer.relative_permittivity}`])
  }
  const matrices = crossSection.matrices?.[0]
  if (!matrices) return rows
  const diagonal = (matrix: number[][]) =>
    matrix[conductorIndex]![conductorIndex]!
  rows.push(
    [
      "Frequency",
      formatMeasurement({ value: matrices.frequency_hz, unit: "Hz" }),
    ],
    [
      "Resistance",
      formatMeasurement({
        value: diagonal(matrices.resistance_ohms_per_meter),
        unit: "Ω/m",
      }),
    ],
    [
      "Inductance",
      formatMeasurement({
        value: diagonal(matrices.inductance_henries_per_meter),
        unit: "H/m",
      }),
    ],
    [
      "Conductance",
      formatMeasurement({
        value: diagonal(matrices.conductance_siemens_per_meter),
        unit: "S/m",
      }),
    ],
    [
      "Capacitance",
      formatMeasurement({
        value: diagonal(matrices.capacitance_farads_per_meter),
        unit: "F/m",
      }),
    ],
  )
  return rows
}
