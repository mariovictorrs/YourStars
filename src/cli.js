import { writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { parseDateTime, renderMap } from './map.js';

const help = `Uso: npm start -- --datetime 2024-06-12T21:00:00-03:00 --lat -23.55 --lon -46.63 [opções]

  --datetime DATA    Data e hora com fuso obrigatório (Z ou ±HH:MM)
  --lat N            Latitude em graus (-90 a 90)
  --lon N            Longitude em graus (-180 a 180; oeste negativo)
  --template NOME    poster (padrão) ou wallpaper
  --width N          Largura em pixels
  --height N         Altura em pixels
  --title TEXTO      Título do pôster
  --no-constellations  Oculta linhas das constelações
  --output ARQUIVO   Arquivo SVG (padrão: mapa.svg; não sobrescreve)
  --help             Mostra esta ajuda`;

try {
  const args = process.argv.slice(2);
  for (let i = 0; i < args.length - 1; i++) {
    if (['--lat', '--lon'].includes(args[i]) && /^-\d/.test(args[i + 1])) {
      args.splice(i, 2, `${args[i]}=${args[i + 1]}`);
    }
  }
  const { values } = parseArgs({
    args,
    options: {
      datetime: { type: 'string' }, lat: { type: 'string' }, lon: { type: 'string' },
      template: { type: 'string', default: 'poster' }, width: { type: 'string' },
      height: { type: 'string' }, title: { type: 'string', default: 'O céu neste momento' },
      output: { type: 'string', default: 'mapa.svg' }, 'no-constellations': { type: 'boolean' },
      help: { type: 'boolean' }
    }
  });
  if (values.help) {
    console.log(help);
  } else {
    if (!values.datetime || values.lat === undefined || values.lon === undefined) throw new Error('Informe --datetime, --lat e --lon.');
    parseDateTime(values.datetime);
    if (!['poster', 'wallpaper'].includes(values.template)) throw new Error('Template deve ser poster ou wallpaper.');
    const number = (value, name, min, max) => {
      if (value === undefined || value.trim() === '' || !Number.isFinite(Number(value)) || Number(value) < min || Number(value) > max) {
        throw new Error(`${name} deve estar entre ${min} e ${max}.`);
      }
      return Number(value);
    };
    const latitude = number(values.lat, 'Latitude', -90, 90);
    const longitude = number(values.lon, 'Longitude', -180, 180);
    const width = number(values.width ?? (values.template === 'poster' ? '1200' : '1920'), 'Largura', 1, 100000);
    const height = number(values.height ?? (values.template === 'poster' ? '1600' : '1080'), 'Altura', 1, 100000);
    if (!Number.isInteger(width) || !Number.isInteger(height)) throw new Error('Largura e altura devem ser números inteiros.');
    const svg = renderMap({ dateTime: values.datetime, latitude, longitude, width, height, template: values.template, title: values.title, showConstellations: !values['no-constellations'] });
    writeFileSync(values.output, svg, { flag: 'wx' });
    console.log(`Mapa salvo em ${values.output}`);
  }
} catch (error) {
  console.error(`Erro: ${error.message}\nUse --help para ver as opções.`);
  process.exitCode = 1;
}
