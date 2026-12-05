export function formInput(formData: FormData) {
  if (!(formData instanceof FormData)) return null;
  const fields = [...formData.entries()].filter(
    ([key]) => !key.startsWith("$ACTION_"),
  );
  return new Set(fields.map(([key]) => key)).size === fields.length
    ? Object.fromEntries(fields)
    : null;
}

export function versionField(value: FormDataEntryValue | undefined) {
  return typeof value === "string" && /^[1-9]\d{0,9}$/.test(value)
    ? Number(value)
    : null;
}
