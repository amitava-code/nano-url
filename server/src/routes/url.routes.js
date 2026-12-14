import express from 'express';

import { createShortUrl, deleteUrl, getAllUrls } from '../controllers/url.controller.js';
import { createLimiter, apiLimiter } from '../middlewares/rateLimiter.js';

const router = express.Router()



router.post('/', createLimiter, createShortUrl)

router.get('/',  apiLimiter, getAllUrls)

router.delete('/:id', apiLimiter, deleteUrl)





 export default router