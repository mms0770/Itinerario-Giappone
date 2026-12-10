const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const vm = require('vm');
// Lo script dentro index.html non ha altri test: almeno deve essere JavaScript valido.
test('lo script di index.html si compila', () => {
  const html = fs.readFileSync(__dirname + '/../index.html', 'utf8');
  const code = html.slice(html.lastIndexOf('<script>') + 8, html.lastIndexOf('</script>'));
  assert.doesNotThrow(() => new vm.Script(code, { filename: 'index.html' }));
});
