export interface ZipEntryInput {
  path: string;
  data: string | Uint8Array;
}

const CRC32_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

export function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    crc = CRC32_TABLE[(crc ^ bytes[i]!) & 0xff]! ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

const UTF8_ENCODER = new TextEncoder();

// Fixed DOS timestamp (2026-01-01 00:00:00) so generated ZIP archives are deterministic.
const FIXED_DOS_TIME = 0x0000;
const FIXED_DOS_DATE = ((2026 - 1980) << 9) | (1 << 5) | 1;
const UTF8_GENERAL_FLAG = 0x0800;

function normalizeZipPath(rawPath: string): string {
  return rawPath
    .replace(/\\/g, "/")
    .replace(/^\/+/, "")
    .replace(/\.\.\//g, "");
}

/**
 * Construye un archivo ZIP estándar (PKZIP STORE con CRC-32) de forma 100% determinista
 * y sin dependencias externas, compatible con Windows, macOS, Linux y navegadores modernos.
 */
export function createZipArchive(entries: readonly ZipEntryInput[]): Uint8Array {
  const prepared = entries.map((entry) => {
    const cleanPath = normalizeZipPath(entry.path);
    const nameBytes = UTF8_ENCODER.encode(cleanPath);
    const contentBytes =
      typeof entry.data === "string"
        ? UTF8_ENCODER.encode(entry.data)
        : entry.data;
    return {
      nameBytes,
      contentBytes,
      crc: crc32(contentBytes),
    };
  });

  let localSize = 0;
  let centralSize = 0;
  for (const item of prepared) {
    localSize += 30 + item.nameBytes.length + item.contentBytes.length;
    centralSize += 46 + item.nameBytes.length;
  }
  const totalSize = localSize + centralSize + 22;
  const buffer = new Uint8Array(totalSize);
  const view = new DataView(buffer.buffer);

  let offset = 0;
  const localOffsets: number[] = [];

  for (const item of prepared) {
    localOffsets.push(offset);
    // Local File Header signature
    view.setUint32(offset, 0x04034b50, true);
    view.setUint16(offset + 4, 20, true); // version needed
    view.setUint16(offset + 6, UTF8_GENERAL_FLAG, true);
    view.setUint16(offset + 8, 0, true); // compression method: STORE
    view.setUint16(offset + 10, FIXED_DOS_TIME, true);
    view.setUint16(offset + 12, FIXED_DOS_DATE, true);
    view.setUint32(offset + 14, item.crc, true);
    view.setUint32(offset + 18, item.contentBytes.length, true);
    view.setUint32(offset + 22, item.contentBytes.length, true);
    view.setUint16(offset + 26, item.nameBytes.length, true);
    view.setUint16(offset + 28, 0, true); // extra field length
    offset += 30;
    buffer.set(item.nameBytes, offset);
    offset += item.nameBytes.length;
    buffer.set(item.contentBytes, offset);
    offset += item.contentBytes.length;
  }

  const centralStart = offset;
  for (let i = 0; i < prepared.length; i++) {
    const item = prepared[i]!;
    const localHeaderOffset = localOffsets[i]!;
    // Central Directory File Header signature
    view.setUint32(offset, 0x02014b50, true);
    view.setUint16(offset + 4, 20, true); // version made by
    view.setUint16(offset + 6, 20, true); // version needed
    view.setUint16(offset + 8, UTF8_GENERAL_FLAG, true);
    view.setUint16(offset + 10, 0, true); // STORE
    view.setUint16(offset + 12, FIXED_DOS_TIME, true);
    view.setUint16(offset + 14, FIXED_DOS_DATE, true);
    view.setUint32(offset + 16, item.crc, true);
    view.setUint32(offset + 20, item.contentBytes.length, true);
    view.setUint32(offset + 24, item.contentBytes.length, true);
    view.setUint16(offset + 28, item.nameBytes.length, true);
    view.setUint16(offset + 30, 0, true); // extra len
    view.setUint16(offset + 32, 0, true); // comment len
    view.setUint16(offset + 34, 0, true); // disk start
    view.setUint16(offset + 36, 0, true); // internal attrs
    view.setUint32(offset + 38, 0, true); // external attrs
    view.setUint32(offset + 42, localHeaderOffset, true);
    offset += 46;
    buffer.set(item.nameBytes, offset);
    offset += item.nameBytes.length;
  }

  // End of Central Directory Record
  view.setUint32(offset, 0x06054b50, true);
  view.setUint16(offset + 4, 0, true);
  view.setUint16(offset + 6, 0, true);
  view.setUint16(offset + 8, prepared.length, true);
  view.setUint16(offset + 10, prepared.length, true);
  view.setUint32(offset + 12, centralSize, true);
  view.setUint32(offset + 16, centralStart, true);
  view.setUint16(offset + 20, 0, true);

  return buffer;
}

export function createZipBlob(entries: readonly ZipEntryInput[]): Blob {
  const bytes = createZipArchive(entries);
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return new Blob([copy.buffer], { type: "application/zip" });
}
