const MINUTE = 60 * 1000

const positiveNumber = (value, fallback) => {
    const n = Number(value)
    return Number.isFinite(n) && n > 0 ? n : fallback
}


const rateLimitConfig ={ 

    create :{
         windowMs: positiveNumber(process.env.RL_CREATE_WINDOW_MS, 15 * MINUTE),
         limit: positiveNumber(process.env.RL_CREATE_MAX, 20)
    },

    api :{
        windowMs: positiveNumber(process.env.RL_API_WINDOW_MS, 15 * MINUTE),
        limit: positiveNumber(process.env.RL_API_MAX, 100)

    },

    redirect: {
        windowMs: positiveNumber(process.env.RL_REDIRECT_WINDOW_MS, MINUTE),
        limit: positiveNumber(process.env.RL_REDIRECT_MAX, 300)

    }

}


export default rateLimitConfig