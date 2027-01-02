import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { FLOW_KEY } from "../demoMode";
import { createFallbackConfirmedModuleSession, TURNAROUND_MODULE_SESSION_KEY } from "../turnaroundModuleSession";

test("턴어라운드 직접 진입과 같은 시안 재제작 모두 로딩으로 시작하고, 모듈 화면은 별도로 표시한다", async t => {
  const css = registerHooks({
    load: (url, context, next) => url.endsWith(".css")
      ? { format: "module", source: "", shortCircuit: true }
      : next(url, context),
  });
  t.after(() => css.deregister());
  const { default: TurnaroundPage } = await import("./TurnaroundPage");
  const entries = new Map<string, string>();
  const storage = { getItem: (key: string) => entries.get(key) ?? null };
  for (const [key, value] of Object.entries({ window: new EventTarget(), sessionStorage: storage })) {
    const original = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, { value, configurable: true });
    t.after(() => {
      if (original) Object.defineProperty(globalThis, key, original);
      else Reflect.deleteProperty(globalThis, key);
    });
  }
  const render = () => renderToStaticMarkup(createElement(TurnaroundPage));
  const expectLoading = () => {
    const html = render();
    assert.match(html, /턴어라운드 이미지 생성 중/);
    assert.equal(html.match(/np-polygon-skeleton/g)?.length, 4);
  };
  expectLoading();
  const flow = { studioId: 2, selectedGridImage: 0, isTurnaroundSelected: true, startTab: "turnaround" };
  entries.set(FLOW_KEY, JSON.stringify(flow));
  const saved = createFallbackConfirmedModuleSession([], [], {}, {}, "", 2, 0);
  entries.set(TURNAROUND_MODULE_SESSION_KEY, JSON.stringify(saved));
  expectLoading();
  entries.set(FLOW_KEY, JSON.stringify({ ...flow, startTab: "modular", isModularSelected: true }));
  const modules = render();
  assert.doesNotMatch(modules, /턴어라운드 이미지 생성 중/);
  assert.match(modules, /생성된 모듈 세트/);
});
