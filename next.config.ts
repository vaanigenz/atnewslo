import path from "path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  outputFileTracingRoot: path.join(__dirname),
  async headers() {
    return [{source:"/:path*", headers:[
      {key:"X-Content-Type-Options",value:"nosniff"},
      {key:"Referrer-Policy",value:"strict-origin-when-cross-origin"},
      {key:"Content-Security-Policy",value:"base-uri 'self'; frame-ancestors 'none'; object-src 'none'; form-action 'self'"},
      {key:"Permissions-Policy",value:"camera=(), geolocation=(self), microphone=(self)"}
    ]}];
  },
  images: {
    unoptimized: true,
    remotePatterns: [
      { protocol: "https", hostname: "**" }
    ]
  }
};

export default nextConfig;
