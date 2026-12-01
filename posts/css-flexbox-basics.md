---
title: CSS Flexbox 기초: 한 줄 배치 쉽게 하기
date: 2026-12-01
tags: [CSS, 기초]
summary: 부모에 display: flex 한 줄이면 자식 요소를 가로로 나란히 정렬할 수 있습니다.
---

## Flexbox란?

Flexbox는 요소를 **한 방향(행 또는 열)** 으로 배치하고 정렬하는 CSS 레이아웃 방식입니다. 부모(컨테이너)에 `display: flex`를 주면 자식(아이템)들이 기본적으로 가로로 나란히 놓입니다.

```css
.nav {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 1rem;
}
```

```html
<nav class="nav">
  <a href="/">홈</a>
  <a href="/posts">글 목록</a>
  <button>테마</button>
</nav>
```

## 축을 이해하자

Flexbox에는 두 개의 축이 있습니다. 기본 방향은 가로이며, `flex-direction`으로 바꿀 수 있습니다.

- **주축(main axis)**: 아이템이 늘어서는 방향. `justify-content`로 정렬합니다.
- **교차축(cross axis)**: 주축과 수직인 방향. `align-items`로 정렬합니다.

## 자주 쓰는 속성

| 속성 | 역할 |
| --- | --- |
| `justify-content` | 주축 방향 정렬 (`center`, `space-between` 등) |
| `align-items` | 교차축 방향 정렬 (`center`, `stretch` 등) |
| `flex-wrap` | 공간이 부족할 때 줄바꿈 허용 (`wrap`) |
| `gap` | 아이템 사이 간격 |

> 가운데 정렬이 필요하면 `justify-content: center`와 `align-items: center`를 함께 쓰면 됩니다.

모바일에서는 `flex-direction: column`으로 시작하고, 화면이 넓어지면 `row`로 바꾸는 방식이 반응형 레이아웃에 잘 어울립니다.
