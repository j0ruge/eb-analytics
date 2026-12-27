const { montarLinhas } = require('../../scripts/_notas');

// Linhas da aba `dados`, como a API devolve (cabeçalho na linha 1).
const CABECALHO = ['Série de lições', 'Tema da lição', 'Professor', 'Data'];
const PLANILHA = [
  CABECALHO,
  ['Eb354', 'O Senhor da história', 'Alex Tolomei ', '2026/jan./24', '10:07', '7'],
  ['Eb355', 'Soberba', 'Jefferson Pedro', '2026/abr./4', '10:05', '14'],
];

interface Campos {
  serie?: string;
  tema?: string;
  professor?: string;
  data?: string;
  ini?: string;
  pessoasIni?: string;
  meio?: string;
  final?: string;
  dist?: string;
  fim?: string;
  clima?: string;
  extra?: string;
}

// Mesmo modelo que os coletores mandam no WhatsApp.
function mensagem(coletor: string, c: Campos = {}): string {
  return `### ${coletor}

\`\`\`
Conto com tua colaboração

Série de lições : ${c.serie ?? 'Eb355'}
Tema da lição :  ${c.tema ?? 'Preguiça'}
Professor :  ${c.professor ?? 'Alex'}
Data : ${c.data ?? '2026/Maio/16'}
Hora Início : ${c.ini ?? '10:05'}
Pessoas no início : ${c.pessoasIni ?? '20'}
Pessoas no meio : ${c.meio ?? '25'}
Pessoal no  final :  ${c.final ?? '27'}
No. Participantes distintos :  ${c.dist ?? '5'}
Hora Fim : ${c.fim ?? '11:01'}
Tempo/Clima : ${c.clima ?? 'Tempo bom'}
${c.extra ?? ''}
\`\`\`
`;
}

const semana = (titulo: string, ...mensagens: string[]) => `## ${titulo}\n\n${mensagens.join('\n')}\n`;
const uma = (c: Campos) => montarLinhas(semana('2026/Mai/16', mensagem('Paulo Amaral', c)), PLANILHA);

