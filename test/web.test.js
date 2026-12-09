import test from 'node:test';
import assert from 'node:assert/strict';

test('browser preview and download follow edits and reject invalid offsets', async () => {
  const listeners = new Map();
  const on = (target, type, fn) => listeners.set(`${target}:${type}`, fn);
  const fields = {
    datetime: { value: '2024-06-12T21:00' }, offset: { value: '-03:00' },
    latitude: { valueAsNumber: -23.55 }, longitude: { valueAsNumber: -46.63 },
    width: { valueAsNumber: 1200, value: '1200' }, height: { valueAsNumber: 1600, value: '1600' },
    template: { value: 'poster', addEventListener: (type, fn) => on('template', type, fn) },
    title: { value: 'São Paulo' }, subtitle: { value: '' }, dateFormat: { value: 'long' },
    showTimezone: { checked: true }, showCoordinates: { checked: true },
    downloadFormat: { value: 'svg' }, constellations: { checked: true }
  };
  const form = { elements: fields, checkValidity: () => true, addEventListener: (type, fn) => on('form', type, fn) };
  const error = { textContent: '' };
  const download = { disabled: true, addEventListener: (type, fn) => on('download', type, fn) };
  const image = { hidden: true };
  const stage = { setAttribute() {} };
  const placeholder = { hidden: false };
  const nodes = { '#map-form': form, '#error': error, '#download': download, '#preview-image': image, '#preview-stage': stage, '#preview-placeholder': placeholder };
  let clicked;
  let canvas;
  let failConversion = false;
  globalThis.document = {
    querySelector: selector => nodes[selector],
    createElement: type => {
      if (type === 'canvas') {
        canvas = {
          getContext: () => ({ drawImage() {} }),
          toBlob: (callback, mime) => callback(failConversion ? null : new Blob(['image'], { type: mime }))
        };
        return canvas;
      }
      return { click() { clicked = { href: this.href, download: this.download }; } };
    }
  };
  globalThis.Image = class {
    set src(value) { queueMicrotask(() => this.onload()); }
  };
  try {
    await import('../src/web.js');
    assert.equal(download.disabled, false);
    assert.equal(image.hidden, false);
    await listeners.get('download:click')();
    assert.equal(clicked.download, 'yourstars.svg');
    assert.match(await (await fetch(clicked.href)).text(), /São Paulo/);
    URL.revokeObjectURL(clicked.href);

    fields.downloadFormat.value = 'png';
    await listeners.get('download:click')();
    assert.equal(clicked.download, 'yourstars.png');
    assert.equal((await fetch(clicked.href)).headers.get('content-type'), 'image/png');
    assert.deepEqual([canvas.width, canvas.height], [1200, 1600]);
    URL.revokeObjectURL(clicked.href);

    fields.downloadFormat.value = 'jpeg';
    await listeners.get('download:click')();
    assert.equal(clicked.download, 'yourstars.jpg');
    assert.equal((await fetch(clicked.href)).headers.get('content-type'), 'image/jpeg');
    URL.revokeObjectURL(clicked.href);
    failConversion = true;
    await listeners.get('download:click')();
    assert.match(error.textContent, /não conseguiu gerar/);
    failConversion = false;
    fields.width.valueAsNumber = 100000;
    await listeners.get('download:click')();
    assert.match(error.textContent, /grande demais/);
    fields.width.valueAsNumber = 1200;

    fields.offset.value = '+15:00';
    listeners.get('form:input')();
    assert.equal(download.disabled, true);
    await new Promise(resolve => setTimeout(resolve, 200));
    assert.equal(image.hidden, true);
    assert.equal(error.textContent, 'Fuso horário inválido.');

    fields.offset.value = 'Z';
    listeners.get('form:input')();
    await new Promise(resolve => setTimeout(resolve, 200));
    assert.equal(download.disabled, false);
    assert.equal(error.textContent, '');
    assert.match(await (await fetch(image.src)).text(), /12 de junho de 2024 às 21:00 \(UTC\)/);

    fields.subtitle.value = 'Uma noite especial';
    fields.showTimezone.checked = false;
    fields.showCoordinates.checked = false;
    listeners.get('form:input')();
    await new Promise(resolve => setTimeout(resolve, 200));
    const customized = await (await fetch(image.src)).text();
    assert.match(customized, /Uma noite especial/);
    assert.doesNotMatch(customized, /\(UTC\)|-23\.55°, -46\.63°/);
    fields.downloadFormat.value = 'svg';
    await listeners.get('download:click')();
    assert.equal(await (await fetch(clicked.href)).text(), customized);
    URL.revokeObjectURL(clicked.href);

    fields.template.value = 'wallpaper';
    listeners.get('template:change')();
    assert.equal(fields.width.value, 1920);
    assert.equal(fields.height.value, 1080);
  } finally {
    URL.revokeObjectURL(image.src);
    delete globalThis.document;
    delete globalThis.Image;
  }
});
