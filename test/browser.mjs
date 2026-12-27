import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { dirname, extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

// Source-selector fixture only: this does not drive, modify, or benchmark installed PI.
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const executablePath = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const artifacts = resolve(root, 'test/artifacts');
const reactModule =   'const React=window.React; export default React; export const {createElement,Fragment,useState,useEffect,useLayoutEffect,useMemo,useCallback,useRef,useReducer,useContext,useId,useSyncExternalStore}=React;';
const virtual = new Map([
  ['/__react.mjs', reactModule],
  ['/__react-dom.mjs', 'export const {createRoot,flushSync,createPortal}=window.ReactDOM; export default window.ReactDOM;'],
]);
const types = { '.html':'text/html', '.mjs':'text/javascript', '.js':'text/javascript', '.css':'text/css', '.json':'application/json' };
const server = createServer(async (request, response) => {
  try {
    const pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
    if (virtual.has(pathname)) {
      response.writeHead(200, { 'Content-Type':'text/javascript; charset=utf-8' });
      response.end(virtual.get(pathname));
      return;
    }
    const path = resolve(root, '.' + (pathname === '/' ? '/test/fixture.html' : pathname));
    if (!path.startsWith(root + sep)) {
      response.writeHead(403).end();
      return;
    }
    const content = await readFile(path);
    response.writeHead(200, { 'Content-Type':(types[extname(path)] || 'application/octet-stream') + '; charset=utf-8' });
    response.end(content);
  } catch (error) {
    response.writeHead(error.code === 'ENOENT' ? 404 : 500).end();
  }
});
let browser;
let page;
let context;
const consoleMessages = [];
const pageErrors = [];
const checks = [];
const started = performance.now();
const deadline = setTimeout(() => {
  console.error('Browser fixture exceeded 28-second execution budget.');
  process.exitCode = 1;
  browser?.close().catch(() => {});
  server.closeAllConnections();
  server.close();
}, 28_000);
const check = (label, actual, expected) => {
  assert.deepEqual(actual, expected, label);
  checks.push(label);
};
const cssState = () => {
  const style = selector => getComputedStyle(document.querySelector(selector));
  const animations = visible => [...document.querySelectorAll('.session-pane[data-visible="'+visible+'"] .activity-marker,.session-pane[data-visible="'+visible+'"] .working-indicator-mark>span')].map(node => getComputedStyle(node).animationPlayState);
  return {
    details:style('.tool-activity-collapse').transitionProperty,
    detailsDuration:style('.tool-activity-collapse').transitionDuration,
    detailsTiming:style('.tool-activity-collapse').transitionTimingFunction,
    sidebar:style('.sidebar-session-group-body.project').transitionProperty,
    sidebarDuration:style('.sidebar-session-group-body.project').transitionDuration,
    sidebarTiming:style('.sidebar-session-group-body.project').transitionTimingFunction,
    hidden:animations(false), visible:animations(true),
  };
};
const settle = () => page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
const flip = async name => {
  await page.getByRole('checkbox', { name }).evaluate(node => node.click());
  await settle();
};
const assertOptimized = async native => {
  await page.waitForFunction(() => getComputedStyle(document.querySelector('.session-pane[data-visible="false"] .activity-marker')).animationPlayState === 'paused');
  const css = await page.evaluate(cssState);
  for (const key of ['details','detailsDuration','detailsTiming','sidebar','sidebarDuration','sidebarTiming']) {
    check('optimization preserves native '+key, css[key], native[key]);
  }
  check('hidden session motion paused', css.hidden, ['paused','paused']);
  check('visible session motion preserved', css.visible, ['running','running']);
};
const assertDock = async (placement, label) => {
  await page.waitForFunction(value => document.querySelector('.sodium-control')?.dataset.placement === value, placement);
  const geometry = await page.evaluate(() => {
    const trigger = document.querySelector('.sodium-trigger');
    const button = trigger.getBoundingClientRect();
    const bounds = selector => document.querySelector(selector).getBoundingClientRect().toJSON();
    const visual = node => { const css = getComputedStyle(node); return [css.borderRadius, css.fontSize, css.padding, css.borderColor]; };
    return { button: button.toJSON(), composer: bounds('.composer-shell'), dock: bounds('.composer-dock'), memos: bounds('.memos-switch'), panel: bounds('.sodium-panel'),
      visual: visual(trigger), memosVisual: visual(document.querySelector('.memos-switch')),
      clickable: trigger.contains(document.elementFromPoint(button.x + button.width / 2, button.y + button.height / 2)) };
  });
  const {button, composer, dock, memos, panel, clickable} = geometry;
  check(label+': launcher remains clickable outside the plugin slot', clickable, true);
  if (placement === 'left') {
    assert.ok(button.left >= dock.left && Math.abs(button.left - memos.left) <= 1 && Math.abs(button.right - memos.right) <= 1, JSON.stringify(geometry));
    check(label+': launcher sits 4px above MemOS', Math.round(memos.top - button.bottom), 4);
    check(label+': launcher matches MemOS size', [button.width, button.height], [memos.width, memos.height]);
    check(label+': launcher matches MemOS radius, font, padding and border', geometry.visual, geometry.memosVisual);
  } else {
    assert.ok(button.top >= composer.bottom && button.bottom < dock.bottom && Math.abs(button.left - composer.left) <= 2, JSON.stringify(geometry));
  }
  check(label+': open panel follows launcher', Math.abs(panel.bottom + 8 - button.top) <= 1, true);
  checks.push(label+': launcher stays in the visible composer gutter');
  return button;
};
const assertLayout = async label => {
  const layout = await page.evaluate(() => {
    const slot = document.querySelector('#slot');
    const viewport = document.documentElement.clientWidth;
    const panel = document.querySelector('.sodium-panel');
    const children = [...new Set([...slot.querySelectorAll('*'),panel,...panel.querySelectorAll('*')])].filter(node => node.getClientRects().length && getComputedStyle(node).visibility !== 'hidden');
    return {
      viewport,
      documentWidth:document.documentElement.scrollWidth,
      panelBackground:getComputedStyle(document.querySelector('.sodium-panel')).backgroundColor,
      bodyBackground:getComputedStyle(document.body).backgroundColor,
      panelText:getComputedStyle(document.querySelector('.sodium-panel')).color,
      bodyText:getComputedStyle(document.body).color,
      outside:children.filter(node => {const box=node.getBoundingClientRect(); return box.left < -1 || box.right > viewport + 1;}).map(node => ({tag:node.tagName,text:node.textContent.slice(0,50),left:node.getBoundingClientRect().left,right:node.getBoundingClientRect().right})),
    };
  });
  assert.ok(layout.documentWidth <= layout.viewport + 1, label+': document horizontal overflow '+JSON.stringify(layout));
  check(label+': panel stays inside viewport', layout.outside, []);
  check(label+': panel inherits theme background', layout.panelBackground, layout.bodyBackground);
  check(label+': panel inherits theme text', layout.panelText, layout.bodyText);
};
try {
  await new Promise((resolve, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', resolve); });
  browser = await chromium.launch({ executablePath, headless:true, timeout:5_000 });
  // Playwright launches a fresh temporary profile, separate from the user's Edge/PI data.
  context = await browser.newContext({ viewport:{width:1200,height:880}, reducedMotion:'no-preference' });
  page = await context.newPage();
  page.setDefaultTimeout(3_000);
  page.on('console', message => consoleMessages.push({type:message.type(),text:message.text()}));
  page.on('pageerror', error => pageErrors.push(error.message));
  await page.goto('http://127.0.0.1:'+server.address().port+'/test/fixture.html');
  await page.waitForFunction(() => window.fixture?.ready);
  const native = await page.evaluate(cssState);
  assert.match(native.details, /grid-template-rows/);
  assert.match(native.sidebar, /grid-template-rows/);
  check('fixture native motion starts running', native.hidden.concat(native.visible), ['running','running','running','running']);

  await page.evaluate(() => {
    const original=Element.prototype.querySelectorAll;
    let calls=0;
    const instrumented=function(selector) {
      if (selector==='[data-message-id], [data-minimap-id]' && this.id==='messages') calls++;
      return original.apply(this,arguments);
    };
    Element.prototype.querySelectorAll=instrumented;
    window.rowCacheProbe={original,instrumented,calls:()=>calls};
  });
  await page.evaluate(() => {
    const hostStyle=document.createElement('style');
    hostStyle.dataset.fixtureHostWidth='';
    hostStyle.textContent='.chat-surface{position:fixed;left:900px;top:40px;width:200px;height:300px;--composer-dock-height:168px}.chat-width-handles{position:absolute;inset:0 0 var(--composer-dock-height) 0;pointer-events:none}.chat-width-handle{position:absolute;inset:0;pointer-events:auto}';
    document.head.append(hostStyle);
    const surface=document.createElement('div');
    surface.className='chat-surface';
    surface.dataset.fixtureWidthSurface='';
    const handles=document.createElement('div');
    handles.className='chat-width-handles';
    const handle=document.createElement('div');
    handle.className='chat-width-handle';
    surface.append(handles);
    handles.append(handle);
    document.body.append(surface);
  });
  await page.evaluate(() => fixture.load());
  const dockClip = await page.evaluate(async () => {
    const surface=document.querySelector('[data-fixture-width-surface]');
    const handles=surface.querySelector('.chat-width-handles');
    const hit=y=>document.elementFromPoint(surface.getBoundingClientRect().right-4,y)?.closest('.chat-width-handles')===handles;
    const sample=()=>{
      const bounds=surface.getBoundingClientRect();
      const rect=handles.getBoundingClientRect();
      const lengths=getComputedStyle(handles).clipPath.match(/[\d.]+px/g) || [];
      return {height:rect.height,clipBottom:parseFloat(lengths[2]),visibleHandleHit:hit(bounds.top+40),reservedRegionHit:hit(bounds.top+150)};
    };
    const callbacks=[];
    const observer=new ResizeObserver(entries=>callbacks.push(...entries.map(entry=>entry.contentRect.height)));
    observer.observe(handles);
    const frames=()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
    await frames();
    const initialCallbacks=callbacks.length;
    surface.style.setProperty('--composer-dock-height','138px');
    await frames();
    const afterFirstHeightChange=callbacks.length;
    const before=sample();
    surface.style.setProperty('--composer-dock-height','174px');
    await frames();
    const afterLastHeightChange=callbacks.length;
    const after=sample();
    observer.disconnect();
    return {before,after,resizeObserverCallbacks:[initialCallbacks,afterFirstHeightChange,afterLastHeightChange]};
  });
  check('dock-height change keeps width overlay box stable', [dockClip.before.height,dockClip.after.height], [300,300]);
  check('width overlay clipping follows reserved dock height', [dockClip.before.clipBottom,dockClip.after.clipBottom], [138,174]);
  check('visible width handles stay hittable', [dockClip.before.visibleHandleHit,dockClip.after.visibleHandleHit], [true,true]);
  check('newly reserved dock area stops capturing width-handle hits', [dockClip.before.reservedRegionHit,dockClip.after.reservedRegionHit], [true,false]);
  check('dock-height changes do not retrigger width-handle observer', dockClip.resizeObserverCallbacks, [1,1,1]);

  const sidebarMotion = await page.evaluate(() => {
    const host = document.createElement('div');
    host.className = 'app-chat-shell';
    host.style.cssText = 'position:fixed;left:-600px;width:600px;display:flex';
    host.innerHTML = '<aside class="sidebar is-entering"></aside><section class="main-pane"><div class="conversation-topbar"><div class="ct-lead"></div></div></section>';
    const style = document.createElement('style');
    style.textContent = '.app-chat-shell > .sidebar.is-entering { animation: sidebar-in 200ms both; } .main-pane { --chat-width-transition: 200ms ease-out; } .conversation-topbar { transition: padding-left 200ms; } @keyframes sidebar-in { from { opacity: 0; } to { opacity: 1; } }';
    document.head.prepend(style);
    document.body.append(host);
    try {
      return [getComputedStyle(host.querySelector('aside')).animationDuration,
        getComputedStyle(host.querySelector('.main-pane')).getPropertyValue('--chat-width-transition'),
        getComputedStyle(host.querySelector('.conversation-topbar')).transitionDuration];
    } finally { style.remove(); host.remove(); }
  });
  check('sidebar and paired layout motion keep native timing', sidebarMotion, ['0.2s', '200ms ease-out', '0.2s']);

  const rowProbe = await page.evaluate(() => {
    const calls=window.rowCacheProbe.calls;
    const selector='[data-message-id], [data-minimap-id]';
    const root=document.querySelector('#messages');
    root.querySelectorAll(selector);
    root.querySelectorAll(selector);
    const warmCalls=calls();
    const row=root.querySelector('[data-message-id=\"fixture-1\"]');
    row.firstChild.replaceWith(document.createTextNode(row.textContent + ' stream'));
    root.querySelectorAll(selector);
    const stableCalls=calls();
    const added=document.createElement('p');
    added.dataset.messageId='fixture-added';
    root.append(added);
    const afterAdd=[...root.querySelectorAll(selector)].map(node=>node.dataset.messageId);
    const addCalls=calls();
    added.remove();
    const afterRemove=[...root.querySelectorAll(selector)].map(node=>node.dataset.messageId);
    const afterRemoveCalls=calls();
    const marked=document.createElement('p');
    root.append(marked);
    marked.dataset.messageId='fixture-marked';
    const afterAttributeAdd=[...root.querySelectorAll(selector)].map(node=>node.dataset.messageId);
    const afterAttributeAddCalls=calls();
    marked.removeAttribute('data-message-id');
    const afterAttributeRemove=[...root.querySelectorAll(selector)].map(node=>node.dataset.messageId);
    const afterAttributeRemoveCalls=calls();
    return {warmCalls,stableCalls,addCalls,afterAdd,afterRemove,afterRemoveCalls,afterAttributeAdd,afterAttributeAddCalls,afterAttributeRemove,afterAttributeRemoveCalls};
  });
  check('row cache serves repeated exact selector from one native scan', rowProbe.warmCalls, 1);
  const nonTranscriptLists = await page.evaluate(() => {
    const root = document.createElement('div');
    root.innerHTML = '<p data-message-id="outside-transcript"></p>';
    const selector = '[data-message-id], [data-minimap-id]';
    const first = root.querySelectorAll(selector);
    const second = root.querySelectorAll(selector);
    return [first.length, second.length, first !== second];
  });
  check('non-transcript roots keep native query behavior', nonTranscriptLists, [1, 1, true]);
  check('streaming text keeps cached row membership', rowProbe.stableCalls, 1);
  check('row insertion invalidates cached membership', [rowProbe.addCalls,rowProbe.afterAdd.includes('fixture-added')], [2,true]);
  check('row removal invalidates cached membership', [rowProbe.afterRemoveCalls,rowProbe.afterRemove.includes('fixture-added'),rowProbe.afterRemove.length], [3,false,30]);
  check('marker addition invalidates cached membership', [rowProbe.afterAttributeAddCalls,rowProbe.afterAttributeAdd.includes('fixture-marked')], [4,true]);
  check('marker removal invalidates cached membership', [rowProbe.afterAttributeRemoveCalls,rowProbe.afterAttributeRemove.includes('fixture-marked')], [5,false]);
  const control = () => page.getByRole('button', {name:/^钠引擎/});
  await control().waitFor();
  check('composer and log block renderers registered', await page.evaluate(() => fixture.slots()), 2);
  check('log renderer uses its namespaced code fence', await page.evaluate(() => fixture.calls.filter(call=>call.slot==='blockRenderer').map(call=>call.language)), ['local.pi-sodium-engine:log']);
  const largeLog = Array.from({length:1200}, (_, index) => `line ${index} ${'x'.repeat(40)}`).join('\n');
  await page.evaluate(source => {
    window.fixtureClipboard='';
    Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async value=>{window.fixtureClipboard=value;}}});
    fixture.renderLog(source);
  }, largeLog);
  check('large log renderer preserves the complete source in one native text control', await page.evaluate(() => {
    const root=document.querySelector('.sodium-log-block');
    return [root.querySelectorAll('textarea').length,root.querySelectorAll('span').length,root.querySelector('textarea')?.value.length];
  }), [1,1,largeLog.length]);
  await page.getByRole('button',{name:'复制日志'}).click();
  await page.getByRole('button',{name:'已复制'}).waitFor();
  check('large log copy keeps every line and separator', await page.evaluate(() => window.fixtureClipboard), largeLog);
  await page.evaluate(() => fixture.clearLog());
  check('one owned optimization style', await page.locator('style[data-pi-sodium-engine]').count(), 1);
  await control().click();
  await page.getByRole('region', {name:'pi 钠引擎设置'}).waitFor();
  check('settings use official SDK layer', await page.evaluate(() => fixture.layers()), 1);
  for (const mode of ['hidden','inert']) {
    await page.evaluate(mode => {
      fixture.suspend(mode);
      document.querySelector('#permission-input').focus();
      document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));
      document.querySelector('#permission-input').dispatchEvent(new PointerEvent('pointerdown',{bubbles:true}));
    },mode);
    await settle();
    check(mode+' host suspension retains panel without escape/outside handlers', await page.locator('.sodium-panel').count(), 1);
    check(mode+' common-root suspension does not steal permission focus', await page.evaluate(() => document.activeElement.id), 'permission-input');
    await page.evaluate(() => fixture.suspend(null));
  }
  await page.keyboard.press('Escape');
  await page.getByRole('region', {name:'pi 钠引擎设置'}).waitFor({state:'detached'});
  check('normal Escape closes SDK layer after suspension', await page.evaluate(() => fixture.layers()), 0);
  check('normal Escape returns focus to trigger', await control().evaluate(node => node===document.activeElement), true);
  await control().click();
  await page.getByRole('region', {name:'pi 钠引擎设置'}).waitFor();
  for (const name of [/启用优化/, /隐藏会话/, /消息行观察/]) {
    assert.ok(await page.getByRole('checkbox', {name}).isChecked(), 'Default checkbox checked: '+name);
  }
  await assertOptimized(native);
  await flip(/消息行观察/);
  check('row cache toggle restores previous query method', await page.evaluate(() => Element.prototype.querySelectorAll===window.rowCacheProbe.instrumented), true);
  await flip(/消息行观察/);
  check('row cache toggle reinstalls query cache', await page.evaluate(() => Element.prototype.querySelectorAll!==window.rowCacheProbe.instrumented), true);
  const snapshot = await page.evaluate(() => {
    const draft=document.querySelector('#draft');
    draft.focus();
    draft.setSelectionRange(3,9);
    document.querySelector('#messages').scrollTop=360;
    fixture.captureNodes();
    return fixture.snapshot();
  });
  assert.ok(snapshot.scrollTop > 0, 'Fixture must really be scrolled');

  await flip(/隐藏会话/);
  const css = await page.evaluate(cssState);
  check('hidden-motion checkbox restores hidden animation', css.hidden, native.hidden);
  check('hidden-motion checkbox leaves visible animation untouched', css.visible, native.visible);
  await flip(/隐藏会话/);
  await flip(/启用优化/);
  check('disable restores all native computed CSS', await page.evaluate(cssState), native);
  check('disable restores previous query method', await page.evaluate(() => Element.prototype.querySelectorAll===window.rowCacheProbe.instrumented), true);
  await flip(/启用优化/);
  check('enable reinstalls row query cache', await page.evaluate(() => Element.prototype.querySelectorAll!==window.rowCacheProbe.instrumented), true);
  await assertOptimized(native);
  check('option changes preserve messages, draft, selection, focus and scroll', await page.evaluate(() => fixture.snapshot()), snapshot);
  check('option changes preserve original DOM nodes', await page.evaluate(() => fixture.sameNodes()), true);

  const rapid = await page.evaluate(async () => {
    for (let i=0;i<24;i++) {
      document.querySelector('#tool-toggle').click();
      document.querySelector('#project-toggle').click();
    }
    document.querySelector('#tool-toggle').click();
    await new Promise(resolve => setTimeout(resolve, 300));
    const expanded=document.querySelector('.tool-activity-collapse').getBoundingClientRect().height;
    document.querySelector('#tool-toggle').click();
    await new Promise(resolve => setTimeout(resolve, 300));
    return {expanded,collapsed:document.querySelector('.tool-activity-collapse').getBoundingClientRect().height,toolExpanded:document.querySelector('#tool-toggle').getAttribute('aria-expanded'),projectExpanded:document.querySelector('#project-toggle').getAttribute('aria-expanded'),state:fixture.snapshot()};
  });
  assert.ok(rapid.expanded > 20 && rapid.collapsed < 1, 'Rapid tool toggles end at real expanded/collapsed geometry: '+JSON.stringify(rapid));
  check('rapid toggles restore expected state', [rapid.toolExpanded,rapid.projectExpanded], ['false','true']);
  check('rapid toggles preserve messages/draft/focus/scroll', rapid.state, snapshot);

  const phase = await page.evaluate(async () => {
    const container=document.createElement('div');
    container.style.cssText='position:fixed;left:-1000px;top:0;width:40px;height:40px';
    const pane=document.createElement('section');
    pane.className='session-pane';
    pane.dataset.visible='true';
    pane.innerHTML='<i class="activity-marker"></i>';
    container.append(pane);
    document.body.append(container);
    const marker=pane.firstElementChild;
    const frames=async count => {for(let i=0;i<count;i++) await new Promise(resolve => requestAnimationFrame(resolve));};
    try {
      await frames(4);
      const animation=marker.getAnimations()[0];
      const running=animation.currentTime;
      pane.dataset.visible='false';
      // Realize styles inside the content-visibility subtree before testing the pause rule.
      const hiddenState=getComputedStyle(marker).animationPlayState;
      await frames(2);
      const paused=animation.currentTime;
      await frames(4);
      const frozen=animation.currentTime;
      const sameHidden=marker.getAnimations()[0]===animation;
      pane.dataset.visible='true';
      const visibleState=getComputedStyle(marker).animationPlayState;
      await frames(4);
      return {running,paused,frozen,resumed:animation.currentTime,hiddenState,visibleState,sameHidden,sameVisible:marker.getAnimations()[0]===animation};
    } finally {container.remove();}
  });
  check('phase probe realizes paused and running styles', [phase.hiddenState,phase.visibleState], ['paused','running']);
  check('hidden pause preserves CSSAnimation identity', [phase.sameHidden,phase.sameVisible], [true,true]);
  assert.ok(phase.running > 0 && Math.abs(phase.paused-phase.frozen) < 1 && phase.resumed > phase.frozen, 'Animation freezes while hidden and resumes from its phase: '+JSON.stringify(phase));
  checks.push('hidden animation freezes and resumes without phase reset');

  await page.getByRole('button', {name:/开始 10 秒采样/}).click();
  const stop = page.getByRole('button', {name:/停止采样/});
  await stop.waitFor();
  await stop.click();
  await page.getByRole('button', {name:/开始 10 秒采样/}).waitFor({state:'visible'});
  checks.push('sample UI starts and stops without waiting ten seconds');
  const report = await page.evaluate(async () => {
    const {startSample}=await import('/renderer/probe.mjs');
    return new Promise(resolve => startSample(window,resolve,{durationMs:100}));
  });
  check('short real-browser probe completes', report.reason, 'complete');
  assert.ok(report.durationMs >= 80 && report.durationMs < 2_000, 'Bounded probe duration');
  assert.ok(report.tasks.length<=64 && report.tasks.every(task => Number.isFinite(task.blockMs) && Array.isArray(task.attribution) && task.attribution.every(name => typeof name==='string')) && report.slowEvents.length<=16 && report.slowEvents.every(event => Number.isFinite(event.durationMs) && typeof event.target==='string'), 'Probe exposes only bounded task and event attribution');
  assert.doesNotMatch(JSON.stringify(report), /private draft|夹具草稿|夹具消息/);
  checks.push('real-browser probe contains aggregate values only');

  await assertLayout('wide light');
  const wide = await assertDock('left', '1200px with MemOS');
  await page.locator('aside').evaluate(node => node.style.flexBasis = '380px');
  await settle();
  await assertDock('left', 'same viewport with widened sidebar');
  await mkdir(artifacts, {recursive:true});
  await control().click();
  await page.getByRole('region', {name:'pi 钠引擎设置'}).waitFor({state:'detached'});
  await page.screenshot({path:resolve(artifacts,'sodium-stacked.png'),fullPage:true});
  await control().click();
  await page.getByRole('region', {name:'pi 钠引擎设置'}).waitFor();
  await page.locator('aside').evaluate(node => node.style.removeProperty('flex-basis'));
  await settle();
  const restored = await assertDock('left', 'restored sidebar');
  check('restored sidebar returns the same button position', restored.left, wide.left);
  await page.screenshot({path:resolve(artifacts,'sodium-wide.png'),fullPage:true});
  await page.evaluate(() => document.documentElement.dataset.theme='dark');
  await assertLayout('wide dark');
  await page.locator('.memos-switch').evaluate(node => node.style.display = 'none');
  await settle();
  check('MemOS unloaded: launcher keeps its position', await control().boundingBox(), { x: wide.x, y: wide.y, width: wide.width, height: wide.height });
  await page.locator('.memos-switch').evaluate(node => node.style.removeProperty('display'));
  await page.setViewportSize({width:650,height:844});
  await settle();
  await assertLayout('650px dark');
  await assertDock('below', '650px viewport');
  await page.setViewportSize({width:390,height:844});
  await settle();
  await assertLayout('390px dark');
  await assertDock('below', '390px viewport');
  await page.screenshot({path:resolve(artifacts,'sodium-narrow.png'),fullPage:true});
  await page.evaluate(() => document.documentElement.dataset.theme='light');
  await assertLayout('390px light');
  await page.setViewportSize({width:1200,height:880});
  await settle();
  await page.evaluate(() => {
    document.querySelector('#draft').focus();
    document.querySelector('#draft').setSelectionRange(3,9);
    document.querySelector('#messages').scrollTop=360;
  });
  const beforeUnload = await page.evaluate(() => fixture.snapshot());
  await page.evaluate(() => fixture.unload());
  check('unload removes owned optimization style', await page.locator('style[data-pi-sodium-engine]').count(), 0);
  check('unload removes SDK style', await page.locator('style[data-fixture-sdk-style]').count(), 0);
  check('unload removes dock spacing stylesheet', await page.locator('style[data-pi-sodium-dock]').count(), 0);
  check('unload removes registered control', await page.evaluate(() => fixture.slots()), 0);
  check('unload closes SDK layer', await page.evaluate(() => fixture.layers()), 0);
  check('unload restores native computed transitions and animations', await page.evaluate(cssState), native);
  check('unload preserves user state', await page.evaluate(() => fixture.snapshot()), beforeUnload);
  check('unload preserves message/draft nodes', await page.evaluate(() => fixture.sameNodes()), true);
  check('unload restores previous query method', await page.evaluate(() => Element.prototype.querySelectorAll===window.rowCacheProbe.instrumented), true);

  for (let i=0;i<3;i++) {
    await page.evaluate(() => fixture.load());
    await control().waitFor();
    await control().click();
    await page.getByRole('region', {name:'pi 钠引擎设置'}).waitFor();
    // Repeated onLoad must dispose the prior instance instead of accumulating slots/styles.
    await page.evaluate(() => fixture.load());
    await control().waitFor();
    check('repeat '+i+': reload closes old SDK layer', await page.evaluate(() => fixture.layers()), 0);
    check('repeat '+i+': exactly one control', await control().count(), 1);
    check('repeat '+i+': exactly one owned style', await page.locator('style[data-pi-sodium-engine]').count(), 1);
    await page.evaluate(() => fixture.unload());
    await page.evaluate(() => fixture.unload());
    check('repeat '+i+': unload is idempotent', await page.evaluate(() => fixture.slots()), 0);
    check('repeat '+i+': style removed', await page.locator('style[data-pi-sodium-engine]').count(), 0);
  }
  const failedLoads = await page.evaluate(() => {
    const proto = Date.prototype, names = ['toLocaleString', 'toLocaleTimeString'];
    const descriptors = Object.fromEntries(names.map(name => [name, Object.getOwnPropertyDescriptor(proto, name)]));
    const observer = window.MutationObserver, query = Element.prototype.querySelectorAll;
    const before = JSON.stringify(fixture.snapshot()), results = [];
    for (const kind of ['timestamp', 'rows']) {
      let failed = false;
      try {
        if (kind === 'timestamp') Object.defineProperty(proto, 'toLocaleTimeString', { ...descriptors.toLocaleTimeString, writable: false });
        else window.MutationObserver = class { constructor() { throw new Error('Simulated observer construction failure'); } };
        try { fixture.load(); } catch (error) { failed = error instanceof Error; }
      } finally {
        Object.defineProperty(proto, 'toLocaleTimeString', descriptors.toLocaleTimeString);
        window.MutationObserver = observer;
        fixture.unload();
      }
      results.push({ kind, failed,
        methods: names.every(name => proto[name] === descriptors[name].value) && Element.prototype.querySelectorAll === query,
        ownedNodes: document.querySelectorAll('style[data-pi-sodium-engine],style[data-pi-sodium-dock],style[data-fixture-sdk-style]').length,
        resources: [fixture.slots(), fixture.layers()],
        state: JSON.stringify(fixture.snapshot()) === before && fixture.sameNodes(),
      });
    }
    return results;
  });
  for (const result of failedLoads) {
    check(result.kind+': startup failure is surfaced', result.failed, true);
    check(result.kind+': failed load restores date and row methods', result.methods, true);
    check(result.kind+': failed load releases styles, slots and layers', [result.ownedNodes, ...result.resources], [0, 0, 0]);
    check(result.kind+': failed load preserves draft, selection, focus and scroll', result.state, true);
  }
  await page.evaluate(() => {
    document.querySelector(".composer-dock-docked").classList.remove("composer-dock-docked");
    fixture.load();
  });
  try {
    await control().waitFor();
    await settle();
    const fallback = await page.evaluate(() => {
      const control = document.querySelector(".sodium-control");
      return [control.dataset.placement, getComputedStyle(control).position];
    });
    check("non-docked hosts retain the inline fallback", fallback, ["inline", "static"]);
  } finally {
    await page.evaluate(() => { fixture.unload(); document.querySelector(".composer-dock").classList.add("composer-dock-docked"); });
  }
  const memoPath = await page.evaluate(async () => {
    const {createEngine} = await import('/renderer/core.mjs');
    const h = React.createElement, Context = React.createContext('one');
    let renders = 0;
    function Row({entry}) {
      const context = React.useContext(Context), [count, setCount] = React.useState(0);
      return h('article', {'data-message-id':entry.message.id}, entry.message.content + ':' + context + ':' + count,
        h('button', {onClick:() => setCount(value => value + 1)}, 'local state'));
    }
    const original = (a,b) => a.entries === b.entries && a.isRunning === b.isRunning;
    const History = React.memo(function History({entries,isRunning}) {
      renders++;
      return h('section', {className:'thread-content','data-running':String(isRunning)},
        entries.map(entry => h(Row,{key:entry.message.id,entry})));
    }, original);
    const before = Object.getOwnPropertyDescriptor(History,'compare');
    const container = document.createElement('div'); document.body.append(container);
    const root = ReactDOM.createRoot(container);
    let engine;
    const render = (entries,running=false,context='one') => ReactDOM.flushSync(() => root.render(
      h(Context.Provider,{value:context},h(History,{entries,isRunning:running}))));
    const entries = [{kind:'message',message:{id:'memo-path',role:'user',content:'original'}}];
    try {
      render(entries);
      const row = container.querySelector('article');
      engine = createEngine(window);
      engine.setOptions({renderMemo:true});
      const supported = engine.getRenderMemoStats().supported;
      render(structuredClone(entries));
      const reused = renders === 1 && row === container.querySelector('article');
      const changed = structuredClone(entries); changed[0].message.content = 'updated';
      render(changed);
      const updated = renders === 2 && container.textContent.includes('updated:one:0');
      render(changed,false,'two');
      const contextWorks = container.textContent.includes('updated:two:0');
      ReactDOM.flushSync(() => container.querySelector('button').click());
      const stateWorks = container.textContent.includes('updated:two:1');
      render(changed,true,'two');
      const runningWorks = container.querySelector('section').dataset.running === 'true';
      const streamBefore = engine.getRenderMemoStats(), rendersBefore = renders;
      render(structuredClone(changed),true,'two');
      const activeCloneRenders = renders === rendersBefore + 1;
      let streamed = changed;
      for (let i = 0; i < 5; i++) {
        streamed = structuredClone(streamed); streamed[0].message.content += '.';
        render(streamed,true,'two');
      }
      const streamAfter = engine.getRenderMemoStats();
      const streamingWorks = container.textContent.includes('updated.....:two:1');
      const streamSkipsComparison = streamAfter.comparisons === streamBefore.comparisons && streamAfter.reused === streamBefore.reused;
      render(streamed,false,'two');
      const stoppedRenders = renders;
      render(structuredClone(streamed),false,'two');
      const settledReuseResumes = renders === stoppedRenders;
      const stats = engine.getRenderMemoStats();
      engine.setOptions({renderMemo:false});
      const disabled = History.compare === original;
      const countBefore = renders;
      render(structuredClone(changed),true,'two');
      const originalRestored = renders === countBefore + 1;
      engine.setOptions({renderMemo:true});
      const reenabled = engine.getRenderMemoStats().supported;
      engine.dispose();
      const restored = Object.getOwnPropertyDescriptor(History,'compare');
      return {supported,reused,updated,contextWorks,stateWorks,runningWorks,activeCloneRenders,streamingWorks,streamSkipsComparison,settledReuseResumes,disabled,originalRestored,reenabled,
        exactRestore:restored.value === before.value && restored.writable === before.writable,
        recordedReuse:stats.reused > 0};
    } finally {engine?.dispose();ReactDOM.flushSync(() => root.unmount());container.remove();}
  });
  for (const [name,passed] of Object.entries(memoPath)) check('memo user path: '+name,passed,true);
  const retainedWrapper = await page.evaluate(() => {
    fixture.load();
    const proto = Element.prototype;
    const sodiumQuery = proto.querySelectorAll;
    const laterQuery = function () { return sodiumQuery.apply(this, arguments); };
    const root = document.querySelector('#messages');
    const selector = '[data-message-id], [data-minimap-id]';
    proto.querySelectorAll = laterQuery;
    try {
      root.querySelectorAll(selector);
      fixture.unload();
      const before = window.rowCacheProbe.calls();
      const first = root.querySelectorAll(selector);
      const second = root.querySelectorAll(selector);
      return {
        ownsMethod: proto.querySelectorAll === laterQuery,
        nativeCalls: window.rowCacheProbe.calls() - before,
        distinctLists: first !== second,
      };
    } finally {
      proto.querySelectorAll = window.rowCacheProbe.instrumented;
    }
  });
  check('unload preserves the later wrapper', retainedWrapper.ownsMethod, true);
  check('a retained wrapper delegates both queries after unload', [retainedWrapper.nativeCalls, retainedWrapper.distinctLists], [2, true]);
  check('no lifecycle ever duplicated the slot', await page.evaluate(() => fixture.maxSlots()), 1);
  check('no browser page errors', pageErrors, []);
  check('no browser console errors', consoleMessages.filter(message => message.type==='error'), []);
  console.log(JSON.stringify({ok:true,scope:'source-selector fixture, not installed PI',checks:checks.length,elapsedMs:Math.round(performance.now()-started),artifacts:['test/artifacts/sodium-wide.png','test/artifacts/sodium-stacked.png','test/artifacts/sodium-narrow.png'],console:consoleMessages},null,2));
} catch (error) {
  console.error(error.stack || error);
  console.error(JSON.stringify({ok:false,checks,console:consoleMessages,pageErrors},null,2));
  process.exitCode=1;
} finally {
  // The execution budget covers fixture assertions; teardown can block in Playwright protocol cleanup.
  clearTimeout(deadline);
  console.log('cleanup: closing context at '+Math.round(performance.now()-started)+' ms');
  try { await context?.close(); await browser?.close(); }
  finally {
    console.log('cleanup: closing server at '+Math.round(performance.now()-started)+' ms');
    server.closeAllConnections();
    await new Promise(resolve => server.close(resolve));
    console.log('cleanup: complete at '+Math.round(performance.now()-started)+' ms');
  }
}
