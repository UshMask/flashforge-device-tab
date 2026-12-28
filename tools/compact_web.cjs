'use strict';
const fs = require('node:fs');
const assert = require('node:assert/strict');
const acorn = require('acorn');
const postcss = require('postcss');

const options = {ecmaVersion: 2022};
function syntax(script) {
  const tree = acorn.parse(script, options);
  return JSON.stringify(tree, (key, value) => key === 'start' || key === 'end' ? undefined : value);
}

function compactScript(source) {
  let output = '', end = 0;
  for (const token of acorn.tokenizer(source, options)) {
    const gap = source.slice(end, token.start);
    // Keep line breaks for automatic semicolon insertion. Never edit string literals.
    output += (gap.includes('\n') ? '\n' : gap ? ' ' : '') + source.slice(token.start, token.end);
    end = token.end;
  }
  assert.equal(syntax(output), syntax(source), 'JavaScript syntax changed');
  return output + '\n';
}

function compactStyle(source) {
  const sheet = postcss.parse(source);
  sheet.walkComments(comment => {
    if (!/license|copyright|^!/i.test(comment.text)) comment.remove();
  });
  sheet.walk(node => {
    node.raws.before = node.type === 'rule' ? '\n' : '';
    if (node.type === 'decl') node.raws.between = ':';
    if (node.nodes) {
      node.raws.after = '';
      node.raws.between = '';
    }
  });
  const result = sheet.toString();
  const structure = root => JSON.stringify(root, (k,v) => ['raws','source','inputs','lastEach','indexes'].includes(k) ? undefined : v);
  assert.ok(structure(postcss.parse(result)) === structure(sheet), 'CSS syntax changed');
  return result;
}

const pages = JSON.parse(fs.readFileSync(0, 'utf8'));
process.stdout.write(JSON.stringify(pages.map(page => page
  .replace(/(<script>\n\{\{translationScript\}\}\n)([\s\S]*?)(<\/script>)/g,
    (_, start, body, end) => start + compactScript(body) + end)
  .replace(/<style>([\s\S]*?)<\/style>/g, (_, body) => '<style>' + compactStyle(body) + '</style>'))));
