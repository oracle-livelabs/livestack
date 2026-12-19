const { initialize } = require('../backend/config/db');
const { runOsaStreamingDeploymentSetup } = require('../backend/lib/osa-streaming');

async function main() {
  const pool = await initialize();
  try {
    const result = await runOsaStreamingDeploymentSetup();
    if (result.skipped || !result.osa?.published) {
      throw new Error('The configured Asterion streaming pipeline was not published.');
    }
  } finally {
    await pool.close();
  }
}

main().catch(error => {
  console.error('Stream Analytics setup:', error.message);
  process.exitCode = 1;
});
