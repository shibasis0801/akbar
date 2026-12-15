// On a phone or tablet this page becomes a shell. It holds the game in a
// frame and keeps that frame in landscape, turning it a quarter when the
// device is held upright. Adapted from Konark's handheld stage.
;(function () {
  var d = document,
    root = d.documentElement,
    n = navigator,
    framed = false
  try {
    framed = self !== top && !!parent.sikriShell
  } catch (e) {}
  // A phone or tablet, by any of the ways a browser has of saying so. Its
  // pointer alone does not settle it: with a pen or a trackpad a browser may
  // call the pointer fine. A desk with a touch screen says none of these.
  // The game in the shell's frame is in the hands because the shell is.
  var handheld =
    framed ||
    matchMedia('(pointer:coarse)').matches ||
    !!(n.userAgentData && n.userAgentData.mobile) ||
    (n.maxTouchPoints > 0 &&
      (/Android|iPhone|iPad|iPod/.test(n.userAgent) ||
        (n.maxTouchPoints > 1 && /^Mac/.test(n.platform))))
  if (handheld) root.classList.add('handheld')
  if (self !== top) {
    try {
      parent.sikriShell && parent.sikriShell.fit()
    } catch (e) {}
    return
  }
  if (!handheld) return
  root.classList.add('shell')
  var frame = null,
    edge = null,
    quarter = 90,
    turn = false
  // Where the frame may go. Two screens with a gap between them: the larger one.
  function room() {
    var v = window.visualViewport,
      w = Math.round(v ? v.width : innerWidth),
      h = Math.round(v ? v.height : innerHeight),
      box = { x: 0, y: 0, w: w, h: h }
    var parts = (window.viewport && window.viewport.segments) || (v && v.segments) || null
    if (parts && parts.length === 2) {
      var a = parts[0],
        b = parts[1],
        gap = Math.max(b.left - a.right, b.top - a.bottom)
      if (gap > 1) {
        var s = a.width * a.height >= b.width * b.height ? a : b
        box = {
          x: Math.round(s.left),
          y: Math.round(s.top),
          w: Math.round(s.width),
          h: Math.round(s.height),
        }
      }
    }
    return box
  }
  function fit() {
    if (!frame) return
    var b = room(),
      s = frame.style,
      before = frame.dataset.angle
    // Trust the available space even while screen.orientation is stale, in
    // split view, and when the system has locked the device in portrait.
    turn = b.h > b.w
    s.width = (turn ? b.h : b.w) + 'px'
    s.height = (turn ? b.w : b.h) + 'px'
    s.transform =
      'translate(' +
      b.x +
      'px,' +
      b.y +
      'px)' +
      (!turn
        ? ''
        : quarter === 90
          ? ' translateX(' + b.w + 'px) rotate(90deg)'
          : ' translateY(' + b.h + 'px) rotate(-90deg)')
    root.classList.toggle('turned', turn)
    // The notch and the home bar stay where they are on the device, so the
    // room kept clear for them turns with the picture.
    var c = getComputedStyle(edge),
      e = [c.paddingTop, c.paddingRight, c.paddingBottom, c.paddingLeft].map(function (n) {
        return parseFloat(n) || 0
      })
    var m = !turn ? e : quarter === 90 ? [e[1], e[2], e[3], e[0]] : [e[3], e[0], e[1], e[2]]
    try {
      var inner = frame.contentDocument.documentElement
      ;['top', 'right', 'bottom', 'left'].forEach(function (side, i) {
        inner.style.setProperty('--safe-' + side, m[i] + 'px')
      })
      inner.classList.toggle('turned', turn)
      // Swapping the viewport sides can leave the frame dimensions unchanged.
      // Release touches from the old coordinate system in that case too.
      frame.dataset.angle = String(turn ? quarter : 0)
      if (before !== frame.dataset.angle)
        inner.dispatchEvent(new frame.contentWindow.Event('stagechange'))
    } catch (x) {}
  }
  window.sikriShell = {
    fit: fit,
    // How far the frame is turned clockwise, and which way it turns when it does.
    angle: function () {
      return turn ? quarter : 0
    },
    facing: function () {
      return quarter
    },
    face: function (q) {
      if ((q === 90 || q === 270) && q !== quarter) {
        quarter = q
        fit()
      }
    },
    flip: function () {
      quarter = quarter === 90 ? 270 : 90
      fit()
    },
    // Fullscreen, and where the system can hold the screen on its side, that too.
    immerse: function () {
      async function lock() {
        try {
          await screen.orientation?.lock?.('landscape')
        } catch {}
        fit()
      }
      return (async () => {
        let full = !!d.fullscreenElement
        if (!full && root.requestFullscreen) {
          try {
            await root.requestFullscreen({ navigationUI: 'hide' })
            full = true
          } catch {}
        }
        await lock()
        return full
      })()
    },
    start: function () {
      edge = d.createElement('i')
      edge.id = 'stageEdge'
      frame = d.createElement('iframe')
      frame.id = 'stage'
      frame.title = d.title
      frame.allow =
        'fullscreen; accelerometer; gyroscope; magnetometer; gamepad; screen-wake-lock; autoplay'
      frame.src = location.pathname + location.search + location.hash
      frame.addEventListener('load', function () {
        fit()
        try {
          frame.contentWindow.focus()
        } catch (x) {}
      })
      d.body.replaceChildren(edge, frame)
      fit()
    },
  }
  d.addEventListener('fullscreenchange', fit)
  addEventListener('pageshow', fit)
  addEventListener('resize', fit)
  addEventListener('orientationchange', fit)
  if (window.visualViewport) visualViewport.addEventListener('resize', fit)
  if (screen.orientation && screen.orientation.addEventListener)
    screen.orientation.addEventListener('change', fit)
  if (navigator.devicePosture && navigator.devicePosture.addEventListener)
    navigator.devicePosture.addEventListener('change', fit)
  // An address typed or followed on this page goes to the game.
  addEventListener('hashchange', function () {
    try {
      if (frame && frame.contentWindow.location.hash !== location.hash)
        frame.contentWindow.location.replace(location.pathname + location.search + location.hash)
    } catch (x) {}
  })
  d.addEventListener('gesturestart', function (e) {
    e.preventDefault()
  })
})()
// The available actions depend on the save. Reveal them only once the game
// has read it and installed its input handlers, even on a slow connection.
if (window.sikriShell) window.sikriShell.start()
else {
  try {
    await import('./app.js')
  } catch (error) {
    console.error(error)
    const retry = document.getElementById('begin')
    retry.textContent = 'Reconnect and retry'
    retry.onclick = () => location.reload()
    document.querySelector('.start').replaceChildren(retry)
    for (const id of ['views', 'titleActions']) document.getElementById(id).hidden = true
    document.querySelector('.foot').hidden = true
  }
}
document.documentElement.classList.remove('booting')
