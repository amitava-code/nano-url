// import express from 'express'
// import generateCode from '../utils/generateCode.js'
// import urlModel from '../models/urlmodel.js'

// const router= express.Router()

// router.post('/', async function (req,res){

//     const{url} = req.body

//     if(!url){
//         return res.status(400).json({
//             error: "please enter a url"
//         })
//     }

//     if((url.startsWith('http://') == false) && (url.startsWith('https://') == false) ){
//         return res.status(400).json({
//             error:"Enter a valid url"
//         })
//     }

//     const code = generateCode()

//     const newUrl = await urlModel.create({
//         originalUrl: url,
//         shortCode: code
//     })

//     return res.status(201).json({
//         message:"URL shortened successfully",
//         data:{
//             originalUrl: newUrl.originalUrl,
//             shortCode: newUrl.shortCode
//         }
//     })




// })


// /**
//  * @GET api/url
//  */

// router.get('/get-me', async function(req,res){

//     const urls = await urlModel.find()

//     return res.status(200).json({
//         message:"URLs fetched successfully",
//         data:{
//             urls,
//         }
//     })



// })

// /**
//  * @Redirect ap/url/:code
//  */

// router.get('/:code', async function (req,res){

//     const {code} = req.params

//     const url = await urlModel.findOne({
//         shortCode: code
//     })

//     if(!url){

//         return res.status(400).json({
//             message:"No url found by this code"
//         })
    
//     }

//     res.redirect(url.originalUrl)

//      await urlModel.findOneAndUpdate({
//         shortCode: code
//     },{
//         $inc: {clicks:1}
//     })
// })


// /**
//  * @DELETE /api/url//:id
//  */

// router.delete("/:id", async function (req, res){

//     const {id} = req.params

//     const url = await urlModel.findById(id)

//     if(!url){
//         return res.status(404).json({
//             messgae:"URL not found"
//         })
//     }


//     await urlModel.findByIdAndDelete(id)

//     return res.status(200).json({
//         message:"URL deleted successfully"
//     })
// })


// export default router


import express from 'express';
import mongoose from 'mongoose';
import generateCode from '../utils/generateCode.js';
import urlModel from '../models/urlmodel.js'

const router = express.Router()

/**
 * @route   POST /api/url
 * @desc    Create a short URL
 * @body    { url: string }  must start with http:// or https://
 */

router.post('/', async function(req, res){

    try{
        const {url} = req.body

        if(!url){
            return res.status(400).json({
                error:'Please enter a url'
            })
        }

        if(!url.startsWith('http://') && !url.startsWith('https://')){
            return res.status(400).json({
                error:'Enter a valid url'
            })
        } 
        
        const code = generateCode()

        const newUrl = await urlModel.create({
            originalUrl: url,
            shortCode: code
        })

        return res.status(201).json({
            message:'URL shortened successfully',
            data:{
                originalUrl: newUrl.originalUrl,
                shortCode: newUrl.shortCode
            }
        })

    }
    catch(err){
        console.error(err)
        return res.status(500).json({
            error:'Internal server error: Enter a valid url'
        })
    }

})
     
/**
 * @route   GET /api/url
 * @desc    Get all shortened URLs (newest first)
 */
router.get('/', async function (req, res) {
    try {
        const urls = await urlModel.find().sort({ createdAt: -1 })

        return res.status(200).json({
            message: "URLs fetched successfully",
            data: { urls }
        })
    } catch (err) {
        console.error(err)
        return res.status(500).json({ error: "Failed to fetch URLs" })
    }
})


/**
 * @route   DELETE /api/url/:id
 * @desc    Delete a URL by its MongoDB _id
 */
router.delete('/:id', async function (req, res) {
    try {
        const { id } = req.params

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({ message: "Invalid URL id" })
        }

        const url = await urlModel.findByIdAndDelete(id)

        if (!url) {
            return res.status(404).json({ message: "URL not found" })
        }

        return res.status(200).json({
            message: "URL deleted successfully"
        })
    } catch (err) {
        console.error(err)
        return res.status(500).json({ error: "Failed to delete URL" })
    }
})

/**
 * Redirect handler: finds the URL by short code, increments its click
 * count, and redirects to the original URL.
 *
 * Mounted at the ROOT in app.js (not under /api/url) so short links look
 * like http://localhost:3000/<code>
 *
 *   import urlRouter, { redirectToOriginal } from './routes/url.routes.js'
 *   app.use('/api/url', urlRouter)
 *   app.get('/:code', redirectToOriginal)   // must come AFTER the line above
 */
export async function redirectToOriginal(req, res) {
    try {
        const { code } = req.params

        const url = await urlModel.findOneAndUpdate(
            { shortCode: code },
            { $inc: { clicks: 1 } }
        )

        if (!url) {
            return res.status(404).json({ message: "No url found by this code" })
        }

        return res.redirect(url.originalUrl)
    } catch (err) {
        console.error(err)
        return res.status(500).json({ error: "Failed to redirect" })
    }
}

export default router