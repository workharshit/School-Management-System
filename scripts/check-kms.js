const path = require('path');
const { KeyManagementServiceClient } = require(path.join(__dirname, '../functions/node_modules/@google-cloud/kms'));

async function test() {
  try {
    const client = new KeyManagementServiceClient();
    const projectId = await client.getProjectId();
    console.log('Project ID:', projectId);
  } catch (err) {
    console.error('KMS error:', err.message);
  }
}
test();
