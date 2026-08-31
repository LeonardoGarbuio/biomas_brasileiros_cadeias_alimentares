import path from "node:path";
import sharp from "sharp";

const sceneDirectory = path.resolve("public/scene-v2");
const scenes = {
  caatinga: [
    { id: "prea", source: { left: 180, top: 484, width: 98, height: 98 }, x: 13, y: 72 },
    { id: "onca-parda", source: { left: 782, top: 395, width: 322, height: 173 }, x: 43, y: 66 },
    { id: "moco", source: { left: 1971, top: 439, width: 148, height: 107 }, x: 88, y: 68 },
    { id: "carcara", source: { left: 2008, top: 58, width: 132, height: 192 }, x: 91, y: 18 },
  ],
  cerrado: [
    { id: "rato-campo", source: { left: 53, top: 472, width: 190, height: 98 }, x: 7, y: 71 },
    { id: "gafanhoto", source: { left: 836, top: 503, width: 128, height: 83 }, x: 42, y: 76 },
    { id: "lobo-guara", source: { left: 1496, top: 326, width: 253, height: 182 }, x: 74, y: 57 },
    { id: "seriema", source: { left: 1836, top: 337, width: 178, height: 267 }, x: 88, y: 61 },
  ],
  "mata-atlantica": [
    { id: "bugio", source: { left: 499, top: 123, width: 108, height: 191 }, x: 24, y: 25 },
    { id: "onca", source: { left: 973, top: 482, width: 233, height: 155 }, x: 51, y: 73 },
    { id: "preguica", source: { left: 1804, top: 307, width: 157, height: 121 }, x: 86, y: 43 },
    { id: "harpia", source: { left: 1967, top: 54, width: 178, height: 226 }, x: 93, y: 20 },
  ],
  pampa: [
    { id: "tuco-tuco", source: { left: 145, top: 288, width: 106, height: 65 }, x: 10, y: 80 },
    { id: "onca-parda", source: { left: 914, top: 87, width: 263, height: 107 }, x: 46, y: 58 },
    { id: "veado-campeiro", source: { left: 1963, top: 50, width: 102, height: 112 }, x: 87, y: 53 },
    { id: "graxaim", source: { left: 1815, top: 221, width: 282, height: 151 }, x: 89, y: 75 },
  ],
};
const hardEdgeAtlases = new Set(["caatinga", "mata-atlantica", "pampa"]);

function removeConnectedMatte(data, width, height) {
  const pixelCount = width * height;
  const visited = new Uint8Array(pixelCount);
  const queue = new Uint32Array(pixelCount);
  let head = 0;
  let tail = 0;

  const isMatte = (index) => {
    const offset = index * 4;
    if (data[offset + 3] < 20) return true;
    const r = data[offset];
    const g = data[offset + 1];
    const b = data[offset + 2];
    return Math.min(r, g, b) >= 110 && Math.max(r, g, b) - Math.min(r, g, b) <= 55;
  };
  const enqueue = (index) => {
    if (visited[index] || !isMatte(index)) return;
    visited[index] = 1;
    queue[tail++] = index;
  };

  for (let x = 0; x < width; x += 1) {
    enqueue(x);
    enqueue((height - 1) * width + x);
  }
  for (let y = 0; y < height; y += 1) {
    enqueue(y * width);
    enqueue(y * width + width - 1);
  }

  while (head < tail) {
    const index = queue[head++];
    const x = index % width;
    const y = Math.floor(index / width);
    data[index * 4 + 3] = 0;
    if (x > 0) enqueue(index - 1);
    if (x + 1 < width) enqueue(index + 1);
    if (y > 0) enqueue(index - width);
    if (y + 1 < height) enqueue(index + width);
  }
}

async function prepareActor(source, bounds, removeMatte) {
  const extracted = sharp(source).extract(bounds).ensureAlpha();
  if (!removeMatte) return extracted.png().toBuffer();

  const { data, info } = await extracted.raw().toBuffer({ resolveWithObject: true });
  removeConnectedMatte(data, info.width, info.height);
  const cleaned = await sharp(data, {
    raw: { width: info.width, height: info.height, channels: 4 },
  }).png().toBuffer();
  const alpha = await sharp(cleaned)
    .extractChannel("alpha")
    .threshold(120)
    .erode(2)
    .blur(0.6)
    .linear(1.18, -18)
    .raw()
    .toBuffer();

  for (let pixel = 0; pixel < info.width * info.height; pixel += 1) {
    data[pixel * 4 + 3] = alpha[pixel];
  }

  return sharp(data, {
    raw: { width: info.width, height: info.height, channels: 4 },
  })
    .png()
    .toBuffer();
}

for (const [biome, actors] of Object.entries(scenes)) {
  const source = path.join(sceneDirectory, `${biome}-animals-v7.png`);
  const destination = path.join(sceneDirectory, `${biome}-animals-v8.png`);
  const image = sharp(source).ensureAlpha();
  const metadata = await image.metadata();

  const layers = await Promise.all(actors.map(async (actor) => ({
    input: await prepareActor(source, actor.source, hardEdgeAtlases.has(biome)),
    left: Math.max(0, Math.min(
      metadata.width - actor.source.width,
      Math.round(metadata.width * actor.x / 100 - actor.source.width / 2),
    )),
    top: Math.max(0, Math.min(
      metadata.height - actor.source.height,
      Math.round(metadata.height * actor.y / 100 - actor.source.height / 2),
    )),
  })));

  await sharp({
    create: {
      width: metadata.width,
      height: metadata.height,
      channels: 4,
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    },
  })
    .composite(layers)
    .png({ compressionLevel: 9, palette: false })
    .toFile(destination);
}

console.log("Refined the four non-Amazon animal atlases without changing their composition.");
