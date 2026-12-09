# YourStars — POC

Aplicação estática e CLI para gerar mapas estelares em SVG, inspiradas no visual do starBliss.

> ⚠️ **Projeto _vibe coded_ e experimental.** Foi criado com assistência de IA, apenas como um experimento. Não é um produto: pode conter erros, e o código não passou por revisão rigorosa.

Requer Node.js 20.19+ ou 22.12+ para desenvolvimento e geração.

```bash
npm install
npm run dev
```

Abra no navegador o endereço informado pelo Vite. Ajuste data, hora, fuso, coordenadas e formato; a pré-visualização é atualizada automaticamente. Escolha entre data por extenso, numérica ou original no pôster e baixe em SVG, PNG ou JPEG. Ao trocar de formato de pôster para wallpaper, as dimensões voltam ao padrão daquele formato.

No pôster, é possível adicionar um subtítulo e escolher se o fuso e as coordenadas aparecem na imagem. Esses dados continuam sendo usados para calcular o céu mesmo quando estão ocultos.

Para publicar, execute `npm run build` e hospede os arquivos da pasta `dist/` em qualquer servidor estático. O cálculo ocorre no navegador, sem backend. Para conferir a versão gerada localmente, use `npm run preview`.

## CLI

```bash
npm start -- --datetime 2024-06-12T21:00:00-03:00 --lat -23.55 --lon -46.63 --title "São Paulo" --output sao-paulo.svg
```

Abra o SVG no navegador. A data deve incluir a hora e o fuso (`Z` para UTC ou, por exemplo, `-03:00`); latitude e longitude são em graus decimais, com oeste e sul negativos. O arquivo não será sobrescrito.

```bash
npm start -- --datetime 2024-06-12T21:00-03:00 --lat -23.55 --lon -46.63 --template wallpaper --width 2560 --height 1440 --output wallpaper.svg
npm start -- --help
npm test
```

Os tamanhos são dimensões em pixels; SVG é vetorial e pode ser redimensionado sem perda de qualidade. PNG e JPEG usam as dimensões escolhidas e são limitados a 16.384 pixels por lado e 40 milhões de pixels no total; o navegador pode impor limites menores. O pôster usa 1200 × 1600 por padrão e o wallpaper, 1920 × 1080. Na CLI, use `--no-constellations` para ocultar as linhas; a CLI continua exportando SVG com a data original.

O mapa mostra o hemisfério acima de um horizonte ideal, com norte no topo e leste à esquerda, como visto olhando para o céu. A imagem é calculada mesmo durante o dia: não representa visibilidade real, nuvens ou poluição luminosa. Não inclui Lua ou planetas, refração atmosférica nem movimento próprio das estrelas; datas distantes da época do catálogo são menos precisas.

## Créditos

- [d3-celestial](https://github.com/ofrohn/d3-celestial) (BSD-3-Clause): estrelas até magnitude 6 e linhas das constelações.
- [Astronomy Engine](https://github.com/cosinekitty/astronomy) (MIT): transformação das coordenadas para o céu local.
- [Vite](https://vite.dev) (MIT): servidor de desenvolvimento e build.
- Visual inspirado no [starBliss](https://starbliss.com); sem afiliação.
