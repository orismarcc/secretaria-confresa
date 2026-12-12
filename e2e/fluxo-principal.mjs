// Teste de ponta a ponta (robô de navegador) — roda SÓ no CI, contra o
// Supabase TEMPORÁRIO com dados fictícios (e2e/dados-ficticios.sql).
//
// Fluxo: admin entra e vê Atendimentos e Produtores; operador entra, inicia e
// finaliza o atendimento (GPS simulado). A conferência no banco é feita pelo
// próprio workflow depois deste script.
import { chromium } from 'playwright';

const BASE = process.env.E2E_BASE_URL || 'http://127.0.0.1:4173';
const SENHA = process.env.E2E_SENHA;
const PRODUTOR = 'Produtor Ficticio E2E';
const GPS = { latitude: -10.61, longitude: -51.61 };
// Imagem mínima válida (1x1 PNG) para as fotos da logística.
const FOTO = { name: 'foto.png', mimeType: 'image/png',
  buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64') };

let falhas = 0;
const ok = (c, msg) => { console.log(`${c ? '✓' : '✗'} ${msg}`); if (!c) falhas++; };

async function entrar(page, email) {
  await page.goto(`${BASE}/login`);
  await page.getByPlaceholder('seu@email.com').fill(email);
  await page.getByPlaceholder('••••••••').fill(SENHA);
  await page.getByRole('button', { name: 'Entrar' }).click();
  await page.waitForURL((u) => !u.pathname.startsWith('/login'), { timeout: 30000 });
}

// Cartão (card) do atendimento de um produtor na tela do operador.
const cartao = (page, nome) => page.locator('.rounded-lg, [class*="card"]').filter({ hasText: nome })
  .filter({ has: page.getByRole('button') }).last();

const browser = await chromium.launch();
try {
  // ─── Administrador ───────────────────────────────────────────────────────
  const adm = await browser.newContext();
  const pa = await adm.newPage();
  pa.on('pageerror', (e) => console.log('  [erro na página admin]', e.message));
  await entrar(pa, 'admin.e2e@teste.local');
  ok(true, 'admin entrou no sistema');

  await pa.goto(`${BASE}/services`);
  await pa.getByText(PRODUTOR).first().waitFor({ timeout: 30000 }).catch(() => {});
  ok(await pa.getByText(PRODUTOR).first().isVisible(), 'Atendimentos: lista mostra o atendimento fictício');

  await pa.goto(`${BASE}/producers`);
  await pa.getByText(PRODUTOR).first().waitFor({ timeout: 30000 }).catch(() => {});
  ok(await pa.getByText(PRODUTOR).first().isVisible(), 'Produtores: lista mostra o produtor fictício');
  // Análises → Mapa da demanda: marcar a posição do assentamento com um clique.
  await pa.goto(`${BASE}/analytics`);
  await pa.getByText('Mapa da demanda').first().click();
  await pa.getByText('PA Ficticio E2E — marcar').first().waitFor({ timeout: 30000 }).catch(() => {});
  const marcar = pa.getByText('PA Ficticio E2E — marcar').first();
  ok(await marcar.isVisible().catch(() => false), 'Mapa da demanda: assentamento sem posição aparece para marcar');
  await marcar.click().catch(() => {});
  await pa.waitForTimeout(700);
  const mapa = pa.locator('.leaflet-container').first();
  await pa.locator('.leaflet-limites-municipio-pane path').first().waitFor({ state: 'attached', timeout: 15000 }).catch(() => {});
  ok((await pa.locator('.leaflet-limites-municipio-pane path').count()) >= 1, 'Mapa da demanda: limite do município (IBGE) desenhado');
  await mapa.scrollIntoViewIfNeeded();
  const box = await mapa.boundingBox();
  if (box) await mapa.click({ position: { x: box.width / 2, y: box.height / 2 } });
  await pa.getByText('Posição do assentamento salva').first().waitFor({ timeout: 15000 }).catch(() => {});
  const avisos = await pa.locator('ol li').allInnerTexts().catch(() => []);
  console.log('  avisos após marcar:', JSON.stringify(avisos));
  ok(avisos.some((t) => t.includes('Posição do assentamento salva')), 'Mapa da demanda: clique no mapa salvou a posição');

  // ─── SEFAZ: Boleto GTA pela ficha + comprovante mensal (PDF) ─────────────
  await pa.goto(`${BASE}/sefaz`);
  await pa.getByText('PRODUTOR SEFAZ E2E').first().click();
  await pa.getByRole('button', { name: 'Adicionar Atendimento' }).click();
  const dlgS = pa.getByRole('dialog').filter({ hasText: 'Novo Atendimento SEFAZ' });
  await dlgS.waitFor({ timeout: 15000 });
  ok((await dlgS.getByText(/assinou a lista/i).count()) === 0, 'SEFAZ: formulário sem a marcação de assinatura');
  ok((await dlgS.locator('#s-type option', { hasText: 'Boleto GTA' }).count()) === 1, 'SEFAZ: tipo "Boleto GTA" disponível');
  await dlgS.locator('#s-type').selectOption('Boleto GTA');
  await dlgS.getByRole('button', { name: 'Registrar' }).click();
  await dlgS.waitFor({ state: 'hidden', timeout: 15000 }).catch(() => {});
  // fecha a ficha do produtor (enquanto aberta, a página ao fundo fica inacessível)
  for (let i = 0; i < 3 && (await pa.getByRole('dialog').count()) > 0; i++) {
    await pa.keyboard.press('Escape');
    await pa.waitForTimeout(600);
  }
  await pa.getByRole('tab', { name: 'Atendimentos' }).click();
  const mesAtual = new Date().toLocaleDateString('pt-BR', { month: 'long', year: 'numeric', timeZone: 'America/Cuiaba' });
  const rotuloMes = mesAtual.charAt(0).toUpperCase() + mesAtual.slice(1);
  await pa.getByText(rotuloMes).first().click();
  const [seletor] = await Promise.all([
    pa.waitForEvent('filechooser', { timeout: 15000 }),
    pa.getByRole('button', { name: /Anexar imagem ou PDF/ }).first().click(),
  ]);
  await seletor.setFiles({ name: 'folha-assinada.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4 teste e2e %%EOF') });
  await pa.getByText('folha-assinada.pdf').first().waitFor({ timeout: 20000 }).catch(() => {});
  ok(await pa.getByText('folha-assinada.pdf').first().isVisible().catch(() => false), 'SEFAZ: comprovante PDF anexado ao mês');

  // ─── Entregas: anexar o termo de entrega que estava faltando ─────────────
  await pa.goto(`${BASE}/deliveries`);
  await pa.getByRole('tab', { name: /Realizadas/ }).click();
  await pa.getByText('Entrega Alevinos E2E').first().waitFor({ timeout: 30000 }).catch(() => {});
  ok(await pa.getByText('1 sem termo').first().isVisible().catch(() => false), 'Entregas: resumo aponta a entrega sem termo');
  await pa.getByText('Entrega Alevinos E2E').first().click();
  await pa.getByRole('button', { name: /Sem termo de entrega/ }).first().click();
  const dlgT = pa.getByRole('dialog').filter({ hasText: 'Termo de entrega' });
  await dlgT.waitFor({ timeout: 15000 });
  await dlgT.locator('input[type=file]').setInputFiles({ name: 'termo-e2e.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4 termo e2e %%EOF') });
  await dlgT.getByText('termo-e2e.pdf').first().waitFor({ timeout: 20000 }).catch(() => {});
  ok(await dlgT.getByText('termo-e2e.pdf').first().isVisible().catch(() => false), 'Entregas: termo (PDF) anexado à entrega do produtor');
  // fecha a janela do termo (enquanto aberta, a página ao fundo fica inacessível)
  for (let i = 0; i < 3 && (await pa.getByRole('dialog').count()) > 0; i++) {
    await pa.keyboard.press('Escape');
    await pa.waitForTimeout(600);
  }
  console.log('  janelas abertas após fechar o termo:', await pa.getByRole('dialog').count());
  await pa.getByText('Termo de entrega anexado').first().waitFor({ timeout: 15000 }).catch(() => {});
  const cardTermo = await pa.getByText('Termo de entrega anexado').first().isVisible().catch(() => false);
  if (!cardTermo) console.log('  textos com "termo":', JSON.stringify((await pa.locator('body').innerText()).split('\n').filter((l) => /termo/i.test(l))));
  ok(cardTermo, 'Entregas: card mostra o termo anexado');

  // ─── Frotas: cadastro de veículo com dados técnicos ──────────────────────
  await pa.goto(`${BASE}/frota`);
  await pa.getByRole('tab', { name: /^Veículos \d/ }).click();
  await pa.getByRole('button', { name: /Novo Veículo/ }).click();
  const dlgV = pa.getByRole('dialog').filter({ hasText: 'Novo Veículo' });
  await dlgV.waitFor({ timeout: 15000 });
  await dlgV.locator('#name').fill('Caminhonete E2E');
  await dlgV.locator('#patrimony').fill('PAT-E2E-1');
  await dlgV.locator('#placa').fill('e2e1a23');
  await dlgV.locator('#marca').fill('Marca E2E');
  await dlgV.locator('#modelo').fill('Modelo E2E');
  await dlgV.locator('#ano-fab').fill('2020');
  await dlgV.locator('#ano-mod').fill('2021');
  await dlgV.locator('#hodometro').fill('15.000');
  await dlgV.getByRole('button', { name: 'Cadastrar' }).click();
  await pa.getByText(/E2E1A23/).first().waitFor({ timeout: 15000 }).catch(() => {});
  ok(await pa.getByText(/E2E1A23 · Marca E2E Modelo E2E · 2021/).first().isVisible().catch(() => false),
    'Frotas: veículo cadastrado com placa, marca, modelo e ano');

  // ─── Frota etapa 2: situação automática + leitura atual + Manutenções ────
  const cardCam = () => pa.getByRole('button', { name: /Abrir ficha de Caminhonete E2E/ });
  ok(/Disponível/.test(await cardCam().innerText().catch(() => '')) && /15\.000 km/.test(await cardCam().innerText().catch(() => '')),
    'Frota: cartão mostra "Disponível" e o hodômetro do cadastro (15.000 km)');
  await pa.goto(`${BASE}/frota?aba=manutencoes`);
  await pa.getByRole('tab', { name: /Em aberto/ }).waitFor({ timeout: 15000 });
  await pa.getByText(/Nenhuma manutenção/).first().waitFor({ timeout: 15000 }).catch(() => {});
  ok(await pa.getByText(/Nenhuma manutenção/).first().isVisible().catch(() => false), 'Manutenções: aba "Em aberto" vazia no início');
  await pa.getByRole('button', { name: /Nova manutenção/ }).click();
  const dlgM = pa.getByRole('dialog').filter({ hasText: 'Nova manutenção' });
  await dlgM.waitFor({ timeout: 15000 });
  await dlgM.getByRole('combobox').first().click();
  await pa.getByRole('option', { name: /Caminhonete E2E/ }).click();
  await dlgM.getByPlaceholder(/troca de correia/).fill('Troca de pneu E2E');
  await dlgM.getByPlaceholder('Opcional').fill('14.000');
  ok(await dlgM.getByText(/Menor que a última leitura/).isVisible().catch(() => false), 'Manutenções: avisa leitura menor que a última');
  await dlgM.getByPlaceholder('Opcional').fill('15.200');
  await dlgM.getByRole('button', { name: 'Registrar' }).click();
  await pa.getByText('Entrou com 15.200 km').first().waitFor({ timeout: 15000 }).catch(() => {});
  ok(await pa.getByText('Entrou com 15.200 km').first().isVisible().catch(() => false), 'Manutenções: registrada e listada em aberto com o hodômetro');
  await pa.goto(`${BASE}/frota`);
  await pa.getByRole('tab', { name: /^Veículos \d/ }).click();
  await cardCam().waitFor({ timeout: 15000 }).catch(() => {});
  await pa.waitForTimeout(1500);
  const txtCam = await cardCam().innerText().catch(() => '');
  ok(/Em manutenção/.test(txtCam) && /15\.200 km/.test(txtCam), 'Frota: cartão passa a "Em manutenção" com a leitura nova (15.200 km)');
  await pa.goto(`${BASE}/frota?aba=manutencoes`);
  await pa.getByRole('button', { name: /^Finalizar$/ }).first().click();
  const dlgF = pa.getByRole('dialog').filter({ hasText: 'Finalizar manutenção' });
  await dlgF.waitFor({ timeout: 15000 });
  await dlgF.getByPlaceholder(/1\.250,00/).fill('350,00');
  await dlgF.getByRole('button', { name: 'Finalizar' }).click();
  await pa.getByText(/Nenhuma manutenção em aberto/).first().waitFor({ timeout: 15000 }).catch(() => {});
  ok(await pa.getByText(/Nenhuma manutenção em aberto/).first().isVisible().catch(() => false), 'Manutenções: finalizada sai de "Em aberto"');
  await pa.getByRole('tab', { name: /Histórico/ }).click();
  ok(await pa.getByText('Troca de pneu E2E').first().isVisible().catch(() => false), 'Manutenções: aparece no Histórico');

  // ─── Frota etapa 3a: viagem agendada → saída → chegada (km) ─────────────
  const amanha = new Date(Date.now() + 24 * 3600 * 1000).toISOString().slice(0, 10);
  const novaViagem = async (finalidade) => {
    await pa.getByRole('button', { name: /Nova viagem/ }).click();
    const d = pa.getByRole('dialog').filter({ hasText: 'Nova viagem' });
    await d.waitFor({ timeout: 15000 });
    await d.getByRole('combobox', { name: 'Veículo' }).click();
    await pa.getByRole('option', { name: /Caminhonete E2E/ }).click();
    await d.locator('#viagem-finalidade').fill(finalidade);
    await d.locator('#viagem-saida-data').fill(amanha);
    await d.locator('#viagem-retorno-data').fill(amanha);
    return d;
  };
  await pa.goto(`${BASE}/frota?aba=viagens`);
  const dV = await novaViagem('Reunião E2E');
  await dV.getByRole('button', { name: 'Agendar (aprovada)' }).click();
  await pa.locator('[data-testid="cartao-viagem"]').filter({ hasText: 'Reunião E2E' }).getByRole('button', { name: 'Registrar saída' }).waitFor({ timeout: 15000 }).catch(() => {});
  ok(await pa.locator('[data-testid="cartao-viagem"]').filter({ hasText: 'Reunião E2E' }).getByRole('button', { name: 'Registrar saída' }).isVisible().catch(() => false), 'Viagens: agendada aparece na Agenda');
  const dC = await novaViagem('Conflito E2E');
  ok(await dC.getByText(/já tem viagem aprovada nesse horário/).isVisible().catch(() => false)
    && await dC.getByRole('button', { name: 'Agendar (aprovada)' }).isDisabled().catch(() => false),
    'Viagens: mesmo veículo no mesmo horário é bloqueado');
  await dC.getByRole('button', { name: 'Cancelar' }).click();
  // GPS simulado do aparelho do escritório (Confresa)
  await adm.grantPermissions(['geolocation']);
  await adm.setGeolocation({ latitude: -10.6436, longitude: -51.5689 });
  // Cartão da viagem do escritório (a Agenda também tem a viagem do motorista de teste).
  const cardViagem = () => pa.locator('[data-testid="cartao-viagem"]').filter({ hasText: 'Reunião E2E' });
  const ponto = async (botao, titulo, { gps = true, kmTxt = '' } = {}) => {
    await cardViagem().getByRole('button', { name: botao }).first().waitFor({ timeout: 15000 }).catch(() => {});
    await cardViagem().getByRole('button', { name: botao }).first().click();
    const d = pa.getByRole('dialog').filter({ hasText: titulo });
    await d.waitFor({ timeout: 15000 });
    if (gps) {
      await d.getByRole('button', { name: /Usar GPS/ }).click();
    } else {
      await d.getByRole('button', { name: /Marcar no mapa/ }).click();
      const m = pa.getByRole('dialog').filter({ hasText: 'Procurar no mapa' });
      await m.waitFor({ timeout: 15000 });
      await pa.waitForTimeout(800);
      await m.locator('.leaflet-container').click({ position: { x: 200, y: 150 } });
      await m.getByRole('button', { name: 'Usar este ponto' }).click();
    }
    await d.getByTestId('ponto-marcado').waitFor({ timeout: 15000 }).catch(() => {});
    if (kmTxt) await d.locator('#reg-km').fill(kmTxt);
    return d;
  };
  const dS = await ponto('Registrar saída', 'Registrar saída', { kmTxt: '15.300' });
  ok(/GPS/.test(await dS.getByTestId('ponto-marcado').innerText().catch(() => '')), 'Viagens: saída com ponto do GPS');
  await dS.getByRole('button', { name: 'Confirmar saída' }).click();
  const dP = await ponto('Parada', 'Registrar parada', { gps: false });
  ok(/marcado no mapa/.test(await dP.getByTestId('ponto-marcado').innerText().catch(() => '')), 'Viagens: parada com ponto marcado no mapa');
  await dP.locator('#reg-local').fill('Posto E2E');
  await dP.getByRole('button', { name: 'Confirmar parada' }).click();
  const dD = await ponto('Chegou ao destino', 'Registrar chegada ao destino');
  await dD.getByRole('button', { name: 'Confirmar chegada ao destino' }).click();
  const dCh = await ponto('Registrar retorno', 'Registrar retorno', { kmTxt: '15.250' });
  ok(await dCh.getByText(/não pode ser menor que o já registrado/).isVisible().catch(() => false), 'Viagens: km do retorno menor que o da saída é recusado');
  await dCh.locator('#reg-km').fill('15.450');
  await dCh.getByRole('button', { name: 'Confirmar retorno' }).click();
  await pa.getByText(/Retorno registrado/).first().waitFor({ timeout: 15000 }).catch(() => {});
  await pa.getByRole('tab', { name: /Histórico/ }).click();
  ok(await pa.getByText(/150 km rodados/).first().isVisible().catch(() => false), 'Viagens: concluída no Histórico com 150 km rodados');
  await pa.getByRole('button', { name: /Trajeto \(4\)/ }).first().click().catch(() => {});
  ok(await pa.getByRole('dialog').filter({ hasText: 'Trajeto' }).locator('.leaflet-container').isVisible().catch(() => false)
    && await pa.getByText('Parada · Posto E2E').isVisible().catch(() => false), 'Viagens: trajeto com 4 pontos no mapa');
  await pa.keyboard.press('Escape');
  await pa.goto(`${BASE}/frota`);
  await pa.getByRole('tab', { name: /^Veículos \d/ }).click();
  await cardCam().waitFor({ timeout: 15000 }).catch(() => {});
  await pa.waitForTimeout(1500);
  ok(/15\.450 km/.test(await cardCam().innerText().catch(() => '')), 'Frota: hodômetro sobe com o km da chegada da viagem (15.450 km)');
  await adm.close();

  // ─── Frota etapa 3b: condutor no celular (Minhas viagens), com e sem sinal ──
  const mot = await browser.newContext({ viewport: { width: 390, height: 820 },
    geolocation: { latitude: -10.6436, longitude: -51.5689, accuracy: 10 }, permissions: ['geolocation'] });
  const pm = await mot.newPage();
  await entrar(pm, 'motorista.e2e@teste.local');
  await pm.waitForURL(/minhas-viagens/, { timeout: 15000 }).catch(() => {});
  ok(pm.url().includes('/minhas-viagens'), 'Motorista entra direto em Minhas viagens');
  await pm.goto(`${BASE}/services`);
  await pm.waitForURL(/minhas-viagens/, { timeout: 15000 }).catch(() => {});
  ok(pm.url().includes('/minhas-viagens'), 'Motorista NÃO abre outras telas do sistema');
  await pm.getByText('Van Motorista E2E').first().waitFor({ timeout: 20000 }).catch(() => {});
  ok(await pm.getByText('Van Motorista E2E').first().isVisible().catch(() => false), 'Minhas viagens: mostra a viagem aprovada dele');
  const etapaCel = async (botao, confirmar, comFoto) => {
    await pm.getByRole('button', { name: botao }).first().click();
    const d = pm.getByRole('dialog');
    await d.getByTestId('gps-ok').waitFor({ timeout: 30000 }).catch(() => {});
    if (comFoto) {
      const semFoto = await d.getByRole('button', { name: confirmar }).isDisabled().catch(() => false);
      await d.getByTestId('foto-odometro').setInputFiles(FOTO);
      await d.getByAltText('Foto do odômetro').waitFor({ timeout: 10000 }).catch(() => {});
      await d.getByRole('button', { name: confirmar }).click();
      return semFoto;
    }
    await d.getByRole('button', { name: confirmar }).click();
    return true;
  };
  ok(await etapaCel('Registrar saída', 'Confirmar saída', true), 'Celular: saída exige a foto do odômetro');
  await pm.getByRole('button', { name: 'Cheguei ao destino' }).waitFor({ timeout: 20000 }).catch(() => {});
  await pm.waitForTimeout(1500);
  await pm.getByTestId('aguardando-envio').waitFor({ state: 'detached', timeout: 30000 }).catch(() => {});
  ok(await pm.getByRole('button', { name: 'Cheguei ao destino' }).isVisible().catch(() => false)
    && !(await pm.getByTestId('aguardando-envio').isVisible().catch(() => false)), 'Celular: saída enviada, viagem em andamento');
  // Sem sinal: destino e retorno ficam guardados no aparelho
  await mot.setOffline(true);
  await etapaCel('Cheguei ao destino', 'Confirmar chegada ao destino', false);
  await pm.getByRole('button', { name: 'Registrar retorno' }).first().waitFor({ timeout: 10000 }).catch(() => {});
  await etapaCel('Registrar retorno', 'Confirmar retorno', true);
  await pm.getByTestId('aguardando-envio').waitFor({ timeout: 10000 }).catch(() => {});
  ok(/2 registros aguardando envio/.test(await pm.getByTestId('aguardando-envio').innerText().catch(() => '')),
    'Celular sem sinal: guarda as 2 etapas no aparelho');
  await mot.setOffline(false);
  await pm.getByTestId('aguardando-envio').waitFor({ state: 'detached', timeout: 60000 }).catch(() => {});
  ok(!(await pm.getByTestId('aguardando-envio').isVisible().catch(() => false)), 'Sinal voltou: etapas enviadas sozinhas');
  await pm.getByText('Concluída').first().waitFor({ timeout: 20000 }).catch(() => {});
  ok(await pm.getByText('Concluída').first().isVisible().catch(() => false), 'Celular: viagem concluída');
  await mot.close();

  // ─── Visitante sem login: painel público de transparência ────────────────
  const pub = await browser.newContext();
  const pp = await pub.newPage();
  let errosPublico = 0;
  pp.on('pageerror', (e) => { errosPublico++; console.log('  [erro na página pública]', e.message); });
  await pp.goto(`${BASE}/transparencia`);
  await pp.getByText('Atendimentos realizados').first().waitFor({ timeout: 30000 }).catch(() => {});
  ok(await pp.getByText('Atendimentos realizados').first().isVisible().catch(() => false), 'Transparência abre SEM login');
  ok(!pp.url().includes('/login'), 'Transparência não redireciona para o login');
  const textoPublico = await pp.locator('body').innerText();
  ok(!/Produtor Ficticio|52998224725|529\.982/.test(textoPublico), 'Transparência não mostra nome nem CPF');
  ok(errosPublico === 0, 'Transparência sem erros na página');
  await pub.close();

  // ─── Operador (celular, com GPS) ─────────────────────────────────────────
  const opc = await browser.newContext({
    geolocation: GPS, permissions: ['geolocation'],
    viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true,
  });
  const po = await opc.newPage();
  po.on('pageerror', (e) => console.log('  [erro na página operador]', e.message));
  await entrar(po, 'operador.e2e@teste.local');
  await po.waitForURL((u) => u.pathname.startsWith('/operator'), { timeout: 30000 }).catch(() => {});
  ok(po.url().includes('/operator'), 'operador cai direto na tela do operador');

  await po.getByText(PRODUTOR).first().waitFor({ timeout: 30000 }).catch(() => {});
  ok(await po.getByText(PRODUTOR).first().isVisible(), 'operador vê o atendimento pendente');
  ok(await po.getByText('Produtor Fora E2E').first().isVisible().catch(() => false),
    'operador vê atendimento ATRIBUÍDO a ele fora dos assentamentos do cadastro');

  await cartao(po, PRODUTOR).getByRole('button', { name: 'Iniciar' }).click();
  await cartao(po, PRODUTOR).getByRole('button', { name: 'Finalizar' }).waitFor({ timeout: 30000 });
  ok(true, 'operador iniciou (botão Finalizar liberado)');

  await cartao(po, PRODUTOR).getByRole('button', { name: 'Finalizar' }).click();
  const dialogo = po.getByRole('dialog');
  await dialogo.getByText('Finalizar Atendimento').waitFor({ timeout: 15000 });
  await dialogo.getByRole('button', { name: 'Finalizar' }).click();
  // Aguarda a sincronização da fila (o atendimento some da lista de pendentes).
  await po.getByText(PRODUTOR).first().waitFor({ state: 'hidden', timeout: 30000 }).catch(() => {});
  await po.waitForTimeout(3000);
  ok(!(await po.getByText(PRODUTOR).first().isVisible().catch(() => false)), 'operador finalizou (saiu dos pendentes)');

  // ─── CASO REAL 29/09: GPS impreciso (Rio Branco-AC) ao iniciar ────────────
  const FORA = 'Produtor Fora E2E';
  await opc.setGeolocation({ latitude: -9.9756602, longitude: -67.2104895, accuracy: 25000 });
  const t0 = Date.now();
  await cartao(po, FORA).getByRole('button', { name: 'Iniciar' }).click();
  await cartao(po, FORA).getByRole('button', { name: 'Finalizar' }).waitFor({ timeout: 30000 });
  const segs = (Date.now() - t0) / 1000;
  console.log(`  iniciar com GPS ruim levou ${segs.toFixed(1)} s`);
  ok(segs <= 14, 'GPS impreciso: iniciar não trava o operador (espera curta)');
  // Agora o GPS responde bem: ao finalizar, nova leitura vai para o atendimento
  await opc.setGeolocation({ latitude: -10.62, longitude: -51.62, accuracy: 15 });
  await cartao(po, FORA).getByRole('button', { name: 'Finalizar' }).click();
  const dlg2 = po.getByRole('dialog');
  await dlg2.getByText('Finalizar Atendimento').waitFor({ timeout: 15000 });
  await dlg2.getByRole('button', { name: 'Finalizar' }).click();
  await po.getByText(FORA).first().waitFor({ state: 'hidden', timeout: 30000 }).catch(() => {});
  await po.waitForTimeout(3000);
  ok(!(await po.getByText(FORA).first().isVisible().catch(() => false)), 'GPS impreciso: finalizou normalmente');

  // ─── Logística: Início (odômetro) → Carregamento → Entrega → Finalização ──
  const LOG = 'Produtor Logistica E2E';
  const etapa = async (botao, titulo, confirmar, gps) => {
    await opc.setGeolocation({ ...gps, accuracy: 10 });
    await cartao(po, LOG).getByRole('button', { name: botao, exact: true }).click();
    const d = po.getByRole('dialog').filter({ hasText: titulo });
    await d.waitFor({ timeout: 15000 });
    await d.locator('input[type=file]').setInputFiles(FOTO);
    await d.getByRole('button', { name: confirmar, exact: true }).click();
    await d.waitFor({ state: 'hidden', timeout: 15000 }).catch(() => {});
  };
  const botaoLog = (nome) => cartao(po, LOG).getByRole('button', { name: nome, exact: true });
  await po.getByText(LOG).first().waitFor({ timeout: 30000 }).catch(() => {});
  await etapa('Iniciar', 'Iniciar — odômetro', 'Iniciar', { latitude: -10.60, longitude: -51.60 });
  await botaoLog('Carregamento').waitFor({ timeout: 30000 }).catch(() => {});
  ok(await botaoLog('Carregamento').isVisible().catch(() => false), 'Logística: iniciou com foto do odômetro → Carregamento');
  await etapa('Carregamento', 'Carregamento', 'Registrar carregamento', { latitude: -10.55, longitude: -51.55 });
  await botaoLog('Entrega').waitFor({ timeout: 30000 }).catch(() => {});
  ok(await botaoLog('Entrega').isVisible().catch(() => false), 'Logística: carregamento → Entrega');
  ok((await botaoLog('Finalizar').count()) === 0, 'Logística: Finalizar só depois da entrega');
  await etapa('Entrega', 'Entrega na propriedade', 'Registrar entrega', { latitude: -10.66, longitude: -51.66 });
  await botaoLog('Finalizar').waitFor({ timeout: 30000 }).catch(() => {});
  ok(await botaoLog('Finalizar').isVisible().catch(() => false), 'Logística: entrega NÃO finaliza (segue em execução)');
  await etapa('Finalizar', 'Finalizar — odômetro', 'Finalizar', { latitude: -10.64, longitude: -51.57 });
  await po.getByText(LOG).first().waitFor({ state: 'hidden', timeout: 30000 }).catch(() => {});
  await po.waitForTimeout(3000);
  ok(!(await po.getByText(LOG).first().isVisible().catch(() => false)), 'Logística: finalizou com foto do odômetro');
  await opc.close();

  // ─── Escritório: confere as fotos do odômetro e digita o km (Frota) ──────
  const adm2 = await browser.newContext();
  const pk = await adm2.newPage();
  pk.on('pageerror', (e) => console.log('  [erro na página admin]', e.message));
  await entrar(pk, 'admin.e2e@teste.local');
  // A finalização do operador sincroniza em segundo plano: espera o atendimento ficar concluído.
  let quadroKm = false;
  for (let t = 0; t < 8 && !quadroKm; t++) {
    await pk.goto(`${BASE}/services?detail=e2e00000-0000-0000-0000-000000000034`);
    await pk.getByText('Km do odômetro').first().waitFor({ timeout: 10000 }).catch(() => {});
    quadroKm = await pk.getByText('Km do odômetro').first().isVisible().catch(() => false);
  }
  ok(quadroKm, 'Logística: escritório vê o quadro "Km do odômetro" no atendimento finalizado');
  await pk.getByLabel('Partida (km inicial)').fill('125.430');
  await pk.getByLabel('Finalização (km final)').fill('125.000');
  ok(await pk.getByText(/não pode ser menor/).first().isVisible().catch(() => false), 'Logística: km final menor que a partida é recusado');
  await pk.getByLabel('Finalização (km final)').fill('125.512');
  ok(await pk.getByText('Percorridos: 82 km').first().isVisible().catch(() => false), 'Logística: mostra a distância percorrida');
  await pk.getByRole('button', { name: 'Salvar km' }).click();
  await pk.getByText('Km do odômetro salvo').first().waitFor({ timeout: 15000 }).catch(() => {});
  ok(await pk.getByText('Km do odômetro salvo').first().isVisible().catch(() => false), 'Logística: km do odômetro salvo');
  await adm2.close();
} catch (e) {
  falhas++;
  console.log('✗ erro inesperado:', e.message);
} finally {
  await browser.close();
}
console.log(falhas ? `\n${falhas} falha(s)` : '\nFluxo principal OK');
process.exit(falhas ? 1 : 0);
