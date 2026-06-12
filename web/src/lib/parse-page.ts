// ?page= приходит из URL и не заслуживает доверия: дробное число API
// отвергнет валидацией (IsInt → 400 → error boundary), а гигантское
// вроде 1e99 переполнит skip в БД (500). Всё подозрительное — страница 1.
const MAX_PAGE = 10_000;

export function parsePage(value: string | undefined): number {
  const page = Number(value);
  return Number.isInteger(page) && page >= 1 && page <= MAX_PAGE ? page : 1;
}
