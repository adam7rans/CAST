import { restoreBackup } from '../server/editorial/backup.js';

const target = process.argv[2];
if (!target) throw new Error('Provide a new output file outside the CAST checkout.');
await restoreBackup(target);
console.log('Verified and restored to', target);
