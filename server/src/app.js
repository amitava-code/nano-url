import express from 'express'
import urlRoutes from './routes/url.routes.js'
import { redirectToOriginal } from './controllers/url.controller.js'

const app = express()

app.use(express.json())

app.use('/api/url', urlRoutes)
app.get('/:code', redirectToOriginal)

export default app