import { createApp } from './app.js'
import { connect } from './db.js'

const port = Number(process.env.PORT) || 4000

try {
  await connect()
} catch (error) {
  console.error(
    '[ravoo-api] Could not connect to MongoDB. Is it running? Check MONGODB_URI.\n',
    error.message,
  )
  process.exit(1)
}

// Listen on every interface so phones on the same Wi-Fi can reach the API.
createApp().listen(port, '0.0.0.0', () => {
  console.log(`[ravoo-api] listening on http://localhost:${port}`)
})
