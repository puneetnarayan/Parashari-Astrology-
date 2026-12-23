// Joins and compresses the scripts listed in js/scripts.json into bundle/*.js,
// and stamps index.html with each file's hash so browsers can cache them for good.
// Run "npm run bundle" after changing anything under js/ (tests/bundle.test.js checks).
const fs = require('fs'), path = require('path'), crypto = require('crypto'), { execFileSync } = require('child_process');
const root = path.join(__dirname, '..'), read = f => fs.readFileSync(path.join(root, f), 'utf8');
const sourceHash = files => { const h = crypto.createHash('sha256'); files.forEach(f => h.update(f + '\0' + read(f) + '\0')); return h.digest('hex').slice(0, 16); };
module.exports = { sourceHash, lists: () => JSON.parse(read('js/scripts.json')) };
if (require.main === module) {
  let html = read('index.html');
  fs.mkdirSync(path.join(root, 'bundle'), { recursive: true });
  Object.entries(module.exports.lists()).forEach(([name, files]) => {
    const code = files.map(f => read(f)).join('\n;\n');
    // No --format: top-level names stay global, as with separate <script> tags.
    const min = execFileSync('npx', ['-y', 'esbuild@0.28.2', '--minify', '--loader=js', '--charset=utf8'], { input: code, maxBuffer: 1 << 28, stdio: ['pipe', 'pipe', 'inherit'] }).toString();
    const out = `/* source ${sourceHash(files)} */\n${min}`, v = crypto.createHash('sha256').update(out).digest('hex').slice(0, 12);
    fs.writeFileSync(path.join(root, 'bundle', name + '.js'), out);
    html = html.replace(new RegExp(`bundle/${name}\\.js\\?v=\\w+`), `bundle/${name}.js?v=${v}`);
    console.log(name, files.length, 'files', (out.length / 1024 | 0) + ' KB');
  });
  fs.writeFileSync(path.join(root, 'index.html'), html);
}
