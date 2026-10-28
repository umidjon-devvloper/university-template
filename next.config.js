/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: { serverComponentsExternalPackages: ["docxtemplater", "pizzip", "exceljs", "mammoth"] },
};
module.exports = nextConfig;
