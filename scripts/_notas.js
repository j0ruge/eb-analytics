// Turns the WhatsApp messages pasted in EB-Insights.md, and the files exported by the app,
// into rows for the `dados` tab.
// Pure function, used by sheet-sync.js. Rules: .claude/rules/google-sheets-sync.md

const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const DIVERGENCIA = 5;

const CAMPOS = [
  ['serie', /^s[ée]rie/i, 'Série de lições'],
  ['tema', /^tema/i, 'Tema da lição'],
  ['professor', /^professor/i, 'Professor'],
  ['data', /^data/i, 'Data'],
  ['horaIni', /^(hora )?in[ií]cio/i, 'Hora Início'],
  ['ini', /^pessoa[ls] no\s+in[ií]cio/i, 'Pessoas no início'],
  ['meio', /^pessoa[ls] no\s+meio/i, 'Pessoas no meio'],
  ['fim', /^pessoa[ls] no\s+final/i, 'Pessoal no final'],
  ['dist', /^no\.?\s+participantes/i, 'No. Participantes distintos'],
  ['horaFim', /^(hora )?fim/i, 'Hora Fim'],
  ['clima', /^(tempo|clima)/i, 'Tempo/Clima'],
];
const PRESENCA = [['ini', 'início'], ['meio', 'meio'], ['fim', 'fim']];

// "2026/Agosto/01" and "2026/abr./4" → "2026-08-01", "2026-04-04"
function chaveDaData(texto) {
  const m = /^(\d{4})\/([a-zç]{3})[^/]*\/(\d{1,2})$/i.exec(texto.trim());
  const mes = m ? MESES.indexOf(m[2].toLowerCase()) + 1 : 0;
  return mes ? `${m[1]}-${String(mes).padStart(2, '0')}-${m[3].padStart(2, '0')}` : null;
}

function dataDaPlanilha(chave) {
  const [ano, mes, dia] = chave.split('-');
  return `${ano}/${MESES[mes - 1]}./${Number(dia)}`;
}

