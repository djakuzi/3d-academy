const assert = require('node:assert/strict');
const { mkdir } = require('node:fs/promises');
const { join } = require('node:path');
const { chromium } = require('playwright');

const preview = new URL(process.argv[2]);
const lessons = {
  'time-step': 'time-overload',
  hierarchy: 'scene-hierarchy',
  projection: 'camera-projection',
  'first-frame': 'first-frame-lifecycle',
  'depth-order': 'geometry-depth',
  'canvas-viewport': 'first-frame-canvas',
  vectors: 'vectors-products',
  'input-actions': 'input-actions',
  'mesh-resources': 'resources-ownership',
};

function lessonUrl(slug) {
  return new URL('courses/engine/learn/beginner/beginner-' + slug + '/', preview).href;
}

async function open(page, id) {
  const response = await page.goto(lessonUrl(lessons[id]));
  assert.equal(response?.status(), 200);
  const lab = page.locator('[data-engine-lab="' + id + '"]');
  await lab.waitFor({ state: 'visible' });
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), true, id);
  return lab;
}

async function verifyModels(page, touch, evidence) {
  const activate = control => touch ? control.tap() : control.click();
  const time = await open(page, 'time-step');
  assert.equal(await time.locator('output').first().textContent(), '3');
  await time.getByRole('combobox').selectOption('120');
  await activate(time.getByRole('checkbox'));
  assert.deepEqual(await time.locator('output').allTextContents(), ['1,7', '3', '34', '0,433']);
  await activate(time.getByRole('button', { name: 'Сбросить' }));
  assert.deepEqual(await time.locator('output').allTextContents(), ['3', '3', '60', '0']);

  const hierarchy = await open(page, 'hierarchy');
  const angle = hierarchy.getByRole('slider').first();
  for (let step = 0; step < 6; step++) await angle.press('ArrowRight');
  assert.match(await hierarchy.locator('p[role=status]').textContent(), /Мировая позиция \(2; 0; -2\)/);
  assert.equal(await hierarchy.locator('line').getAttribute('y2'), '-2');
  await activate(hierarchy.getByRole('button', { name: 'Сбросить' }));
  assert.match(await hierarchy.locator('p[role=status]').textContent(), /Мировая позиция \(4; 0; 0\)/);

  const projection = await open(page, 'projection');
  const rect = projection.locator('rect');
  const before = Number(await rect.getAttribute('width'));
  const distance = projection.getByRole('slider').first();
  for (let step = 0; step < 4; step++) await distance.press('ArrowRight');
  assert.equal(Number(await rect.getAttribute('width')), before / 2);
  await projection.getByRole('combobox').first().selectOption('orthographic');
  assert.equal(await projection.getByRole('slider').last().isDisabled(), true);
  assert.equal(Number(await rect.getAttribute('width')), 50);
  await distance.press('Home');
  assert.equal(Number(await rect.getAttribute('width')), 50);
  await projection.getByRole('combobox').last().selectOption('2');
  assert.equal(await projection.locator('svg').getAttribute('viewBox'), '0 0 400 200');
  assert.equal(Number(await rect.getAttribute('width')), 50, 'Aspect preserves the pixel width of a square at fixed viewport height');
  if (evidence) await projection.screenshot({ path: join(evidence.dir, evidence.name + '-projection.png') });
  await activate(projection.getByRole('button', { name: 'Сбросить' }));
  assert.equal(Number(await rect.getAttribute('width')), before);
}

