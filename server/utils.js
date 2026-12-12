import dns from "node:dns/promises";
import ipaddr from "ipaddr.js";


export async function validatePublicHttpUrl(value) {
  let url;
  try { url = new URL(value); } catch { throw new Error("Enter a valid URL."); }
  if (!["http:", "https:"].includes(url.protocol)) throw new Error("Only HTTP and HTTPS URLs are allowed.");
  if (url.username || url.password) throw new Error("URLs containing credentials are not allowed.");
  const host = url.hostname.replace(/^\\[|\\]$/g, "");
  if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local")) {
    throw new Error("Local network addresses are not allowed.");
  }
  const literal = ipaddr.isValid(host) ? [host] : (await dns.lookup(host, { all: true })).map(x => x.address);
  if (!literal.length || literal.some(address => {
    const range = ipaddr.parse(address).range();
    return !["unicast"].includes(range);
  })) throw new Error("Private or reserved network addresses are not allowed.");
  return url;
}
