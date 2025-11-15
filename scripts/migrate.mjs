import { exec } from 'node:child_process';
import { promisify } from 'node:util';

const run = promisify(exec);

async function main() {
  console.log('📦 Running Prisma database migrations (deploy)...');

  try {
    const { stdout, stderr } = await run('npx prisma migrate deploy --schema=./prisma/schema.prisma');

    if (stdout) {
      process.stdout.write(stdout);
    }
    if (stderr) {
      process.stderr.write(stderr);
    }

    console.log('✅ Prisma migrations completed successfully');
  } catch (error) {
    console.error('❌ Prisma migrations failed');
    console.error(error);
    process.exit(1);
  }
}

main();
