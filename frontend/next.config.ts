import type { NextConfig } from "next";

const storageUrlValue = process.env.NEXT_PUBLIC_STORAGE_URL?.trim();

if (!storageUrlValue) {
  throw new Error("NEXT_PUBLIC_STORAGE_URL is not defined");
}

const storageUrl = new URL(storageUrlValue);
const storageProtocol = storageUrl.protocol.slice(0, -1);

if (storageProtocol !== "http" && storageProtocol !== "https") {
  throw new Error("NEXT_PUBLIC_STORAGE_URL must use http or https");
}

const nextConfig: NextConfig = {
  output: "export",
  images: {
    unoptimized: true,
    remotePatterns: [
      {
        protocol: storageProtocol,
        hostname: storageUrl.hostname,
        port: storageUrl.port,
        pathname: `${storageUrl.pathname.replace(/\/+$/, "")}/**`,
      },
      {
        protocol: "https",
        hostname: "images.unsplash.com",
      },
    ],
  },
};

export default nextConfig;