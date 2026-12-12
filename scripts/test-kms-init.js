const { KeyManagementServiceClient } = require('../functions/node_modules/@google-cloud/kms');

async function test() {
  try {
    const client = new KeyManagementServiceClient({
      fallback: 'rest',
      credentials: {
        client_email: 'firebase-adminsdk@your-firebase-project-id.iam.gserviceaccount.com',
        private_key: '-----BEGIN PRIVATE KEY-----\nMIIEvgIBADANBgkqhkiG9w0BAQEFAASCBKgwggSkAgEAAoIBAQC...\n-----END PRIVATE KEY-----\n'
      }
    });
    console.log('Client created successfully with credentials');
  } catch (err) {
    console.error('Error creating client:', err);
  }
}
test();
