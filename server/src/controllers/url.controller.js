import generateCode from "../utils/generateCode.js"
import urlModel from "../models/urlmodel.js";
import validateUrl from "../utils/validateUrl.js";
import mongoose from "mongoose";

/**
 * @route   POST /api/url
 * @desc    Create a short URL
 */

const MAX_CODE_ATTEMPTS = 5
const LINK_LIFETIME_SECONDS = 60 * 60 * 24

export const createShortUrl = async (req, res) =>{

    try{
        const { url } = req.body

        const result = validateUrl(url)

        if(!result.valid){
            return res.status(400).json({
                error: result.reason
            })
        }

      const existing = await urlModel.findOne({ originalUrl: result.url})

      if(existing){
        return res.status(200).json({
            message:'Url already shortened',
            data:{
                originalUrl: existing.originalUrl,
                shortCode: existing.shortCode
            }
        })
      }

        let newUrl = null

        for(let i=0; i< MAX_CODE_ATTEMPTS; i++){
            try{
                newUrl = await urlModel.create({
                    originalUrl: result.url,
                    shortCode: generateCode()
                })
                break
            }catch(err){
                if(err.code === 11000) continue
                throw err
            }
        }

        if(!newUrl){
            return res.status(503).json({
                error:'Could not generate a short code , please try again'
            })
        }


        return res.status(201).json({
            message:'URL shortened successfully',
            data:{
                originalUrl: newUrl.originalUrl,
                shortCode: newUrl.shortCode
            }
        })
    } 
    catch(err){
        console.log(err)
        return res.status(500).json({ error: 'Internal server error'})
    }

}

/**
 * @route   GET /api/url
 * @desc    Get all shortened URLs (newest first)
 */
export const getAllUrls = async (req, res) => {
    try {
        const urls = await urlModel.find().sort({ createdAt: -1 })

        return res.status(200).json({
            message: 'URLs fetched successfully',
            data: { urls }
        })
    } catch (err) {
        console.error(err)
        return res.status(500).json({ error: 'Failed to fetch URLs' })
    }
}

/**
 * @route   DELETE /api/url/:id
 * @desc    Delete a URL by its MongoDB _id
 */
export const deleteUrl = async (req, res) => {
    try {
        const { id } = req.params

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({ message: 'Invalid URL id' })
        }

        const url = await urlModel.findByIdAndDelete(id)

        if (!url) {
            return res.status(404).json({ message: 'URL not found' })
        }

        return res.status(200).json({
            message: 'URL deleted successfully'
        })
    } catch (err) {
        console.error(err)
        return res.status(500).json({ error: 'Failed to delete URL' })
    }
}

/**
 * Redirect handler: finds the URL by short code, increments its click
 * count, and redirects to the original URL.
 *
 * Mounted at the ROOT in app.js (not under /api/url) so short links look
 * like http://localhost:3000/<code>
 */
export const redirectToOriginal = async (req, res) => {
    try {
        const { code } = req.params

        const cutoff = new Date(Date.now() - LINK_LIFETIME_SECONDS * 1000)

        const url = await urlModel.findOneAndUpdate(
            { shortCode: code, createdAt: { $gt: cutoff} },
            { $inc: { clicks: 1 } }
        )

        if (!url) {

            const expired = await urlModel.exists({ shortCode: code})
            
            if(expired){
                return res.status(410).json({
                    error:' This link has expired'
                })
            }
            return res.status(404).json({ message: 'No url found by this code' })
        }

        return res.redirect(url.originalUrl)
    } catch (err) {
        console.error(err)
        return res.status(500).json({ error: 'Failed to redirect' })
    }
}

