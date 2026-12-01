---
title: 다크 모드를 구현하는 방법
date: 2026-11-28
tags: [CSS, JavaScript]
summary: CSS 변수와 data-theme 속성으로 만드는 깜빡임 없는 다크 모드.
---

다크 모드는 세 가지만 지키면 안정적으로 동작합니다.

## 1. 색상은 CSS 변수로

색을 직접 쓰지 않고 변수로 정의한 뒤, 테마 속성에 따라 값만 바꿉니다.

```css
:root { --bg: #fff; --text: #1f2328; }
:root[data-theme='dark'] { --bg: #0d1117; --text: #e6edf3; }
body { background: var(--bg); color: var(--text); }
```

## 2. 첫 페인트 전에 테마 적용

`<head>`의 인라인 스크립트에서 저장된 값이나 시스템 설정을 읽어 `data-theme`을 먼저 지정하면, 라이트 화면이 번쩍이는 현상을 막을 수 있습니다.

## 3. 사용자의 선택을 기억

토글 버튼을 누르면 `localStorage`에 저장하고, 선택한 적이 없다면 `prefers-color-scheme` 변화를 따라갑니다.

> 두 테마 모두 본문 글자와 배경의 대비가 4.5:1 이상인지 꼭 확인하세요.