function lerMensagens(secao) {
  const mensagens = [];
  let coletor = 'sem nome';
  let atual = null;
  for (const bruta of secao.split('\n')) {
    const linha = bruta.trim();
    if (linha.startsWith('### ')) {
      coletor = linha.slice(4).trim();
      atual = null;
      continue;
    }
    if (/^[`-]*$|^conto com tua|^chamada li/i.test(linha)) continue;
    const doisPontos = linha.indexOf(':');
    const campo = doisPontos > 0 && CAMPOS.find(([, padrao]) => padrao.test(linha.slice(0, doisPontos)));
    if (campo) {
      // A repeated field means a second message pasted in the same block.
      if (!atual || campo[0] in atual) mensagens.push((atual = { coletor, extras: [] }));
      atual[campo[0]] = linha.slice(doisPontos + 1).trim();
    } else if (atual) {
      atual.extras.push(linha);
    }
  }
  return mensagens.filter((m) => CAMPOS.some(([chave]) => m[chave]));
}

// The sheet is written with USER_ENTERED: without the apostrophe this text would become a formula.
function literal(texto) {
  return /^[=+-]/.test(texto) ? `'${texto}` : texto;
}

// Lessons from the app's export files, as if each one were a WhatsApp message.
function lerExportacoes(exportacoes, avisar) {
  const aulas = new Map();
  const doMaisAntigo = [...exportacoes].sort((a, b) => (a.exported_at < b.exported_at ? -1 : 1));
  for (const { collector, collections } of doMaisAntigo) {
    if (!Array.isArray(collections)) throw new Error('O JSON não é um arquivo exportado pelo app');
    const coletor = collector?.display_name || 'sem nome';
    for (const aula of collections) {
      // Every export carries the whole history, so a lesson can come twice: keep the newest edit,
      // and for the same edit the last file, which may come from a newer app version.
      const outra = aulas.get(aula.id);
      if (!outra || aula.client_updated_at >= outra.aula.client_updated_at) aulas.set(aula.id, { aula, coletor });
    }
  }

  const lidas = [];
  for (const { aula, coletor } of aulas.values()) {
    const { date, series_code, topic_title, professor_name } = aula.lesson_instance;
    if (!/^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(date)) {
      avisar(`aula ignorada no arquivo de ${coletor}, data inválida: "${date}"`);
      continue;
    }
    // The app starts every count at 0, so 0 means the collector did not fill it.
    const contagem = (n) => (n ? `${n}${aula.attendance.includes_professor ? ' com professor' : ''}` : '');
    lidas.push([
      date,
      {
        coletor,
        serie: series_code,
        tema: topic_title,
        professor: professor_name,
        horaIni: aula.times.real_start,
        ini: contagem(aula.attendance.start),
        meio: contagem(aula.attendance.mid),
        fim: contagem(aula.attendance.end),
        dist: aula.unique_participants ? String(aula.unique_participants) : '',
        horaFim: aula.times.real_end,
        clima: aula.weather,
        extras: aula.notes ? [aula.notes.replace(/\s*\n\s*/g, ' ')] : [],
      },
    ]);
  }
  return lidas;
}

function mediana(valores) {
  if (valores.length === 0) return '';
  const v = [...valores].sort((a, b) => a - b);
  const meio = (v.length - 1) / 2;
  return Math.round((v[Math.floor(meio)] + v[Math.ceil(meio)]) / 2);
}

// More than one number ("3 início, 8 no meio") is ambiguous, so it is not a count.
function lerContagem(texto) {
  const numeros = texto.match(/\d+/g) || [];
  return numeros.length === 1 ? Number(numeros[0]) : null;
}

function lerHora(texto) {
  const m = /^(\d{1,2})(?::(\d{2}))?\s*h?\s*([,(]|$)/i.exec(texto);
  return m ? Number(m[1]) * 60 + Number(m[2] || 0) : null;
}

function formatarHora(minutos) {
  if (minutos === '') return '';
  return `${String(Math.floor(minutos / 60)).padStart(2, '0')}:${String(minutos % 60).padStart(2, '0')}`;
}

// "LIDA E JOPE - Os sinais" → "Lida e Jope - Os sinais"
function semGrito(texto) {
  return texto.replace(/\p{Lu}+(?!\p{L})/gu, (palavra, i) => {
    const inicioDeFrase = /(^|-\s*)$/.test(texto.slice(0, i));
    if (!inicioDeFrase && /^([EAO]|[DN]?[AO]S?|DE|EM)$/.test(palavra)) return palavra.toLowerCase();
    return palavra[0] + palavra.slice(1).toLowerCase();
  });
}

function palavras(nome) {
  return nome.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().split(/\s+/);
}

// "Alex" and "Alex Silva Tolomei" are "Alex Tolomei"; "Alexandre Souza" is not.
function acharProfessor(nome, conhecidos) {
  const n = palavras(nome);
  const iguais = conhecidos.filter((conhecido) => {
    const c = palavras(conhecido);
    return c[0] === n[0] && (n.length === 1 || c.at(-1) === n.at(-1));
  });
  return iguais.length === 1 ? iguais[0] : null;
}

const maisLongo = (textos) => textos.reduce((a, b) => (b.length > a.length ? b : a), '');
const unicos = (itens) => [...new Set(itens.filter(Boolean))];

function consolidar(chave, mensagens, professores, avisar) {
  const textos = (campo) => mensagens.map((m) => (m[campo] || '').trim());
  const ler = (campo, leitor) =>
    mensagens.map((m) => {
      if (!m[campo]) return null;
      const valor = leitor(m[campo]);
      if (valor === null) {
        const rotulo = CAMPOS.find(([c]) => c === campo)[2];
        avisar(`não entendi "${rotulo}" de ${m.coletor}: "${m[campo]}"`);
      }
      return valor;
    });
  const validos = (valores) => valores.filter((v) => v !== null);

  const obs = [`${mensagens.length} coletor${mensagens.length > 1 ? 'es' : ''} (${textos('coletor').join(', ')})`];
  for (const m of mensagens) {
    if (m.data && chaveDaData(m.data) !== chave) avisar(`a mensagem de ${m.coletor} diz ${m.data}`);
    if (PRESENCA.some(([campo]) => /prof/i.test(m[campo] || ''))) obs.push(`${m.coletor} contando com professor`);
  }

  const presenca = {};
  for (const [campo, nome] of PRESENCA) {
    const valores = validos(ler(campo, lerContagem));
    presenca[campo] = mediana(valores);
    const [min, max] = [Math.min(...valores), Math.max(...valores)];
    if (max - min >= DIVERGENCIA) {
      obs.push(`${nome} variou ${min}–${max}`);
      avisar(`${nome} variou ${min}–${max}`);
    }
  }

  const inicios = ler('horaIni', lerHora);
  const fins = ler('horaFim', lerHora).map((fim, i) => {
    if (fim === null || inicios[i] === null || fim > inicios[i]) return fim;
    const m = mensagens[i];
    avisar(`${m.coletor} anotou fim ${m.horaFim} antes do início ${m.horaIni}; ignorei esse fim`);
    return null;
  });

  const series = unicos(ler('serie', (s) => (/eb\s*(\d+)/i.exec(s) ? `Eb${/\d+/.exec(s)[0]}` : null)));
  if (series.length > 1) avisar(`série divergente (${series.join(', ')}); usei ${series[0]}`);

  const nome = semGrito(maisLongo(textos('professor').map((p) => p.replace(/^(pra?|pb|dc|dsa)\.?\s+/i, ''))));
  const professor = (nome && acharProfessor(nome, professores)) || nome;
  if (professor && !professores.includes(professor)) {
    avisar(`professor novo na planilha: ${professor}`);
    professores.push(professor);
  }

  const participantes = validos(ler('dist', lerContagem));
  const licao = { serie: series[0] || '', tema: semGrito(maisLongo(textos('tema'))), professor };
  const faltam = [['serie', 'série'], ['tema', 'tema'], ['professor', 'professor']].filter(([campo]) => !licao[campo]);
  if (faltam.length > 0) avisar(`sem ${faltam.map(([, nome]) => nome).join(', ')}`);
  return {
    serie: licao.serie,
    tema: literal(licao.tema),
    professor: literal(licao.professor),
    data: dataDaPlanilha(chave),
    horaIni: formatarHora(mediana(validos(inicios))),
    ...presenca,
    dist: participantes.length ? Math.max(...participantes) : '',
    horaFim: formatarHora(mediana(validos(fins))),
    clima: literal(unicos(textos('clima')).join(' / ')),
    obs: [...obs, ...mensagens.flatMap((m) => m.extras)].join('; '),
  };
}

// `planilha`: the A:L values of the tab, header included. `exportacoes`: parsed export files.
// Returns only the Saturdays that are not there yet; filled rows are never touched.
function montarLinhas(notas, planilha, exportacoes = []) {
  const avisos = [];
  const linhaPorData = new Map();
  planilha.forEach((linha, i) => {
    const data = (linha[3] || '').trim();
    if (i === 0 || !data) return;
    const chave = chaveDaData(data);
    if (!chave) throw new Error(`Planilha, linha ${i + 1}: não entendi a data "${data}"`);
    linhaPorData.set(chave, i);
  });
  const professores = unicos(planilha.slice(1).map((linha) => (linha[2] || '').trim()));

  const semanas = new Map();
  for (const secao of notas.replace(/[*\r]/g, '').split(/^## /m).slice(1)) {
    const titulo = secao.split('\n', 1)[0].trim();
    const chave = chaveDaData(titulo);
    if (chave) semanas.set(chave, [...(semanas.get(chave) || []), ...lerMensagens(secao)]);
    else if (/\d/.test(titulo)) avisos.push(`título ignorado, use AAAA/Mês/DD: "${titulo}"`);
  }
  for (const [chave, mensagem] of lerExportacoes(exportacoes, (texto) => avisos.push(texto))) {
    semanas.set(chave, [...(semanas.get(chave) || []), mensagem]);
  }

  const linhas = [];
  let proxima = planilha.length + 1;
  for (const chave of [...semanas.keys()].sort()) {
    const mensagens = semanas.get(chave);
    const indice = linhaPorData.get(chave);
    const existente = planilha[indice];
    const preenchida = existente && existente.some((v, col) => ![0, 3].includes(col) && String(v).trim());
    if (mensagens.length === 0 || preenchida) continue;
    linhas.push({
      kind: existente ? 'partial' : 'full',
      row: existente ? indice + 1 : proxima++,
      data: consolidar(chave, mensagens, professores, (texto) => avisos.push(`${dataDaPlanilha(chave)}: ${texto}`)),
    });
  }

  linhas.forEach(({ data }, i) => {
    const menor = linhas.slice(i + 1).find((l) => l.data.serie && l.data.serie < data.serie);
    if (menor) avisos.push(`${data.data}: série ${data.serie}, mas depois vem ${menor.data.serie}; confira o código`);
  });
  return { linhas, avisos };
}

module.exports = { montarLinhas };
