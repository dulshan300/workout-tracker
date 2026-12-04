import { currentUser } from '../_lib/auth.js'
import { error, handle, json } from '../_lib/http.js'

export const GET = handle(async (req) => {
  const user = await currentUser(req)
  if (!user) return error(401, 'Not signed in.')
  return json({ user })
})
