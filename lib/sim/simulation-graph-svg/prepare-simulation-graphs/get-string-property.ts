export function getStringProperty(
  value: object,
  key: string,
): string | undefined {
  if (!Object.hasOwn(value, key)) return undefined
  const propertyValue = (value as Record<string, unknown>)[key]
  if (typeof propertyValue !== "string") return undefined
  return propertyValue
}
