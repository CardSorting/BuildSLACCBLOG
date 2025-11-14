import { webpackBundler } from '@payloadcms/bundler-webpack';
import { postgresAdapter } from '@payloadcms/db-postgres';
import { lexicalEditor } from '@payloadcms/richtext-lexical';
import path from 'path';
import { buildConfig } from '../types/payload';
import { fileURLToPath } from 'url';

const filename = fileURLToPath(import.meta.url);
const dirname = path.dirname(filename);

// Import collections
import Users from './collections/Users';
import Posts from './collections/Posts';
import Categories from './collections/Categories';
import { Tags } from './collections/Tags';
import { Pages } from './collections/Pages';

// Determine environment
const isProduction = process.env.NODE_ENV === 'production';

// Enhanced database configuration for enterprise scale
const databaseConfig = {
  pool: {
    connectionString: process.env.DATABASE_URI,
    // Connection pooling optimized for production
    max: isProduction ? 20 : 5, // Maximum connections in pool
    min: 2, // Minimum connections to maintain
    idleTimeoutMillis: 30000, // Close idle connections after 30s
    connectionTimeoutMillis: 2000, // Connect timeout
    acquireTimeoutMillis: 60000, // Acquire timeout
    // SSL configuration for production security
    ssl: isProduction ? { rejectUnauthorized: true } : false,
    // Connection retry configuration
    retry: {
      min: 100,
      max: 10000,
      retries: 3,
    },
  },
  // Migration configuration
  migrationDir: path.resolve(dirname, '../../prisma/migrations'),
  // Enable prepared statements for performance
  preparedStatements: true,
  // Log slow queries in production
  log: isProduction ? ['error', 'warn'] : ['query', 'error', 'warn'],
};

export default buildConfig({
  serverURL: process.env.NEXT_PUBLIC_SERVER_URL,
  admin: {
    user: 'users',
    bundler: webpackBundler(),
    meta: {
      titleSuffix: '- Blog Admin',
      favicon: '/favicon.ico',
      ogImage: '/thumbnail.jpg',
    },
  },
  editor: lexicalEditor({}),
  collections: [
    Users,
    Posts,
    Categories,
    Tags,
    Pages,
  ],
  globals: [
    // Add global settings here
  ],
  typescript: {
    outputFile: path.resolve(dirname, 'payload-types.ts'),
  },
  graphQL: {
    schemaOutputFile: path.resolve(dirname, 'generated-schema.graphql'),
  },
  plugins: [],
  db: postgresAdapter(databaseConfig),
  secret: process.env.PAYLOAD_SECRET || '',
  cors: [
    process.env.NEXT_PUBLIC_SITE_URL || '',
    ...(isProduction ? [] : ['http://localhost:3000', 'http://localhost:3001']),
  ].filter(Boolean),
  csrf: [
    process.env.NEXT_PUBLIC_SITE_URL || '',
    ...(isProduction ? [] : ['http://localhost:3000', 'http://localhost:3001']),
  ].filter(Boolean),
});
