/** Fail closed when admin credentials have not been configured. */
export function isAdminRequest(headers: Headers): boolean {
  const username = process.env.ADMIN_USERNAME
  const password = process.env.ADMIN_PASSWORD
  const authorization = headers.get("authorization")
  if (!username || !password || !authorization?.startsWith("Basic ")) return false
  try {
    const decoded = atob(authorization.slice(6))
    const expected = `${username}:${password}`
    let difference = decoded.length ^ expected.length
    for (let i = 0; i < expected.length; i++) difference |= (decoded.charCodeAt(i) || 0) ^ expected.charCodeAt(i)
    return difference === 0
  } catch { return false }
}
