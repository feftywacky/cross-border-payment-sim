import type { Catalog, ComparisonRequest, ComparisonResponse } from "@sim/contracts";

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`/api/v1${path}`, { ...init, headers: { "content-type": "application/json", ...(init?.headers ?? {}) } });
  if (!res.ok) {
    let msg = `${res.status} ${res.statusText}`;
    try {
      const body = await res.json();
      if (typeof body.detail === "string") msg = body.detail;
    } catch {
      /* non-JSON error body */
    }
    throw new ApiError(res.status, msg);
  }
  return res.json() as Promise<T>;
}

export const api = {
  catalog: () => call<Catalog>("/catalog"),
  /** Live pricing: not persisted server-side, so it is cheap to poll. */
  compare: (req: ComparisonRequest, signal?: AbortSignal) =>
    call<ComparisonResponse>("/comparisons?persist=false", { method: "POST", body: JSON.stringify(req), signal }),
};
