/**
 * Artes dos produtos (feed, quadrado e story) desenhadas direto no canvas:
 * a prévia e o arquivo baixado são exatamente a mesma imagem.
 */
export type ProdutoArte = {
  nome: string;
  /** Linha pequena acima do nome (categoria e marca). */
  linha: string;
  marca: string;
  cheio: number;
  promo: number;
  /** Cor do estilo Arco. */
  cor: string;
  img: string;
  /** Foto já sem fundo. Sem recorte, a foto entra em uma moldura branca. */
  recorte: boolean;
  tag: string;
  perfume: boolean;
};
export type EstiloArte = 1 | 2 | 5;
export type OpcoesArte = {
  estilo: EstiloArte;
  altura: number;
  /** Revista: vários produtos na mesma imagem. Senão, só o primeiro. */
  revista: boolean;
  produtos: ProdutoArte[];
  layout: "grade" | "lista";
  titulo: string;
  sub: string;
};
type Alinhamento = "left" | "right" | "center";
type Raio = number | number[];
type OpcoesFoto = {
  sombra?: number;
  reflexo?: boolean;
  /** Fundo já branco: a moldura não precisa de sombra. */
  plano?: boolean;
};
const W = 1080;
const cache: Record<string, Promise<HTMLImageElement>> = {};
const LOGO_BRANCA = "/artes/logo-branca.svg",
  LOGO_COR = "/artes/logo-cor.svg",
  PALCO_AZUL = "/artes/palco-azul.webp",
  PALCO_DOURADO = "/artes/palco-dourado.webp";
const load = (u: string) =>
  (cache[u] ??= new Promise((ok, erro) => {
    const i = new Image();
    if (/^https?:/.test(u)) i.crossOrigin = "anonymous";
    i.onload = () => ok(i);
    i.onerror = () => {
      delete cache[u];
      erro(new Error("A foto não carregou. Envie a foto de novo no cadastro do produto."));
    };
    // O parâmetro evita reaproveitar a cópia da miniatura, que o navegador não deixa salvar.
    i.src = /^https?:/.test(u) ? u + (u.includes("?") ? "&" : "?") + "arte=1" : u;
  }));
const mix = (a: string, b: string, t: number) => {
  const h = (s: string) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16)),
    x = h(a),
    y = h(b);
  return "rgb(" + x.map((v, i) => Math.round(v + (y[i] - v) * t)).join() + ")";
};
const brl = (v: number) =>
  v.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