async function verifyCanvasAndVectors(page, touch) {
  const activate = control => touch ? control.tap() : control.click();
  const canvas = await open(page, 'canvas-viewport');
  const buffer = canvas.locator('p[role=status]');
  assert.match(await buffer.textContent(), /Буфер 320 × 180\. Viewport 320 × 180/);
  await canvas.getByRole('combobox', { name: 'DPR' }).selectOption('1.5');
  assert.match(await buffer.textContent(), /Буфер 480 × 270\. Viewport 480 × 270/);
  const triangle = canvas.locator('polygon');
  assert.ok((await triangle.getAttribute('points')).startsWith('240,'));
  await activate(canvas.getByRole('checkbox'));
  assert.match(await buffer.textContent(), /Буфер 480 × 270\. Viewport 320 × 180/);
  assert.ok((await triangle.getAttribute('points')).startsWith('160,'));
  await canvas.getByRole('slider').first().press('ArrowRight');
  await canvas.getByRole('slider').last().press('ArrowRight');
  assert.match(await buffer.textContent(), /Буфер 504 × 288\. Viewport 320 × 180/);
  await activate(canvas.getByRole('button', { name: 'Сбросить' }));
  assert.match(await buffer.textContent(), /Буфер 320 × 180\. Viewport 320 × 180/);
  assert.equal(await page.evaluate(() => window.engineFrameAudit.contexts), 0);

  const vectors = await open(page, 'vectors');
  const metrics = vectors.locator('p[role=status]');
  assert.match(await metrics.textContent(), /Длина A 5.*на B 4.*A × B -6/);
  await activate(vectors.getByRole('checkbox'));
  assert.match(await metrics.textContent(), /Длина A 1.*на B 0,8.*A × B -1,2/);
  const z = vectors.getByRole('slider').last();
  await z.press('ArrowLeft');
  await z.press('ArrowLeft');
  assert.match(await metrics.textContent(), /на B не определена.*A × B 0/);
  await activate(vectors.getByRole('button', { name: 'Сбросить' }));
  assert.match(await metrics.textContent(), /Длина A 5.*на B 4.*A × B -6/);
  assert.equal(await page.evaluate(() => window.engineFrameAudit.contexts), 0);
}

async function verifyInputActions(page, touch) {
  const lab = await open(page, 'input-actions');
  const panel = lab.getByRole('group', { name: 'Область игрового ввода' });
  const button = lab.getByRole('button', { name: 'Вправо', exact: true });
  const status = lab.locator('p[role=status]');
  await button.scrollIntoViewIfNeeded();
  await panel.focus();
  await page.keyboard.down('ArrowRight');
  assert.match(await status.textContent(), /Горизонталь 1.*источников: 1/);
  const box = await button.boundingBox();
  assert.ok(box);
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  if (touch) {
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
    assert.match(await status.textContent(), /Горизонталь 1.*источников: 2/);
    await page.keyboard.up('ArrowRight');
    assert.match(await status.textContent(), /Горизонталь 1.*источников: 1/);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] });
    await cdp.detach();
  } else {
    await page.mouse.move(x, y);
    await page.mouse.down();
    assert.match(await status.textContent(), /Горизонталь 1.*источников: 2/);
    await page.keyboard.up('ArrowRight');
    assert.match(await status.textContent(), /Горизонталь 1.*источников: 1/);
    await page.mouse.up();
  }
  assert.match(await status.textContent(), /Горизонталь 0.*источников: 0/);
  await panel.focus();
  await page.keyboard.down('ArrowLeft');
  assert.match(await status.textContent(), /Горизонталь -1.*источников: 1/);
  const outside = lab.getByRole('button', { name: /Перевести фокус/ });
  if (touch) await outside.tap();
  else await outside.click();
  assert.match(await status.textContent(), /Горизонталь 0.*источников: 0/);
  await page.keyboard.up('ArrowLeft');
}

