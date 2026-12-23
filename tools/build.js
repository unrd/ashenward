#!/usr/bin/env node
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');

function threeClassic() {
  const src = fs.readFileSync(path.join(ROOT, 'vendor', 'three.module.min.js'), 'utf8');
  const i = src.lastIndexOf('export{');
  const j = src.lastIndexOf('}');
  const body = src.slice(0, i);
  const names = src.slice(i + 7, j);
  const pairs = [];
  for (const raw of names.split(',')) {
    const item = raw.trim();
    if (!item) continue;
    if (item.includes(' as ')) {
      const [local, pub] = item.split(' as ');
      pairs.push(`${pub.trim()}:${local.trim()}`);
    } else {
      pairs.push(`${item}:${item}`);
    }
  }
  const out = `var THREE=(function(){${body}\nreturn {${pairs.join(',')}};})();`;
  if (out.includes('</script')) throw new Error('Unsafe </script in THREE bundle');
  return out;
}

function gameBundle() {
  const srcDir = path.join(ROOT, 'src');
  const files = fs.readdirSync(srcDir).filter(f => f.endsWith('.js')).sort();
  console.log('Bundling src files:', files.join(', '));
  const parts = files.map(f => `\n// === ${f} ===\n` + fs.readFileSync(path.join(srcDir, f), 'utf8'));
  const code = `(function(){\n'use strict';\n${parts.join('\n')}\n})();`;
  if (code.includes('</script')) throw new Error('Unsafe </script in game bundle');
  return code;
}

function musicManifest() {
  const dir = path.join(ROOT, 'assets', 'music');
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir)
    .filter(f => /\.(mp3|wav|ogg|m4a)$/i.test(f))
    .sort()
    .map(f => 'assets/music/' + f);
}

function fontCss() {
  const ttfPath = path.join(ROOT, 'assets', 'fonts', 'cinderwatch-px.ttf');
  if (!fs.existsSync(ttfPath)) return '';
  const b64 = fs.readFileSync(ttfPath).toString('base64');
  return `@font-face{font-family:'CinderwatchPX';src:url('data:font/ttf;base64,${b64}') format('truetype');font-weight:normal;font-style:normal;font-display:block;}`;
}

const shell = fs.readFileSync(path.join(ROOT, 'src', 'shell.html'), 'utf8');
const music = musicManifest();
const html = shell
  .replace('/*__FONT_CSS__*/', () => fontCss())
  .replace('/*__MUSIC__*/', () => JSON.stringify(music))
  .replace('/*__THREE__*/', () => threeClassic())
  .replace('/*__GAME__*/', () => gameBundle());

const outPath = path.join(ROOT, 'index.html');
fs.writeFileSync(outPath, html, 'utf8');
console.log(`Built ${html.length} bytes -> ${outPath} (music tracks: ${music.length})`);
