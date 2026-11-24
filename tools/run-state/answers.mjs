// The owner's answer, in the strict form only (plan 064 slice 2): `ledger.mjs answers <run> --sheet <kind>`.
// Pure: it takes the ledger entries and the owner's words (lib/owner-words.mjs `ownerWords`) and returns the `answer`
// lines for the first owner turn after the sheet's waiting gate, or says why it left them. A strict form is a whole turn
// that maps without judgment: `1A 2B 3A` (or `1A`), or go, sim, ok or yes on a sheet of one item. Anything else, any
// prose, any item or letter the sheet does not hold, is left to the model, so the lines this writes are never wrong
// ([R-ART-02]): the verbatim of each is the whole turn, as `append` requires of a short answer.

const FORM = /^\d+[A-Za-z](?:\s+\d+[A-Za-z])*$/;
const WORD = /^(?:go|sim|ok|yes)[.!]?$/i;

/** { lines, left?, note?, turn? }: `lines` are the answer entries to append; `left` says why none was written; `note` names the items a partial form leaves. `sheetItems` is the item count read from the sheet file when the gate carries no `ask`. */
export function planAnswers(entries, words, sheet, { sheetItems } = {}) {
  const gate = entries.filter((e) => e.kind === 'gate' && e.result === 'waiting' && e.sheet === sheet).at(-1);
  if (!gate) return { lines: [], left: `no waiting gate for the sheet ${sheet}` };
  const since = Date.parse(gate.ts);
  const turn = words.find((w) => Date.parse(w.ts) > since);
  if (!turn) return { lines: [], left: `no owner turn after the ${sheet} gate` };
  const text = turn.text.trim();
  const ask = Array.isArray(gate.ask?.items) ? gate.ask.items : null;
  const count = ask ? ask.length : sheetItems;
  const left = (why) => ({ lines: [], left: why, turn: text });
  if (FORM.test(text)) {
    const seen = new Set(); const lines = [];
    for (const tok of text.split(/\s+/)) {
      const n = Number(tok.slice(0, -1)); const letter = tok.slice(-1).toUpperCase();
      if (seen.has(n)) return left(`item ${n} appears twice`);
      seen.add(n);
      if (ask) {
        const item = ask.find((i) => i.n === n);
        if (!item) return left(`item ${n} is not on the sheet`);
        if (!item.choices?.some((c) => c.letter === letter)) return left(`${letter} is not a choice of item ${n}`);
      }
      lines.push({ sheet, item: n, verbatim: text, choice: letter });
    }
    const open = ask ? ask.map((i) => i.n).filter((n) => !seen.has(n)) : [];
    return { lines, ...(open.length ? { note: `items not answered by this turn: ${open.join(', ')}` } : {}) };
  }
  if (WORD.test(text)) {
    if (count !== 1) return left(`"${text}" answers only a one-item sheet; this sheet has ${count ?? 'an unknown number of'} items`);
    return { lines: [{ sheet, item: ask ? ask[0].n : 1, verbatim: text }] };
  }
  return left('not a strict whole-turn form (1A 2B 3A, or go, sim, ok, yes on a one-item sheet)');
}

/** The numbered decisions a sheet file prints, counted conservatively: lines that start with `1.` or `1)`. */
export function sheetItemCount(sheetText) {
  const n = sheetText.split(/\r?\n/).filter((l) => /^\s*\d+[.)]\s/.test(l)).length;
  return n || undefined;
}