async function verifyMeshResources(page, touch) {
  const activate = control => touch ? control.tap() : control.click();
  const lab = await open(page, 'mesh-resources');
  const status = lab.locator('p[role=status]');
  const audit = () => page.evaluate(() => window.engineFrameAudit);
  assert.equal((await audit()).contexts, 0);
  await activate(lab.getByRole('button', { name: 'Запустить сцену' }));
  assert.match(await status.textContent(), /объектов: 2\. VAO: 1\. Буферы: 2\. Программы: 1/);
  assert.ok((await audit()).indexedDraws >= 2);
  await activate(lab.getByRole('button', { name: 'Убрать второй объект' }));
  assert.match(await status.textContent(), /объектов: 1\. VAO: 1\. Буферы: 2/);
  await activate(lab.getByRole('button', { name: 'Освободить ресурсы' }));
  assert.match(await status.textContent(), /объектов: 0\. VAO: 0\. Буферы: 0\. Программы: 0/);
  const released = (await audit()).released;
  assert.deepEqual(released, ['deleteVertexArray', 'deleteBuffer', 'deleteBuffer', 'deleteProgram']);
  await lab.getByRole('combobox').selectOption('copied');
  await activate(lab.getByRole('button', { name: 'Запустить сцену' }));
  assert.match(await status.textContent(), /объектов: 2\. VAO: 2\. Буферы: 4\. Программы: 1/);
  await activate(lab.getByRole('button', { name: 'Убрать второй объект' }));
  assert.match(await status.textContent(), /объектов: 1\. VAO: 2\. Буферы: 4/);
  await activate(lab.getByRole('button', { name: 'Освободить ресурсы' }));
  assert.deepEqual((await audit()).released.slice(released.length), [
    'deleteVertexArray', 'deleteBuffer', 'deleteBuffer',
    'deleteVertexArray', 'deleteBuffer', 'deleteBuffer', 'deleteProgram',
  ]);
}

async function installWebGLObserver(context) {
  await context.addInitScript(() => {
    const audit = { contexts: 0, released: [], draws: 0, indexedDraws: 0, pixel: null };
    window.engineFrameAudit = audit;
    const originalGetContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (kind, ...args) {
      if (kind === 'webgl2') audit.contexts++;
      return originalGetContext.call(this, kind, ...args);
    };
    const prototype = WebGL2RenderingContext.prototype;
    const originalDraw = prototype.drawArrays;
    prototype.drawArrays = function (...args) {
      originalDraw.apply(this, args);
      audit.draws++;
      if (audit.pixel) return;
      const pixel = new Uint8Array(4);
      this.readPixels(this.drawingBufferWidth >> 1, this.drawingBufferHeight >> 1, 1, 1, this.RGBA, this.UNSIGNED_BYTE, pixel);
      audit.pixel = Array.from(pixel);
    };
    const originalIndexedDraw = prototype.drawElements;
    prototype.drawElements = function (...args) {
      audit.indexedDraws++;
      return originalIndexedDraw.apply(this, args);
    };
    for (const method of ['deleteVertexArray', 'deleteBuffer', 'deleteProgram']) {
      const originalDelete = prototype[method];
      prototype[method] = function (resource) {
        audit.released.push(method);
        return originalDelete.call(this, resource);
      };
    }
  });
}

async function verifyFrame(page, touch, evidence) {
  const activate = control => touch ? control.tap() : control.click();
  const lab = await open(page, 'first-frame');
  const audit = () => page.evaluate(() => window.engineFrameAudit);
  assert.equal((await audit()).contexts, 0, 'SSR and hydration leave GPU untouched');
  const step = lab.getByRole('button', { name: 'Нарисовать кадр' });
  assert.equal(await step.isDisabled(), true);
  await activate(lab.getByRole('button', { name: 'Создать сцену' }));
  await activate(step);
  assert.equal(await lab.locator('output').textContent(), '1');
  const started = await audit();
  assert.equal(started.draws, 1);
  assert.ok(started.pixel[1] > 190 && started.pixel[2] > 140 && started.pixel[3] === 255, JSON.stringify(started.pixel));
  if (evidence) await lab.screenshot({ path: join(evidence.dir, evidence.name + '-frame.png') });

  await activate(lab.getByRole('button', { name: 'Запустить цикл' }));
  await page.waitForFunction(() => window.engineFrameAudit.draws >= 3);
  await activate(lab.getByRole('button', { name: 'Пауза' }));
  const paused = (await audit()).draws;
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  assert.equal((await audit()).draws, paused);
  assert.equal(Number(await lab.locator('output').textContent()), paused);

  await activate(lab.getByRole('button', { name: 'Освободить ресурсы' }));
  assert.deepEqual((await audit()).released, ['deleteVertexArray', 'deleteBuffer', 'deleteProgram']);
  assert.equal(await lab.locator('output').textContent(), '0');
  await activate(lab.getByRole('button', { name: 'Создать сцену' }));
  await activate(step);
  assert.equal(await lab.locator('output').textContent(), '1');
}

