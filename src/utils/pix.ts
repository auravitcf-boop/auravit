/** Gera o código Pix "copia e cola" (BR Code / EMV) com valor fixo. Não depende de API bancária. */
function tlv(id: string, value: string) {
  return id + String(value.length).padStart(2, "0") + value;
}

export function crc16(payload: string): string {
  let crc = 0xffff;
  for (let i = 0; i < payload.length; i++) {
    crc ^= payload.charCodeAt(i) << 8;
    for (let j = 0; j < 8; j++) crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}

const clean = (s: string, max: number) =>
  s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^A-Za-z0-9 ]/g, "").trim().toUpperCase().slice(0, max);

/** Normaliza a chave: telefone vira +55..., CPF/CNPJ só dígitos; e-mail/aleatória como estão. */
export function normalizePixKey(key: string): string {
  const k = key.trim();
  if (k.includes("@") || /^[0-9a-f-]{32,36}$/i.test(k)) return k;
  const digits = k.replace(/\D/g, "");
  if (k.startsWith("+")) return "+" + digits;
  if (/^\(?\d{2}\)?\s?9?\d{4}-?\d{4}$/.test(k) && digits.length === 11 && !/[.]/.test(k)) return "+55" + digits;
  return digits || k;
}

export function buildPixPayload(opts: { key: string; name: string; city: string; amount: number; txid?: string }): string {
  const account = tlv("00", "br.gov.bcb.pix") + tlv("01", normalizePixKey(opts.key));
  const txid = (opts.txid || "***").replace(/[^A-Za-z0-9]/g, "").slice(0, 25) || "***";
  const body =
    tlv("00", "01") +
    tlv("26", account) +
    tlv("52", "0000") +
    tlv("53", "986") +
    (opts.amount > 0 ? tlv("54", opts.amount.toFixed(2)) : "") +
    tlv("58", "BR") +
    tlv("59", clean(opts.name, 25) || "RECEBEDOR") +
    tlv("60", clean(opts.city, 15) || "BRASIL") +
    tlv("62", tlv("05", txid)) +
    "6304";
  return body + crc16(body);
}
