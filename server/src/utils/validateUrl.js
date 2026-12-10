import net from 'net'

const MAX_URL_LENGTH = 2048
const ALLOWED_PROTOCOLS = ['http:', 'https:']

const BLOCKED_HOSTNAMES = ['localhost']
const BLOCKED_SUFFIXES = ['.localhost', '.local', '.internal']

function isPrivateIPv4(ip) {
    const [a, b] = ip.split('.').map(Number)

    return (
        a === 0 ||                            // this network
        a === 10 ||                           // private
        a === 127 ||                          // localhost
        (a === 100 && b >= 64 && b <= 127) || // carrier-grade NAT
        (a === 169 && b === 254) ||           // cloud metadata
        (a === 172 && b >= 16 && b <= 31) ||  // private
        (a === 192 && b === 168) ||           // home Wi-Fi
        a >= 224                              // multicast + reserved
    )
}


function isOwnDomain(host) {
    const own = process.env.BASE_HOST?.toLowerCase()
    if (!own) return false
    const ownHost = own.split(':')[0]
    return host === ownHost || host.endsWith('.' + ownHost)
}



function isPrivateIPv6(ip) {
    if (ip === '::1' || ip === '::') return true

    // IPv4 hidden inside IPv6, e.g. ::ffff:127.0.0.1
    if (ip.startsWith('::ffff:')) {
        const rest = ip.slice(7)
        if (net.isIPv4(rest)) return isPrivateIPv4(rest)

        const groups = rest.split(':')
        if (groups.length === 2) {
            const hi = parseInt(groups[0], 16)
            const lo = parseInt(groups[1], 16)
            return isPrivateIPv4(`${hi >> 8}.${hi & 255}.${lo >> 8}.${lo & 255}`)
        }
        return true
    }

    const first = parseInt(ip.split(':')[0] || '0', 16)
    if ((first & 0xfe00) === 0xfc00) return true
    if ((first & 0xffc0) === 0xfe80) return true 
    return false
}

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

    const host = parsed.hostname.toLowerCase().replace(/\.$/, '')

    if (!host) {
        return { valid: false, reason: 'url must have a hostname' }
    }

    if (host.startsWith('[')) {
        if (isPrivateIPv6(host.slice(1, -1))) {
            return { valid: false, reason: 'private or local addresses are not allowed' }
        }
    } else if (net.isIPv4(host)) {
        if (isPrivateIPv4(host)) {
            return { valid: false, reason: 'private or local addresses are not allowed' }
        }
    } else {
        if (!host.includes('.')) {
            return { valid: false, reason: 'url must have a valid domain name' }
        }
        if (
            BLOCKED_HOSTNAMES.includes(host) ||
            BLOCKED_SUFFIXES.some((suffix) => host.endsWith(suffix))
        ) {
            return { valid: false, reason: 'private or local addresses are not allowed' }
        }
    }

    if (isOwnDomain(host)) {
        return { valid: false, reason: 'shortening links to this service is not allowed' }
    }


    return { valid: true, url: parsed.href }
}