async function verifyDepthOrder(page, touch, evidence) {
  const activate = control => touch ? control.tap() : control.click();
  const lab = await open(page, 'depth-order');
  const pixel = lab.locator('p[role=status]');
  const order = lab.getByRole('combobox');
  const depth = lab.getByRole('checkbox');
  assert.equal(await page.evaluate(() => window.engineFrameAudit.contexts), 0);
  await activate(lab.getByRole('button', { name: 'Запустить сцену' }));
  const near = await pixel.textContent();
  assert.match(near, /ближний треугольник, RGBA/);
  await order.selectOption('far');
  assert.equal(await pixel.textContent(), near);
  await activate(depth);
  assert.equal(await pixel.textContent(), near);
  await order.selectOption('near');
  assert.match(await pixel.textContent(), /дальний треугольник, RGBA/);
  if (evidence) await lab.screenshot({ path: join(evidence.dir, evidence.name + '-depth.png') });
  await activate(lab.getByRole('button', { name: 'Сбросить параметры' }));
  assert.equal(await pixel.textContent(), near);
  await activate(lab.getByRole('button', { name: 'Освободить ресурсы' }));
  assert.deepEqual(await page.evaluate(() => window.engineFrameAudit.released),
    ['deleteVertexArray', 'deleteBuffer', 'deleteBuffer', 'deleteProgram']);
}

async function verifyContextLoss(page) {
  const lab = page.locator('[data-engine-lab="first-frame"]');
  const canvas = lab.locator('canvas');
  const extension = await canvas.evaluate(element => {
    const gl = element.getContext('webgl2');
    const loseContext = gl?.getExtension('WEBGL_lose_context');
    window.engineLoseContext = loseContext;
    loseContext?.loseContext();
    return !!loseContext;
  });
  assert.equal(extension, true, 'WEBGL_lose_context is needed for the recovery scenario');
  await lab.getByText('Контекст WebGL потерян.', { exact: false }).first().waitFor();
  assert.equal(await lab.getByRole('button', { name: 'Создать сцену' }).isDisabled(), true);
  await page.evaluate(() => window.engineLoseContext.restoreContext());
  await page.waitForFunction(() => /Ресурсы пока не созданы/.test(document.querySelector('[data-engine-lab="first-frame"] p[role=status]')?.textContent));
  await lab.getByRole('button', { name: 'Создать сцену' }).click();
  await lab.getByRole('button', { name: 'Нарисовать кадр' }).click();
  assert.equal(await lab.locator('output').textContent(), '1');

  const before = await page.evaluate(() => window.engineFrameAudit.released.length);
  const next = page.getByRole('navigation', { name: 'Последовательность курса' }).getByRole('link', { name: /Следующий урок/ });
  await next.click();
  await lab.waitFor({ state: 'detached' });
  assert.deepEqual(await page.evaluate(count => window.engineFrameAudit.released.slice(count), before),
    ['deleteVertexArray', 'deleteBuffer', 'deleteProgram']);
}

async function verifyFallback(browser) {
  const context = await browser.newContext({ serviceWorkers: 'block' });
  try {
    await context.addInitScript(() => {
      const getContext = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (kind, ...args) {
        return kind === 'webgl2' ? null : getContext.call(this, kind, ...args);
      };
    });
    const page = await context.newPage();
    const lab = await open(page, 'first-frame');
    await lab.getByRole('button', { name: 'Создать сцену' }).click();
    assert.match(await lab.locator('p[role=status]').textContent(), /WebGL2 недоступен/);
    assert.equal(await lab.getByRole('button', { name: 'Запустить цикл' }).isDisabled(), true);
  } finally {
    await context.close();
  }
}