describe('montarLinhas', () => {
  it('monta a linha completa de um coletor na próxima linha livre', () => {
    const { linhas, avisos } = uma({});

    expect(avisos).toEqual([]);
    expect(linhas).toEqual([
      {
        kind: 'full',
        row: 4,
        data: {
          serie: 'Eb355',
          tema: 'Preguiça',
          professor: 'Alex Tolomei',
          data: '2026/mai./16',
          horaIni: '10:05',
          ini: 20,
          meio: 25,
          fim: 27,
          dist: 5,
          horaFim: '11:01',
          clima: 'Tempo bom',
          obs: '1 coletor (Paulo Amaral)',
        },
      },
    ]);
  });

  it('ignora sábados que já estão na planilha e ordena os novos por data', () => {
    const notas =
      semana('2026/Mai/23', mensagem('Paulo', { data: '2026/Maio/23' })) +
      semana('2026/Mai/16', mensagem('Paulo')) +
      semana('2026/Abr/04', mensagem('Paulo', { data: '2026/Abril/04' }));

    const { linhas } = montarLinhas(notas, PLANILHA);

    expect(linhas.map((l: any) => [l.row, l.data.data])).toEqual([
      [4, '2026/mai./16'],
      [5, '2026/mai./23'],
    ]);
  });

  it('preenche só o que falta quando a linha tem apenas série e data', () => {
    const planilha = [...PLANILHA, ['Eb355', '', '', '2026/mai./16'], ['Eb355', '', '', '2026/mai./23']];

    const { linhas } = montarLinhas(semana('2026/Mai/16', mensagem('Paulo')), planilha);

    expect(linhas).toHaveLength(1);
    expect(linhas[0]).toMatchObject({ kind: 'partial', row: 4 });
  });

  it('usa a média de dois coletores, a mediana de três e o maior número de participantes', () => {
    const a = mensagem('Paulo', { pessoasIni: '16', dist: '4', ini: '10:05' });
    const b = mensagem('Augusto', { pessoasIni: '15', dist: '5', ini: '10:06' });
    const c = mensagem('Jeff', { pessoasIni: '18', dist: '0', ini: '10:09' });

    const dois = montarLinhas(semana('2026/Mai/16', a, c), PLANILHA).linhas[0].data;
    const tres = montarLinhas(semana('2026/Mai/16', a, b, c), PLANILHA).linhas[0].data;

    expect([dois.ini, dois.horaIni, dois.dist]).toEqual([17, '10:07', 4]);
    expect([tres.ini, tres.horaIni, tres.dist]).toEqual([16, '10:06', 5]);
  });

  it('não desconta o professor, mas registra em Obs quem o contou', () => {
    const { linhas } = uma({ pessoasIni: '17 (c prof)' });

    expect(linhas[0].data.ini).toBe(17);
    expect(linhas[0].data.obs).toBe('1 coletor (Paulo Amaral); Paulo Amaral contando com professor');
  });

  it('avisa e registra em Obs quando os coletores divergem em 5 pessoas ou mais', () => {
    const { linhas, avisos } = montarLinhas(
      semana('2026/Mai/16', mensagem('Paulo', { meio: '25' }), mensagem('Jeff', { meio: '30' })),
      PLANILHA,
    );

    expect(linhas[0].data.obs).toContain('meio variou 25–30');
    expect(avisos).toEqual(['2026/mai./16: meio variou 25–30']);
  });

  it('descarta a hora de fim que não vem depois do início', () => {
    const { linhas, avisos } = montarLinhas(
      semana(
        '2026/Mai/16',
        mensagem('Paulo', { ini: '10:10h', fim: '10:05h' }),
        mensagem('Jeff', { ini: '10:12h', fim: '11:05h' }),
      ),
      PLANILHA,
    );

    expect(linhas[0].data.horaFim).toBe('11:05');
    expect(avisos).toEqual(['2026/mai./16: Paulo anotou fim 10:05h antes do início 10:10h; ignorei esse fim']);
  });

  it.each([
    ['Hora Início', { ini: '😬' }, 'horaIni'],
    ['Hora Início', { ini: '12 pessoas' }, 'horaIni'],
    ['No. Participantes distintos', { dist: '3 início, 8 no meio e 10 no fim' }, 'dist'],
    ['Pessoas no meio', { meio: 'muitos' }, 'meio'],
  ])('avisa em vez de adivinhar quando não entende %s', (rotulo, campos, chave) => {
    const { linhas, avisos } = uma(campos);

    expect(linhas[0].data[chave]).toBe('');
    expect(avisos).toEqual([expect.stringContaining(`não entendi "${rotulo}" de Paulo Amaral`)]);
  });

  it('casa o professor com o nome da planilha sem confundir nomes parecidos', () => {
    expect(uma({ professor: 'Pr. Alex Silva Tolomei' }).linhas[0].data.professor).toBe('Alex Tolomei');

    const novo = uma({ professor: 'Pr Alexandre Souza ' });
    expect(novo.linhas[0].data.professor).toBe('Alexandre Souza');
    expect(novo.avisos).toEqual(['2026/mai./16: professor novo na planilha: Alexandre Souza']);
  });

  it('tira o texto do modo grito e os asteriscos do WhatsApp', () => {
    expect(uma({ tema: '*LIDA E JOPE - Os sinais*' }).linhas[0].data.tema).toBe('Lida e Jope - Os sinais');
  });

  it('avisa quando o código da série diverge ou volta atrás', () => {
    const notas =
      semana('2026/Mai/16', mensagem('Paulo', { serie: 'Eb356' })) +
      semana(
        '2026/Mai/23',
        mensagem('Paulo', { data: '2026/Maio/23', serie: 'EB*355*' }),
        mensagem('Jeff', { data: '2026/Maio/23', serie: 'Eb365' }),
      );

    const { linhas, avisos } = montarLinhas(notas, PLANILHA);

    expect(linhas[1].data.serie).toBe('Eb355');
    expect(avisos).toEqual([
      '2026/mai./23: série divergente (Eb355, Eb365); usei Eb355',
      '2026/mai./16: série Eb356, mas depois vem Eb355; confira o código',
    ]);
  });

  it('avisa quando a mensagem foi colada no sábado errado', () => {
    expect(uma({ data: '2026/Maio/23' }).avisos).toEqual([
      '2026/mai./16: a mensagem de Paulo Amaral diz 2026/Maio/23',
    ]);
  });

  it('leva para Obs o que o coletor escreveu depois do modelo e ignora blocos vazios', () => {
    const { linhas } = montarLinhas(
      semana('2026/Mai/16', mensagem('Jeff', { extra: 'Não contei a outra turma.' }), '### Jeff\n\n```\n```\n'),
      PLANILHA,
    );

    expect(linhas[0].data.obs).toBe('1 coletor (Jeff); Não contei a outra turma.');
  });

  it('separa duas mensagens coladas no mesmo bloco', () => {
    const colada = mensagem('Paulo', { pessoasIni: '10' }) + mensagem('x', { pessoasIni: '14' }).replace('### x', '');

    const { linhas } = montarLinhas(semana('2026/Mai/16', colada), PLANILHA);

    expect(linhas[0].data.ini).toBe(12);
    expect(linhas[0].data.obs).toBe('2 coletores (Paulo, Paulo)');
  });

  it('escreve o dia sem zero à esquerda, como nas linhas do dono', () => {
    const { linhas } = montarLinhas(semana('2026/Mai/09', mensagem('Paulo', { data: '2026/Maio/09' })), PLANILHA);

    expect(linhas[0].data.data).toBe('2026/mai./9');
  });

  it('avisa quando não entende a data do título', () => {
    const { linhas, avisos } = montarLinhas(semana('08/08/2026', mensagem('Paulo')), PLANILHA);

    expect(linhas).toEqual([]);
    expect(avisos).toEqual(['título ignorado, use AAAA/Mês/DD: "08/08/2026"']);
  });

  it('para se não entender uma data da planilha, para não duplicar a semana', () => {
    const planilha = [...PLANILHA, ['Eb355', 'Preguiça', 'Alex Tolomei', '16/05/2026']];

    expect(() => montarLinhas(semana('2026/Mai/16', mensagem('Paulo')), planilha)).toThrow(
      'Planilha, linha 4: não entendi a data "16/05/2026"',
    );
  });
});

