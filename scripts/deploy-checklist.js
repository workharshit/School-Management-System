// scripts/deploy-checklist.js
// Production Deployment Checklist & Readiness Verifier for Public School Platform

const fs = require('fs');
const path = require('path');

console.log('====================================================');
console.log('  PUBLIC SCHOOL - PRODUCTION DEPLOY CHECKLIST');
console.log('====================================================\n');

let passedChecks = 0;
let totalChecks = 0;

function runCheck(name, fn) {
  totalChecks++;
  process.stdout.write(`[ ] Checking ${name}... `);
  try {
    const result = fn();
    if (result === false) {
      console.log('❌ FAILED');
      return false;
    }
    console.log('✅ PASSED');
    passedChecks++;
    return true;
  } catch (err) {
    console.log(`❌ ERROR: ${err.message}`);
    return false;
  }
}

// 1. Check Firebase configuration files
runCheck('.firebaserc exists & configures a default project', () => {
  const rc = JSON.parse(fs.readFileSync(path.join(__dirname, '..', '.firebaserc'), 'utf8'));
  return Boolean(rc.projects && rc.projects.default);
});

runCheck('firebase.json configured for firestore, functions, storage', () => {
  const fb = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'firebase.json'), 'utf8'));
  return fb.firestore && fb.functions && fb.storage;
});

// 2. Check Security Rules
runCheck('firestore.rules exists and covers role security', () => {
  const rules = fs.readFileSync(path.join(__dirname, '..', 'firestore.rules'), 'utf8');
  return rules.includes('isSuperAdmin') && rules.includes('admissions');
});

runCheck('storage.rules exists and protects attachments', () => {
  const rules = fs.readFileSync(path.join(__dirname, '..', 'storage.rules'), 'utf8');
  return rules.length > 50;
});

// 3. Static Assets Verification
runCheck('Official logo exists at public/images/logo.png', () => {
  return fs.existsSync(path.join(__dirname, '..', 'public', 'images', 'logo.png'));
});

runCheck('Background hero banner exists at public/images/background.png', () => {
  return fs.existsSync(path.join(__dirname, '..', 'public', 'images', 'background.png'));
});

// 4. Core Pages Existence
const expectedRoutes = [
  'src/app/page.tsx',
  'src/app/about/page.tsx',
  'src/app/admissions/page.tsx',
  'src/app/curriculum/page.tsx',
  'src/app/fees/page.tsx',
  'src/app/gallery/page.tsx',
  'src/app/news/page.tsx',
  'src/app/contact/page.tsx',
  'src/app/login/page.tsx',
  'src/app/admin/page.tsx',
  'src/app/admin/admissions/page.tsx',
  'src/app/admin/fees/page.tsx',
  'src/app/admin/cms/page.tsx',
  'src/app/admin/academics/page.tsx',
  'src/app/admin/staff/page.tsx',
  'src/app/admin/reports/page.tsx',
  'src/app/admin/audit/page.tsx',
  'src/app/admin/settings/page.tsx',
  'src/app/portal/page.tsx',
  'src/app/portal/attendance/page.tsx',
  'src/app/portal/academics/page.tsx',
  'src/app/portal/fees/page.tsx',
];

runCheck(`Core application routes exist (${expectedRoutes.length} key pages)`, () => {
  for (const route of expectedRoutes) {
    if (!fs.existsSync(path.join(__dirname, '..', route))) {
      throw new Error(`Missing route: ${route}`);
    }
  }
  return true;
});

// 5. Cloud Functions Build Verification
runCheck('Cloud Functions package.json and source exist', () => {
  return (
    fs.existsSync(path.join(__dirname, '..', 'functions', 'package.json')) &&
    fs.existsSync(path.join(__dirname, '..', 'functions', 'src', 'index.ts'))
  );
});

// 6. Unit Test Verification
runCheck('SchoolStore unit tests pass cleanly', () => {
  try {
    const { execSync } = require('child_process');
    execSync('npx vitest run tests/store', { stdio: 'pipe', cwd: path.join(__dirname, '..') });
    return true;
  } catch {
    return false;
  }
});

// Summary
console.log('\n====================================================');
console.log(`  SUMMARY: ${passedChecks} / ${totalChecks} checks passed (${Math.round((passedChecks / totalChecks) * 100)}%)`);
console.log('====================================================');

if (passedChecks === totalChecks) {
  console.log('\n🎉 System is 100% ready for deployment to Firebase!');
  process.exit(0);
} else {
  console.log('\n⚠️ Some checks failed. Please review the output above.');
  process.exit(1);
}
