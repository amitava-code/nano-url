import express from 'express'
import urlRoutes, { redirectToOriginal } from './routes/url.routes.js'

const app = express()

app.use(express.json())

app.use('/api/url', urlRoutes)
app.get('/:code', redirectToOriginal)

export default app