export function json(data: unknown, init: ResponseInit = {}): Response {
  const headers = new Headers(init.headers)
  headers.set('content-type', 'application/json')
  headers.set('cache-control', 'no-store')
  return new Response(JSON.stringify(data), { ...init, headers })
}

export function error(status: number, message: string): Response {
  return json({ error: message }, { status })
}

export async function readJson<T>(req: Request): Promise<Partial<T> | null> {
  try {
    const body = await req.json()
    return body && typeof body === 'object' ? (body as Partial<T>) : null
  } catch {
    return null
  }
}

/** Wraps a handler so unexpected errors become a 500 without leaking details. */
export function handle(fn: (req: Request) => Promise<Response>) {
  return async (req: Request) => {
    try {
      return await fn(req)
    } catch (err) {
      console.error(err)
      return error(500, 'Something went wrong. Please try again.')
    }
  }
}
