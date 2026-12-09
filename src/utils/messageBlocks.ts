// Kullanıcının uzmana gönderdiği her takip mesajı, apps-script/Code.gs#
// handleFollowUp tarafından açıklama/mesaj hücresine
// "\n\n[Takip mesajı - <tarih>]\n<mesaj>" biçiminde eklenir. Bu işaretleyiciyi
// arayarak orijinal istek + her takip mesajını ayrı, tarihli birer balona
// bölebiliyoruz — aksi halde hepsi tek bir metin yığını olarak görünürdü.
const FOLLOWUP_MARKER = /\[Takip mesajı - ([^\]]+)\]\n/g;

export function splitUserBlocks(text: string, firstDate: string): { text: string; date: string }[] {
  if (!text) return [];
  const cuts: { start: number; end: number; date: string }[] = [];
  let match: RegExpExecArray | null;
  FOLLOWUP_MARKER.lastIndex = 0;
  while ((match = FOLLOWUP_MARKER.exec(text))) {
    cuts.push({ start: match.index, end: match.index + match[0].length, date: match[1] });
  }
  if (cuts.length === 0) {
    const trimmed = text.trim();
    return trimmed ? [{ text: trimmed, date: firstDate }] : [];
  }
  const blocks: { text: string; date: string }[] = [];
  const first = text.slice(0, cuts[0].start).trim();
  if (first) blocks.push({ text: first, date: firstDate });
  cuts.forEach((cut, i) => {
    const end = i + 1 < cuts.length ? cuts[i + 1].start : text.length;
    const blockText = text.slice(cut.end, end).trim();
    if (blockText) blocks.push({ text: blockText, date: cut.date });
  });
  return blocks;
}

// Uzman tarafında programatik bir işaretleyici yok — Sheets "Danışmanlık"
// menüsü (Code.gs#addReplyToActiveRow) her yeni yanıtı öncekinin altına boş
// satırla ayırarak ekler; bu yüzden boş satırla ayrılmış her paragraf ayrı
// bir mesaj balonu sayılır.
export function splitExpertBlocks(text: string): string[] {
  if (!text) return [];
  return text.split(/\n{2,}/).map(s => s.trim()).filter(Boolean);
}
