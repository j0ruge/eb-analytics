// Sync weekly collections from EB-Insights.md, and from the files exported by the app,
// to the eb_insights Google Sheet.
// Usage:
//   node scripts/sheet-sync.js [notes.md] [EBD_Export_*.json ...]            # dry-run (default)
//   node scripts/sheet-sync.js [notes.md] [EBD_Export_*.json ...] --apply    # writes to the sheet
//
// Only Saturdays that are not in the sheet yet are written. To fix a value,
// edit the notes and run it again.
//
// Safety: before --apply, reads the target ranges and aborts if any cell
// that we plan to write already has unexpected content.
//
// See .claude/rules/google-sheets-sync.md for the full runbook.

const fs = require('fs');
const { execFileSync } = require('child_process');
const { google } = require('googleapis');
const { authClient } = require('./_google-auth-helper');
const { montarLinhas } = require('./_notas');

const SPREADSHEET_ID = '1HXTD-hO1N1xsLV2_LuSxS_4Hhn6Z_HY-Zkx0Vr5Umws';
const SHEET = 'dados';
const NOTES =
  'G:\\My Drive\\01-Pessoal\\Backup\\pc_casa\\Documents\\obsidian\\01 Projects\\eb-insights\\EB-Insights.md';

function readText(file) {
  // WSL does not mount G:, so a Windows path is read through PowerShell.
  if (process.platform === 'linux' && /^[a-z]:\\/i.test(file)) {
    const literal = file.replace(/'/g, "''");
    const base64 = execFileSync('powershell.exe', [
      '-NoProfile',
      '-Command',
      `$ErrorActionPreference='Stop'; [Convert]::ToBase64String([IO.File]::ReadAllBytes('${literal}'))`,
    ]);
    return Buffer.from(base64.toString(), 'base64').toString('utf8');
  }
  return fs.readFileSync(file, 'utf8');
}

function buildBatchData(rows) {
  const data = [];
  for (const u of rows) {
    const d = u.data;
    if (u.kind === 'partial') {
      // Split to avoid touching column D (Data).
      // B:C — tema, professor
      data.push({
        range: `'${SHEET}'!B${u.row}:C${u.row}`,
        values: [[d.tema, d.professor]],
      });
      // E:L — horaIni, ini, meio, fim, dist, horaFim, clima, obs
      data.push({
        range: `'${SHEET}'!E${u.row}:L${u.row}`,
        values: [[d.horaIni, d.ini, d.meio, d.fim, d.dist, d.horaFim, d.clima, d.obs]],
      });
    } else if (u.kind === 'full') {
      data.push({
        range: `'${SHEET}'!A${u.row}:L${u.row}`,
        values: [[d.serie, d.tema, d.professor, d.data, d.horaIni, d.ini, d.meio, d.fim, d.dist, d.horaFim, d.clima, d.obs]],
      });
    }
  }
  return data;
}

async function readRanges(sheets, ranges) {
  const res = await sheets.spreadsheets.values.batchGet({
    spreadsheetId: SPREADSHEET_ID,
    ranges,
  });
  return res.data.valueRanges || [];
}

async function safetyCheck(sheets, rows) {
  // For partial fills: the B..C and E..L slices must be empty.
  // For full rows: the A..L slice must be empty.
  const ranges = [];
  for (const u of rows) {
    if (u.kind === 'partial') {
      ranges.push(`'${SHEET}'!B${u.row}:C${u.row}`);
      ranges.push(`'${SHEET}'!E${u.row}:L${u.row}`);
    } else {
      ranges.push(`'${SHEET}'!A${u.row}:L${u.row}`);
    }
  }

  const results = await readRanges(sheets, ranges);
  const problems = [];
  for (const r of results) {
    for (const row of r.values || []) {
      for (const cell of row) {
        if (cell !== undefined && cell !== null && String(cell).trim() !== '') {
          problems.push(`${r.range} contains "${cell}"`);
        }
      }
    }
  }

  if (problems.length > 0) {
    console.error('\n❌ Safety check FAILED — target cells are not empty:');
    problems.forEach((p) => console.error('   - ' + p));
    console.error('\nAborting. Investigate before rerunning.');
    process.exit(2);
  }
}

function printDryRun(batchData) {
  console.log('\n=== DRY RUN — payload that would be sent to batchUpdate ===\n');
  for (const item of batchData) {
    console.log(`  ${item.range}`);
    for (const row of item.values) {
      console.log(`     → [${row.map((v) => JSON.stringify(v)).join(', ')}]`);
    }
    console.log('');
  }
  console.log(`Total ranges: ${batchData.length}`);
  console.log('\nTo apply these changes, rerun with --apply');
}

async function main() {
  const apply = process.argv.includes('--apply');
  const auth = authClient();
  const sheets = google.sheets({ version: 'v4', auth });

  const files = process.argv.slice(2).filter((arg) => !arg.startsWith('--'));
  const isExport = (file) => /\.json$/i.test(file);
  const notes = readText(files.find((file) => !isExport(file)) || NOTES);
  const exports = files.filter(isExport).map((file) => JSON.parse(readText(file)));
  const [current] = await readRanges(sheets, [`'${SHEET}'!A:L`]);
  const { linhas, avisos } = montarLinhas(notes, current.values || [], exports);

  if (avisos.length > 0) {
    console.log('\nConfira antes de gravar:');
    avisos.forEach((aviso) => console.log(`  - ${aviso}`));
  }
  if (linhas.length === 0) {
    console.log('\nNada novo para gravar.');
    return;
  }
  const batchData = buildBatchData(linhas);

  if (!apply) {
    printDryRun(batchData);
    return;
  }

  console.log('\nRunning safety check on target ranges...');
  await safetyCheck(sheets, linhas);
  console.log('✅ Safety check passed — target ranges are empty.');

  console.log('\nApplying batchUpdate...');
  const res = await sheets.spreadsheets.values.batchUpdate({
    spreadsheetId: SPREADSHEET_ID,
    requestBody: {
      valueInputOption: 'USER_ENTERED',
      data: batchData,
    },
  });

  const totalUpdated = res.data.totalUpdatedCells || 0;
  const totalRows = res.data.totalUpdatedRows || 0;
  console.log(`\n✅ Done. ${totalUpdated} cells across ${totalRows} rows updated.`);
}

main().catch((err) => {
  console.error('Erro no sync:', err.message);
  if (err.response?.data) console.error(err.response.data);
  process.exit(1);
});
