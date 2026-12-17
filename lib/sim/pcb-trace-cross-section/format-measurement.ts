const SI_PREFIXES = [
  { factor: 1e9, prefix: "G" },
  { factor: 1e6, prefix: "M" },
  { factor: 1e3, prefix: "k" },
  { factor: 1, prefix: "" },
  { factor: 1e-3, prefix: "m" },
  { factor: 1e-6, prefix: "µ" },
  { factor: 1e-9, prefix: "n" },
  { factor: 1e-12, prefix: "p" },
] as const

/** Significant figures shown for every recorded value. */
const SIGNIFICANT_FIGURES = 4

/** Format an SI value with the largest prefix that keeps it at or above one, e.g. `310 nH/m`. */
export function formatMeasurement({
  value,
  unit,
}: {
  value: number
  unit: string
}): string {
  if (value === 0) return `0 ${unit}`
  const absoluteValue = Math.abs(value)
  let prefix: (typeof SI_PREFIXES)[number] =
    SI_PREFIXES[SI_PREFIXES.length - 1]!
  for (const candidate of SI_PREFIXES) {
    if (absoluteValue >= candidate.factor) {
      prefix = candidate
      break
    }
  }
  const scaledValue = Number(
    (value / prefix.factor).toPrecision(SIGNIFICANT_FIGURES),
  )
  return `${scaledValue} ${prefix.prefix}${unit}`
}
