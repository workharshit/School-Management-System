const sgMail = require('@sendgrid/mail');

async function testSendGridErrorSurfacing() {
  console.log('--- Testing SendGrid SDK Rejection Handling ---');
  // Set a test key to simulate SendGrid API rejection
  sgMail.setApiKey('SG.mock_invalid_api_key_for_testing_0123456789abcdef');

  const msg = {
    to: 'anita.verma@publicschool.example.org',
    from: 'admissions@publicschool.example.org',
    subject: 'Test Invite',
    text: 'Test message body'
  };

  try {
    const response = await sgMail.send(msg);
    console.log('Unexpected success:', response);
  } catch (err) {
    const statusCode = err.code || err.statusCode || 500;
    const errors = err.response?.body?.errors || [];
    console.log('SendGrid Error Caught Successfully:');
    console.log('  Status Code:', statusCode);
    console.log('  Error Message:', err.message);
    if (errors.length > 0) {
      console.log('  SendGrid Body Errors:', JSON.stringify(errors));
    }
    console.log('✅ PASS: SendGrid API rejection is caught and not swallowed!');
  }
}

testSendGridErrorSurfacing();
