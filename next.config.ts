import type { NextConfig } from "next";

const config: NextConfig = {
  serverExternalPackages: ["@sparticuz/chromium", "puppeteer-core", "nunjucks"],
  outputFileTracingIncludes: {
    "/api/**/*": ["./resume/**/*"],
    "/**/*": ["./resume/**/*"],
  },
};

export default config;