let c: CanvasRenderingContext2D;
const rr = (x: number, y: number, w: number, h: number, r: Raio, f?: string | CanvasGradient) => {
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  if (f) {
    c.fillStyle = f;
    c.fill();
  }
};
const font = (s: number, w = 800, ls = -0.03) => {
  c.font = `${w} ${s}px Manrope`;
  c.letterSpacing = ls * s + "px";
};
const tx = (t: string, x: number, y: number, f: string, al: Alinhamento = "left") => {
  c.textAlign = al;
  c.textBaseline = "alphabetic";
  c.fillStyle = f;
  c.fillText(t, x, y);
};
const lin = (x0: number, y0: number, x1: number, y1: number, ...s: [number, string][]) => {
  const g = c.createLinearGradient(x0, y0, x1, y1);
  s.forEach(([o, k]) => g.addColorStop(o, k));
  return g;
};
const shadow = (k: string, b: number, y: number, f: () => void) => {
  c.save();
  c.shadowColor = k;
  c.shadowBlur = b;
  c.shadowOffsetY = y;
  f();
  c.restore();
};
const wrap = (t: string, max: number) => {
  const o: string[] = [];
  let l = "";
  for (const w of t.split(" ")) {
    const n = l ? l + " " + w : w;
    if (l && c.measureText(n).width > max) {
      o.push(l);
      l = w;
    } else l = n;
  }
  o.push(l);
  return o;
};
const fit = (t: string, s: number, max: number, min = 16, w = 800, ls = -0.03) => {
  font(s, w, ls);
  while (s > min && c.measureText(t).width > max) font(--s, w, ls);
  return s;
};
/** Título em até 2 linhas, sem passar da largura. */
const title = (
  t: string,
  x: number,
  y: number,
  s: number,
  max: number,
  f: string,
  al?: Alinhamento,
) => {
  font(s, 800, -0.035);
  let l = wrap(t, max);
  while ((l.length > 2 || l.some((a) => c.measureText(a).width > max)) && s > 40) {
    s -= 2;
    font(s, 800, -0.035);
    l = wrap(t, max);
  }
  l.forEach((a, i) => tx(a, x, y + s * 0.86 + i * s * 1.03, f, al));
  return y + s * 0.98 + (l.length - 1) * s * 1.03;
};
const pill = (
  t: string,
  x: number,
  y: number,
  s: number,
  bg: string,
  f: string,
  al: Alinhamento = "left",
  w = 700,
) => {
  font(s, w, -0.01);
  const q = c.measureText(t).width + s * 1.76,
    h = s * 2,
    l = al == "left" ? x : al == "right" ? x - q : x - q / 2;
  rr(l, y, q, h, h / 2, bg);
  tx(t, l + q / 2, y + h / 2 + s * 0.36, f, "center");
  return q;
};
/** Preço no estilo "R$ 959,92"; y é a linha de base. Devolve a largura. */
const price = (v: number, x: number, y: number, s: number, f: string, al: Alinhamento = "left") => {
  const [a, d] = brl(v).split(",");
  font(s * 0.38, 700, -0.01);
  const r = c.measureText("R$").width;
  font(s, 800, -0.045);
  const n = c.measureText(a).width;
  font(s * 0.42, 800, -0.02);
  const e = c.measureText("," + d).width,
    g = s * 0.1,
    t = r + g + n + e + s * 0.03;
  const l = al == "left" ? x : al == "right" ? x - t : x - t / 2;
  font(s * 0.38, 700, -0.01);
  tx("R$", l, y - s * 0.43, f);
  font(s, 800, -0.045);
  tx(a, l + r + g, y, f);
  font(s * 0.42, 800, -0.02);
  tx("," + d, l + r + g + n + s * 0.03, y - s * 0.41, f);
  return t;
};
const old = (
  v: number,
  x: number,
  y: number,
  s: number,
  f: string,
  al: Alinhamento = "left",
  pre = "De ",
) => {
  c.save();
  c.globalAlpha *= 0.8;
  font(s, 600, 0);
  const p = c.measureText(pre).width,
    t = "R$ " + brl(v),
    n = c.measureText(t).width,
    l = al == "left" ? x : al == "right" ? x - p - n : x - (p + n) / 2;
  tx(pre, l, y, f);
  tx(t, l + p, y, f);
  c.fillRect(l + p - 2, y - s * 0.36, n + 4, Math.max(2, s * 0.075));
  c.restore();
};
const logo = async (
  x: number,
  y: number,
  s: number,
  white: boolean,
  al: Alinhamento = "left",
  col = "#0870c9",
) => {
  const i = await load(white ? LOGO_BRANCA : LOGO_COR);
  font(s * 0.54, 700, -0.02);
  const n = c.measureText("Auravit").width,
    t = s + s * 0.18 + n,
    l = al == "left" ? x : x - t / 2;
  c.drawImage(i, l, y, s, s);
  tx("Auravit", l + s * 1.18, y + s * 0.68, white ? "#fff" : col);
};
/** Produto apoiado em `base`, com sombra e, se pedido, reflexo no piso. */
const product = async (
  p: ProdutoArte,
  cx: number,
  top: number,
  base: number,
  mw: number,
  o: OpcoesFoto = {},
) => {
  const i = await load(p.img);
  c.imageSmoothingQuality = "high";
  if (!p.recorte) {
    const pad = Math.min(mw, base - top) * 0.045,
      k = Math.min((mw - 2 * pad) / i.naturalWidth, (base - top - 2 * pad) / i.naturalHeight),
      w = i.naturalWidth * k,
      h = i.naturalHeight * k,
      y = base - pad - h;
    shadow(o.plano ? "transparent" : "rgba(3,20,45,.25)", pad * 1.4, pad * 0.6, () =>
      rr(cx - w / 2 - pad, y - pad, w + 2 * pad, h + 2 * pad, pad * 2, "#fff"),
    );
    c.save();
    rr(cx - w / 2, y, w, h, pad * 1.2);
    c.clip();
    c.drawImage(i, cx - w / 2, y, w, h);
    c.restore();
    return;
  }
  const k = Math.min(mw / i.naturalWidth, (base - top) / i.naturalHeight),
    w = i.naturalWidth * k,
    h = i.naturalHeight * k,
    x = cx - w / 2;
  const sw = w * 0.52,
    sh = Math.max(10, w * 0.05);
  c.save();
  c.translate(cx, base - h * 0.012);
  c.scale(1, sh / sw);
  const sg = c.createRadialGradient(0, 0, 0, 0, 0, sw);
  sg.addColorStop(0, `rgba(0,0,0,${o.sombra || 0.5})`);
  sg.addColorStop(0.6, `rgba(0,0,0,${(o.sombra || 0.5) * 0.7})`);
  sg.addColorStop(1, "rgba(0,0,0,0)");
  c.fillStyle = sg;
  c.beginPath();
  c.arc(0, 0, sw, 0, 7);
  c.fill();
  c.restore();
  if (o.reflexo) {
    const H = Math.round(h * 0.3),
      r = document.createElement("canvas");
    r.width = Math.ceil(w);
    r.height = H;
    const y = r.getContext("2d")!;
    y.scale(1, -1);
    y.drawImage(i, 0, -h, w, h);
    y.setTransform(1, 0, 0, 1, 0, 0);
    y.globalCompositeOperation = "destination-in";
    const g = y.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, "rgba(0,0,0,.34)");
    g.addColorStop(1, "rgba(0,0,0,0)");
    y.fillStyle = g;
    y.fillRect(0, 0, w, H);
    c.drawImage(r, x, base - 6);
  }
  c.drawImage(i, x, base - h, w, h);
};
const off = (p: ProdutoArte) =>
    p.promo && p.promo < p.cheio ? Math.round((1 - p.promo / p.cheio) * 100) : 0,
  val = (p: ProdutoArte) => (off(p) ? p.promo : p.cheio);
