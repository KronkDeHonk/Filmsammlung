// Minimal offline ISO/IEC 18004 QR Code SVG generator (Byte mode, UTF-8, EC Level M, Versions 1-10)
(function (root) {
    'use strict';

    // EC Level M tables: [ecPerBlock, g1Blocks, g1DataCw, g2Blocks, g2DataCw, totalDataCw, maxBytes]
    const VERSION_M = [
        null,
        [10, 1, 16, 0, 0, 16, 14],    // V1 (21x21)
        [16, 1, 28, 0, 0, 28, 26],    // V2 (25x25)
        [26, 1, 44, 0, 0, 44, 42],    // V3 (29x29)
        [18, 2, 32, 0, 0, 64, 62],    // V4 (33x33)
        [24, 2, 43, 0, 0, 86, 84],    // V5 (37x37)
        [16, 4, 27, 0, 0, 108, 106],  // V6 (41x41)
        [18, 4, 31, 0, 0, 124, 122],  // V7 (45x45)
        [22, 2, 38, 2, 39, 154, 152], // V8 (49x49)
        [22, 3, 36, 2, 37, 182, 180], // V9 (53x53)
        [26, 4, 43, 1, 44, 216, 213]  // V10 (57x57)
    ];

    const ALIGN_POS = [
        null,
        [],
        [6, 18],
        [6, 22],
        [6, 26],
        [6, 30],
        [6, 34],
        [6, 22, 38],
        [6, 24, 42],
        [6, 26, 46],
        [6, 28, 50]
    ];

    // GF(256) with primitive polynomial x^8 + x^4 + x^3 + x^2 + 1 (0x11d)
    const EXP = new Uint8Array(512);
    const LOG = new Uint8Array(256);
    (function initGf() {
        let x = 1;
        for (let i = 0; i < 255; i++) {
            EXP[i] = x;
            LOG[x] = i;
            x <<= 1;
            if (x & 0x100) x ^= 0x11d;
        }
        for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255];
    })();

    function gfMul(a, b) {
        if (a === 0 || b === 0) return 0;
        return EXP[LOG[a] + LOG[b]];
    }

    function rsGenerator(degree) {
        let poly = [1];
        for (let i = 0; i < degree; i++) {
            const next = new Array(poly.length + 1).fill(0);
            const rootVal = EXP[i];
            for (let j = 0; j < poly.length; j++) {
                next[j] ^= poly[j];
                next[j + 1] ^= gfMul(poly[j], rootVal);
            }
            poly = next;
        }
        return poly;
    }

    function rsRemainder(data, ecLen) {
        const gen = rsGenerator(ecLen);
        const rem = new Uint8Array(ecLen);
        for (let i = 0; i < data.length; i++) {
            const factor = data[i] ^ rem[0];
            for (let j = 0; j < ecLen - 1; j++) {
                rem[j] = rem[j + 1] ^ gfMul(gen[j + 1], factor);
            }
            rem[ecLen - 1] = gfMul(gen[ecLen], factor);
        }
        return rem;
    }

    function utf8Bytes(text) {
        const s = String(text ?? '');
        if (typeof TextEncoder !== 'undefined') {
            return Array.from(new TextEncoder().encode(s));
        }
        const out = [];
        const enc = unescape(encodeURIComponent(s));
        for (let i = 0; i < enc.length; i++) out.push(enc.charCodeAt(i));
        return out;
    }

    function pushBits(bits, val, len) {
        for (let i = len - 1; i >= 0; i--) {
            bits.push((val >>> i) & 1);
        }
    }

    function pickVersion(byteLen) {
        for (let v = 1; v < VERSION_M.length; v++) {
            if (byteLen <= VERSION_M[v][6]) return v;
        }
        return -1;
    }

    function buildCodewords(bytes, version) {
        const spec = VERSION_M[version];
        const ecPerBlock = spec[0];
        const g1Blocks = spec[1];
        const g1DataCw = spec[2];
        const g2Blocks = spec[3];
        const g2DataCw = spec[4];
        const totalDataCw = spec[5];

        const bits = [];
        // Mode: Byte (0100)
        pushBits(bits, 0b0100, 4);
        // Character count indicator: 8 bits (V1-9), 16 bits (V10+)
        const countBits = version <= 9 ? 8 : 16;
        pushBits(bits, bytes.length, countBits);
        for (let i = 0; i < bytes.length; i++) {
            pushBits(bits, bytes[i], 8);
        }

        // Terminator (up to 4 zero bits)
        const totalBits = totalDataCw * 8;
        const termLen = Math.min(4, totalBits - bits.length);
        for (let i = 0; i < termLen; i++) bits.push(0);

        // Pad to byte boundary
        while (bits.length % 8 !== 0) bits.push(0);

        const dataCw = [];
        for (let i = 0; i < bits.length; i += 8) {
            let b = 0;
            for (let j = 0; j < 8; j++) b = (b << 1) | bits[i + j];
            dataCw.push(b);
        }

        // Pad bytes: 0xEC, 0x11 alternating
        const pads = [0xec, 0x11];
        let p = 0;
        while (dataCw.length < totalDataCw) {
            dataCw.push(pads[p++ & 1]);
        }

        // Split into blocks and compute RS error correction
        const dataBlocks = [];
        const ecBlocks = [];
        let offset = 0;
        for (let i = 0; i < g1Blocks; i++) {
            const blk = dataCw.slice(offset, offset + g1DataCw);
            offset += g1DataCw;
            dataBlocks.push(blk);
            ecBlocks.push(rsRemainder(blk, ecPerBlock));
        }
        for (let i = 0; i < g2Blocks; i++) {
            const blk = dataCw.slice(offset, offset + g2DataCw);
            offset += g2DataCw;
            dataBlocks.push(blk);
            ecBlocks.push(rsRemainder(blk, ecPerBlock));
        }

        // Interleave data codewords, then EC codewords
        const out = [];
        const maxDataLen = Math.max(g1DataCw, g2DataCw);
        for (let i = 0; i < maxDataLen; i++) {
            for (let b = 0; b < dataBlocks.length; b++) {
                if (i < dataBlocks[b].length) out.push(dataBlocks[b][i]);
            }
        }
        for (let i = 0; i < ecPerBlock; i++) {
            for (let b = 0; b < ecBlocks.length; b++) {
                out.push(ecBlocks[b][i]);
            }
        }
        return out;
    }

    function createMatrix(size) {
        const modules = new Array(size);
        const isFunc = new Array(size);
        for (let r = 0; r < size; r++) {
            modules[r] = new Uint8Array(size);
            isFunc[r] = new Uint8Array(size);
        }
        return { size, modules, isFunc };
    }

    function setFunc(m, r, c, dark) {
        if (r < 0 || c < 0 || r >= m.size || c >= m.size) return;
        m.modules[r][c] = dark ? 1 : 0;
        m.isFunc[r][c] = 1;
    }

    function drawFinder(m, topR, leftC) {
        for (let dr = -1; dr <= 7; dr++) {
            for (let dc = -1; dc <= 7; dc++) {
                const r = topR + dr;
                const c = leftC + dc;
                if (r < 0 || c < 0 || r >= m.size || c >= m.size) continue;
                const inOuter = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
                const dark = inOuter && (
                    dr === 0 || dr === 6 || dc === 0 || dc === 6 ||
                    (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4)
                );
                setFunc(m, r, c, dark);
            }
        }
    }

    function drawAlignment(m, centerR, centerC) {
        for (let dr = -2; dr <= 2; dr++) {
            for (let dc = -2; dc <= 2; dc++) {
                const dist = Math.max(Math.abs(dr), Math.abs(dc));
                setFunc(m, centerR + dr, centerC + dc, dist !== 1);
            }
        }
    }

    function computeFormatBits(ecLevelBits, mask) {
        // EC Level M = 0b00
        const data = (ecLevelBits << 3) | mask;
        let rem = data << 10;
        const poly = 0x537;
        for (let i = 14; i >= 10; i--) {
            if ((rem >>> i) & 1) rem ^= poly << (i - 10);
        }
        return ((data << 10) | rem) ^ 0x5412;
    }

    function computeVersionBits(version) {
        let rem = version << 12;
        const poly = 0x1f25;
        for (let i = 17; i >= 12; i--) {
            if ((rem >>> i) & 1) rem ^= poly << (i - 12);
        }
        return (version << 12) | rem;
    }

    function drawFormatBits(m, mask) {
        const bits = computeFormatBits(0b00, mask); // EC Level M = 0b00
        const s = m.size;
        // Primary copy around top-left finder (MSB at (8,0) -> LSB at (0,8))
        for (let i = 0; i <= 5; i++) setFunc(m, 8, i, (bits >>> (14 - i)) & 1);
        setFunc(m, 8, 7, (bits >>> 8) & 1);
        setFunc(m, 8, 8, (bits >>> 7) & 1);
        setFunc(m, 7, 8, (bits >>> 6) & 1);
        for (let i = 9; i < 15; i++) setFunc(m, 14 - i, 8, (bits >>> (14 - i)) & 1);

        // Secondary copy around bottom-left & top-right finders
        for (let i = 0; i <= 6; i++) setFunc(m, s - 1 - i, 8, (bits >>> (14 - i)) & 1);
        setFunc(m, s - 8, 8, 1); // Fixed dark module
        for (let i = 7; i < 15; i++) setFunc(m, 8, s - 15 + i, (bits >>> (14 - i)) & 1);
    }

    function drawVersionBits(m, version) {
        if (version < 7) return;
        const bits = computeVersionBits(version);
        const s = m.size;
        for (let i = 0; i < 18; i++) {
            const bit = (bits >>> i) & 1;
            const a = s - 11 + (i % 3);
            const b = Math.floor(i / 3);
            setFunc(m, a, b, bit);
            setFunc(m, b, a, bit);
        }
    }

    function maskBit(mask, r, c) {
        switch (mask) {
            case 0: return (r + c) % 2 === 0;
            case 1: return r % 2 === 0;
            case 2: return c % 3 === 0;
            case 3: return (r + c) % 3 === 0;
            case 4: return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
            case 5: return ((r * c) % 2) + ((r * c) % 3) === 0;
            case 6: return (((r * c) % 2) + ((r * c) % 3)) % 2 === 0;
            case 7: return (((r + c) % 2) + ((r * c) % 3)) % 2 === 0;
            default: return false;
        }
    }

    function buildBaseMatrix(version) {
        const size = version * 4 + 17;
        const m = createMatrix(size);

        drawFinder(m, 0, 0);
        drawFinder(m, 0, size - 7);
        drawFinder(m, size - 7, 0);

        for (let i = 8; i < size - 8; i++) {
            setFunc(m, 6, i, i % 2 === 0);
            setFunc(m, i, 6, i % 2 === 0);
        }

        const pos = ALIGN_POS[version];
        for (let i = 0; i < pos.length; i++) {
            for (let j = 0; j < pos.length; j++) {
                const isCorner = (i === 0 && j === 0) ||
                    (i === 0 && j === pos.length - 1) ||
                    (i === pos.length - 1 && j === 0);
                if (!isCorner) drawAlignment(m, pos[i], pos[j]);
            }
        }

        // Reserve format & version cells
        drawFormatBits(m, 0);
        drawVersionBits(m, version);
        return m;
    }

    function placeDataBits(m, codewords) {
        const s = m.size;
        const totalBits = codewords.length * 8;
        let bitIdx = 0;
        let upward = true;

        for (let right = s - 1; right >= 1; right -= 2) {
            if (right === 6) right = 5;
            for (let vert = 0; vert < s; vert++) {
                const r = upward ? s - 1 - vert : vert;
                for (let j = 0; j < 2; j++) {
                    const c = right - j;
                    if (m.isFunc[r][c]) continue;
                    let dark = 0;
                    if (bitIdx < totalBits) {
                        dark = (codewords[bitIdx >>> 3] >>> (7 - (bitIdx & 7))) & 1;
                        bitIdx++;
                    }
                    m.modules[r][c] = dark;
                }
            }
            upward = !upward;
        }
    }

    function penaltyScore(m) {
        const s = m.size;
        const g = m.modules;
        let score = 0;

        // Rule 1: adjacent modules in row/column
        for (let r = 0; r < s; r++) {
            let run = 1;
            for (let c = 1; c < s; c++) {
                if (g[r][c] === g[r][c - 1]) {
                    run++;
                    if (run === 5) score += 3;
                    else if (run > 5) score += 1;
                } else {
                    run = 1;
                }
            }
        }
        for (let c = 0; c < s; c++) {
            let run = 1;
            for (let r = 1; r < s; r++) {
                if (g[r][c] === g[r - 1][c]) {
                    run++;
                    if (run === 5) score += 3;
                    else if (run > 5) score += 1;
                } else {
                    run = 1;
                }
            }
        }

        // Rule 2: 2x2 blocks of same color
        for (let r = 0; r < s - 1; r++) {
            for (let c = 0; c < s - 1; c++) {
                const v = g[r][c];
                if (v === g[r][c + 1] && v === g[r + 1][c] && v === g[r + 1][c + 1]) {
                    score += 3;
                }
            }
        }

        // Rule 3: finder-like patterns in rows/cols
        const matchPattern = (arr, start) => {
            const p1 = [1, 0, 1, 1, 1, 0, 1, 0, 0, 0, 0];
            const p2 = [0, 0, 0, 0, 1, 0, 1, 1, 1, 0, 1];
            let m1 = true, m2 = true;
            for (let i = 0; i < 11; i++) {
                if (arr[start + i] !== p1[i]) m1 = false;
                if (arr[start + i] !== p2[i]) m2 = false;
            }
            return m1 || m2;
        };
        const colBuf = new Uint8Array(s);
        for (let r = 0; r < s; r++) {
            for (let c = 0; c <= s - 11; c++) {
                if (matchPattern(g[r], c)) score += 40;
            }
        }
        for (let c = 0; c < s; c++) {
            for (let r = 0; r < s; r++) colBuf[r] = g[r][c];
            for (let r = 0; r <= s - 11; r++) {
                if (matchPattern(colBuf, r)) score += 40;
            }
        }

        // Rule 4: dark module ratio
        let dark = 0;
        for (let r = 0; r < s; r++) {
            for (let c = 0; c < s; c++) dark += g[r][c];
        }
        const percent = (dark * 100) / (s * s);
        const deviation = Math.floor(Math.abs(percent - 50) / 5);
        score += deviation * 10;

        return score;
    }

    function encodeMatrix(text) {
        const bytes = utf8Bytes(text);
        const version = pickVersion(bytes.length);
        if (version < 0) return null;

        const codewords = buildCodewords(bytes, version);
        const base = buildBaseMatrix(version);
        placeDataBits(base, codewords);

        let bestMask = 0;
        let bestScore = Infinity;
        let bestMatrix = null;

        for (let mask = 0; mask < 8; mask++) {
            const candidate = createMatrix(base.size);
            for (let r = 0; r < base.size; r++) {
                candidate.modules[r].set(base.modules[r]);
                candidate.isFunc[r].set(base.isFunc[r]);
                for (let c = 0; c < base.size; c++) {
                    if (!candidate.isFunc[r][c] && maskBit(mask, r, c)) {
                        candidate.modules[r][c] ^= 1;
                    }
                }
            }
            drawFormatBits(candidate, mask);
            const score = penaltyScore(candidate);
            if (score < bestScore) {
                bestScore = score;
                bestMask = mask;
                bestMatrix = candidate;
            }
        }

        return {
            version,
            mask: bestMask,
            size: bestMatrix.size,
            modules: bestMatrix.modules
        };
    }

    function generateQrSvg(text, options) {
        const qr = encodeMatrix(text);
        if (!qr) return '';
        const opts = options || {};
        const quiet = Math.max(0, Number.isFinite(opts.quietZone) ? opts.quietZone : 2);
        const viewSize = qr.size + quiet * 2;
        const sizeAttr = opts.size ? ` width="${opts.size}" height="${opts.size}"` : '';
        const cls = opts.className ? ` class="${String(opts.className).replace(/"/g, '&quot;')}"` : '';
        const label = opts.ariaLabel ? String(opts.ariaLabel).replace(/"/g, '&quot;').replace(/</g, '&lt;') : 'QR Code';

        let d = '';
        for (let r = 0; r < qr.size; r++) {
            const row = qr.modules[r];
            let c = 0;
            while (c < qr.size) {
                if (row[c]) {
                    const start = c;
                    while (c < qr.size && row[c]) c++;
                    d += `M${start + quiet},${r + quiet}h${c - start}v1h-${c - start}z`;
                } else {
                    c++;
                }
            }
        }

        return `<svg xmlns="http://www.w3.org/2000/svg"${cls}${sizeAttr} viewBox="0 0 ${viewSize} ${viewSize}" shape-rendering="crispEdges" role="img" aria-label="${label}"><rect width="${viewSize}" height="${viewSize}" fill="#ffffff"/><path d="${d}" fill="#000000"/></svg>`;
    }

    root.QrCodeSvg = {
        encodeMatrix,
        generateSvg: generateQrSvg,
        maxBytes: VERSION_M[VERSION_M.length - 1][6]
    };
})(typeof window !== 'undefined' ? window : globalThis);
