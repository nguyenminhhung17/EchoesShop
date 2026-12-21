export const API_BASE = import.meta.env.VITE_API_URL?.trim() || ''

export async function api<T>(path: string, init: RequestInit = {}, token = ''): Promise<T> {
  const headers = new Headers(init.headers)
  if (token) headers.set('Authorization', `Bearer ${token}`)

  if (init.body != null && !(init.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json')
  }

  let response: Response
  try {
    response = await fetch(`${API_BASE}${path}`, { ...init, headers })
  } catch (error) {
    if (error instanceof TypeError) {
      throw new Error('Không thể kết nối API. Hãy kiểm tra backend đang chạy tại http://localhost:5000.')
    }
    throw error
  }

  if (!response.ok) {
    const body = await response.text()
    let message = body
    try {
      const error = JSON.parse(body) as { message?: unknown; title?: unknown }
      if (typeof error.message === 'string') message = error.message
      else if (typeof error.title === 'string') message = error.title
    } catch(error) {
      if (!(error instanceof SyntaxError)) throw error
    }
    message ||= `Yêu cầu thất bại (${response.status})`
    throw new Error(message)
  }

  return (response.status === 204 ? null : await response.json()) as T
}
