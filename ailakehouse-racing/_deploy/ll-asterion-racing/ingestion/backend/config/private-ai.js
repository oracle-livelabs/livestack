const baseUrl = (process.env.PRIVATEAI_BASE_URL || 'http://privateai:8080').replace(/\/$/, '');
const model = process.env.PRIVATEAI_IMAGE_MODEL || 'clip-vit-base-patch32-img';

async function embedImage(buffer) {
  const response = await fetch(baseUrl + '/v1/embeddings', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-convert-images': 'true' },
    body: JSON.stringify({ model, input: buffer.toString('base64') }),
    signal: AbortSignal.timeout(45000),
  });
  if (!response.ok) throw new Error('Private AI image service returned HTTP ' + response.status);
  const vector = (await response.json()).data?.[0]?.embedding;
  if (!Array.isArray(vector) || !vector.length || !vector.every(Number.isFinite)) {
    throw new Error('Private AI returned an invalid image vector');
  }
  return JSON.stringify(vector);
}

module.exports = { embedImage };
