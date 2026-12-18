const DHAKA_OFFSET_MS = 6 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

export const startOfDayDhaka = (date) => {
  const shifted = new Date(date.getTime() + DHAKA_OFFSET_MS);
  shifted.setUTCHours(0, 0, 0, 0);
  return new Date(shifted.getTime() - DHAKA_OFFSET_MS);
};

export const startOfTomorrowDhaka = () =>
  new Date(startOfDayDhaka(new Date()).getTime() + DAY_MS);

export const toDhakaDayStart = (input) => {
  if (typeof input !== "string" || input.trim() === "") return null;

  const value = input.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const date = new Date(`${value}T00:00:00+06:00`);
    return Number.isNaN(date.getTime()) ? null : date;
  }

  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : startOfDayDhaka(date);
};

export const isHarvestPassed = (harvestDate) =>
  Date.now() >= new Date(harvestDate).getTime() + DAY_MS;
