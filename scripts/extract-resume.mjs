/**
 * Keeps the text of `resume.pdf` beside the content test (`src/lib/content/source.test.ts`), so
 * the test needs no PDF tool. Run when the PDF changes: `node scripts/extract-resume.mjs`
 * (needs `pdftotext`, from poppler). The text is the PDF's own, nothing added.
 */
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';

const text = execFileSync('pdftotext', ['resume.pdf', '-'], { encoding: 'utf8' });
writeFileSync('src/lib/content/resume.pdf.txt', text);
console.log(`resume.pdf: ${text.split('\n').length} lines kept in src/lib/content/resume.pdf.txt`);
