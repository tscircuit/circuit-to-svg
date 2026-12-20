import type { SchematicSheet } from "circuit-json"

export function getDefaultSchematicSheet(
  schematicSheets: SchematicSheet[],
): SchematicSheet | undefined {
  return schematicSheets.reduce<SchematicSheet | undefined>(
    (bestSheet, sheet) => {
      if (!bestSheet) return sheet
      const sheetIndex = sheet.sheet_index
      const bestSheetIndex = bestSheet.sheet_index
      if (sheetIndex === undefined || !Number.isFinite(sheetIndex)) {
        return bestSheet
      }
      if (bestSheetIndex === undefined || !Number.isFinite(bestSheetIndex)) {
        return sheet
      }
      return sheetIndex < bestSheetIndex ? sheet : bestSheet
    },
    undefined,
  )
}
