// The Skills section's addresses: `/parent/skills/<strand>` and `/parent/skills/<strand>/<skill>`.

export const skillPath = (strand: string, skill?: string): string =>
  `/parent/skills/${encodeURIComponent(strand)}${skill ? `/${encodeURIComponent(skill)}` : ''}`;
