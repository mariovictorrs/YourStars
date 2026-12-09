import { renderMap } from './map.js';

const form = document.querySelector('#map-form');
const fields = form.elements;
const error = document.querySelector('#error');
const download = document.querySelector('#download');
const image = document.querySelector('#preview-image');
const stage = document.querySelector('#preview-stage');
const placeholder = document.querySelector('#preview-placeholder');
let svg = '';
let imageUrl;
let timer;
let exporting = false;

function update() {
  timer = undefined;
  try {
    if (!form.checkValidity()) throw new Error('Preencha todos os campos com valores válidos.');
    svg = renderMap({
      dateTime: fields.datetime.value + fields.offset.value.trim().toUpperCase(),
      dateFormat: fields.dateFormat.value,
      latitude: fields.latitude.valueAsNumber,
      longitude: fields.longitude.valueAsNumber,
      width: fields.width.valueAsNumber,
      height: fields.height.valueAsNumber,
      template: fields.template.value,
      title: fields.title.value,
      subtitle: fields.subtitle.value.trim(),
      showTimezone: fields.showTimezone.checked,
      showCoordinates: fields.showCoordinates.checked,
      showConstellations: fields.constellations.checked
    });
    const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
    image.src = url;
    if (imageUrl) URL.revokeObjectURL(imageUrl);
    imageUrl = url;
    image.hidden = false;
    placeholder.hidden = true;
    error.textContent = '';
    download.disabled = exporting;
  } catch (reason) {
    svg = '';
    image.hidden = true;
    placeholder.hidden = false;
    placeholder.textContent = 'Ajuste os campos para visualizar seu mapa.';
    error.textContent = reason.message;
    download.disabled = true;
  } finally {
    stage.setAttribute('aria-busy', 'false');
  }
}

form.addEventListener('input', () => {
  download.disabled = true;
  stage.setAttribute('aria-busy', 'true');
  clearTimeout(timer);
  timer = setTimeout(update, 150);
});

fields.template.addEventListener('change', () => {
  const [width, height] = fields.template.value === 'poster' ? [1200, 1600] : [1920, 1080];
  fields.width.value = width;
  fields.height.value = height;
});

form.addEventListener('submit', event => event.preventDefault());
download.addEventListener('click', async () => {
  if (!svg) return;
  const format = fields.downloadFormat.value;
  const width = fields.width.valueAsNumber;
  const height = fields.height.valueAsNumber;
  let url;
  exporting = true;
  download.disabled = true;
  error.textContent = '';
  try {
    let file = new Blob([svg], { type: 'image/svg+xml' });
    if (format !== 'svg') {
      if (!['png', 'jpeg'].includes(format)) throw new Error('Formato de arquivo inválido.');
      // shortcut: cap canvas allocation; use tiled rendering for larger raster exports.
      if (width > 16384 || height > 16384 || width * height > 40_000_000) {
        throw new Error('Imagem grande demais para PNG ou JPEG. Reduza as dimensões ou use SVG.');
      }
      const source = URL.createObjectURL(file);
      try {
        const picture = new Image();
        await new Promise((resolve, reject) => {
          picture.onload = resolve;
          picture.onerror = () => reject(new Error('Não foi possível carregar o mapa para conversão.'));
          picture.src = source;
        });
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const context = canvas.getContext('2d');
        if (!context) throw new Error('O navegador não conseguiu criar a imagem.');
        context.drawImage(picture, 0, 0, width, height);
        file = await new Promise(resolve => canvas.toBlob(resolve, `image/${format}`, 0.95));
        if (!file || file.type !== `image/${format}`) throw new Error('O navegador não conseguiu gerar este formato.');
      } finally {
        URL.revokeObjectURL(source);
      }
    }
    url = URL.createObjectURL(file);
    const link = document.createElement('a');
    link.href = url;
    link.download = `yourstars.${format === 'jpeg' ? 'jpg' : format}`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  } catch (reason) {
    if (url) URL.revokeObjectURL(url);
    error.textContent = `Não foi possível baixar: ${reason.message}`;
  } finally {
    exporting = false;
    download.disabled = !svg || timer !== undefined;
  }
});

update();
