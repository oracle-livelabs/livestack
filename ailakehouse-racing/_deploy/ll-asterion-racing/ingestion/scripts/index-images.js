const { initialize } = require('../backend/config/db');
const { indexImages } = require('../backend/lib/image-index');

async function main() {
  const pool = await initialize();
  try {
    const indexed = await indexImages({ rebuild: !process.argv.includes('--missing') });
    console.log(`Indexed ${indexed} Asterion drawings.`);
  } finally {
    await pool.close();
  }
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
