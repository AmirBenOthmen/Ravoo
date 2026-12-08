import { randomUUID } from 'node:crypto'

import { MongoClient } from 'mongodb'

const uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017'
const dbName = process.env.MONGODB_DB || 'ravoo'

let client
let db

export const newId = () => randomUUID()

export async function connect() {
  if (db) return db
  client = new MongoClient(uri)
  await client.connect()
  db = client.db(dbName)
  await ensureIndexes(db)
  return db
}

export async function disconnect() {
  await client?.close()
  client = undefined
  db = undefined
}

export const col = (name) => {
  if (!db) throw new Error('Database not connected')
  return db.collection(name)
}

async function ensureIndexes(database) {
  await Promise.all([
    database.collection('users').createIndex({ email: 1 }, { unique: true }),
    database.collection('pros').createIndex({ slug: 1 }, { unique: true }),
    database.collection('pros').createIndex({ user_id: 1 }),
    database.collection('services').createIndex({ pro_id: 1 }),
    database
      .collection('working_hours')
      .createIndex({ pro_id: 1, day_of_week: 1 }, { unique: true }),
    database.collection('appointments').createIndex({ pro_id: 1 }),
    database.collection('appointments').createIndex({ client_id: 1 }),
    database.collection('portfolio_items').createIndex({ pro_id: 1 }),
    database.collection('reviews').createIndex({ pro_id: 1 }),
    database
      .collection('clients')
      .createIndex({ pro_id: 1, name: 1 }, { unique: true }),
    database
      .collection('pro_client_notes')
      .createIndex({ pro_id: 1, client_name: 1 }, { unique: true }),
    database.collection('expenses').createIndex({ pro_id: 1 }),
    database.collection('payouts').createIndex({ pro_id: 1 }),
    database
      .collection('favorites')
      .createIndex({ user_id: 1, pro_id: 1 }, { unique: true }),
    database
      .collection('messages')
      .createIndex({ pro_id: 1, client_name: 1, created_at: 1 }),
  ])
}

/** Mongo documents use `_id`; the app expects `id`. */
export function out(doc) {
  if (!doc) return null
  const { _id, password_hash: _hash, ...rest } = doc
  return { id: _id, ...rest }
}

export const outAll = (docs) => docs.map(out)
