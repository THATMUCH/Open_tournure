import { describe, expect, it } from "vitest";
import { pickFavicon } from "../lib/favicon";

const page = "https://example.com/";

describe("pickFavicon", () => {
  it("lit l'icône déclarée, avec son nom et sa version", () => {
    const html = `<head><link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png?v=734f479aaa9f9a47e21952e7f90c4cbb"></head>`;
    expect(pickFavicon(html, page)).toBe("https://example.com/favicon-32x32.png?v=734f479aaa9f9a47e21952e7f90c4cbb");
  });

  it("préfère l'icône la plus proche de 32 px", () => {
    const html = `<link rel="icon" sizes="16x16" href="/a16.png"><link rel="icon" sizes="32x32" href="/a32.png"><link rel="icon" sizes="192x192" href="/a192.png">`;
    expect(pickFavicon(html, page)).toBe("https://example.com/a32.png");
  });

  it("trouve l'icône d'un <head> très volumineux, et ignore ce qui suit </head>", () => {
    const big = `<head><style>${"a{}".repeat(200_000)}</style><link rel="icon" href="/late.png"></head><body><link rel="icon" href="/body.png"></body>`;
    expect(pickFavicon(big, page)).toBe("https://example.com/late.png");
  });

  it("accepte un SVG, des guillemets simples et des attributs dans le désordre", () => {
    expect(pickFavicon(`<link href='/logo.svg' type='image/svg+xml' rel='icon'>`, page)).toBe("https://example.com/logo.svg");
    expect(pickFavicon(`<link rel="shortcut icon" href="/f.ico">`, page)).toBe("https://example.com/f.ico");
  });

  it("résout les adresses relatives et sans protocole", () => {
    expect(pickFavicon(`<link rel="icon" href="//cdn.exemple.fr/i.png">`, "https://exemple.fr/blog/")).toBe("https://cdn.exemple.fr/i.png");
    expect(pickFavicon(`<link rel="icon" href="img/i.png">`, "https://exemple.fr/blog/")).toBe("https://exemple.fr/blog/img/i.png");
  });

  it("ne garde l'icône Apple qu'en dernier recours et ignore les masques", () => {
    const apple = `<link rel="apple-touch-icon" href="/apple.png">`;
    expect(pickFavicon(apple + `<link rel="icon" href="/i.png">`, page)).toBe("https://example.com/i.png");
    expect(pickFavicon(apple, page)).toBe("https://example.com/apple.png");
    expect(pickFavicon(`<link rel="mask-icon" href="/m.svg">`, page)).toBe("https://example.com/favicon.ico");
  });

  it("retombe sur /favicon.ico, et refuse les adresses qui ne sont pas http(s)", () => {
    expect(pickFavicon("<html></html>", "https://exemple.fr/a/b")).toBe("https://exemple.fr/favicon.ico");
    expect(pickFavicon(`<link rel="icon" href="javascript:alert(1)"><link rel="icon" href="data:image/png;base64,AAAA">`, page)).toBe("https://example.com/favicon.ico");
  });
});
