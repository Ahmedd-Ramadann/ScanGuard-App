// Builds a PNG picture of a QR code in plain TypeScript, so it works in Expo Go
// without extra native packages. Apps like WhatsApp accept PNG images (not GIF).

const CRC_TABLE = (() => {
  const table: number[] = [];
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table.push(c >>> 0);
  }
  return table;
})();

function crc32(bytes: number[]): number {
  let c = 0xffffffff;
  for (const b of bytes) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function u32(n: number): number[] {
  return [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255];
}

function chunk(type: string, data: number[]): number[] {
  const typeBytes = Array.from(type, (ch) => ch.charCodeAt(0));
  return [...u32(data.length), ...typeBytes, ...data, ...u32(crc32([...typeBytes, ...data]))];
}

// zlib wrapper with uncompressed ("stored") deflate blocks.
function zlibStore(raw: number[]): number[] {
  const out: number[] = [0x78, 0x01];
  for (let i = 0; i < raw.length || i === 0; i += 65535) {
    const block = raw.slice(i, i + 65535);
    const last = i + 65535 >= raw.length ? 1 : 0;
    out.push(last, block.length & 255, block.length >>> 8, ~block.length & 255, (~block.length >>> 8) & 255);
    for (const b of block) out.push(b);
  }
  let a = 1;
  let b = 0;
  for (const v of raw) {
    a = (a + v) % 65521;
    b = (b + a) % 65521;
  }
  out.push(...u32(((b << 16) | a) >>> 0));
  return out;
}

const B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

function toBase64(bytes: number[]): string {
  let out = "";
  for (let i = 0; i < bytes.length; i += 3) {
    const n = (bytes[i] << 16) | ((bytes[i + 1] ?? 0) << 8) | (bytes[i + 2] ?? 0);
    out += B64[(n >> 18) & 63] + B64[(n >> 12) & 63];
    out += i + 1 < bytes.length ? B64[(n >> 6) & 63] : "=";
    out += i + 2 < bytes.length ? B64[n & 63] : "=";
  }
  return out;
}

// matrix[row][col] is true for a dark module. Returns the PNG as base64.
export function qrToPngBase64(matrix: boolean[][], scale = 10, margin = 4): string {
  const modules = matrix.length;
  const size = (modules + margin * 2) * scale;
  const raw: number[] = [];
  for (let y = 0; y < size; y++) {
    raw.push(0); // no filter for this row
    const row = Math.floor(y / scale) - margin;
    for (let x = 0; x < size; x++) {
      const col = Math.floor(x / scale) - margin;
      const dark = row >= 0 && row < modules && col >= 0 && col < modules && matrix[row][col];
      raw.push(dark ? 0 : 255);
    }
  }
  // 8-bit greyscale image.
  const header = [...u32(size), ...u32(size), 8, 0, 0, 0, 0];
  const png = [
    0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
    ...chunk("IHDR", header),
    ...chunk("IDAT", zlibStore(raw)),
    ...chunk("IEND", []),
  ];
  return toBase64(png);
}
