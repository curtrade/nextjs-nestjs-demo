// Базовый URL NestJS API. Переменная читается на сервере (Node.js),
// в браузер не попадает — браузер ходит только в Next.js (BFF-паттерн).
const API_URL = process.env.API_URL ?? 'http://localhost:3001';

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export async function apiFetch<T>(
  path: string,
  init: RequestInit & { next?: NextFetchRequestConfig } = {},
): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...init.headers },
  });
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as {
      message?: string | string[];
    } | null;
    const message = Array.isArray(body?.message)
      ? body.message.join('; ')
      : (body?.message ?? res.statusText);
    throw new ApiError(res.status, message);
  }
  return res.json() as Promise<T>;
}
