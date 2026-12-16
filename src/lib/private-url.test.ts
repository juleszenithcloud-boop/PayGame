import { describe, expect, it } from "vitest";
import { isPrivateUrl } from "./private-url";

describe("isPrivateUrl", () => {
  it.each(["http://127.0.0.1/x", "http://10.1.2.3", "http://192.168.0.5", "http://169.254.169.254/latest", "http://[::1]/", "http://[::ffff:127.0.0.1]/", "pas une url"])(
    "bloque %s",
    async (url) => expect(await isPrivateUrl(url)).toBe(true),
  );
  it("laisse passer une adresse publique", async () => {
    expect(await isPrivateUrl("https://93.184.216.34/hook")).toBe(false);
  });
});
