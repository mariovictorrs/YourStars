import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import * as Astronomy from 'astronomy-engine';
import { formatDateTime, horizontal, parseDateTime, project, renderMap } from '../src/map.js';

const options = {
  dateTime: '2024-06-12T21:00:00-03:00', latitude: -23.55, longitude: -46.63,
  width: 1200, height: 1600, template: 'poster', title: 'São Paulo & céu', showConstellations: true
};

test('requires a valid date, time and explicit offset', () => {
  assert.equal(parseDateTime(options.dateTime).toISOString(), '2024-06-13T00:00:00.000Z');
  for (const value of ['2024-02-30T21:00Z', '2024-06-12T21:00', '2024-06-12T25:00Z', '2024-06-12T21:00+14:30']) {
    assert.throws(() => parseDateTime(value));
  }
});

test('formats the local date without shifting it across the UTC date boundary', () => {
  const date = '2024-06-12T23:30-03:00';
  assert.equal(formatDateTime(date, 'long'), '12 de junho de 2024 às 23:30 (UTC-03:00)');
  assert.equal(formatDateTime(date, 'numeric'), '12/06/2024 às 23:30 (UTC-03:00)');
  assert.equal(formatDateTime('2024-02-29T02:05Z', 'long'), '29 de fevereiro de 2024 às 02:05 (UTC)');
  assert.equal(formatDateTime(date, 'iso'), date);
  assert.equal(formatDateTime(date, 'long', false), '12 de junho de 2024 às 23:30');
  assert.equal(formatDateTime(date, 'numeric', false), '12/06/2024 às 23:30');
  assert.equal(formatDateTime(date, 'iso', false), '2024-06-12T23:30');
  assert.equal(formatDateTime('2024-02-29T02:05Z', 'iso', false), '2024-02-29T02:05');
  assert.throws(() => formatDateTime(date, 'invalid'));
  assert.match(renderMap({ ...options, dateTime: date, dateFormat: 'long' }), /12 de junho de 2024 às 23:30 \(UTC-03:00\)/);
});

test('poster captions can add a subtitle and hide timezone and coordinates without changing the sky', () => {
  const normal = renderMap({ ...options, dateFormat: 'long' });
  const customized = renderMap({
    ...options, dateFormat: 'long', subtitle: 'Nossa noite & <estrelas>',
    showTimezone: false, showCoordinates: false
  });
  assert.match(normal, /UTC-03:00/);
  assert.match(normal, /-23\.55°, -46\.63°/);
  assert.match(customized, /Nossa noite &amp; &lt;estrelas&gt;/);
  assert.doesNotMatch(customized, /UTC-03:00|-23\.55°, -46\.63°/);
  assert.match(customized, /12 de junho de 2024 às 21:00:00/);
  assert.equal(customized.split('<g fill="#edf3fb"')[0], normal.split('<g fill="#edf3fb"')[0]);
});

test('horizontal projection puts north up, east left and the zenith in the center', () => {
  assert.deepEqual(project({ x: 1, y: 0, z: 0 }), [0, -1]);
  assert.deepEqual(project({ x: 0, y: -1, z: 0 }), [-1, -0]);
  assert.deepEqual(project({ x: 0, y: 0, z: 1 }), [0, -0]);
  const date = new Date('2024-06-13T00:00:00Z');
  const observer = new Astronomy.Observer(45, 0, 0);
  const rotation = Astronomy.Rotation_EQJ_HOR(date, observer);
  assert.ok(horizontal(rotation, [0, 90]).z > 0.7);
  assert.ok(horizontal(rotation, [0, -90]).z < -0.7);
});

test('same instant yields same wallpaper; stars and constellation lines render', () => {
  const wallpaper = { ...options, template: 'wallpaper' };
  const svg = renderMap(wallpaper);
  assert.equal(svg, renderMap({ ...wallpaper, dateTime: '2024-06-13T00:00:00Z' }));
  assert.notEqual(svg, renderMap({ ...wallpaper, dateTime: '2024-06-13T06:00:00Z' }));
  assert.notEqual(svg, renderMap({ ...wallpaper, latitude: 51.5, longitude: 0 }));
  assert.ok((svg.match(/<circle /g) ?? []).length > 1000);
  assert.ok((svg.match(/<path /g) ?? []).length > 100);
  assert.doesNotMatch(renderMap({ ...wallpaper, showConstellations: false }), /<path /);
  assert.match(renderMap(options), /São Paulo &amp; céu/);
});

test('CLI validates input, creates SVG, and refuses to overwrite', () => {
  const dir = mkdtempSync(join(tmpdir(), 'yourstars-'));
  try {
    const output = join(dir, 'map.svg');
    const args = ['src/cli.js', '--datetime', options.dateTime, '--lat', '-23.55', '--lon', '-46.63', '--output', output];
    let result = spawnSync(process.execPath, args, { encoding: 'utf8' });
    assert.equal(result.status, 0, result.stderr);
    assert.match(readFileSync(output, 'utf8'), /^<svg /);
    writeFileSync(output, 'preserve');
    result = spawnSync(process.execPath, args, { encoding: 'utf8' });
    assert.notEqual(result.status, 0);
    assert.equal(readFileSync(output, 'utf8'), 'preserve');
    result = spawnSync(process.execPath, [...args, '--width', 'abc'], { encoding: 'utf8' });
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /Largura/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
