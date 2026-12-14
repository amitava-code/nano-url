import { rateLimit } from 'express-rate-limit'
import rateLimitConfig from '../config/rateLimit.config.js'


const createRateLimiter = ({ windowMs, limit, message}) => 
    rateLimit({
        windowMs,
        limit,
        standardHeaders : 'dreaft-7',
        legacyHeaders: false,


        handler : (req, res) =>{
            const retryAfter = Math.max(
                1,
                Math.ceil((req.rateLimit.resetTime.getTime()- Date.now())/ 1000)
            )

            res.set('Retry-After', String(retryAfter))

            return res.status(429).json({
                error: message,
                retryAfter
            })
        }

    })


// POST /api/url

export const createLimiter = createRateLimiter({
    ...rateLimitConfig.create,
    message:'Too many links created. Please try again later'
})

// GET /api/url, DELETE /api/url/:id

export const apiLimiter = createRateLimiter({
    ...rateLimitConfig.api,
    message: 'Too many requests. Please slow down.',
})

// GET /:code

export const redirectLimiter = createRateLimiter({
    ...rateLimitConfig.redirect,
    message: 'Too many requests. Please slow down.',
})