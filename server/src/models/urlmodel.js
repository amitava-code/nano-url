import mongoose from 'mongoose'


const urlSchema = new mongoose.Schema({
    originalUrl:{
        type:String,
        required: true,
        unique: true
    },
    shortCode:{
        type:String,
        required: true,
        unique: true
    },
    clicks:{
        type:Number,
        default:0
    }
},{
    timestamps: true
})

urlSchema.index({ createdAt:1 }, { expireAfterSeconds: 60 * 60 * 24})

const urlModel = mongoose.model('url', urlSchema)

export default urlModel