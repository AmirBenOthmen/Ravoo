import jwt from 'jsonwebtoken'

import { col } from './db.js'

const DEV_SECRET = 'ravoo-dev-secret-change-me'
const secret = process.env.JWT_SECRET || DEV_SECRET

if (secret === DEV_SECRET && process.env.NODE_ENV === 'production') {
  throw new Error('JWT_SECRET must be set in production')
}

export const signToken = (userId) =>
  jwt.sign({ sub: userId }, secret, { expiresIn: '30d' })

export class HttpError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}

/** Attaches `req.user` when a valid bearer token is present; never rejects. */
export async function readUser(req, _res, next) {
  const header = req.headers.authorization || ''
  const token = header.startsWith('Bearer ') ? header.slice(7) : null
  req.user = null
  if (token) {
    try {
      const payload = jwt.verify(token, secret)
      req.user = await col('users').findOne({ _id: payload.sub })
    } catch {
      req.user = null
    }
  }
  next()
}

export function requireUser(req, _res, next) {
  if (!req.user) return next(new HttpError(401, 'Please sign in first'))
  next()
}

/** The pro business owned by the signed-in user, or null. */
export const proOf = (user) =>
  user ? col('pros').findOne({ user_id: user._id }) : null

/** Rejects unless the signed-in user owns a pro profile; sets `req.pro`. */
export async function requirePro(req, _res, next) {
  try {
    if (!req.user) throw new HttpError(401, 'Please sign in first')
    const pro = await proOf(req.user)
    if (!pro) throw new HttpError(403, 'Create your pro profile first')
    req.pro = pro
    next()
  } catch (error) {
    next(error)
  }
}