describe('montarLinhas com arquivos exportados pelo app', () => {
  const aula = (mudancas: object = {}, instancia: object = {}) => ({
    id: 'aula-1',
    client_updated_at: '2026-05-16T14:05:00.000Z',
    lesson_instance: {
      date: '2026-05-16',
      series_code: 'EB355',
      topic_title: 'Preguiça',
      professor_name: 'Alex Tolomei',
      ...instancia,
    },
    times: { expected_start: '10:00', expected_end: '11:00', real_start: '10:07', real_end: '11:03' },
    attendance: { start: 22, mid: 28, end: 25, includes_professor: false },
    unique_participants: 31,
    weather: 'Ensolarado',
    notes: null,
    ...mudancas,
  });
  const arquivo = (nome: string | null, ...collections: object[]) => ({
    schema_version: '2.0',
    collector: nome && { user_id: 'u', display_name: nome },
    collections,
  });

  it('monta a linha completa só com o arquivo', () => {
    const { linhas, avisos } = montarLinhas('', PLANILHA, [arquivo('Paulo Amaral', aula())]);

    expect(avisos).toEqual([]);
    expect(linhas).toEqual([
      {
        kind: 'full',
        row: 4,
        data: {
          serie: 'Eb355',
          tema: 'Preguiça',
          professor: 'Alex Tolomei',
          data: '2026/mai./16',
          horaIni: '10:07',
          ini: 22,
          meio: 28,
          fim: 25,
          dist: 31,
          horaFim: '11:03',
          clima: 'Ensolarado',
          obs: '1 coletor (Paulo Amaral)',
        },
      },
    ]);
  });

  it('junta o app e o WhatsApp no mesmo sábado', () => {
    const notas = semana('2026/Mai/16', mensagem('Ana', { pessoasIni: '20' }));
    const { linhas } = montarLinhas(notas, PLANILHA, [arquivo('Paulo', aula())]);

    expect(linhas).toHaveLength(1);
    expect(linhas[0].data).toMatchObject({ ini: 21, obs: '2 coletores (Ana, Paulo)' });
  });

  it('conta uma vez só a aula que veio em dois arquivos, com a versão mais nova', () => {
    const nova = aula({ client_updated_at: '2026-05-17T10:00:00.000Z', unique_participants: 40 });
    const { linhas } = montarLinhas('', PLANILHA, [arquivo('Paulo', nova), arquivo('Paulo', aula())]);

    expect(linhas[0].data).toMatchObject({ dist: 40, obs: '1 coletor (Paulo)' });
  });

  it('fica com o arquivo exportado por último quando a aula não mudou', () => {
    const antigo = { ...arquivo('Paulo', aula({}, { series_code: undefined })), exported_at: '2026-05-16T15:00:00.000Z' };
    const novo = { ...arquivo('Paulo', aula()), exported_at: '2026-05-17T15:00:00.000Z' };

    for (const arquivos of [[antigo, novo], [novo, antigo]]) {
      const { linhas } = montarLinhas('', PLANILHA, arquivos);
      expect(linhas[0].data).toMatchObject({ serie: 'Eb355', obs: '1 coletor (Paulo)' });
    }
  });

  it('tira os espaços que sobram nas pontas dos textos', () => {
    const { linhas } = montarLinhas('', PLANILHA, [
      arquivo('Paulo', aula({ weather: '31, nublado ' }, { topic_title: ' Preguiça ', professor_name: 'Alex Tolomei ' })),
    ]);

    expect(linhas[0].data).toMatchObject({ clima: '31, nublado', tema: 'Preguiça', professor: 'Alex Tolomei' });
  });

  it('grava como texto o que a planilha leria como fórmula', () => {
    const { linhas } = montarLinhas('', PLANILHA, [
      arquivo('=Ana', aula({ weather: '=1+2', notes: '+1 visitante' }, { topic_title: '-Preguiça', professor_name: '+Alguém' })),
    ]);

    expect(linhas[0].data).toMatchObject({ clima: "'=1+2", tema: "'-Preguiça", professor: "'+Alguém" });
    expect(linhas[0].data.obs).toBe('1 coletor (=Ana); +1 visitante');
  });

  it('trata contagem zero e hora não marcada como não preenchidas', () => {
    const vazia = aula({
      attendance: { start: 0, mid: 28, end: 0, includes_professor: false },
      times: { expected_start: '10:00', expected_end: '11:00', real_start: null, real_end: null },
      unique_participants: 0,
    });
    const { linhas } = montarLinhas('', PLANILHA, [arquivo('Paulo', vazia)]);

    expect(linhas[0].data).toMatchObject({ ini: '', meio: 28, fim: '', dist: '', horaIni: '', horaFim: '' });
  });

  it('leva para Obs quem contou o professor e a anotação, sem confundi-la com um campo', () => {
    const anotada = aula({
      attendance: { start: 22, mid: 28, end: 25, includes_professor: true },
      notes: 'Tema: trocado na hora\n## fim',
    });
    const { linhas } = montarLinhas('', PLANILHA, [arquivo(null, anotada)]);

    expect(linhas[0].data).toMatchObject({
      tema: 'Preguiça',
      ini: 22,
      obs: '1 coletor (sem nome); sem nome contando com professor; Tema: trocado na hora ## fim',
    });
  });

  it('avisa quando faltam série, tema ou professor, como nos arquivos de versões antigas do app', () => {
    const antiga = aula({}, { series_code: undefined, topic_title: undefined, professor_name: undefined });
    const { avisos } = montarLinhas('', PLANILHA, [arquivo('Paulo', antiga)]);

    expect(avisos).toEqual(['2026/mai./16: sem série, tema, professor']);
  });

  it('não repete sábado que já está na planilha', () => {
    const { linhas } = montarLinhas('', PLANILHA, [arquivo('Paulo', aula({}, { date: '2026-04-04' }))]);

    expect(linhas).toEqual([]);
  });

  it.each(['2026-13-05', '2026-00-05', '2026-05-32'])('ignora a aula com data impossível (%s)', (date) => {
    const { linhas, avisos } = montarLinhas('', PLANILHA, [arquivo('Paulo', aula({}, { date }))]);

    expect(linhas).toEqual([]);
    expect(avisos).toEqual([`aula ignorada no arquivo de Paulo, data inválida: "${date}"`]);
  });

  it('avisa quando não entende a data da aula', () => {
    const { linhas, avisos } = montarLinhas('', PLANILHA, [arquivo('Paulo', aula({}, { date: 'ontem' }))]);

    expect(linhas).toEqual([]);
    expect(avisos).toEqual(['aula ignorada no arquivo de Paulo, data inválida: "ontem"']);
  });

  it('recusa um JSON que não veio do app', () => {
    expect(() => montarLinhas('', PLANILHA, [{ qualquer: 1 }])).toThrow('não é um arquivo exportado pelo app');
  });
});
