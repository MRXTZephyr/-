(() => {
  "use strict";

  const S = window.SITE || {};
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const palette = ["#ff7da7", "#ffd27a", "#7ee0ca", "#a999ff", "#f3a5d1"];

  // Мобильное меню и якоря навигации.
  const menuToggle = $("#menuToggle");
  const mainNav = $("#mainNav");

  menuToggle?.addEventListener("click", () => {
    const isOpen = menuToggle.getAttribute("aria-expanded") === "true";
    menuToggle.setAttribute("aria-expanded", String(!isOpen));
    mainNav.classList.toggle("open", !isOpen);
    menuToggle.setAttribute("aria-label", isOpen ? "Открыть меню" : "Закрыть меню");
  });

  $$("#mainNav a").forEach(link => link.addEventListener("click", () => {
    mainNav.classList.remove("open");
    menuToggle?.setAttribute("aria-expanded", "false");
    menuToggle?.setAttribute("aria-label", "Открыть меню");
  }));

  // Фон скопирован по принципу исходного HTML без «(1)»:
  // 1) три горизонтально движущихся ряда;
  // 2) четыре вертикальные колонки, в которых чередуются фотографии и видео.
  // Видео остаются настоящими HTMLVideoElement, muted/autoplay/playsinline.
  const wall = $("#wall");
  const media = $("#media");
  const photoPaths = (S.photos || []).filter(Boolean);
  const videoPaths = (S.backgroundVideos || []).filter(Boolean);
  const colors = ["#ff4b4b", "#ffbe3d", "#39e5b6", "#8f7bff"];

  const makeWallTile = index => {
    const tile = document.createElement("i");
    tile.className = "wall-tile";
    tile.style.background = `linear-gradient(135deg,${colors[index % 4]},${colors[(index + 1) % 4]})`;
    return tile;
  };

  for (let rowIndex = 0; rowIndex < 3; rowIndex++) {
    const row = document.createElement("div");
    row.className = "wall-row";

    for (let copy = 0; copy < 2; copy++) {
      const half = document.createElement("div");
      half.className = "wall-half";

      for (let itemIndex = 0; itemIndex < 6; itemIndex++) {
        half.append(makeWallTile(rowIndex * 6 + itemIndex));
      }

      row.append(half);
    }

    wall.append(row);
  }

  const backgroundPlayers = [];

  // Формируем ровно 12 карточек по реальному составу архива:
  // 11 видео + 1 фото. Никакие mp4 не попадают в массив фотографий.
  const mediaItems = [
    ...videoPaths.map((src, index) => ({ type: "video", src, index })),
    ...photoPaths.map((src, index) => ({ type: "photo", src, index }))
  ];

  function makeMediaTile(item, duplicate = false) {
    const tile = document.createElement("div");
    tile.className = "media-tile";

    if (item.type === "video") {
      const video = document.createElement("video");
      video.className = "media-video";
      video.autoplay = true;
      video.muted = true;
      video.defaultMuted = true;
      video.playsInline = true;
      video.loop = false;
      video.preload = "metadata";
      video.setAttribute("autoplay", "");
      video.setAttribute("muted", "");
      video.setAttribute("playsinline", "");

      // На повторяющейся половине ленты используем тот же ролик,
      // чтобы бесшовная прокрутка не создавала пустых карточек.
      let videoIndex = item.index % videoPaths.length;
      let failedAttempts = 0;

      const loadNextVideo = () => {
        if (failedAttempts >= videoPaths.length) {
          video.classList.add("media-video-failed");
          tile.classList.add("media-tile-failed");
          return;
        }
        video.classList.remove("media-video-failed");
        tile.classList.remove("media-tile-failed");
        video.src = videoPaths[videoIndex];
        video.load();
      };

      video.addEventListener("error", () => {
        failedAttempts++;
        videoIndex = (videoIndex + 1) % videoPaths.length;
        loadNextVideo();
      });

      video.addEventListener("ended", () => {
        failedAttempts = 0;
        videoIndex = (videoIndex + 1) % videoPaths.length;
        loadNextVideo();
      });

      video.addEventListener("loadeddata", () => {
        video.play().catch(() => {});
      });

      tile.append(video);
      backgroundPlayers.push(video);
      loadNextVideo();
    } else {
      const image = document.createElement("img");
      image.alt = "";
      image.loading = "eager";
      image.decoding = "async";
      image.src = item.src;
      image.addEventListener("error", () => {
        tile.classList.add("media-tile-failed");
        image.remove();
      }, { once: true });
      tile.append(image);
    }

    return tile;
  }

  // Четыре колонки: 3 карточки в каждой. Двенадцатая карточка —
  // единственная фотография, остальные одиннадцать — видео.
  for (let columnIndex = 0; columnIndex < 4; columnIndex++) {
    const column = document.createElement("div");
    column.className = "media-col";

    const track = document.createElement("div");
    track.className = "media-track";

    for (let copy = 0; copy < 2; copy++) {
      const stack = document.createElement("div");
      stack.className = "media-stack";

      const columnItems = mediaItems.slice(columnIndex * 3, columnIndex * 3 + 3);
      columnItems.forEach(item => stack.append(makeMediaTile(item, copy === 1)));

      track.append(stack);
    }

    column.append(track);
    media.append(column);
  }

  function resumeBackgroundVideos() {
    backgroundPlayers.forEach(video => {
      if (video.classList.contains("media-video-failed")) return;
      if (video.paused) video.play().catch(() => {});
    });
  }

  // Некоторые браузеры разрешают autoplay только после первого взаимодействия.
  ["pointerdown", "touchstart", "keydown"].forEach(eventName => {
    window.addEventListener(eventName, resumeBackgroundVideos, {
      once: true,
      passive: true
    });
  });

  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) resumeBackgroundVideos();
  });

  window.addEventListener("pageshow", resumeBackgroundVideos);
  resumeBackgroundVideos();

  // Тот же принцип появления фона, что и в первом исходнике:
  // сначала видны движущиеся ряды, затем плавно проступают фото и живые видео.
  const endSection = $("#finale");

  const updateBackground = () => {
    const viewport = window.innerHeight;
    const scroll = window.scrollY;
    const reveal = Math.min(1, Math.max(0, scroll / (viewport * .8)));

    const fadeOut = endSection
      ? Math.min(1, Math.max(0, (scroll + viewport - endSection.offsetTop) / (viewport * .7)))
      : 0;

    media.style.opacity = (.6 * reveal * (1 - fadeOut)).toFixed(3);
    wall.style.opacity = (.36 * (1 - reveal)).toFixed(3);
  };

  window.addEventListener("scroll", updateBackground, { passive: true });
  window.addEventListener("resize", updateBackground);
  updateBackground();

  // Плавное проявление текста при прокрутке: запятые и точки дают более длинные паузы.
  const readingTargets = $$(".section-heading h2, .section-heading > p:last-child, .finale-section h2, .finale-wish, .scene-caption, .grad-copy strong, .grad-copy small");

  readingTargets.forEach(el => {
    let delay = 0;
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    const nodes = [];

    while (walker.nextNode()) nodes.push(walker.currentNode);

    nodes.forEach(node => {
      const fragment = document.createDocumentFragment();

      for (const char of node.nodeValue) {
        if (/\s/.test(char)) {
          fragment.append(document.createTextNode(char));
          continue;
        }

        const span = document.createElement("span");
        span.className = "reading-char";
        span.textContent = char;
        span.style.setProperty("--read-delay", `${delay}ms`);
        fragment.append(span);

        delay += 34;

        if (/[,:;]/.test(char)) delay += 170;
        else if (/[.!?…]/.test(char)) delay += 390;
        else if (/[—–]/.test(char)) delay += 130;
      }

      node.replaceWith(fragment);
    });
  });

  const readingObserver = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add("reading-started");
        readingObserver.unobserve(entry.target);
      }
    });
  }, { threshold: .25 });

  readingTargets.forEach(el => readingObserver.observe(el));

  // Музыкальные диски: показывают только винил, без названий и пояснительных строк.
  const audio = $("#audioPlayer");
  const trackList = $("#trackList");
  const record = $("#record");
  const equalizer = $("#equalizer");
  const tracks = S.songs || [];
  let activeTrack = -1;

  const trackButtons = $$(".track-disc", trackList);

  trackButtons.forEach((button, index) => {
    button.addEventListener("click", () => playTrack(index));
  });

  function setTrackVisual(index) {
    trackButtons.forEach((button, i) => {
      button.classList.toggle("active", i === index);
      button.setAttribute("aria-pressed", String(i === index));
    });

    record.classList.toggle("playing", index >= 0 && !audio.paused);
    equalizer.classList.toggle("playing", index >= 0 && !audio.paused);
  }

  function playTrack(index) {
    const track = tracks[index];
    if (!track?.src) return;

    if (activeTrack === index && !audio.paused) {
      audio.pause();
      activeTrack = -1;
      setTrackVisual(-1);
      return;
    }

    activeTrack = index;
    audio.pause();
    audio.src = track.src;
    audio.load();

    audio.play().then(() => setTrackVisual(index)).catch(() => {
      setTrackVisual(-1);
      activeTrack = -1;
    });

    setTrackVisual(index);
  }

  audio.addEventListener("play", () => setTrackVisual(activeTrack));

  audio.addEventListener("pause", () => {
    if (audio.ended) return;
    setTrackVisual(-1);
  });

  audio.addEventListener("ended", () => {
    activeTrack = -1;
    setTrackVisual(-1);
  });

  audio.addEventListener("error", () => {
    activeTrack = -1;
    setTrackVisual(-1);
  });

  // Послание и ластик: никаких перетаскиваний отдельных букв.
  // Ластик стирает целые слова, буквы накапливаются в единой области.
  // Нажатие на область накопления или кнопку возвращает всё на исходные места.
  const letterText = $("#letterText");
  const letterCopyArea = $("#letterCopyArea");
  const fallenLetters = $("#fallenLetters");
  const fallenArea = $("#fallenArea");
  const eraser = $("#eraser");
  const erasedWords = [];

  const highlights = new Set(
    (S.letterHighlights || []).map(value => value.toLocaleLowerCase("ru"))
  );

  const textParts = (S.letter || "").split(/(\s+)/);

  textParts.forEach(part => {
    if (/^\s+$/.test(part)) {
      letterText.append(document.createTextNode(part));
      return;
    }

    const word = document.createElement("span");
    word.className = "letter-word";

    const normalized = part.toLocaleLowerCase("ru").replace(/[.,!?;:—–]/g, "");
    const shouldHighlight = highlights.has(normalized);

    [...part].forEach(char => {
      const letter = document.createElement("span");
      letter.className = "letter-char";

      if (shouldHighlight) letter.classList.add("highlight");

      letter.textContent = char;
      word.append(letter);
    });

    letterText.append(word);
  });

  function updatePileHint() {
    const hint = $(".empty-hint", fallenLetters);
    if (hint) hint.hidden = fallenLetters.querySelectorAll(".fallen-char").length > 0;
  }

  function eraseWord(word) {
    if (word.classList.contains("erased")) return;

    word.classList.add("erased");
    erasedWords.push(word);

    [...word.textContent].forEach((char, index) => {
      const chip = document.createElement("span");
      chip.className = "fallen-char";
      chip.textContent = char;
      chip.style.setProperty("--fall-delay", `${Math.min(index * 16, 180)}ms`);
      chip.style.setProperty("--fall-rotate", `${Math.round(Math.random() * 26 - 13)}deg`);
      fallenLetters.append(chip);
    });

    updatePileHint();
  }

  function restoreText() {
    erasedWords.forEach(word => word.classList.remove("erased"));
    erasedWords.length = 0;

    fallenLetters.querySelectorAll(".fallen-char").forEach(chip => chip.remove());
    updatePileHint();
  }

  fallenArea.addEventListener("click", restoreText);

  fallenArea.addEventListener("keydown", event => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      restoreText();
    }
  });

  $("#restoreAll").addEventListener("click", restoreText);

  let eraserDrag = null;

  eraser.addEventListener("pointerdown", event => {
    event.preventDefault();

    const eraserRect = eraser.getBoundingClientRect();

    eraserDrag = {
      pointerId: event.pointerId,
      offsetX: event.clientX - eraserRect.left,
      offsetY: event.clientY - eraserRect.top
    };

    eraser.setPointerCapture(event.pointerId);
    eraser.style.left = `${eraserRect.left - letterCopyArea.getBoundingClientRect().left}px`;
    eraser.style.top = `${eraserRect.top - letterCopyArea.getBoundingClientRect().top}px`;
    eraser.style.right = "auto";
    eraser.style.position = "absolute";
    eraser.style.cursor = "grabbing";

    wipeAt();
  });

  eraser.addEventListener("pointermove", event => {
    if (!eraserDrag || event.pointerId !== eraserDrag.pointerId) return;

    const areaRect = letterCopyArea.getBoundingClientRect();
    const left = event.clientX - areaRect.left - eraserDrag.offsetX;
    const top = event.clientY - areaRect.top - eraserDrag.offsetY;

    eraser.style.left = `${left}px`;
    eraser.style.top = `${top}px`;

    wipeAt();
  });

  function finishEraserDrag(event) {
    if (!eraserDrag || (event && event.pointerId !== eraserDrag.pointerId)) return;

    eraserDrag = null;
    eraser.style.cursor = "grab";
  }

  eraser.addEventListener("pointerup", finishEraserDrag);
  eraser.addEventListener("pointercancel", finishEraserDrag);
  eraser.addEventListener("lostpointercapture", finishEraserDrag);

  function wipeAt() {
    const brush = eraser.getBoundingClientRect();

    $$(".letter-word:not(.erased)", letterText).forEach(word => {
      const rect = word.getBoundingClientRect();

      const intersects = brush.right >= rect.left - 10 &&
        brush.left <= rect.right + 10 &&
        brush.bottom >= rect.top - 8 &&
        brush.top <= rect.bottom + 8;

      if (intersects) eraseWord(word);
    });
  }

  eraser.addEventListener("keydown", event => {
    if (event.key !== "Enter" && event.key !== " ") return;

    event.preventDefault();

    const nextWord = $$(".letter-word:not(.erased)", letterText)[0];
    if (nextWord) eraseWord(nextWord);
  });

  // 3D-подарок: сохранён принцип оригинального Three.js-подарка с открывающейся крышкой.
  const giftCanvas = $("#gift3d");
  const giftFallback = $("#giftFallback");
  const giftMessage = $("#giftMessage");
  const giftMessageText = $("#giftMessageText");
  const giftCaption = $("#giftCaption");

  giftMessageText.textContent = S.giftMessage || "Это тебе. Пусть впереди будет много хорошего.";

  let giftOpened = false;

  function revealGift() {
    if (giftOpened) return;

    giftOpened = true;
    giftFallback.classList.add("opened");
    giftCaption.textContent = "Это тебе ✨";
    giftMessage.hidden = false;

    fireworksBurst(innerWidth / 2, innerHeight * .4, 80);
  }

  giftFallback.addEventListener("click", revealGift);

  function initThreeGift() {
    if (!window.THREE || !giftCanvas) return false;

    try {
      const T = window.THREE;

      const renderer = new T.WebGLRenderer({
        canvas: giftCanvas,
        antialias: true,
        alpha: true
      });

      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));

      const scene = new T.Scene();
      const camera = new T.PerspectiveCamera(40, 1, .1, 100);

      camera.position.set(0, 2.6, 10);
      camera.lookAt(0, 1.2, 0);

      scene.add(new T.AmbientLight(0xffffff, .78));

      const light = new T.PointLight(0xffffff, 1.2);
      light.position.set(5, 8, 6);
      scene.add(light);

      const material = (color, extras = {}) =>
        new T.MeshStandardMaterial({
          color,
          roughness: .42,
          metalness: .16,
          ...extras
        });

      const ruby = material(0x8b1a2b);
      const gold = material(0xffbe3d, { metalness: .55 });

      const group = new T.Group();
      scene.add(group);

      const box = (w, h, d, mat, x, y, z, parent = group) => {
        const mesh = new T.Mesh(new T.BoxGeometry(w, h, d), mat);
        mesh.position.set(x, y, z);
        parent.add(mesh);
        return mesh;
      };

      box(2, 1.6, 2, ruby, 0, 0, 0);
      box(.4, 1.62, 2.02, gold, 0, 0, 0);
      box(2.02, 1.62, .4, gold, 0, 0, 0);

      const lid = new T.Group();
      lid.position.y = 1;
      group.add(lid);

      box(2.2, .4, 2.2, ruby, 0, .2, 0, lid);
      box(.4, .42, 2.22, gold, 0, .2, 0, lid);
      box(2.22, .42, .4, gold, 0, .2, 0, lid);

      [1, -1].forEach(side => {
        const loop = new T.Mesh(
          new T.TorusGeometry(.4, .12, 10, 24),
          gold
        );

        loop.position.set(.45 * side, .65, 0);
        lid.add(loop);
      });

      const orbs = [
        0xff4b4b,
        0xffbe3d,
        0x39e5b6,
        0x8f7bff,
        0xff8ad8,
        0x4db8ff
      ].map((color, i) => {
        const orb = new T.Mesh(
          new T.SphereGeometry(.48, 24, 24),
          material(color, { roughness: .2 })
        );

        const angle = i / 6 * Math.PI * 2;

        orb.userData = {
          x: Math.cos(angle) * 3.3,
          z: Math.sin(angle) * 2 - 1,
          y: 1.8 + (i % 3) * .6
        };

        scene.add(orb);
        return orb;
      });

      const confetti = Array.from({ length: 85 }, (_, i) => {
        const piece = new T.Mesh(
          new T.BoxGeometry(.12, .2, .02),
          material(
            [0xff4b4b, 0xffbe3d, 0x39e5b6, 0x8f7bff][i % 4],
            { side: 2 }
          )
        );

        piece.visible = false;
        scene.add(piece);
        return piece;
      });

      let dragX = null;
      let inView = true;
      let lidTarget = 1;
      let lift = 0;

      const resize = () => {
        const width = giftCanvas.clientWidth;
        const height = giftCanvas.clientHeight;

        if (!width || !height) return;

        renderer.setSize(width, height, false);
        camera.aspect = width / height;
        camera.updateProjectionMatrix();
      };

      resize();
      window.addEventListener("resize", resize);

      const observer = new IntersectionObserver(entries => {
        inView = entries.some(entry => entry.isIntersecting);
        if (inView) resize();
      });

      observer.observe(giftCanvas);

      giftCanvas.addEventListener("pointerdown", event => {
        dragX = event.clientX;
        giftCanvas.style.cursor = "grabbing";
      });

      window.addEventListener("pointerup", () => {
        dragX = null;
        giftCanvas.style.cursor = "grab";
      });

      giftCanvas.addEventListener("pointermove", event => {
        if (dragX !== null) {
          group.rotation.y += (event.clientX - dragX) * .012;
          dragX = event.clientX;
        }
      });

      giftCanvas.addEventListener("click", () => {
        if (giftOpened) return;

        revealGift();
        lidTarget = 3.4;

        confetti.forEach(piece => {
          piece.position.set(0, 1.2, 0);
          piece.userData.velocity = new T.Vector3(
            (Math.random() - .5) * .25,
            .12 + Math.random() * .15,
            (Math.random() - .5) * .25
          );
          piece.visible = true;
        });
      });

      function render() {
        requestAnimationFrame(render);

        if (!inView) return;

        const t = performance.now() / 1000;

        lid.position.y += (lidTarget - lid.position.y) * .055;

        if (giftOpened) lift = Math.min(1.7, lift + .012);

        group.rotation.y += .004;

        orbs.forEach((orb, i) => {
          orb.position.set(
            orb.userData.x,
            orb.userData.y + Math.sin(t + i) * .3 + lift,
            orb.userData.z
          );
        });

        confetti.forEach(piece => {
          if (!piece.visible) return;

          piece.position.add(piece.userData.velocity);
          piece.userData.velocity.y -= .004;
          piece.rotation.x += .1;
          piece.rotation.z += .07;

          if (piece.position.y < -3) piece.visible = false;
        });

        renderer.render(scene, camera);
      }

      render();
      giftFallback.hidden = true;
      giftCanvas.style.zIndex = "3";

      return true;

    } catch (error) {
      console.warn("3D-подарок переключён на CSS-версию:", error);
      return false;
    }
  }

  initThreeGift();

  // Капсула: монетки-пожелания падают внутрь по одному, как в исходном файле.
  const capsule = $("#cap");
  const coinsContainer = $("#coins");
  const capsuleStatus = $("#capsuleStatus");
  const coins = S.coins || [];
  let coinIndex = 0;

  capsule.addEventListener("click", () => {
    if (coinIndex >= coins.length) {
      capsule.animate?.([
        { transform: "rotate(0)" },
        { transform: "rotate(-4deg)" },
        { transform: "rotate(4deg)" },
        { transform: "rotate(0)" }
      ], { duration: 380 });

      return;
    }

    const coin = document.createElement("span");
    coin.className = "coin";
    coin.textContent = coins[coinIndex];
    coin.style.background =
      `linear-gradient(135deg,${palette[coinIndex % palette.length]},#f7e5b7)`;
    coin.style.left = coinIndex % 2 ? "54%" : "14%";
    coin.style.bottom = `${12 + (coinIndex >> 1) * 22}%`;

    coinsContainer.append(coin);
    coinIndex++;

    capsuleStatus.textContent =
      `Внутри ${coinIndex} из ${coins.length} добрых вещей`;

    if (coinIndex === coins.length) {
      setTimeout(() => {
        capsule.classList.add("sealed");
        capsuleStatus.textContent = "Запечатано. Пусть всё хорошее сбудется ✨";
        fireworksBurst(innerWidth / 2, innerHeight * .5, 45);
      }, 850);
    }
  });

  // Игра: поймай 19 звёзд.
  const gameField = $("#gameField");
  const scoreElement = $("#score");

  let score = 0;
  let gameTimer = null;
  let gameRunning = false;

  function spawnStar() {
    if (!gameRunning || score >= 19) return;

    const star = document.createElement("button");
    star.type = "button";
    star.className = "falling-star";
    star.textContent = "✦";
    star.setAttribute("aria-label", "Поймать звезду");
    star.style.left = `${4 + Math.random() * 88}%`;
    star.style.animationDuration = `${3.2 + Math.random() * 2}s`;

    gameField.append(star);

    let removed = false;

    const remove = () => {
      if (!removed) {
        removed = true;
        star.remove();
      }
    };

    star.addEventListener("click", () => {
      if (removed) return;

      remove();
      score++;

      scoreElement.textContent = String(score);
      $("#gameStatus").textContent =
        score === 19 ? "Созвездие готово!" : "Ещё немного, у тебя получается!";

      if (score === 19) finishGame();
    });

    star.addEventListener("animationend", remove);
  }

  function finishGame() {
    gameRunning = false;
    clearInterval(gameTimer);

    $("#constellationMessage").hidden = false;
    $("#gameStatus").textContent = "Все 19 звёзд теперь твои";

    $$(".falling-star", gameField).forEach(star => star.remove());

    fireworksBurst(innerWidth / 2, innerHeight * .36, 115);
    setTimeout(() => fireworksBurst(innerWidth * .25, innerHeight * .27, 65), 300);
    setTimeout(() => fireworksBurst(innerWidth * .75, innerHeight * .27, 65), 650);
  }

  $("#startGame").addEventListener("click", () => {
    clearInterval(gameTimer);
    $$(".falling-star", gameField).forEach(star => star.remove());

    score = 0;
    scoreElement.textContent = "0";
    gameRunning = true;

    $("#constellationMessage").hidden = true;
    $("#gameStart").hidden = true;
    $("#gameStatus").textContent = "Лови звёзды!";

    for (let i = 0; i < 4; i++) {
      setTimeout(spawnStar, i * 340);
    }

    gameTimer = setInterval(spawnStar, 900);
  });

  // Салюты на первом экране, по клику и в финале.
  const canvas = $("#fireworks");
  const ctx = canvas.getContext("2d");

  let particles = [];

  function resizeFireworks() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    canvas.width = Math.round(innerWidth * dpr);
    canvas.height = Math.round(innerHeight * dpr);
    canvas.style.width = `${innerWidth}px`;
    canvas.style.height = `${innerHeight}px`;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  resizeFireworks();
  window.addEventListener("resize", resizeFireworks);

  function fireworksBurst(x, y, count = 65) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 1.5 + Math.random() * 5.2;

      particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 1,
        decay: .012 + Math.random() * .012,
        color: palette[i % palette.length],
        gravity: .045 + Math.random() * .04,
        size: 1.3 + Math.random() * 2.2
      });
    }
  }

  function fireworksFrame() {
    ctx.clearRect(0, 0, innerWidth, innerHeight);

    particles.forEach(p => {
      p.x += p.vx;
      p.y += p.vy;
      p.vy += p.gravity;
      p.vx *= .988;
      p.life -= p.decay;

      ctx.globalAlpha = Math.max(0, p.life);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    });

    ctx.globalAlpha = 1;
    particles = particles.filter(p => p.life > 0 && p.y < innerHeight + 25);

    requestAnimationFrame(fireworksFrame);
  }

  fireworksFrame();

  const hero = $("#home");

  hero.addEventListener("pointerdown", event => {
    fireworksBurst(event.clientX, event.clientY, 70);
  });

  let heroFireworksDone = false;

  const heroObserver = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (entry.isIntersecting && !heroFireworksDone) {
        heroFireworksDone = true;

        [0, 1, 2].forEach(i => {
          setTimeout(() => {
            fireworksBurst(
              innerWidth * (.2 + i * .3),
              innerHeight * .25,
              55
            );
          }, i * 240);
        });
      }
    });
  }, { threshold: .45 });

  heroObserver.observe(hero);

  const finaleObserver = new IntersectionObserver(entries => {
    if (entries.some(entry => entry.isIntersecting)) {
      [0, 1, 2].forEach(i => {
        setTimeout(() => {
          fireworksBurst(
            innerWidth * (.2 + i * .3),
            innerHeight * .26,
            65
          );
        }, i * 260);
      });

      finaleObserver.disconnect();
    }
  }, { threshold: .45 });

  finaleObserver.observe($("#finale"));

  document.title = `${S.name || "Танзила"} · ${S.age || 19}`;
})();