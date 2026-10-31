export const normalizeCompanyName = (name?: string | null): string =>
  (name || '').trim().toLowerCase();

export const uniqueCompanyNames = (names: Array<string | null | undefined>): string[] => {
  const uniqueNames = new Map<string, string>();

  names.forEach((name) => {
    const trimmedName = name?.trim();
    const normalizedName = normalizeCompanyName(trimmedName);
    if (trimmedName && !uniqueNames.has(normalizedName)) {
      uniqueNames.set(normalizedName, trimmedName);
    }
  });

  return Array.from(uniqueNames.values()).sort((a, b) => a.localeCompare(b));
};
