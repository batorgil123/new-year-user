// Backend (NestJS) API-тай холбогдох туслах функцүүд

export const API_URL =
  process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api';
//ss
/** HTTP статусыг хамт хадгалдаг алдаа (401 гэх мэтийг ялгахад) */
export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message?: string,
  ) {
    super(message ?? `API алдаа: ${status}`);
  }
}

const authHeader = (token?: string): Record<string, string> =>
  token ? { Authorization: `Bearer ${token}` } : {};

async function parse<T>(res: Response): Promise<T> {
  if (!res.ok) {
    let message: string | undefined;
    try {
      message = ((await res.json()) as { message?: string }).message;
    } catch {
      // body JSON биш байж болно
    }
    throw new ApiError(res.status, message);
  }
  return res.json() as Promise<T>;
}

export async function apiGet<T>(path: string, token?: string): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, {
    headers: authHeader(token),
    cache: 'no-store',
  });
  return parse<T>(res);
}

export async function apiPost<T>(
  path: string,
  body: unknown,
  token?: string,
): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeader(token) },
    body: JSON.stringify(body),
    cache: 'no-store',
  });
  return parse<T>(res);
}