const palco = async (H: number, azul: boolean) => {
  const i = await load(azul ? PALCO_AZUL : PALCO_DOURADO),
    k = Math.max(H / 1008, W / 1792),
    w = 1792 * k,
    h = 1008 * k;
  c.drawImage(i, (W - w) * 0.74, H - h, w, h);
  const a = azul ? "3,40,92" : "48,24,8";
  c.fillStyle = lin(
    0,
    0,
    0,
    H,
    [0, `rgba(${a},.92)`],
    [0.42, `rgba(${a},0)`],
    [0.58, `rgba(${a},0)`],
    [0.96, `rgba(${a},.94)`],
  );
  c.fillRect(0, 0, W, H);
};
const azul = (H: number) => {
  c.fillStyle = lin(0, 0, 0, H, [0, "#064f93"], [1, "#0870c9"]);
  c.fillRect(0, 0, W, H);
  const g = c.createRadialGradient(W * 0.88, H * 0.78, 0, W * 0.88, H * 0.78, W * 0.75);
  g.addColorStop(0, "rgba(47,149,232,.85)");
  g.addColorStop(1, "rgba(47,149,232,0)");
  c.fillStyle = g;
  c.fillRect(0, 0, W, H);
};
const SITE = "auravit.site";
const UM: Record<EstiloArte, (p: ProdutoArte, H: number) => Promise<void>> = {
  async 1(p, H) {
    const t = !p.perfume;
    await palco(H, t);
    await logo(64, 56, 76, true);
    if (p.tag) pill(p.tag, W - 64, 60, 34, "rgba(255,255,255,.18)", "#fff", "right");
    font(32, 600, 0);
    tx(p.linha, 66, 188, "rgba(255,255,255,.9)");
    const y = title(p.nome, 62, 202, H < 1200 ? 84 : 104, 950, "#fff"),
      b = Math.min(H - 370, H * 0.74);
    await product(p, W / 2, Math.max(y + 34, b - 820), b, H < 1200 ? 640 : 800, { reflexo: true });
    if (off(p)) old(p.cheio, 66, H - 262, 34, "#fff");
    price(val(p), 62, H - 126, 150, "#fff");
    font(34, 700, 0);
    tx("no Pix", 66, H - 66, "#fff");
    if (off(p))
      pill(
        "−" + off(p) + "%",
        W - 64,
        H - 222,
        40,
        "#fff",
        t ? "#0870c9" : "#7a4312",
        "right",
        800,
      );
    font(30, 700, 0);
    tx(SITE, W - 64, H - 70, "#fff", "right");
  },
  async 2(p, H) {
    azul(H);
    const bh = 272,
      by = H - 52 - bh,
      ny = by - 52,
      ls = (font(56, 800, -0.035), p.nome.length > 24 ? wrap(p.nome, 940).slice(0, 3) : [p.nome]),
      s = ls.length > 1 ? (ls.length > 2 ? 44 : 56) : fit(p.nome, 76, 940),
      l2 = ls.length > 1 ? (font(s, 800, -0.035), wrap(p.nome, 940).slice(0, 2)) : ls,
      ct = 170,
      cb0 = ny - s * l2.length * 1.04 - 108,
      ch = Math.min(cb0 - ct, 860),
      cy = ct + (cb0 - ct - ch) / 2,
      cb = cy + ch,
      cw = Math.min(860, Math.max(700, ch * 0.95));
    c.fillStyle = "rgba(255,255,255,.13)";
    c.beginPath();
    c.arc(W / 2, cy + ch * 0.56, Math.min(500, ch * 0.66), 0, 7);
    c.fill();
    await logo(W / 2, 54, 76, true, "center");
    shadow("rgba(3,30,70,.4)", 70, 36, () => rr(W / 2 - cw / 2, cy, cw, ch, 72, "#fff"));
    await product(p, W / 2, cy + 48, cb - 62, cw - 110, { sombra: 0.22, plano: true });
    if (p.tag) pill(p.tag, W / 2, cb - 34, 34, "#2f8a34", "#fff", "center");
    font(s, 800, -0.035);
    l2.forEach((a, j) => tx(a, W / 2, ny - (l2.length - 1 - j) * s * 1.06, "#fff", "center"));
    rr(60, by, W - 120, bh, 60, "#fff");
    const d = off(p);
    if (d) old(p.cheio, 114, by + 66, 34, "#0f2740");
    price(val(p), 110, by + (d ? 178 : 158), 124, "#0870c9");
    font(34, 700, 0);
    tx("no Pix", 114, by + (d ? 232 : 218), "#0f2740");
    if (d) pill("−" + d + "%", W - 112, by + 62, 40, "#e8f2fb", "#0870c9", "right", 800);
    font(30, 700, 0);
    tx(SITE, W - 112, by + (d ? 228 : 214), "#526273", "right");
  },
  async 5(p, H) {
    const k = p.cor,
      ink = mix(k, "#0b0d18", 0.3);
    c.fillStyle = mix("#ffffff", k, 0.13);
    c.fillRect(0, 0, W, H);
    await logo(W / 2, 48, 76, false, "center", ink);
    font(32, 600, 0);
    tx(p.linha, W / 2, 180, ink, "center");
    const y = title(p.nome, W / 2, 194, H < 1200 ? 68 : 82, 980, ink, "center"),
      b = H - 404,
      at = Math.max(y + 36, b - (H > 1700 ? 900 : 660)),
      aw = Math.min(700, (b - at) * 1.3);
    c.save();
    rr(
      W / 2 - aw / 2,
      at,
      aw,
      b - at + 20,
      [aw / 2, aw / 2, 0, 0],
      lin(0, at, 0, b, [0, mix(k, "#ffffff", 0.42)], [1, k]),
    );
    c.restore();
    shadow("rgba(20,20,40,.22)", 44, 24, () =>
      rr(130, b, 820, 96, 40, lin(0, b, 0, b + 96, [0, "#fff"], [1, mix("#ffffff", k, 0.16)])),
    );
    await product(p, W / 2, at + (b - at) * 0.13, b + 10, 660, { sombra: 0.4 });
    if (p.tag) {
      font(36, 700, -0.01);
      tx(p.tag, W / 2, b + 61, k, "center");
    }
    const d = off(p);
    if (d) old(p.cheio, 66, H - 258, 34, ink);
    price(val(p), 62, H - 126, 146, k);
    font(34, 700, 0);
    tx("no Pix", 66, H - 66, ink);
    if (d) pill("−" + d + "%", W - 64, H - 222, 40, k, "#fff", "right", 800);
    font(30, 700, 0);
    tx(SITE, W - 64, H - 70, ink, "right");
  },
};
/** Catálogo: vários produtos na mesma imagem, em grade ou lista. */
async function catalogo(s: EstiloArte, L: ProdutoArte[], H: number, o: OpcoesArte) {
  const lista = o.layout == "lista",
    perf = L.every((p) => p.perfume),
    n = L.length,
    ink = s == 5 ? "#0f2740" : "#fff";
  if (s == 1) await palco(H, !perf);
  else if (s == 2) azul(H);
  else {
    c.fillStyle = perf ? "#f5eef4" : "#eef4fb";
    c.fillRect(0, 0, W, H);
  }
  if (s == 1) {
    c.fillStyle = perf ? "rgba(38,19,6,.34)" : "rgba(3,28,66,.34)";
    c.fillRect(0, 0, W, H);
  }
  await logo(56, 46, 66, s != 5);
  font(28, 700, 0);
  tx(SITE, W - 56, 90, s == 5 ? "#526273" : "#fff", "right");
  let y = title(o.titulo || "Catálogo", 54, 132, H < 1200 ? 66 : 80, 970, ink);
  if (o.sub) {
    fit(o.sub, 32, 960, 20, 600, 0);
    tx(o.sub, 58, y + 38, s == 5 ? "#526273" : "rgba(255,255,255,.9)");
    y += 46;
  }
  y += 36;
  const bot = H - 88,
    g = 24,
    cols = lista ? (n > 7 ? 2 : 1) : n <= 2 ? 1 : n <= (H < 1200 ? 4 : H < 1700 ? 6 : 8) ? 2 : 3,
    rows = Math.ceil(n / cols),
    cw = (W - 112 - g * (cols - 1)) / cols,
    chh = Math.min((bot - y - g * (rows - 1)) / rows, lista ? 250 : n <= 2 ? 520 : 620),
    y0 = y + (bot - y - (chh * rows + g * (rows - 1))) / 2;
  for (let i = 0; i < n; i++) {
    const p = L[i],
      r = (i / cols) | 0,
      inRow = r == rows - 1 ? n - r * cols : cols,
      off0 = ((cols - inRow) * (cw + g)) / 2,
      x = 56 + off0 + (i % cols) * (cw + g),
      yy = y0 + r * (chh + g),
      d = off(p),
      R = Math.min(40, chh * 0.2);
    const dark = s == 1,
      nc = dark ? "#fff" : "#0f2740",
      mc = dark ? "rgba(255,255,255,.82)" : "#526273",
      pc = s == 1 ? "#fff" : s == 2 ? "#0870c9" : p.cor;
    if (s == 1) {
      rr(x, yy, cw, chh, R, "rgba(255,255,255,.13)");
      c.strokeStyle = "rgba(255,255,255,.2)";
      c.lineWidth = 2;
      c.stroke();
    } else shadow("rgba(3,30,70,.18)", 30, 14, () => rr(x, yy, cw, chh, R, "#fff"));
    if (lista || cols == 1) {
      const iw = Math.min(chh * 1.25, cw * (cols == 1 ? 0.3 : 0.36)),
        pad = chh * 0.1;
      if (s == 5)
        rr(
          x + pad,
          yy + pad,
          iw,
          chh - 2 * pad,
          [Math.min(iw, chh - 2 * pad) / 2, Math.min(iw, chh - 2 * pad) / 2, R * 0.6, R * 0.6],
          lin(0, yy, 0, yy + chh, [0, mix(p.cor, "#ffffff", 0.5)], [1, p.cor]),
        );
      if (s == 2) rr(x + pad, yy + pad, iw, chh - 2 * pad, R * 0.7, "#eef5fc");
      await product(
        p,
        x + pad + iw / 2,
        yy + pad + chh * 0.07,
        yy + chh - pad - chh * 0.06,
        iw * 0.84,
        { sombra: 0.32 },
      );
      const tl = x + pad + iw + 26,
        re = x + cw - pad - 16,
        ps = Math.min(chh * (cols == 1 ? 0.36 : 0.24), cols == 1 ? 86 : 54);
      if (cols == 1) {
        const hh = Math.min(chh, 250),
          yc = yy + (chh - hh) / 2;
        const pw = price(val(p), re, yc + hh * (d ? 0.64 : 0.62), ps, pc, "right");
        if (d) old(p.cheio, re, yc + hh * 0.27, Math.min(26, hh * 0.15), nc, "right");
        font(Math.min(24, hh * 0.14), 700, 0);
        tx("no Pix", re, yc + hh * 0.85, mc, "right");
        const mx = re - pw - tl - 24,
          ns = Math.min(44, hh * 0.25);
        font(ns, 800, -0.03);
        let l = wrap(p.nome, mx),
          q = ns;
        while ((l.length > 2 || l.some((a) => c.measureText(a).width > mx)) && q > 18) {
          q--;
          font(q, 800, -0.03);
          l = wrap(p.nome, mx);
        }
        const ty =
          yc + hh / 2 - (l.length - 1) * q * 0.54 - (p.tag || p.marca ? q * 0.02 : -q * 0.3);
        l.forEach((a, j) => tx(a, tl, ty + j * q * 1.08, nc));
        const m = [p.marca, o.sub && p.tag && o.sub.includes(p.tag) ? "" : p.tag]
          .filter(Boolean)
          .join(" · ");
        fit(m, Math.min(25, hh * 0.14), mx, 14, 600, 0);
        tx(m, tl, ty + (l.length - 1) * q * 1.08 + Math.min(38, hh * 0.2), mc);
      } else {
        const mx = re - tl;
        font(30, 800, -0.03);
        let q = 30,
          l = wrap(p.nome, mx);
        while ((l.length > 2 || l.some((a) => c.measureText(a).width > mx)) && q > 16) {
          q--;
          font(q, 800, -0.03);
          l = wrap(p.nome, mx);
        }
        l.forEach((a, j) => tx(a, tl, yy + chh * 0.27 + j * q * 1.08, nc));
        if (d) old(p.cheio, tl, yy + chh * 0.62, 20, nc, "left", "");
        price(val(p), tl, yy + chh * 0.87, ps, pc);
      }
    } else {
      const pad = cw * 0.055,
        ih = chh * 0.53,
        big = cols == 2;
      if (s == 2) rr(x + pad, yy + pad, cw - 2 * pad, ih - pad * 0.4, R * 0.7, "#eef5fc");
      if (s == 5) {
        const aw = Math.min(cw * 0.66, ih * 1.25);
        rr(
          x + cw / 2 - aw / 2,
          yy + pad,
          aw,
          ih - pad * 0.4,
          [aw / 2, aw / 2, R * 0.5, R * 0.5],
          lin(0, yy, 0, yy + ih, [0, mix(p.cor, "#ffffff", 0.5)], [1, p.cor]),
        );
      }
      await product(
        p,
        x + cw / 2,
        yy + pad + ih * 0.08,
        yy + ih + pad * 0.6 - ih * 0.05,
        cw * 0.7,
        { sombra: 0.32, reflexo: s == 1 && chh > 380 },
      );
      if (d)
        pill(
          "−" + d + "%",
          x + cw - 12,
          yy - 14,
          big ? 25 : 20,
          s == 1 ? "#fff" : s == 2 ? "#2f8a34" : p.cor,
          s == 1 ? (perf ? "#7a4312" : "#0870c9") : "#fff",
          "right",
          800,
        );
      const h2 = chh - ih;
      fit(p.nome, Math.min(big ? 38 : 28, h2 * 0.2), cw - 2 * pad - 12, 14);
      tx(p.nome, x + cw / 2, yy + ih + h2 * 0.29, nc, "center");
      const m = [p.marca, o.sub && p.tag && o.sub.includes(p.tag) ? "" : p.tag]
        .filter(Boolean)
        .join(" · ");
      fit(m, Math.min(big ? 23 : 18, h2 * 0.115), cw - 2 * pad, 12, 600, 0);
      tx(m, x + cw / 2, yy + ih + h2 * 0.44, mc, "center");
      if (d)
        old(
          p.cheio,
          x + cw / 2,
          yy + ih + h2 * 0.585,
          Math.min(big ? 23 : 18, h2 * 0.115),
          nc,
          "center",
        );
      price(
        val(p),
        x + cw / 2,
        yy + ih + h2 * (d ? 0.89 : 0.8),
        Math.min(big ? 70 : 48, h2 * 0.32),
        pc,
        "center",
      );
    }
  }
  font(26, 700, 0);
  tx("Preços no Pix", W / 2, H - 36, s == 5 ? "#526273" : "rgba(255,255,255,.92)", "center");
}

/** Desenha uma arte por vez, porque o contexto do canvas é compartilhado. */
let fila: Promise<void> = Promise.resolve();

/** Monta a arte fora da tela e só então mostra em `alvo`. */
export async function desenharArte(alvo: HTMLCanvasElement, o: OpcoesArte) {
  await Promise.all([600, 700, 800].map((w) => document.fonts.load(`${w} 40px Manrope`)));
  await Promise.all(
    [...o.produtos.map((p) => p.img), LOGO_BRANCA, LOGO_COR, PALCO_AZUL, PALCO_DOURADO].map(load),
  );
  const vez = fila
    .catch(() => {})
    .then(async () => {
      const b = document.createElement("canvas");
      b.width = W;
      b.height = o.altura;
      c = b.getContext("2d")!;
      if (o.revista) await catalogo(o.estilo, o.produtos, o.altura, o);
      else await UM[o.estilo](o.produtos[0], o.altura);
      alvo.width = W;
      alvo.height = o.altura;
      alvo.getContext("2d")!.drawImage(b, 0, 0);
    });
  fila = vez;
  return vez;
}
