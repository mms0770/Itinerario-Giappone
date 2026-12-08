const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const read = f => fs.readFileSync(__dirname + '/../' + f, 'utf8');
test('gli script dell app hanno la stessa versione in index.html e sw.js', () => {
  for (const name of ['logic.js', 'offline-files.js']) {
    const inPage = read('index.html').match(new RegExp('src="(' + name.replace('.', '\\.') + '\\?v=\\d+)"'));
    assert.ok(inPage, name + ' senza versione');
    assert.ok(read('sw.js').includes("'" + inPage[1] + "'"), inPage[1] + ' non in sw.js');
  }
});
