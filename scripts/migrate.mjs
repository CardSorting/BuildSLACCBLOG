import { spawn } from 'node:child_process';

async function runPrismaMigrate() {
  return new Promise((resolve, reject) => {
    // Distroless images do not have `npx` available as a binary.
    // Instead, invoke the Prisma CLI JS entrypoint directly with Node.
    // This assumes Prisma is installed in node_modules (which it is, since
    // we install devDependencies in the deps stage and copy node_modules).

    const prismaCliPath = 'node_modules/prisma/build/index.js';

    const child = spawn(process.execPath, [
      prismaCliPath,
      'migrate',
      'deploy',
      '--schema=./prisma/schema.prisma',
    ], {
      stdio: 'inherit',
    });

    child.on('error', (err) => {
      reject(err);
    });

    child.on('exit', (code) => {
      if (code === 0) {
        resolve(undefined);
      } else {
        reject(new Error(`Prisma migrate exited with code ${code}`));
      }
    });
  });
}

async function main() {
  console.log('📦 Running Prisma database migrations (deploy)...');

  try {
    await runPrismaMigrate();
    console.log('✅ Prisma migrations completed successfully');
  } catch (error) {
    console.error('❌ Prisma migrations failed');
    console.error(error);
    process.exit(1);
  }
}

main();
