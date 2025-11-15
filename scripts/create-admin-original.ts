import { getPayload } from 'payload';
import type { Payload } from 'payload';
import payload from 'payload';
import * as dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { dirname } from 'path';

// Simple Payload config for scripts (no webpack bundler needed)
const simplePayloadConfig = {
  serverURL: process.env.NEXT_PUBLIC_SERVER_URL || 'http://localhost:3000',
  admin: {
    user: 'users',
  },
  collections: [
    {
      slug: 'users',
      auth: true,
      fields: [
        {
          name: 'name',
          type: 'text',
          required: true,
        },
        {
          name: 'roles',
          type: 'select',
          hasMany: true,
          defaultValue: ['user'],
          options: [
            { label: 'Admin', value: 'admin' },
            { label: 'Editor', value: 'editor' },
            { label: 'Author', value: 'author' },
            { label: 'User', value: 'user' },
          ],
        },
      ],
    },
  ],
  db: {
    adapter: require('@payloadcms/db-postgres'),
    pool: {
      connectionString: process.env.DATABASE_URL,
    },
  },
  secret: process.env.PAYLOAD_SECRET || '',
};

declare global {
  // eslint-disable-next-line no-var
  var payload: Payload | null;
}

// Ensure we don't create multiple instances of Payload
if (!global.payload) {
  global.payload = null;
}

// Get directory name in ES module
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Load environment variables from multiple possible locations
dotenv.config({ path: path.resolve(__dirname, '../.env.local') });
dotenv.config({ path: path.resolve(__dirname, '../.env') });

const createAdmin = async () => {
  // Initialize Payload if not already initialized
  if (!global.payload) {
    try {
      global.payload = await getPayload({
        config: simplePayloadConfig,
      });
    } catch (error) {
      console.error('Failed to initialize Payload:', error);
      process.exit(1);
    }
  }

  try {
    // Create admin user with proper typing
    const adminEmail = process.env.ADMIN_EMAIL || 'admin@example.com';
    const adminPassword = process.env.ADMIN_PASSWORD || 'changeme123';

    // Check if admin already exists
    const { docs: existingAdmins } = await payload.find({
      collection: 'users',
      where: {
        and: [
          {
            email: {
              equals: adminEmail,
            },
          },
          {
            roles: {
              contains: 'admin',
            },
          },
        ],
      },
    });

    if (existingAdmins.length > 0) {
      console.log('Admin user already exists');
      process.exit(0);
    }
    
    try {
      await global.payload.create({
        collection: 'users',
        data: {
          email: adminEmail,
          password: adminPassword,
          name: 'Admin User',
          roles: ['admin'],
        },
      });
      
      console.log('\n✅ Admin user created successfully!');
      console.log(`🌐 Admin URL: ${process.env.NEXT_PUBLIC_SERVER_URL || 'http://localhost:3000'}/admin`);
      console.log(`📧 Email: ${adminEmail}`);
      console.log(`🔑 Password: ${process.env.ADMIN_PASSWORD ? '********' : adminPassword}`);
      console.log('\n⚠️  Please change this password after your first login!');
      console.log('   For security, update the ADMIN_PASSWORD in your .env file.\n');
    } catch (error) {
      console.error('❌ Error creating admin user:');
      if (error instanceof Error) {
        console.error(error.message);
      }
      throw error;
    }
    process.exit(0);
  } catch (error) {
    console.error('Error creating admin user:', error);
    process.exit(1);
  }
};

createAdmin();
