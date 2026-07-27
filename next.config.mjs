/** @type {import('next').NextConfig} */
const nextConfig = {
  async headers() {
    return [
      {
        // Demo tool: unreviewed, unpublished facility research should never
        // land in a search index. See README for why this app has no auth.
        source: "/:path*",
        headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }],
      },
    ];
  },
};

export default nextConfig;
