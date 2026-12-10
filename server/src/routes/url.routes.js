import express from 'express';

import { createShortUrl, deleteUrl, getAllUrls } from '../controllers/url.controller.js';

const router = express.Router()



router.post('/', createShortUrl)

router.get('/', getAllUrls)

router.delete('/:id', deleteUrl)





 export default router