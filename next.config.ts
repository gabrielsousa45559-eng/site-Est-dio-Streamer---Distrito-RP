import path from 'node:path';
import type { NextConfig } from 'next';
const config: NextConfig = { poweredByHeader: false, outputFileTracingRoot: path.resolve(process.cwd()) };
export default config;
