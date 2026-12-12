async function testStaffInvite() {
  console.log('--- Testing /api/admin/staff/invite Endpoint ---');
  try {
    const res = await fetch('http://localhost:3000/api/admin/staff/invite', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Anita Verma',
        email: 'anita.verma@publicschool.example.org',
        department: 'Science',
        designation: 'TGT Biology',
        role: 'teacher'
      })
    });

    const status = res.status;
    const body = await res.json();

    console.log('HTTP Status:', status);
    console.log('Response Body:', JSON.stringify(body, null, 2));

    if (status === 412) {
      console.log('✅ PASS: Server correctly refused to pretend sending without SendGrid Secret Manager key!');
      console.log('Exact error shown to admin:', body.error);
    } else if (status === 200 && body.statusCode === 202) {
      console.log('✅ PASS: SendGrid accepted message for delivery with HTTP 202!');
    } else {
      console.log('ℹ️ Received status:', status);
    }
  } catch (err) {
    console.error('Error during test:', err);
  }
}

testStaffInvite();
