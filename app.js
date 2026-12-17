/**
 * THE BOUNDARY TREE — Scroll-Driven Interactive Mechanics
 */
(function () {
  'use strict';

  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const body = document.body;

  const scenes = Array.from(document.querySelectorAll('[data-scene-index]'));
  const bgLayers = Array.from(document.querySelectorAll('.bg-layer'));
  const railDots = Array.from(document.querySelectorAll('.rail-dot'));
  const railFill = document.getElementById('rail-fill');

  // Audio Controls
  const heroSoundBtn = document.getElementById('hero-sound-toggle');
  const heroSoundLabel = document.getElementById('hero-sound-label');
  const floatingSoundBtn = document.getElementById('floating-sound-toggle');
  const floatingSoundLabel = document.getElementById('floating-sound-label');

  // Scene 1: Chat Elements
  const scene1 = document.getElementById('scene-1');
  const chatMessages = Array.from(document.querySelectorAll('#chat-messages .msg'));
  const chatTyping = document.getElementById('chat-typing');
  const dhanyaStatus = document.getElementById('dhanya-status');
  const kavyaCall = document.getElementById('kavya-call');
  const kavyaCallSub = document.getElementById('kavya-call-sub');
  const missedCallChip = document.getElementById('missed-call-chip');
  const chatMiniFill = document.getElementById('chat-mini-fill');
  const chatCueText = document.getElementById('chat-cue-text');

  // Scene 2: Flashlight Elements
  const flashlightStage = document.getElementById('flashlight-stage');
  const treeClues = Array.from(document.querySelectorAll('.tree-clue'));
  const clueCounter = document.getElementById('clue-counter');

  // Scene 3: Behind You Twist Elements
  const scene3 = document.getElementById('scene-3');
  const behindStage = document.getElementById('behind-stage');
  const trunkFrame = document.getElementById('trunk-frame');
  const trunkCaption = document.getElementById('trunk-caption');
  const glitchOverlay = document.getElementById('glitch-overlay');
  const retriggerGlitchBtn = document.getElementById('retrigger-glitch-btn');

  // Scene 4: Headlights POV + Tension Choice Elements
  const windshieldStage = document.getElementById('windshield-stage');
  const povButtons = Array.from(document.querySelectorAll('[data-pov-btn]'));
  const povStatusLabel = document.getElementById('pov-status-label');
  const povCaption = document.getElementById('pov-caption');
  const tensionButtons = Array.from(document.querySelectorAll('.tension-btn'));
  const tensionOutcome = document.getElementById('tension-outcome');
  const outcomeBadge = document.getElementById('outcome-badge');
  const outcomeText = document.getElementById('outcome-text');
  const outcomeConvergence = document.getElementById('outcome-convergence');

  // Scene 5: CCTV Elements
  const cctvClock = document.getElementById('cctv-live-clock');

  // Scene 6: Replay Button
  const replayBtn = document.getElementById('replay-btn');

  // =========================================================================
  // STATE
  // =========================================================================
  let activeScene = 0;
  let maxRevealedMsg = -1;
  let kavyaCallState = 'hidden'; // hidden | ringing | fading | ignored
  let kavyaFadeTimeout = null;
  let discoveredClues = new Set();
  let behindTwistTriggered = false;
  let isReplaying = false;
  let cctvElapsedSeconds = 0;
  let scrollTicking = false;

  // =========================================================================
  // SOUND TOGGLE SYNC
  // =========================================================================
  function handleSoundToggle() {
    if (!window.BoundaryAudio) return;
    const isOn = window.BoundaryAudio.toggle();
    body.dataset.sound = isOn ? 'on' : 'off';

    if (heroSoundBtn) heroSoundBtn.setAttribute('aria-pressed', String(isOn));
    if (floatingSoundBtn) floatingSoundBtn.setAttribute('aria-pressed', String(isOn));

    if (heroSoundLabel) {
      heroSoundLabel.textContent = isOn ? 'Sound: On' : 'Sound: Off';
    }
    if (floatingSoundLabel) {
      floatingSoundLabel.textContent = isOn ? 'SOUND ON' : 'SOUND OFF';
    }
    if (isOn) {
      window.BoundaryAudio.setScene(activeScene);
    }
  }

  if (heroSoundBtn) heroSoundBtn.addEventListener('click', handleSoundToggle);
  if (floatingSoundBtn) floatingSoundBtn.addEventListener('click', handleSoundToggle);

  // =========================================================================
  // SCENE SWITCHING & INTERSECTION OBSERVER
  // =========================================================================
  function setActiveScene(index) {
    if (activeScene === index) return;
    activeScene = index;
    body.dataset.scene = String(index);

    bgLayers.forEach((layer) => {
      layer.classList.toggle('is-active', Number(layer.dataset.bg) === index);
    });

    railDots.forEach((dot) => {
      dot.classList.toggle('is-active', Number(dot.dataset.target) === index);
    });

    if (window.BoundaryAudio) {
      window.BoundaryAudio.setScene(index);
    }
  }

  const sceneObserver = new IntersectionObserver(
    (entries) => {
      let bestEntry = null;
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          if (!bestEntry || entry.intersectionRatio > bestEntry.intersectionRatio) {
            bestEntry = entry;
          }
        }
      });
      if (bestEntry) {
        const idx = Number(bestEntry.target.dataset.sceneIndex);
        setActiveScene(idx);
      }
    },
    {
      threshold: [0.18, 0.4, 0.65],
      rootMargin: '-12% 0px -12% 0px'
    }
  );

  scenes.forEach((sec) => sceneObserver.observe(sec));

  // Also detect closest scene cleanly during fast scroll
  function updateSceneByViewportCenter() {
    const midY = window.innerHeight * 0.48;
    let closestIdx = 0;
    let minDistance = Infinity;

    scenes.forEach((sec) => {
      const rect = sec.getBoundingClientRect();
      if (rect.top <= midY && rect.bottom >= midY) {
        closestIdx = Number(sec.dataset.sceneIndex);
        minDistance = 0;
      } else {
        const dist = Math.min(Math.abs(rect.top - midY), Math.abs(rect.bottom - midY));
        if (dist < minDistance) {
          minDistance = dist;
          closestIdx = Number(sec.dataset.sceneIndex);
        }
      }
    });

    setActiveScene(closestIdx);
  }

  // =========================================================================
  // SCENE 1: SCROLL-DRIVEN SMARTPHONE CHAT & KAVYA CALL ALERT
  // =========================================================================
  function updateChatProgress() {
    if (!scene1 || isReplaying) return;
    const rect = scene1.getBoundingClientRect();
    const maxTravel = Math.max(1, scene1.offsetHeight - window.innerHeight);

    // Start gently before sticky lock so first message appears as user lands
    const entryLead = Math.max(0, (window.innerHeight * 0.45 - rect.top) / (window.innerHeight * 0.45));
    const stickyProgress = Math.min(1, Math.max(0, -rect.top / maxTravel));
    const effectiveProgress = rect.top > 0 ? Math.min(0.06, entryLead * 0.06) : Math.max(0.03, stickyProgress);

    if (chatMiniFill) {
      chatMiniFill.style.width = `${Math.round(stickyProgress * 100)}%`;
    }

    const thresholds = [0.02, 0.14, 0.27, 0.41, 0.55, 0.69];
    let targetStep = -1;
    thresholds.forEach((th, idx) => {
      if (effectiveProgress >= th) targetStep = idx;
    });

    if (targetStep > maxRevealedMsg) {
      for (let i = maxRevealedMsg + 1; i <= targetStep; i++) {
        const msgEl = chatMessages[i];
        if (msgEl) {
          msgEl.classList.add('is-revealed');
          if (window.BoundaryAudio) {
            window.BoundaryAudio.playChatTick(msgEl.classList.contains('msg-in'));
          }
        }
      }
      maxRevealedMsg = targetStep;
    }

    // Typing indicator when between incoming beats
    const isTypingZone =
      (stickyProgress > 0.08 && stickyProgress < 0.14) ||
      (stickyProgress > 0.34 && stickyProgress < 0.41) ||
      (stickyProgress > 0.61 && stickyProgress < 0.69);

    if (chatTyping) {
      chatTyping.classList.toggle('is-active', isTypingZone);
    }
    if (dhanyaStatus) {
      dhanyaStatus.textContent = isTypingZone ? 'typing...' : stickyProgress > 0.14 ? 'online' : 'last seen 22:57';
    }

    // Incoming call from Kavya around progress 0.62 -> fades out ignored by 0.88 or timeout
    if (stickyProgress >= 0.62 && kavyaCallState === 'hidden') {
      kavyaCallState = 'ringing';
      if (kavyaCall) kavyaCall.dataset.state = 'ringing';
      if (kavyaCallSub) kavyaCallSub.textContent = 'Mobile · Calling again...';
      if (window.BoundaryAudio) window.BoundaryAudio.playPhoneBuzz();

      if (kavyaFadeTimeout) clearTimeout(kavyaFadeTimeout);
      kavyaFadeTimeout = setTimeout(() => {
        if (kavyaCallState === 'ringing') {
          dismissKavyaCallIgnored();
        }
      }, 3600);
    }

    if (stickyProgress >= 0.88 && kavyaCallState === 'ringing') {
      dismissKavyaCallIgnored();
    }

    if (chatCueText) {
      chatCueText.textContent =
        stickyProgress >= 0.86 ? 'THREAD COMPLETE · KEEP SCROLLING' : 'KEEP SCROLLING TO READ THREAD';
    }
  }

  function dismissKavyaCallIgnored() {
    kavyaCallState = 'ignored';
    if (kavyaCall) kavyaCall.dataset.state = 'fading';
    if (missedCallChip) missedCallChip.classList.add('is-visible');
  }

  // =========================================================================
  // SCENE 2: INTERACTIVE FLASHLIGHT SPOTLIGHT & CLUES
  // =========================================================================
  function updateFlashlightPosition(clientX, clientY) {
    if (!flashlightStage) return;
    const rect = flashlightStage.getBoundingClientRect();
    const relX = Math.max(0, Math.min(rect.width, clientX - rect.left));
    const relY = Math.max(0, Math.min(rect.height, clientY - rect.top));

    const pctX = (relX / rect.width) * 100;
    const pctY = (relY / rect.height) * 100;

    flashlightStage.style.setProperty('--fx', `${pctX.toFixed(2)}%`);
    flashlightStage.style.setProperty('--fy', `${pctY.toFixed(2)}%`);

    checkClueProximity(relX, relY, rect);
  }

  function checkClueProximity(pointerX, pointerY, stageRect) {
    const beamRadius = Math.min(155, stageRect.width * 0.24);

    treeClues.forEach((clueBtn) => {
      const idx = clueBtn.dataset.clue;
      const clueRect = clueBtn.getBoundingClientRect();
      const clueCenterX = clueRect.left - stageRect.left + clueRect.width / 2;
      const clueCenterY = clueRect.top - stageRect.top + clueRect.height / 2;

      const dist = Math.hypot(pointerX - clueCenterX, pointerY - clueCenterY);
      if (dist <= beamRadius) {
        revealClue(idx, clueBtn);
      }
    });
  }

  function revealClue(idx, clueBtn) {
    if (!discoveredClues.has(idx)) {
      discoveredClues.add(idx);
      clueBtn.classList.add('is-discovered');
      if (clueCounter) {
        clueCounter.textContent = `CLUES ILLUMINATED: ${discoveredClues.size} / ${treeClues.length}`;
      }
      if (window.BoundaryAudio) {
        window.BoundaryAudio.playClueReveal();
      }
    }
  }

  if (flashlightStage) {
    flashlightStage.addEventListener('pointermove', (e) => {
      updateFlashlightPosition(e.clientX, e.clientY);
    });

    flashlightStage.addEventListener('pointerdown', (e) => {
      updateFlashlightPosition(e.clientX, e.clientY);
    });
  }

  treeClues.forEach((clueBtn) => {
    clueBtn.addEventListener('focus', () => {
      if (!flashlightStage) return;
      const stageRect = flashlightStage.getBoundingClientRect();
      const clueRect = clueBtn.getBoundingClientRect();
      updateFlashlightPosition(clueRect.left + clueRect.width / 2, clueRect.top + clueRect.height / 2);
      revealClue(clueBtn.dataset.clue, clueBtn);
      if (stageRect.width === 0) return;
    });

    clueBtn.addEventListener('click', () => {
      revealClue(clueBtn.dataset.clue, clueBtn);
    });
  });

  // =========================================================================
  // SCENE 3: SUDDEN FLICKER / GLITCH TWIST (FIGURE VANISHES)
  // =========================================================================
  function triggerBehindTwist(forceReplay = false) {
    if (!behindStage) return;
    if (behindTwistTriggered && !forceReplay) return;

    behindTwistTriggered = true;

    if (forceReplay) {
      behindStage.dataset.twist = 'before';
      if (trunkCaption) trunkCaption.textContent = 'SILHOUETTE DETECTED BY TRUNK';
      void behindStage.offsetWidth; // Force reflow for replay
    }

    if (glitchOverlay && !prefersReducedMotion) {
      glitchOverlay.classList.remove('is-flashing');
      void glitchOverlay.offsetWidth;
      glitchOverlay.classList.add('is-flashing');
    }

    if (trunkFrame && !prefersReducedMotion) {
      trunkFrame.classList.remove('is-glitching');
      void trunkFrame.offsetWidth;
      trunkFrame.classList.add('is-glitching');
    }

    if (window.BoundaryAudio) {
      window.BoundaryAudio.playGlitchBurst();
    }

    setTimeout(() => {
      behindStage.dataset.twist = 'after';
      if (trunkCaption) {
        trunkCaption.textContent = 'BARK EMPTY // NO FIGURE PRESENT';
      }
    }, prefersReducedMotion ? 0 : 190);
  }

  function updateBehindTwistOnScroll() {
    if (!scene3 || !behindStage || isReplaying) return;
    const rect = scene3.getBoundingClientRect();

    // Re-arm when user scrolls cleanly back up above Scene 3
    if (rect.top > window.innerHeight * 0.65 && behindTwistTriggered) {
      behindTwistTriggered = false;
      behindStage.dataset.twist = 'before';
      if (trunkCaption) trunkCaption.textContent = 'SILHOUETTE DETECTED BY TRUNK';
      return;
    }

    // Trigger twist when scrolled into the beat
    if (rect.top <= window.innerHeight * 0.16 && rect.bottom > window.innerHeight * 0.35 && !behindTwistTriggered) {
      triggerBehindTwist(false);
    }
  }

  if (retriggerGlitchBtn) {
    retriggerGlitchBtn.addEventListener('click', () => triggerBehindTwist(true));
  }

  // =========================================================================
  // SCENE 4: POV TOGGLE & 2-BUTTON TENSION MOMENT
  // =========================================================================
  const povDetails = {
    rishi: {
      status: "VIEWING THROUGH: RISHI'S EYES",
      caption:
        '<strong>Rishi’s Eyes:</strong> She stands motionless fifty meters ahead in blinding white glare, bare feet on wet tar—casting a shadow that reaches all the way to the bumper.'
    },
    dhanya: {
      status: "VIEWING THROUGH: DHANYA'S EYES",
      caption:
        '<strong>Dhanya’s Eyes:</strong> Empty wet asphalt. Rain drifting through empty high beams. <em>“Rishi, please… there is nobody on the road. Why did you hit the brakes?”</em>'
    }
  };

  povButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const pov = btn.dataset.povBtn;
      if (!pov || !windshieldStage) return;

      windshieldStage.dataset.pov = pov;
      povButtons.forEach((b) => {
        const active = b.dataset.povBtn === pov;
        b.classList.toggle('is-active', active);
        b.setAttribute('aria-pressed', String(active));
      });

      if (povStatusLabel) povStatusLabel.textContent = povDetails[pov].status;
      if (povCaption) povCaption.innerHTML = povDetails[pov].caption;

      if (window.BoundaryAudio) window.BoundaryAudio.playClick(pov === 'rishi' ? 760 : 940);
    });
  });

  const tensionChoices = {
    lock: {
      badge: 'REACTION // LOCKED DOORS',
      text:
        'Central locking snaps shut with a metallic clack. Seconds later, the rear passenger latch clicks back open on its own—and the cabin floods with freezing crushed jasmine. Blind panic forces him out the driver’s door anyway.',
      convergence:
        'He ran straight off the asphalt—not toward town, but back through the rubber trees toward the boundary stone.'
    },
    run: {
      badge: 'REACTION // BOLTED INTO WOODS',
      text:
        'He tears the door handle open before Dhanya can hold his sleeve. Wet gravel gives way under frantic footsteps as the high beams fade behind dark trunks and disorientation takes over.',
      convergence:
        'Every panicked turn in the dark carried him in a wide circle—straight back under the roots of the boundary tree.'
    }
  };

  tensionButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const choice = btn.dataset.choice;
      const data = tensionChoices[choice];
      if (!data) return;

      tensionButtons.forEach((b) => b.classList.toggle('is-chosen', b.dataset.choice === choice));

      if (outcomeBadge) outcomeBadge.textContent = data.badge;
      if (outcomeText) outcomeText.textContent = data.text;
      if (outcomeConvergence) outcomeConvergence.textContent = data.convergence;
      if (tensionOutcome) tensionOutcome.hidden = false;

      if (window.BoundaryAudio) window.BoundaryAudio.playChoiceReaction(choice);
    });
  });

  // =========================================================================
  // SCENE 5: LIVE TICKING CCTV TIMESTAMP (12:15 AM)
  // =========================================================================
  function formatCctvClock(totalSeconds) {
    const baseMinutes = 15 + Math.floor(totalSeconds / 60);
    const secs = totalSeconds % 60;
    const hh = baseMinutes >= 60 ? '01' : '12';
    const mm = String(baseMinutes % 60).padStart(2, '0');
    const ss = String(secs).padStart(2, '0');
    return `2017-10-14 \u00A0 ${hh}:${mm}:${ss} AM`;
  }

  function startCctvClock() {
    if (cctvClock) {
      cctvClock.textContent = formatCctvClock(cctvElapsedSeconds);
    }
    setInterval(() => {
      cctvElapsedSeconds += 1;
      if (cctvClock) {
        cctvClock.textContent = formatCctvClock(cctvElapsedSeconds);
      }
    }, 1000);
  }

  startCctvClock();

  // =========================================================================
  // ATMOSPHERE PARTICLE CANVAS (Scene 2 dust, Scene 5 jasmine petals, Scene 6 embers)
  // =========================================================================
  const canvas = document.getElementById('atmosphere-canvas');
  const ctx = canvas ? canvas.getContext('2d') : null;
  let particles = [];

  function resizeCanvas() {
    if (!canvas) return;
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
  }

  function createParticles(count) {
    particles = [];
    for (let i = 0; i < count; i++) {
      particles.push({
        x: Math.random() * window.innerWidth,
        y: Math.random() * window.innerHeight,
        size: 1.5 + Math.random() * 3.2,
        speedX: (Math.random() - 0.5) * 0.45,
        speedY: 0.25 + Math.random() * 0.65,
        angle: Math.random() * Math.PI * 2,
        spin: (Math.random() - 0.5) * 0.025,
        alpha: 0.2 + Math.random() * 0.5
      });
    }
  }

  function renderParticles() {
    if (!ctx || !canvas) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Only render particles in relevant atmospheric chapters
    if (activeScene === 2 || activeScene === 5 || activeScene === 6) {
      particles.forEach((p) => {
        if (!prefersReducedMotion) {
          if (activeScene === 6) {
            // Rising dark amber embers
            p.y -= p.speedY * 1.15;
            p.x += Math.sin(p.angle) * 0.4;
            p.angle += 0.02;
            if (p.y < -12) {
              p.y = canvas.height + 12;
              p.x = Math.random() * canvas.width;
            }
          } else if (activeScene === 5) {
            // Floating jasmine petals drifting gently in green CCTV feed
            p.y += p.speedY * 0.72;
            p.x += Math.sin(p.angle) * 0.55 + 0.18;
            p.angle += p.spin;
            if (p.y > canvas.height + 14) {
              p.y = -14;
              p.x = Math.random() * canvas.width;
            }
            if (p.x > canvas.width + 14) p.x = -14;
          } else {
            // Scene 2 moonlit mist specks
            p.y += p.speedY * 0.22;
            p.x += Math.cos(p.angle) * 0.25;
            p.angle += 0.01;
            if (p.y > canvas.height + 10) p.y = -10;
          }
        }

        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.angle);

        if (activeScene === 5) {
          // Delicate pale green-tinted jasmine petal shape
          ctx.fillStyle = `rgba(175, 255, 200, ${p.alpha * 0.55})`;
          ctx.beginPath();
          ctx.ellipse(0, 0, p.size * 1.9, p.size * 0.75, 0, 0, Math.PI * 2);
          ctx.fill();
        } else if (activeScene === 6) {
          // Warm dark amber & ritual ember spark
          ctx.fillStyle = `rgba(245, 142, 38, ${p.alpha * 0.72})`;
          ctx.shadowColor = 'rgba(255, 95, 20, 0.7)';
          ctx.shadowBlur = 8;
          ctx.beginPath();
          ctx.arc(0, 0, p.size * 0.72, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillStyle = `rgba(165, 205, 255, ${p.alpha * 0.26})`;
          ctx.beginPath();
          ctx.arc(0, 0, p.size * 0.55, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      });
    }

    requestAnimationFrame(renderParticles);
  }

  if (canvas && ctx) {
    resizeCanvas();
    createParticles(36);
    window.addEventListener('resize', () => {
      resizeCanvas();
    });
    requestAnimationFrame(renderParticles);
  }

  // =========================================================================
  // GLOBAL SCROLL LOOP (PROGRESS RAIL, FLOATING AUDIO, STICKY CHAPTERS)
  // =========================================================================
  function handleScrollFrame() {
    scrollTicking = false;

    const scrollTop = window.scrollY;
    const maxDocScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    const totalProgress = Math.min(1, Math.max(0, scrollTop / maxDocScroll));

    if (railFill) {
      railFill.style.height = `${(totalProgress * 100).toFixed(2)}%`;
    }

    if (floatingSoundBtn) {
      floatingSoundBtn.classList.toggle('is-visible', scrollTop > window.innerHeight * 0.45);
    }

    if (isReplaying && scrollTop <= 12) {
      isReplaying = false;
    }

    updateSceneByViewportCenter();
    updateChatProgress();
    updateBehindTwistOnScroll();
  }

  window.addEventListener(
    'scroll',
    () => {
      if (!scrollTicking) {
        scrollTicking = true;
        requestAnimationFrame(handleScrollFrame);
      }
    },
    { passive: true }
  );

  // Initial sync
  handleScrollFrame();

  // =========================================================================
  // CHAPTER 06: REPLAY EXPERIENCE RESET
  // =========================================================================
  if (replayBtn) {
    replayBtn.addEventListener('click', () => {
      if (window.BoundaryAudio) window.BoundaryAudio.playClick(640);

      // Reset Scene 1 chat
      maxRevealedMsg = -1;
      chatMessages.forEach((m) => m.classList.remove('is-revealed'));
      if (chatTyping) chatTyping.classList.remove('is-active');
      if (dhanyaStatus) dhanyaStatus.textContent = 'last seen 22:57';
      kavyaCallState = 'hidden';
      if (kavyaFadeTimeout) clearTimeout(kavyaFadeTimeout);
      if (kavyaCall) kavyaCall.dataset.state = 'hidden';
      if (missedCallChip) missedCallChip.classList.remove('is-visible');

      // Reset Scene 2 clues
      discoveredClues.clear();
      treeClues.forEach((c) => c.classList.remove('is-discovered'));
      if (clueCounter) clueCounter.textContent = `CLUES ILLUMINATED: 0 / ${treeClues.length}`;
      if (flashlightStage) {
        flashlightStage.style.setProperty('--fx', '14%');
        flashlightStage.style.setProperty('--fy', '22%');
      }

      // Reset Scene 3 behind twist
      behindTwistTriggered = false;
      if (behindStage) behindStage.dataset.twist = 'before';
      if (trunkCaption) trunkCaption.textContent = 'SILHOUETTE DETECTED BY TRUNK';

      // Reset Scene 4 POV & tension outcome
      if (windshieldStage) windshieldStage.dataset.pov = 'rishi';
      povButtons.forEach((b) => {
        const isRishi = b.dataset.povBtn === 'rishi';
        b.classList.toggle('is-active', isRishi);
        b.setAttribute('aria-pressed', String(isRishi));
      });
      if (povStatusLabel) povStatusLabel.textContent = povDetails.rishi.status;
      if (povCaption) povCaption.innerHTML = povDetails.rishi.caption;
      tensionButtons.forEach((b) => b.classList.remove('is-chosen'));
      if (tensionOutcome) tensionOutcome.hidden = true;

      // Reset Scene 5 clock
      cctvElapsedSeconds = 0;
      if (cctvClock) cctvClock.textContent = formatCctvClock(0);

      // Guard scroll listeners during smooth return to top
      isReplaying = true;
      setTimeout(() => {
        isReplaying = false;
      }, 1900);

      // Scroll smoothly back to top title screen
      window.scrollTo({
        top: 0,
        behavior: prefersReducedMotion ? 'auto' : 'smooth'
      });
    });
  }
})();
