import net from 'node:net'
import dns from 'node:dns'
import dgram from 'node:dgram'
import { syncBuiltinESMExports } from 'node:module'

// Installed in isolated test workers. Only numeric IPv4 loopback is permitted.
const denied = () => { throw new Error('external-network-denied') }
export function restrictNetwork() {
  const connect = net.Socket.prototype.connect
  net.Socket.prototype.connect = function (this: net.Socket, ...args: unknown[]) {
    const [options, host] = Array.isArray(args[0]) ? args[0] : args
    const destination = typeof options === 'object' && options !== null ? options.host : host
    if (destination !== '127.0.0.1') denied()
    return Reflect.apply(connect, this, args)
  } as typeof connect
  for (const api of [dns, dns.promises]) {
    for (const key of Object.keys(api)) {
      if (key === 'lookup') {
        const lookup = api.lookup
        Reflect.set(api, key, (host:string, ...args:unknown[]) => {
          if (host !== '127.0.0.1') denied()
          return Reflect.apply(lookup, api, [host,...args])
        })
      } else if (/^(lookup|resolve|reverse)/.test(key)) Reflect.set(api, key, denied)
    }
  }
  dgram.createSocket = denied
  syncBuiltinESMExports()
}
