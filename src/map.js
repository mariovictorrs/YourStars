import * as Astronomy from 'astronomy-engine';
import starData from 'd3-celestial/data/stars.6.json' with { type: 'json' };
import constellationData from 'd3-celestial/data/constellations.lines.json' with { type: 'json' };

const stars = starData.features;
const constellations = constellationData.features;
const rad = Math.PI / 180;

export function parseDateTime(value) {
  const match = /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})(?::(\d{2}))?(Z|[+-]\d{2}:\d{2})$/.exec(value);
  if (!match) throw new Error('Use data e hora no formato AAAA-MM-DDTHH:mm com Z ou fuso, por exemplo -03:00.');
  const [, date, time, seconds = '00', zone] = match;
  const local = new Date(`${date}T${time}:${seconds}Z`);
  if (!Number.isFinite(local.getTime()) || local.toISOString().slice(0, 19) !== `${date}T${time}:${seconds}`) {
    throw new Error('Data ou hora inválida.');
  }
  if (zone !== 'Z') {
    const hours = Number(zone.slice(1, 3));
    const minutes = Number(zone.slice(4, 6));
    if (hours > 14 || minutes > 59 || (hours === 14 && minutes !== 0)) throw new Error('Fuso horário inválido.');
  }
  return new Date(value);
}

function equatorial([ra, dec]) {
  // shortcut: ignores stellar proper motion; apply it for accurate dates far from the catalog epoch.
  return [Math.cos(dec * rad) * Math.cos(ra * rad), Math.cos(dec * rad) * Math.sin(ra * rad), Math.sin(dec * rad)];
}

export function horizontal(rotation, coordinates) {
  const [x, y, z] = equatorial(coordinates);
  return Astronomy.RotateVector(rotation, { x, y, z });
}

export function project({ x, y, z }) {
  const scale = 1 / Math.sqrt(1 + z);
  return [y * scale, -x * scale];
}

function linePoints(rotation, a, b) {
  const start = equatorial(a);
  const end = equatorial(b);
  const angle = Math.acos(Math.max(-1, Math.min(1, start.reduce((sum, v, i) => sum + v * end[i], 0))));
  const steps = Math.max(1, Math.ceil(angle / (2 * rad)));
  const points = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const sin = Math.sin(angle);
    const weights = sin < 1e-8 ? [1 - t, t] : [Math.sin((1 - t) * angle) / sin, Math.sin(t * angle) / sin];
    const [x, y, z] = start.map((v, j) => v * weights[0] + end[j] * weights[1]);
    points.push(Astronomy.RotateVector(rotation, { x, y, z }));
  }
  return points;
}

function visibleSegments(points) {
  const segments = [];
  for (let i = 1; i < points.length; i++) {
    let a = points[i - 1];
    let b = points[i];
    if (a.z < 0 && b.z < 0) continue;
    if (a.z < 0 || b.z < 0) {
      const t = -a.z / (b.z - a.z);
      const x = a.x + t * (b.x - a.x);
      const y = a.y + t * (b.y - a.y);
      const length = Math.hypot(x, y);
      const edge = { x: x / length, y: y / length, z: 0 };
      if (a.z < 0) a = edge;
      else b = edge;
    }
    segments.push([project(a), project(b)]);
  }
  return segments;
}

const escapeXml = text => String(text).replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;'
})[char]);

export function formatDateTime(value, format, showTimezone = true) {
  parseDateTime(value);
  const [, local, zone] = /^(.*?)(Z|[+-]\d{2}:\d{2})$/.exec(value);
  if (format === 'iso') return showTimezone ? value : local;
  if (format !== 'long' && format !== 'numeric') throw new Error('Formato de data inválido.');
  const [date, time] = local.split('T');
  const [year, month, day] = date.split('-');
  const months = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  const formattedDate = format === 'long' ? `${Number(day)} de ${months[Number(month) - 1]} de ${year}` : `${day}/${month}/${year}`;
  return `${formattedDate} às ${time}${showTimezone ? ` (${zone === 'Z' ? 'UTC' : `UTC${zone}`})` : ''}`;
}

export function renderMap({ dateTime, dateFormat = 'iso', latitude, longitude, width, height, template, title, subtitle = '', showTimezone = true, showCoordinates = true, showConstellations }) {
  const date = parseDateTime(dateTime);
  const observer = new Astronomy.Observer(latitude, longitude, 0);
  const rotation = Astronomy.Rotation_EQJ_HOR(date, observer);
  const size = Math.min(width, height);
  const radius = template === 'poster' ? Math.min(width * 0.39, height * 0.30) : size * 0.40;
  const cx = width / 2;
  const cy = height * (template === 'poster' ? 0.38 : 0.5);
  const fmt = n => Number(n.toFixed(3));
  const starElements = stars.flatMap(star => {
    const point = horizontal(rotation, star.geometry.coordinates);
    if (point.z < 0) return [];
    const [x, y] = project(point);
    const r = Math.max(0.0015, 0.005 * Math.pow(10, -0.12 * star.properties.mag));
    return [`<circle cx="${fmt(x)}" cy="${fmt(y)}" r="${fmt(r)}"/>`];
  }).join('\n');
  const lines = showConstellations ? constellations.flatMap(feature =>
    feature.geometry.coordinates.flatMap(line => line.slice(1).flatMap((point, i) =>
      visibleSegments(linePoints(rotation, line[i], point)).map(([[x1, y1], [x2, y2]]) =>
        `<path d="M${fmt(x1)} ${fmt(y1)}L${fmt(x2)} ${fmt(y2)}"/>`
      )
    ))
  ).join('\n') : '';
  const captions = template === 'poster' ? `
  <text x="${cx}" y="${fmt(height * (subtitle ? 0.78 : 0.80))}" font-size="${fmt(size * 0.044)}" font-weight="bold">${escapeXml(title)}</text>
  ${subtitle ? `<text x="${cx}" y="${fmt(height * 0.815)}" font-size="${fmt(size * 0.022)}">${escapeXml(subtitle)}</text>` : ''}
  <text x="${cx}" y="${fmt(height * 0.855)}" font-size="${fmt(size * 0.022)}">${escapeXml(formatDateTime(dateTime, dateFormat, showTimezone))}</text>
  ${showCoordinates ? `<text x="${cx}" y="${fmt(height * 0.89)}" font-size="${fmt(size * 0.019)}">${latitude}°, ${longitude}°</text>` : ''}` : '';

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <rect width="100%" height="100%" fill="#111827"/>
  <g transform="translate(${cx} ${fmt(cy)}) scale(${fmt(radius)})">
    <circle r="1" fill="#19243a" stroke="#d7e3f5" stroke-width="0.003"/>
    <g fill="none" stroke="#9eafc9" stroke-width="0.0017" opacity="0.7">${lines}</g>
    <g fill="#fff">${starElements}</g>
  </g>
  <g fill="#edf3fb" font-family="sans-serif" text-anchor="middle">${captions}</g>
</svg>\n`;
}
