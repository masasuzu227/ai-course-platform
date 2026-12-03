(function () {
  "use strict";

  var app = document.getElementById("app");
  var data = null;

  if (window.pdfjsLib) {
    window.pdfjsLib.GlobalWorkerOptions.workerSrc =
      "assets/vendor/pdfjs/pdf.worker.min.js";
  }

  // ---------- helpers ----------
  function esc(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function courseFile(course, file) {
    return "courses/" + encodeURIComponent(course.id) + "/" + file.split("/").map(encodeURIComponent).join("/");
  }

  function findCourse(id) {
    return data.courses.find(function (c) { return c.id === id; });
  }

  function setTitle(parts) {
    document.title = parts.concat([data.siteName]).join(" | ");
  }

  function notFound() {
    setTitle(["ページが見つかりません"]);
    app.innerHTML =
      '<h1>ページが見つかりません</h1>' +
      '<p class="page-lead">URLが間違っているか、講座が削除された可能性があります。</p>' +
      '<a class="btn" href="#/">講座一覧へ戻る</a>';
  }

  // ---------- pages ----------
  function renderList() {
    setTitle([]);
    document.title = data.siteName;
    var cards = data.courses.map(function (c) {
      return (
        '<a class="course-card" href="#/courses/' + encodeURIComponent(c.id) + '">' +
          '<img src="' + esc(courseFile(c, c.image)) + '" alt="" loading="lazy">' +
          '<div class="course-card-body">' +
            '<p class="course-card-title">' + esc(c.title) + '</p>' +
            '<p class="course-card-summary">' + esc(c.summary) + '</p>' +
            '<span class="badge">全' + c.chapters.length + '章</span>' +
          '</div>' +
        '</a>'
      );
    }).join("");

    app.innerHTML =
      '<h1>講座一覧</h1>' +
      '<p class="page-lead">' + esc(data.tagline || "") + '</p>' +
      (data.courses.length
        ? '<div class="course-grid">' + cards + '</div>'
        : '<p class="empty">まだ講座がありません。</p>');
  }

  function renderCourse(course) {
    setTitle([course.title]);
    var paragraphs = (course.description || []).map(function (p) { return "<p>" + esc(p) + "</p>"; }).join("");
    var audience = (course.audience || []).map(function (a) { return "<li>" + esc(a) + "</li>"; }).join("");
    var outcomes = (course.outcomes || []).map(function (o) { return "<li>" + esc(o) + "</li>"; }).join("");
    var chapters = course.chapters.map(function (ch, i) {
      return (
        '<li><a href="#/courses/' + encodeURIComponent(course.id) + '/chapters/' + (i + 1) + '">' +
          '<span class="chapter-no">' + (i + 1) + '</span>' +
          '<span>' + esc(ch.title) + '</span>' +
        '</a></li>'
      );
    }).join("");

    app.innerHTML =
      '<nav class="breadcrumb"><a href="#/">講座一覧</a> ／ ' + esc(course.title) + '</nav>' +
      '<div class="course-detail">' +
        '<div>' +
          '<h1>' + esc(course.title) + '</h1>' +
          '<p class="page-lead">' + esc(course.summary) + '</p>' +
          '<section class="description">' + paragraphs + '</section>' +
          (outcomes ? '<h2>この講座で学べること</h2><div class="panel"><ul class="check-list">' + outcomes + '</ul></div>' : "") +
          (audience ? '<h2>こんな人におすすめ</h2><div class="panel"><ul class="check-list">' + audience + '</ul></div>' : "") +
          '<h2>章の一覧（全' + course.chapters.length + '章）</h2>' +
          '<ol class="chapter-list">' + chapters + '</ol>' +
        '</div>' +
        '<aside class="course-hero">' +
          '<img src="' + esc(courseFile(course, course.image)) + '" alt="">' +
          '<div class="hero-body">' +
            '<a class="btn btn-block" href="#/courses/' + encodeURIComponent(course.id) + '/chapters/1">第1章から学ぶ</a>' +
          '</div>' +
        '</aside>' +
      '</div>';
  }

  // ---------- PDF viewer ----------
  var viewer = { doc: null, page: 1, token: 0, resizeTimer: null };

  function renderChapter(course, index) {
    var chapter = course.chapters[index - 1];
    if (!chapter) return notFound();
    setTitle(["第" + index + "章 " + chapter.title, course.title]);

    var base = "#/courses/" + encodeURIComponent(course.id);
    var prev = index > 1 ? base + "/chapters/" + (index - 1) : null;
    var next = index < course.chapters.length ? base + "/chapters/" + (index + 1) : null;

    app.innerHTML =
      '<nav class="breadcrumb"><a href="#/">講座一覧</a> ／ <a href="' + base + '">' + esc(course.title) + '</a> ／ 第' + index + '章</nav>' +
      '<div class="viewer-head">' +
        '<h1>第' + index + '章　' + esc(chapter.title) + '</h1>' +
      '</div>' +
      '<div class="viewer-stage" id="stage"><p class="viewer-status" id="status">資料を読み込み中…</p></div>' +
      '<div class="viewer-controls">' +
        '<button class="btn btn-ghost" id="prev-page" type="button" aria-label="前のページ">‹ 前へ</button>' +
        '<span class="page-indicator" id="page-indicator">- / -</span>' +
        '<button class="btn btn-ghost" id="next-page" type="button" aria-label="次のページ">次へ ›</button>' +
      '</div>' +
      '<div class="chapter-nav">' +
        '<a class="btn btn-ghost prev" href="' + (prev || "#") + '"' + (prev ? "" : ' aria-disabled="true"') + '>‹ 前の章</a>' +
        '<a class="btn btn-ghost back" href="' + base + '">講座に戻る</a>' +
        '<a class="btn btn-ghost next" href="' + (next || "#") + '"' + (next ? "" : ' aria-disabled="true"') + '>次の章 ›</a>' +
      '</div>';

    var stage = document.getElementById("stage");
    stage.addEventListener("contextmenu", function (e) { e.preventDefault(); });
    document.getElementById("prev-page").addEventListener("click", function () { goToPage(viewer.page - 1); });
    document.getElementById("next-page").addEventListener("click", function () { goToPage(viewer.page + 1); });
    addSwipe(stage);

    var token = ++viewer.token;
    viewer.doc = null;
    viewer.page = 1;

    if (!window.pdfjsLib) {
      document.getElementById("status").textContent = "資料を表示できませんでした。時間をおいて再度お試しください。";
      return;
    }
    window.pdfjsLib.getDocument(courseFile(course, chapter.file)).promise.then(function (doc) {
      if (token !== viewer.token) return;
      viewer.doc = doc;
      drawPage();
    }).catch(function () {
      if (token !== viewer.token) return;
      document.getElementById("status").textContent = "資料を読み込めませんでした。";
    });
  }

  function goToPage(n) {
    if (!viewer.doc || n < 1 || n > viewer.doc.numPages) return;
    viewer.page = n;
    drawPage();
  }

  function drawPage() {
    var stage = document.getElementById("stage");
    if (!stage || !viewer.doc) return;
    var token = viewer.token;
    var pageNo = viewer.page;

    viewer.doc.getPage(pageNo).then(function (page) {
      if (token !== viewer.token || pageNo !== viewer.page) return;
      var available = stage.clientWidth - 24;
      var base = page.getViewport({ scale: 1 });
      var maxHeight = window.innerHeight * 0.75;
      var scale = Math.min(available / base.width, maxHeight / base.height);
      if (!isFinite(scale) || scale <= 0) scale = 1;
      var ratio = window.devicePixelRatio || 1;
      var viewport = page.getViewport({ scale: scale * ratio });

      var canvas = document.createElement("canvas");
      canvas.width = Math.floor(viewport.width);
      canvas.height = Math.floor(viewport.height);
      canvas.style.width = Math.floor(viewport.width / ratio) + "px";
      canvas.setAttribute("role", "img");
      canvas.setAttribute("aria-label", pageNo + "ページ目");

      return page.render({ canvasContext: canvas.getContext("2d"), viewport: viewport }).promise.then(function () {
        if (token !== viewer.token || pageNo !== viewer.page) return;
        stage.innerHTML = "";
        stage.appendChild(canvas);
        updateControls();
      });
    });
  }

  function updateControls() {
    var total = viewer.doc ? viewer.doc.numPages : 0;
    var indicator = document.getElementById("page-indicator");
    if (indicator) indicator.textContent = viewer.page + " / " + total;
    var prev = document.getElementById("prev-page");
    var next = document.getElementById("next-page");
    if (prev) prev.disabled = viewer.page <= 1;
    if (next) next.disabled = viewer.page >= total;
  }

  function addSwipe(el) {
    var startX = null, startY = null;
    el.addEventListener("touchstart", function (e) {
      if (e.touches.length !== 1) { startX = null; return; }
      startX = e.touches[0].clientX;
      startY = e.touches[0].clientY;
    }, { passive: true });
    el.addEventListener("touchend", function (e) {
      if (startX === null) return;
      var dx = e.changedTouches[0].clientX - startX;
      var dy = e.changedTouches[0].clientY - startY;
      startX = null;
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) {
        goToPage(viewer.page + (dx < 0 ? 1 : -1));
      }
    });
  }

  document.addEventListener("keydown", function (e) {
    if (!viewer.doc || !document.getElementById("stage")) return;
    if (e.key === "ArrowRight") goToPage(viewer.page + 1);
    if (e.key === "ArrowLeft") goToPage(viewer.page - 1);
  });

  window.addEventListener("resize", function () {
    clearTimeout(viewer.resizeTimer);
    viewer.resizeTimer = setTimeout(drawPage, 200);
  });

  // ---------- router ----------
  function route() {
    viewer.token++;
    viewer.doc = null;
    var hash = location.hash.replace(/^#/, "") || "/";
    var parts = hash.split("/").filter(Boolean).map(decodeURIComponent);

    if (parts.length === 0) {
      renderList();
    } else if (parts[0] === "courses" && parts.length >= 2) {
      var course = findCourse(parts[1]);
      if (!course) {
        notFound();
      } else if (parts.length === 2) {
        renderCourse(course);
      } else if (parts.length === 4 && parts[2] === "chapters" && /^\d+$/.test(parts[3])) {
        renderChapter(course, parseInt(parts[3], 10));
      } else {
        notFound();
      }
    } else {
      notFound();
    }
    window.scrollTo(0, 0);
  }

  // ---------- start ----------
  document.getElementById("year").textContent = new Date().getFullYear();

  fetch("courses/courses.json", { cache: "no-cache" })
    .then(function (res) {
      if (!res.ok) throw new Error(res.status);
      return res.json();
    })
    .then(function (json) {
      data = json;
      data.courses = data.courses || [];
      document.getElementById("site-name").textContent = data.siteName;
      document.getElementById("footer-name").textContent = data.siteName;
      window.addEventListener("hashchange", route);
      route();
    })
    .catch(function () {
      app.innerHTML = '<p class="empty">講座の情報を読み込めませんでした。</p>';
    });
})();
