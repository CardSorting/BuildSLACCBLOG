import { buildConfig } from 'payload'
import { postgresAdapter } from '@payloadcms/db-postgres';
import { lexicalEditor } from '@payloadcms/richtext-lexical';
import path from 'path';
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
const isFlyIo = process.env.FLY_APP_NAME && process.env.FLY_REGION;

// Parse allowed origins from environment for CORS/CSRF
const allowedOriginsFromEnv = (process.env.ALLOWED_ORIGINS || '')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

// Fly.io optimized database configuration for global edge performance
const databaseConfig = {
  pool: {
    connectionString: process.env.DATABASE_URL,
    // Fly.io optimized connection pooling based on VM resources and global replication
    max: isFlyIo ? 15 : (isProduction ? 20 : 5), // Optimized for Fly.io VM limits
    min: isFlyIo ? 1 : 2, // Conservative for Fly.io cold starts
    idleTimeoutMillis: isFlyIo ? 45000 : 30000, // Longer timeout for edge network
    connectionTimeoutMillis: isFlyIo ? 3000 : 2000, // Slightly longer for global routing
    acquireTimeoutMillis: isFlyIo ? 45000 : 60000, // Optimized for Fly.io networking
    // SSL configuration enhanced for Fly.io security
    ssl: isProduction ? { rejectUnauthorized: true } : false,
    // Fly.io optimized retry configuration for global network
    retry: {
      min: 200,
      max: 15000,
      retries: 5, // More retries for global network reliability
    },
    // Fly.io specific connection settings
    keepAlive: isFlyIo ? true : false,
    keepAliveInitialDelayMillis: isFlyIo ? 30000 : 0,
  },
  // Migration configuration optimized for Fly.io deployments
  migrationDir: path.resolve(dirname, '../../prisma/migrations'),
  // Enable prepared statements for performance
  preparedStatements: true,
  // Fly.io optimized logging - reduced for edge performance
  log: isFlyIo ? ['error'] : (isProduction ? ['error', 'warn'] : ['query', 'error', 'warn']),
};

// Default admin route
const adminRoute = '/admin';

export default buildConfig({
  serverURL: process.env.NEXT_PUBLIC_SERVER_URL,
  routes: {
    admin: adminRoute,
    api: '/api',
    graphQL: '/api/graphql',
    graphQLPlayground: '/api/playground',
  },
  admin: {
    user: 'users',
    disable: process.env.DISABLE_ADMIN === 'true',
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
    ...(allowedOriginsFromEnv.length
      ? allowedOriginsFromEnv
      : [process.env.NEXT_PUBLIC_SITE_URL || '']),
    // Always allow localhost for development
    ...(isProduction ? [] : ['http://localhost:3000', 'http://localhost:3001']),
    // Allow the Fly.io domain
    'https://buildslacc-blog.fly.dev',
  ].filter(Boolean),
  csrf: [
    ...(allowedOriginsFromEnv.length
      ? allowedOriginsFromEnv
      : [process.env.NEXT_PUBLIC_SITE_URL || '']),
    // Always allow localhost for development
    ...(isProduction ? [] : ['http://localhost:3000', 'http://localhost:3001']),
    // Allow the Fly.io domain
    'https://buildslacc-blog.fly.dev',
  ].filter(Boolean),

});
