// The site serves bundle/*.js, so they must match the sources, and index.html must name their current version.
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path'), crypto = require('crypto');
const { sourceHash, lists } = require('../tools/build'), root = path.join(__dirname, '..');
Object.entries(lists()).forEach(([name, files]) => test(`bundle/${name}.js is up to date (npm run bundle)`, () => {
  const out = fs.readFileSync(path.join(root, 'bundle', name + '.js'), 'utf8');
  assert.ok(out.startsWith(`/* source ${sourceHash(files)} */`), 'sources changed: run "npm run bundle"');
  assert.ok(fs.readFileSync(path.join(root, 'index.html'), 'utf8').includes(`bundle/${name}.js?v=${crypto.createHash('sha256').update(out).digest('hex').slice(0, 12)}"`));
}));
