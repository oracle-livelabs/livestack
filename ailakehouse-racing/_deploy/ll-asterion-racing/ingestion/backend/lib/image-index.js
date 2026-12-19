const fs = require('node:fs/promises');
const path = require('node:path');
const { withConnection, query } = require('../config/db');
const { embedImage } = require('../config/private-ai');

async function indexImages({ rebuild = false, db } = {}) {
  const connection = db ? work => work(db) : withConnection;
  const designs = await connection(connection => query(connection, `
    SELECT drawing_id, drawing_path FROM cooling_drawing
    ${rebuild ? '' : 'WHERE image_vector IS NULL'}
  `));

  const vectors = [];
  for (const { drawing_id: id, drawing_path: drawing } of designs) {
    const file = path.join(__dirname, '../../frontend/public/designs', path.basename(drawing));
    vectors.push({ id, drawing, vector: await embedImage(await fs.readFile(file)) });
  }
  if (vectors.length) {
    await connection(connection => connection.executeMany(
      `UPDATE cooling_drawing SET image_vector = TO_VECTOR(:vector) WHERE drawing_id = :id AND drawing_path = :drawing
       ${rebuild ? '' : 'AND image_vector IS NULL'}`,
      vectors,
      { autoCommit: !db }
    ));
  }
  return vectors.length;
}

module.exports = { indexImages };