async function verifyReference(page) {
  const response = await page.goto(lessonUrl('project-signal-beacons'));
  assert.equal(response?.status(), 200);
  await page.clock.install();
  const summary = page.getByText('Эталон и проверка после самостоятельной попытки', { exact: true });
  const reference = page.locator('[data-engine-reference="signal-beacons"]');
  assert.equal(await reference.isVisible(), false);
  await summary.click();
  assert.equal(await page.evaluate(() => window.engineFrameAudit.contexts), 0);
  await reference.getByRole('button', { name: 'Запустить эталон' }).click();
  await page.clock.runFor(32);
  assert.equal(await reference.getByRole('status').textContent(), 'Маяки 0 из 3');
  await reference.getByRole('group', { name: 'Управление дроном' }).focus();

  async function travel(key, milliseconds) {
    await page.keyboard.down(key);
    await page.clock.runFor(milliseconds);
    await page.keyboard.up(key);
  }

  await travel('ArrowUp', 800);
  await travel('ArrowLeft', 1000);
  assert.equal(await reference.getByRole('status').textContent(), 'Маяки 1 из 3');
  await travel('ArrowRight', 2020);
  assert.equal(await reference.getByRole('status').textContent(), 'Маяки 2 из 3');
  await travel('ArrowLeft', 220);
  await travel('ArrowDown', 1730);
  assert.equal(await reference.getByRole('status').textContent(), 'Все маяки активированы.');
  assert.ok(await page.evaluate(() => window.engineFrameAudit.indexedDraws > 0));

  await reference.getByRole('button', { name: 'Сбросить сцену' }).click();
  await page.clock.runFor(32);
  assert.equal(await reference.getByRole('status').textContent(), 'Маяки 0 из 3');
  await summary.click();
  await reference.locator('canvas').waitFor({ state: 'detached' });
  const release = await page.evaluate(() => window.engineFrameAudit.released);
  assert.equal(release.filter(item => item === 'deleteVertexArray').length, 3);
  assert.equal(release.filter(item => item === 'deleteBuffer').length, 6);
  assert.equal(release.filter(item => item === 'deleteProgram').length, 1);
}

async function main() {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH,
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  });
  const results = [];
  const evidenceDir = process.env.QA_DIR;
  try {
    if (evidenceDir) await mkdir(evidenceDir, { recursive: true });
    for (const width of [1440, 390]) for (const colorScheme of ['light', 'dark']) {
      const touch = width === 390;
      const context = await browser.newContext({
        viewport: { width, height: 900 }, colorScheme, hasTouch: touch, isMobile: touch,
        serviceWorkers: 'block',
      });
      try {
        await installWebGLObserver(context);
        const page = await context.newPage();
        const errors = [];
        page.on('pageerror', error => errors.push(error.message));
        const evidence = evidenceDir && { dir: evidenceDir, name: width + '-' + colorScheme };
        await verifyModels(page, touch, evidence);
        await verifyCanvasAndVectors(page, touch);
        await verifyInputActions(page, touch);
        await verifyMeshResources(page, touch);
        await verifyDepthOrder(page, touch, evidence);
        await verifyFrame(page, touch, evidence);
        assert.equal(await page.locator('html').getAttribute('data-theme'), colorScheme);
        if (!touch && colorScheme === 'light') {
          await verifyContextLoss(page);
          await verifyReference(page);
        }
        assert.deepEqual(errors, []);
        results.push({ width, colorScheme, touch, labs: Object.keys(lessons).length });
      } finally {
        await context.close();
      }
    }
    await verifyFallback(browser);
    console.log(JSON.stringify({ chromium: browser.version(), contextRecovery: true, navigationCleanup: true, fallback: true, capstoneVictory: true, results }, null, 2));
  } finally {
    await browser.close();
  }
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
