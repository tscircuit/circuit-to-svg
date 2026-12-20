import type { AnyCircuitElement } from "circuit-json"

export function getSoftwareUsedString(
  circuitJson: AnyCircuitElement[],
): string | undefined {
  for (const element of circuitJson) {
    const metadata = element as {
      type?: unknown
      software_used_string?: unknown
    }
    if (
      metadata.type !== "project_software_metadata" &&
      metadata.type !== "source_project_metadata"
    ) {
      continue
    }
    if (
      typeof metadata.software_used_string === "string" &&
      metadata.software_used_string.trim().length > 0
    ) {
      return metadata.software_used_string.trim()
    }
  }

  return undefined
}
