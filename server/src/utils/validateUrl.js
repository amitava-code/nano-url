const MAX_URL_LENGTH = 2048
const ALLOWED_PROTOCOLS = ['http:', 'https:']

export default function validateUrl(input) {

    

    if (typeof input !== 'string') {
        return { valid: false, reason: 'url must be a string' }
    }

    const trimmed = input.trim()

    if (trimmed.length === 0) {
        return { valid: false, reason: 'url is required' }
    }

    if (trimmed.length > MAX_URL_LENGTH) {
        return { valid: false, reason: `url must be at most ${MAX_URL_LENGTH} characters` }
    }

    if (/[\s\u0000-\u001f\u007f]/.test(trimmed)) {
        return { valid: false, reason: 'url must not contain spaces or control characters' }
    }

    let parsed
    try {
        parsed = new URL(trimmed)
    } catch {
        return { valid: false, reason: 'url is not a valid URL' }
    }

    if (!ALLOWED_PROTOCOLS.includes(parsed.protocol)) {
        return { valid: false, reason: 'url must start with http:// or https://' }
    }

    if (parsed.username || parsed.password) {
        return { valid: false, reason: 'url must not contain credentials' }
    }


    return { valid: true, url: parsed.href }
}