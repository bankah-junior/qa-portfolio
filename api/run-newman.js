#!/usr/bin/env node
'use strict';

const newman = require('newman');
const path   = require('path');
const fs     = require('fs');

const reportsDir = path.resolve(__dirname, '..', 'reports', 'api');
fs.mkdirSync(reportsDir, { recursive: true });

// Allow overriding via environment variables; fall back to the public sandbox credentials.
const baseUrl  = process.env.RB_BASE_URL || 'https://restful-booker.herokuapp.com';
const username = process.env.RB_USERNAME || 'admin';
const password = process.env.RB_PASSWORD || 'password123';

newman.run(
  {
    collection:  path.resolve(__dirname, 'restful-booker.postman_collection.json'),
    environment: path.resolve(__dirname, 'ci.postman_environment.json'),
    envVar: [
      { key: 'baseUrl',  value: baseUrl  },
      { key: 'username', value: username },
      { key: 'password', value: password },
    ],
    reporters: ['cli', 'htmlextra', 'junit'],
    reporter: {
      htmlextra: { export: path.join(reportsDir, 'newman-report.html') },
      junit:     { export: path.join(reportsDir, 'newman-junit.xml')   },
    },
  },
  (err, summary) => {
    if (err) {
      console.error('Newman run failed:', err.message);
      process.exit(1);
    }
    const failures = summary.run.failures.length;
    if (failures > 0) {
      console.error(`\n${failures} assertion(s) failed.`);
      process.exit(1);
    }
    console.log('\nAll assertions passed.');
  }
);
