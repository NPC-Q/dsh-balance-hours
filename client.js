/**
 * Sidebar balance card: the DeepSeek account balance, always visible in the sidebar foot,
 * with a 24-hour bar of today's peak (dark) and idle (light) pricing periods and a marker
 * for the current Beijing minute.
 *
 * Balance source: `ctx.remote.account.getBalance(...)` — the same account Remote the Settings
 * account page reads. Schedule: Beijing time, Mon–Fri 09:00–12:00 and 14:00–18:00 peak unless
 * the date is a Chinese statutory holiday.
 */
window.__ModuleLoader__.load({
  id: 'dsh-balance-hours',
  factory(require) {
    const React = require('react')
    const h = React.createElement

    const NS = 'balance-hours'
    const BALANCE_REFRESH_MS = 60_000
    const CLIENT_VERSION = String(
      (globalThis.dshDesktop && globalThis.dshDesktop.version) || '0.2.1-rc.2',
    )

    const DICTS = {
      en: {
        'chip.label': '',
        'chip.unknown': 'Balance —',
        'tip.refresh': 'Click to refresh',
        'tip.refreshing': 'Refreshing…',
        'tip.signedOut': 'Not signed in',
        'tip.failed': 'Balance unavailable',
        'tip.nowTitle': 'Now',
        'cfg.open': 'Customize',
        'cfg.title': 'Customize',
        'cfg.idle': 'Idle bar',
        'cfg.peak': 'Peak bar',
        'cfg.nowIdle': 'Marker · idle',
        'cfg.nowPeak': 'Marker · peak',
        'cfg.default': 'Default',
        'cfg.text': 'Text',
        'cfg.font': 'Font',
        'cfg.size': 'Size',
        'cfg.theme': 'Theme',
        'cfg.reset': 'Reset to default',
        'cfg.font.inherit': 'Follow theme',
        'cfg.font.sans': 'Sans',
        'cfg.font.mono': 'Mono',
        'cfg.font.serif': 'Serif',
        'tl.peakDay': 'Peak 09:00–12:00 and 14:00–18:00 (Beijing)',
        'tl.weekend': 'Weekend — idle all day',
        'tl.holiday': 'Statutory holiday — idle all day',
        'tl.peak': 'peak',
        'tl.idle': 'idle',
        'tl.peakName': 'Peak',
        'tl.idleName': 'Idle',
      },
      zh: {
        'chip.label': '余额：',
        'chip.unknown': '余额：—',
        'tip.refresh': '点击刷新余额',
        'tip.refreshing': '正在刷新…',
        'tip.signedOut': '未登录 DeepSeek 账户',
        'tip.failed': '无法读取余额',
        'tip.nowTitle': '现在',
        'cfg.open': '自定义',
        'cfg.title': '自定义',
        'cfg.idle': '空闲段',
        'cfg.peak': '高峰段',
        'cfg.nowIdle': '圆环·空闲',
        'cfg.nowPeak': '圆环·高峰',
        'cfg.default': '默认',
        'cfg.text': '文字',
        'cfg.font': '字体',
        'cfg.size': '字号',
        'cfg.theme': '主题',
        'cfg.reset': '恢复默认',
        'cfg.font.inherit': '跟随主题',
        'cfg.font.sans': '无衬线',
        'cfg.font.mono': '等宽',
        'cfg.font.serif': '衬线',
        'tl.peakDay': '高峰 09:00–12:00、14:00–18:00（北京时间）',
        'tl.weekend': '周末，全天空闲',
        'tl.holiday': '法定节假日，全天空闲',
        'tl.peak': '高峰时段',
        'tl.idle': '空闲时段',
        'tl.peakName': '高峰',
        'tl.idleName': '空闲',
      },
    }

    /** Truncate to two decimals with grouped digits, exactly like the Settings account page. */
    function twoDecimals(raw) {      const text = String(raw).replace(/^[-+]/, '')
      const [integer, fraction = ''] = text.split('.')
      const digits = integer === '' ? '0' : integer
      return `${Number(digits).toLocaleString('en-US')}.${(fraction + '00').slice(0, 2)}`
    }

    /**
     * Balance text with the Settings page's display rules: truncate instead of rounding,
     * grouped digits, and `<0.01` for sub-cent credit.
     */
    function moneyText(raw, currency) {
      const value = Number(raw)
      if (!Number.isFinite(value)) return undefined
      const unit = currency === 'USD' ? '' : ' 元'
      const symbol = currency === 'USD' ? '$' : ''
      if (value === 0) return `${symbol}0.00${unit}`
      if (value < 0) {
        return Math.abs(value) < 0.01
          ? `-${symbol}0.01${unit}`
          : `-${symbol}${twoDecimals(raw)}${unit}`
      }
      if (value < 0.01) return `<${symbol}0.01${unit}`
      return `${symbol}${twoDecimals(raw)}${unit}`
    }

    // ── Pricing schedule (Beijing time) ────────────────────────────────────────────
    // Peak: Monday–Friday 09:00–12:00 and 14:00–18:00, excluding Chinese statutory holidays.
    // Everything else — nights, weekends, holidays — is idle.
    const DAY_MINUTES = 24 * 60
    const PEAK_WINDOWS = [
      [9 * 60, 12 * 60],
      [14 * 60, 18 * 60],
    ]
    /**
     * Statutory holidays that can fall on a weekday, from 国务院办公厅关于2026年部分节假日安排的通知
     * (国办发明电〔2025〕7号). Weekend holidays need no entry: weekends are idle anyway.
     * Append the next year's notice here; unknown years fall back to weekday-only rules.
     */
    const HOLIDAYS = new Set([
      '2026-01-01', '2026-01-02', '2026-01-03',
      '2026-02-15', '2026-02-16', '2026-02-17', '2026-02-18', '2026-02-19',
      '2026-02-20', '2026-02-21', '2026-02-22', '2026-02-23',
      '2026-04-04', '2026-04-05', '2026-04-06',
      '2026-05-01', '2026-05-02', '2026-05-03', '2026-05-04', '2026-05-05',
      '2026-06-19', '2026-06-20', '2026-06-21',
      '2026-09-25', '2026-09-26', '2026-09-27',
      '2026-10-01', '2026-10-02', '2026-10-03', '2026-10-04', '2026-10-05',
      '2026-10-06', '2026-10-07',
    ])

    const BEIJING_CLOCK = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Shanghai',
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    })

    /** Current Beijing wall clock: ISO date plus minutes since local midnight. */
    function beijingNow() {
      const parts = BEIJING_CLOCK.formatToParts(new Date())
      const value = (type) => {
        for (const part of parts) if (part.type === type) return part.value
        return ''
      }
      const date = `${value('year')}-${value('month')}-${value('day')}`
      return { date, minutes: Number(value('hour')) * 60 + Number(value('minute')) }
    }

    /** 'holiday' | 'weekend' | 'weekday' for one Beijing calendar date. */
    function dayKind(date) {
      if (HOLIDAYS.has(date)) return 'holiday'
      const [year, month, day] = date.split('-').map(Number)
      const weekday = new Date(Date.UTC(year, month - 1, day)).getUTCDay()
      return weekday === 0 || weekday === 6 ? 'weekend' : 'weekday'
    }

    /** Whether a Beijing wall-clock minute falls inside a peak window. */
    function inPeakWindow(minutes) {
      return PEAK_WINDOWS.some(([start, end]) => minutes >= start && minutes < end)
    }

    /** Percentage position of one minute on the 24-hour bar. */
    function percentOfDay(minutes) {
      return `${(minutes / DAY_MINUTES) * 100}%`
    }

    function clockText(minutes) {
      const hours = Math.floor(minutes / 60)
      const rest = minutes % 60
      return `${String(hours).padStart(2, '0')}:${String(rest).padStart(2, '0')}`
    }

    function createController(ctx) {
      let snapshot = {
        balance: undefined,
        balanceState: 'idle',
        refreshing: false,
        day: undefined,
        minutes: 0,
        minuteKey: '',
      }
      const listeners = new Set()
      const controller = {
        subscribe(listener) {
          listeners.add(listener)
          return () => {
            listeners.delete(listener)
          }
        },
        getSnapshot() {
          return snapshot
        },
        set(patch) {
          snapshot = { ...snapshot, ...patch }
          for (const listener of listeners) listener()
        },
        refreshStartedAt: 0,
        async refreshBalance() {
          const startedAt = Date.now()
          // A hung request must never block the automatic refresh forever.
          if (snapshot.refreshing && startedAt - controller.refreshStartedAt < 20_000) return
          controller.refreshStartedAt = startedAt
          controller.set({ refreshing: true })
          try {
            const result = await ctx.remote.account.getBalance({
              version: CLIENT_VERSION,
              locale: ctx.locale.getSnapshot().active,
              timezoneOffsetSeconds: -new Date().getTimezoneOffset() * 60,
            })
            if (!result || !result.ok) {
              controller.set({ balance: undefined, balanceState: 'failed' })
              return
            }
            const value = result.value
            const ready = value && value.status === 'ready' ? value : undefined
            controller.set({ balance: ready, balanceState: ready ? 'ready' : 'signed-out' })
          } catch (error) {
            controller.set({ balance: undefined, balanceState: 'failed' })
          } finally {
            controller.set({ refreshing: false })
          }
        },
      }
      return controller
    }

    return {
      inject: ['slots', 'locale', 'remote', 'remote.account'],
      apply(ctx) {
        const controller = createController(ctx)
        ctx.effect(() => ctx.locale.register(NS, DICTS), 'billing: dictionaries')
        ctx.effect(
          () => ctx.locale.subscribe(() => controller.set({})),
          'billing: locale re-render',
        )
        const t = ctx.locale.bind(NS)

        ctx.effect(() => {
          controller.refreshBalance()
          const handle = setInterval(() => controller.refreshBalance(), BALANCE_REFRESH_MS)
          const onFocus = () => controller.refreshBalance()
          const onVisible = () => {
            if (document.visibilityState === 'visible') controller.refreshBalance()
          }
          window.addEventListener('focus', onFocus)
          document.addEventListener('visibilitychange', onVisible)
          return () => {
            clearInterval(handle)
            window.removeEventListener('focus', onFocus)
            document.removeEventListener('visibilitychange', onVisible)
          }
        }, 'billing: balance refresh')

        // Clock: the marker moves once per minute, so a 15s tick keeps it aligned without
        // re-rendering the card on every tick.
        ctx.effect(() => {
          const tick = () => {
            const now = beijingNow()
            const key = `${now.date}T${now.minutes}`
            if (controller.getSnapshot().minuteKey === key) return
            controller.set({ day: now.date, minutes: now.minutes, minuteKey: key })
          }
          tick()
          const handle = setInterval(tick, 15_000)
          return () => clearInterval(handle)
        }, 'billing: clock')

        const cardStyle = {
          display: 'inline-flex',
          flexDirection: 'column',
          alignItems: 'stretch',
          justifyContent: 'center',
          gap: '3px',
          minWidth: 0,
          padding: '4px 10px 5px',
          boxSizing: 'border-box',
          border: '1px solid var(--dsw-alias-border-l1)',
          borderRadius: '8px',
          background: 'var(--dsw-alias-bg-layer-2)',
          color: 'var(--dsw-alias-label-secondary)',
          font: 'inherit',
          fontSize: '12px',
          lineHeight: '18px',
          cursor: 'pointer',
          userSelect: 'none',
          transition: 'border-color 120ms ease, background-color 120ms ease, opacity 120ms ease',
        }
        const balanceRowStyle = {
          display: 'flex',
          alignItems: 'baseline',
          justifyContent: 'center',
          minWidth: 0,
          whiteSpace: 'nowrap',
          overflow: 'hidden',
          textOverflow: 'ellipsis',
        }
        const trackStyle = {
          position: 'relative',
          height: '12px',
          flex: 'none',
        }
        const amountStyle = {
          color: 'var(--dsw-alias-label-primary)',
          fontWeight: 600,
          fontVariantNumeric: 'tabular-nums',
        }

        // ── Customization (kept in this browser, applied immediately) ───────────────
        const SETTINGS_KEY = 'dsh-balance-hours/settings/v1'
        const DEFAULT_SETTINGS = {
          idleColor: null,
          peakColor: null,
          nowIdleColor: '#86d98c',
          nowPeakColor: '#ff9a7a',
          textColor: null,
          fontFamily: 'inherit',
          fontSize: 12,
        }
        const FONT_CHOICES = ['inherit', 'sans', 'mono', 'serif']
        const FONT_STACKS = {
          inherit: 'inherit',
          sans: 'system-ui, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif',
          mono: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
          serif: 'Georgia, "Songti SC", SimSun, serif',
        }
        const FONT_SIZES = [11, 12, 13, 14, 15]
        const isHex = (value) => typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value)

        /** Read the saved look, tolerating a corrupt or older value. */
        function loadSettings() {
          try {
            const raw = globalThis.localStorage
              ? globalThis.localStorage.getItem(SETTINGS_KEY)
              : null
            const parsed = raw ? JSON.parse(raw) : null
            if (!parsed || typeof parsed !== 'object') return DEFAULT_SETTINGS
            return {
              idleColor: isHex(parsed.idleColor) ? parsed.idleColor : null,
              peakColor: isHex(parsed.peakColor) ? parsed.peakColor : null,
              nowIdleColor: isHex(parsed.nowIdleColor)
                ? parsed.nowIdleColor
                : DEFAULT_SETTINGS.nowIdleColor,
              nowPeakColor: isHex(parsed.nowPeakColor)
                ? parsed.nowPeakColor
                : DEFAULT_SETTINGS.nowPeakColor,
              textColor: isHex(parsed.textColor) ? parsed.textColor : null,
              fontFamily: FONT_CHOICES.includes(parsed.fontFamily) ? parsed.fontFamily : 'inherit',
              fontSize: FONT_SIZES.includes(parsed.fontSize) ? parsed.fontSize : 12,
            }
          } catch (error) {
            return DEFAULT_SETTINGS
          }
        }

        function saveSettings(value) {
          try {
            if (globalThis.localStorage) {
              globalThis.localStorage.setItem(SETTINGS_KEY, JSON.stringify(value))
            }
          } catch (error) {
            /* Storage unavailable: the in-memory value still applies. */
          }
        }

        function BalanceCard(props) {
          const state = React.useSyncExternalStore(
            controller.subscribe,
            controller.getSnapshot,
            controller.getSnapshot,
          )
          const [hover, setHover] = React.useState(null)
          const [settings, setSettings] = React.useState(loadSettings)
          const [panel, setPanel] = React.useState(null)
          const cardRef = React.useRef(null)
          const patchSettings = (next) => {
            const merged = { ...settings, ...next }
            setSettings(merged)
            saveSettings(merged)
          }
          React.useEffect(() => {
            if (panel === null) return undefined
            const onPointerDown = (event) => {
              const target = event.target
              if (target && typeof target.closest === 'function' && target.closest('[data-billing-panel]')) return
              setPanel(null)
            }
            const onKeyDown = (event) => {
              if (event.key === 'Escape') setPanel(null)
            }
            // The popover is placed from measured pixels, so a resize would strand it.
            const onResize = () => setPanel(null)
            document.addEventListener('mousedown', onPointerDown)
            document.addEventListener('keydown', onKeyDown)
            globalThis.addEventListener('resize', onResize)
            return () => {
              document.removeEventListener('mousedown', onPointerDown)
              document.removeEventListener('keydown', onKeyDown)
              globalThis.removeEventListener('resize', onResize)
            }
          }, [panel])
          const showTip = (event, id, title, value, hint) => {
            const rect = event.currentTarget.getBoundingClientRect()
            setHover({ id, x: rect.left + rect.width / 2, y: rect.top - 8, title, value, hint })
          }
          const hideTip = () => {
            setHover(null)
          }
          const wide = props.wide !== false
          const wallets =
            state.balance && Array.isArray(state.balance.value) ? state.balance.value : []
          const wallet = wallets.find((entry) => entry && entry.currency === 'CNY') || wallets[0]
          const amount =
            wallet && wallet.balance !== undefined && wallet.balance !== null
              ? moneyText(wallet.balance, wallet.currency)
              : undefined
          const text =
            amount === undefined ? t('chip.unknown') : `${t('chip.label')}${amount}`
          const kind = state.day ? dayKind(state.day) : 'weekday'
          const peakDay = kind === 'weekday'
          const isPeakNow = peakDay && inPeakWindow(state.minutes)
          const phase = isPeakNow ? t('tl.peak') : t('tl.idle')
          const balanceHint =
            state.balanceState === 'signed-out'
              ? t('tip.signedOut')
              : state.balanceState === 'failed'
                ? t('tip.failed')
                : state.refreshing
                  ? t('tip.refreshing')
                  : t('tip.refresh')

          // Resolved look: a custom hex replaces the themed grey wholesale (opaque), while
          // the themed default keeps its translucent two-step greys.
          const barColor = (kind) =>
            (kind === 'peak' ? settings.peakColor : settings.idleColor) ||
            'var(--dsw-alias-label-secondary)'
          const barOpacity = (kind) => {
            const custom = kind === 'peak' ? settings.peakColor : settings.idleColor
            return custom ? 1 : kind === 'peak' ? 0.38 : 0.2
          }
          const cardColor = settings.textColor || undefined
          const fontFamily = FONT_STACKS[settings.fontFamily] || 'inherit'

          // One contiguous block per phase: idle and peak never stack, so the two greys stay
          // one step apart instead of multiplying into a dark slab.
          const segments = []
          if (peakDay) {
            let cursor = 0
            for (const [start, end] of PEAK_WINDOWS) {
              if (start > cursor) segments.push([cursor, start, 'idle'])
              segments.push([start, end, 'peak'])
              cursor = end
            }
            if (cursor < DAY_MINUTES) segments.push([cursor, DAY_MINUTES, 'idle'])
          } else {
            segments.push([0, DAY_MINUTES, 'idle'])
          }

          // Each phase is one contiguous hit area the full height of the track; the visible
          // bar is thinner inside it, so a 7-hour block is easy to point at.
          const timeline = h(
            'div',
            { key: 'timeline', style: trackStyle },
            segments.map(([start, end, kind]) => {
              const id = `${start}-${end}`
              const hot = hover !== null && hover.id === id
              return h(
                'div',
                {
                  key: id,
                  onMouseEnter: (event) => {
                    showTip(
                      event,
                      id,
                      kind === 'peak' ? t('tl.peakName') : t('tl.idleName'),
                      `${clockText(start)} – ${clockText(end)}`,
                    )
                  },
                  onMouseLeave: hideTip,
                  style: {
                    position: 'absolute',
                    top: 0,
                    height: '12px',
                    left: percentOfDay(start),
                    width: `${((end - start) / DAY_MINUTES) * 100}%`,
                  },
                },
                h('div', {
                  style: {
                    position: 'absolute',
                    top: hot ? '0.5px' : '2px',
                    left: 0,
                    right: 0,
                    height: hot ? '11px' : '8px',
                    borderRadius: '1px',
                    background: barColor(kind),
                    // Emphasis is geometry only: the idle and peak colours keep their exact
                    // values, so a hovered idle block can never read as a peak one.
                    opacity: barOpacity(kind),
                    transition: 'top 110ms ease, height 110ms ease',
                  },
                }),
              )
            }),
            // The time lives on the marker only.
            h(
              'div',
              {
                key: 'now',
                onMouseEnter: (event) => {
                  showTip(event, 'now', t('tip.nowTitle'), `${clockText(state.minutes)} · ${phase}`)
                },
                onMouseLeave: hideTip,
                style: {
                  position: 'absolute',
                  left: percentOfDay(state.minutes),
                  top: '-1px',
                  width: '18px',
                  height: '14px',
                  marginLeft: '-9px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  lineHeight: 0,
                },
              },
              h(
                'div',
                {
                  style: {
                    flex: 'none',
                    width: '12px',
                    height: '12px',
                    boxSizing: 'border-box',
                    borderRadius: '50%',
                    background: isPeakNow ? settings.nowPeakColor : settings.nowIdleColor,
                    // A light halo keeps the disc crisp against both grey segments and the card.
                    boxShadow: '0 0 0 1.5px rgba(255, 255, 255, 0.92)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    transform: hover !== null && hover.id === 'now' ? 'scale(1.2)' : 'scale(1)',
                    transition: 'transform 110ms ease',
                  },
                },
                h('div', {
                  style: {
                    flex: 'none',
                    width: '4px',
                    height: '4px',
                    borderRadius: '50%',
                    background: '#ffffff',
                    pointerEvents: 'none',
                  },
                }),
              ),
            ),
          )

          // Six rounded teeth drawn as one closed outline, so the shape stays soft at 13px.
          const cogPath = (() => {
            const cx = 8
            const cy = 8
            const teeth = 6
            const outer = 6.35
            const root = 4.75
            const half = 0.4
            const step = (Math.PI * 2) / teeth
            const points = []
            for (let index = 0; index < teeth; index += 1) {
              const angle = index * step - Math.PI / 2
              for (const [radius, offset] of [
                [root, -half],
                [outer, -half * 0.55],
                [outer, half * 0.55],
                [root, half],
              ]) {
                const a = angle + offset
                points.push([cx + radius * Math.cos(a), cy + radius * Math.sin(a)])
              }
            }
            return `${points
              .map(([x, y], index) => `${index === 0 ? 'M' : 'L'}${x.toFixed(2)} ${y.toFixed(2)}`)
              .join('')}Z`
          })()

          const gearIcon = h(
            'svg',
            {
              width: 13,
              height: 13,
              viewBox: '0 0 16 16',
              'aria-hidden': true,
              style: { display: 'block' },
            },
            h('path', {
              d: cogPath,
              fill: 'none',
              stroke: 'currentColor',
              strokeWidth: 1.25,
              strokeLinejoin: 'round',
            }),
            h('circle', {
              cx: 8,
              cy: 8,
              r: 1.6,
              fill: 'none',
              stroke: 'currentColor',
              strokeWidth: 1.25,
            }),
          )

          const gear = h(
            'button',
            {
              key: 'gear',
              type: 'button',
              'aria-label': t('cfg.open'),
              onClick: (event) => {
                event.stopPropagation()
                if (panel) {
                  setPanel(null)
                  return
                }
                // Match the card exactly: same width, same left edge, floating just above it.
                const gearRect = event.currentTarget.getBoundingClientRect()
                const cardRect = cardRef.current
                  ? cardRef.current.getBoundingClientRect()
                  : gearRect
                const width = Math.max(208, Math.round(cardRect.width))
                const left = Math.max(
                  8,
                  Math.min(Math.round(cardRect.left), globalThis.innerWidth - width - 8),
                )
                setPanel({ left, width, top: Math.round(gearRect.top) - 6 })
              },
              style: {
                position: 'absolute',
                right: 0,
                top: '3px',
                width: '16px',
                height: '16px',
                padding: 0,
                border: 'none',
                borderRadius: '4px',
                background: 'transparent',
                color: 'var(--dsw-alias-label-secondary)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
                opacity: 0.55,
                flex: 'none',
              },
              onMouseEnter: (event) => {
                event.currentTarget.style.opacity = 1
                event.currentTarget.style.background = 'var(--dsw-alias-interactive-bg-hover)'
              },
              onMouseLeave: (event) => {
                event.currentTarget.style.opacity = 0.55
                event.currentTarget.style.background = 'transparent'
              },
            },
            gearIcon,
          )

          const card = h(
            'div',
            {
              key: 'card',
              ref: cardRef,
              role: 'button',
              tabIndex: 0,
              'aria-label': text,
              'aria-busy': state.refreshing,
              style: {
                ...cardStyle,
                position: 'relative',
                flex: wide ? '1 1 auto' : '0 0 auto',
                opacity: state.refreshing ? 0.6 : 1,
                fontFamily,
                fontSize: `${settings.fontSize}px`,
                ...(cardColor ? { color: cardColor } : {}),
              },
              onClick: () => {
                controller.refreshBalance()
              },
              onKeyDown: (event) => {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault()
                  controller.refreshBalance()
                }
              },
              onMouseEnter: (event) => {
                event.currentTarget.style.borderColor = 'var(--dsw-alias-border-l2)'
                event.currentTarget.style.background = 'var(--dsw-alias-bg-layer-1)'
              },
              onMouseLeave: (event) => {
                event.currentTarget.style.borderColor = 'var(--dsw-alias-border-l1)'
                event.currentTarget.style.background = 'var(--dsw-alias-bg-layer-2)'
              },
            },
            h(
              'span',
              {
                key: 'balance',
                onMouseEnter: (event) => showTip(event, 'balance', balanceHint),
                onMouseLeave: hideTip,
                style: { ...balanceRowStyle, padding: '0 17px' },
              },
              amount === undefined
                ? t('chip.unknown')
                : [
                    h('span', { key: 'label' }, wide ? t('chip.label') : ''),
                    h(
                      'span',
                      {
                        key: 'amount',
                        style: {
                          ...amountStyle,
                          ...(cardColor ? { color: cardColor } : {}),
                        },
                      },
                      amount,
                    ),
                  ],
            ),
            timeline,
            gear,
          )

          // ── Customization popover, anchored to the gear ──────────────────────────
          const controlRowStyle = {
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '8px',
            minWidth: 0,
          }
          const controlLabelStyle = {
            flex: 'none',
            width: '56px',
            color: 'var(--dsw-alias-label-secondary)',
            fontSize: '11px',
            lineHeight: '16px',
            whiteSpace: 'nowrap',
          }
          const chipStyle = {
            flex: 'none',
            height: '18px',
            padding: '0 6px',
            borderRadius: '5px',
            border: '1px solid var(--dsw-alias-border-l1)',
            background: 'transparent',
            color: 'var(--dsw-alias-label-secondary)',
            font: 'inherit',
            fontSize: '10px',
            lineHeight: '16px',
            cursor: 'pointer',
          }
          const swatchStyle = {
            flex: '1 1 auto',
            minWidth: 0,
            height: '20px',
            padding: 0,
            border: '1px solid var(--dsw-alias-border-l1)',
            borderRadius: '6px',
            background: 'transparent',
            cursor: 'pointer',
          }
          const selectStyle = {
            flex: '1 1 auto',
            minWidth: 0,
            height: '22px',
            padding: '0 4px',
            borderRadius: '6px',
            border: '1px solid var(--dsw-alias-border-l1)',
            background: 'var(--dsw-alias-bg-layer-2)',
            color: 'var(--dsw-alias-label-primary)',
            font: 'inherit',
            fontSize: '11px',
            cursor: 'pointer',
          }
          const dividerStyle = {
            height: '1px',
            flex: 'none',
            margin: '1px 0',
            background: 'var(--dsw-alias-border-l1)',
          }

          const colorControl = (key, label, value, fallback, apply, chipLabel) =>
            h(
              'div',
              { key, style: controlRowStyle },
              h('span', { style: controlLabelStyle }, label),
              h(
                'span',
                {
                  style: {
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    flex: '1 1 auto',
                    minWidth: 0,
                  },
                },
                h('input', {
                  type: 'color',
                  value: value || fallback,
                  onChange: (event) => apply(event.target.value),
                  style: swatchStyle,
                }),
                h(
                  'button',
                  {
                    type: 'button',
                    onClick: () => apply(null),
                    style: { ...chipStyle, opacity: value ? 1 : 0.45 },
                  },
                  chipLabel || t('cfg.theme'),
                ),
              ),
            )

          const panelEl = panel
            ? h(
                'div',
                {
                  key: 'settings',
                  'data-billing-panel': 'true',
                  style: {
                    position: 'fixed',
                    left: `${panel.left}px`,
                    top: `${panel.top}px`,
                    transform: 'translateY(-100%)',
                    width: `${panel.width}px`,
                    boxSizing: 'border-box',
                    zIndex: 2147483000,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '7px',
                    padding: '10px',
                    borderRadius: '10px',
                    border: '1px solid var(--dsw-alias-border-l1)',
                    background: 'var(--dsw-alias-bg-layer-1)',
                    boxShadow: '0 12px 32px rgba(0, 0, 0, 0.2)',
                    color: 'var(--dsw-alias-label-primary)',
                    font: 'inherit',
                    fontSize: '12px',
                    lineHeight: '16px',
                  },
                },
                h(
                  'div',
                  {
                    key: 'head',
                    style: {
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      marginBottom: '1px',
                    },
                  },
                  h(
                    'span',
                    {
                      style: {
                        fontSize: '11px',
                        fontWeight: 600,
                        color: 'var(--dsw-alias-label-secondary)',
                      },
                    },
                    t('cfg.title'),
                  ),
                  h(
                    'button',
                    {
                      type: 'button',
                      onClick: () => setPanel(null),
                      style: { ...chipStyle, border: 'none', padding: '0 4px' },
                    },
                    '✕',
                  ),
                ),
                colorControl('idle', t('cfg.idle'), settings.idleColor, '#e6e6e6', (value) =>
                  patchSettings({ idleColor: value }),
                ),
                colorControl('peak', t('cfg.peak'), settings.peakColor, '#b9b9b9', (value) =>
                  patchSettings({ peakColor: value }),
                ),
                colorControl('now-idle', t('cfg.nowIdle'), settings.nowIdleColor, DEFAULT_SETTINGS.nowIdleColor, (value) =>
                  patchSettings({ nowIdleColor: value || DEFAULT_SETTINGS.nowIdleColor }), t('cfg.default'),
                ),
                colorControl('now-peak', t('cfg.nowPeak'), settings.nowPeakColor, DEFAULT_SETTINGS.nowPeakColor, (value) =>
                  patchSettings({ nowPeakColor: value || DEFAULT_SETTINGS.nowPeakColor }), t('cfg.default'),
                ),
                colorControl('text', t('cfg.text'), settings.textColor, '#333333', (value) =>
                  patchSettings({ textColor: value }),
                ),
                h('div', { key: 'divider', style: dividerStyle }),
                h(
                  'div',
                  { key: 'font', style: controlRowStyle },
                  h('span', { style: controlLabelStyle }, t('cfg.font')),
                  h(
                    'select',
                    {
                      value: settings.fontFamily,
                      onChange: (event) => patchSettings({ fontFamily: event.target.value }),
                      style: selectStyle,
                    },
                    FONT_CHOICES.map((id) =>
                      h('option', { key: id, value: id }, t(`cfg.font.${id}`)),
                    ),
                  ),
                ),
                h(
                  'div',
                  { key: 'size', style: controlRowStyle },
                  h('span', { style: controlLabelStyle }, t('cfg.size')),
                  h(
                    'select',
                    {
                      value: String(settings.fontSize),
                      onChange: (event) => patchSettings({ fontSize: Number(event.target.value) }),
                      style: selectStyle,
                    },
                    FONT_SIZES.map((size) =>
                      h('option', { key: size, value: String(size) }, `${size}px`),
                    ),
                  ),
                ),
                h(
                  'button',
                  {
                    key: 'reset',
                    type: 'button',
                    onClick: () => patchSettings(DEFAULT_SETTINGS),
                    style: { ...chipStyle, width: '100%', height: '22px', fontSize: '11px' },
                  },
                  t('cfg.reset'),
                ),
              )
            : null

          // A real tooltip instead of the native `title` box: themed surface, tight type,
          // and it follows whichever phase (or the marker) the pointer is over.
          const tooltip = hover
            ? h(
                'div',
                {
                  key: 'tooltip',
                  style: {
                    position: 'fixed',
                    left: `${hover.x}px`,
                    top: `${hover.y}px`,
                    transform: 'translate(-50%, -100%)',
                    zIndex: 2147483000,
                    pointerEvents: 'none',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '1px',
                    minWidth: '64px',
                    padding: '6px 10px',
                    borderRadius: '8px',
                    border: '1px solid var(--dsw-alias-border-l1)',
                    background: 'var(--dsw-alias-bg-layer-1)',
                    boxShadow: '0 10px 28px rgba(0, 0, 0, 0.18)',
                    color: 'var(--dsw-alias-label-primary)',
                    font: 'inherit',
                    textAlign: 'left',
                    whiteSpace: 'nowrap',
                  },
                },
                hover.title
                  ? h(
                      'span',
                      {
                        style: {
                          fontSize: '11px',
                          lineHeight: '15px',
                          fontWeight: 400,
                          color: 'var(--dsw-alias-label-secondary)',
                        },
                      },
                      hover.title,
                    )
                  : null,
                hover.value
                  ? h(
                      'span',
                      {
                        style: {
                          fontSize: '13px',
                          lineHeight: '18px',
                          fontWeight: 600,
                          fontVariantNumeric: 'tabular-nums',
                          color: 'var(--dsw-alias-label-primary)',
                        },
                      },
                      hover.value,
                    )
                  : null,
                hover.hint
                  ? h(
                      'span',
                      {
                        style: {
                          marginTop: '1px',
                          fontSize: '11px',
                          lineHeight: '15px',
                          color: 'var(--dsw-alias-label-secondary)',
                          opacity: 0.75,
                        },
                      },
                      hover.hint,
                    )
                  : null,
              )
            : null

          return h(React.Fragment, null, card, panelEl, tooltip)
        }

        ctx.slots.inject('sidebar.footer.action', () =>
          ctx.slots.register(
            {
              name: 'sidebar.footer.action',
              id: 'billing',
              order: 5,
            },
            BalanceCard,
          ),
        )
      },
    }
  },
})
