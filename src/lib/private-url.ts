import { lookup } from "node:dns/promises";
import { BlockList, isIP } from "node:net";

const blocked = new BlockList();
for (const [net, bits] of [["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8], ["169.254.0.0", 16], ["172.16.0.0", 12], ["192.168.0.0", 16]] as const)
  blocked.addSubnet(net, bits, "ipv4");
for (const [net, bits] of [["::", 128], ["::1", 128], ["fc00::", 7], ["fe80::", 10]] as const) blocked.addSubnet(net, bits, "ipv6");

/**
 * Vrai si l'URL vise le réseau interne. Utilisé en multi-boutiques, où les URL de webhooks
 * viennent de tiers. Ne couvre pas un DNS qui change entre la vérification et l'appel.
 */
export async function isPrivateUrl(url: string): Promise<boolean> {
  try {
    const host = new URL(url).hostname.replace(/^\[|\]$/g, "");
    const addresses = isIP(host) ? [{ address: host, family: isIP(host) }] : await lookup(host, { all: true });
    return addresses.some((a) => blocked.check(a.address, a.family === 6 ? "ipv6" : "ipv4"));
  } catch {
    return true;
  }
}
